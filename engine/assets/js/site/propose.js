// propose
import { CFG, S, app, esc, t } from "./core.js";
import { LOGIN_RE, RV, saveRV } from "./reviews.js";
import { SC, renderScenarios, saveSC, scData } from "./scenarios.js";

// propose: a structured form that composes the statement as you type and sends a JSON file to
// scenarios/proposals/ through GitHub's "new file" page; the pull request is the discussion
function scProposal() {
  const p = SC.p, lines = (x) => (x || "").split("\n").map((l) => l.trim()).filter(Boolean);
  return {
    format: "grc-foundation-ua/risk-scenario-proposal@1", language: S.lang, proposed_by: (RV.login || "").trim(), date: new Date().toISOString().slice(0, 10),
    title: (p.title || "").trim(), actor: p.actor || "", exploits: (p.exploits || "").trim(), in: (p.in || "").trim(),
    system_classes: p.classes || [], gain: p.gain || "", gain_text: (p.gain_text || "").trim(), affects: p.affects || [],
    threat_action: p.action || "", event: (p.event || "").trim(), vulnerabilities: lines(p.vulns),
    objectives: lines(p.objectives).map((l) => { const [text, iso] = l.split("|"); return { text: text.trim(), iso: (iso || "").split(/[,;\s]+/).filter(Boolean) }; }),
    sources: (p.source_url || "").trim() ? [{ url: p.source_url.trim(), ref: (p.source_ref || "").trim() }] : [],
  };
}
function scProposalProblems(x) {
  const out = [];
  if (!LOGIN_RE.test(x.proposed_by)) out.push(t("rvNeedLogin"));
  if (!x.title || !x.exploits || !x.in || !x.gain_text || !x.actor || !x.gain) out.push(t("scPrNeedStmt"));
  if (!x.system_classes.length) out.push(t("scPrNeedClass"));
  if (!x.affects.length) out.push(t("scPrNeedAffects"));
  if (!x.event) out.push(t("scPrNeedEvent"));
  if (!x.objectives.length) out.push(t("scPrNeedObj"));
  if (x.objectives.length > 8) out.push(t("scPrTooMany"));
  if (!x.sources.length || !/^https:\/\//.test(x.sources[0].url)) out.push(t("scPrNeedSource"));
  return out;
}
export function scProposeHtml() {
  const p = SC.p, x = scProposal(), lists = scData.lists, lang = S.lang;
  const opts = (name, sel) => Object.entries(lists[name]).map(([k, v]) => `<option value="${esc(k)}"${sel === k ? " selected" : ""}>${esc(v["label_" + lang] || v[lang])}</option>`).join("");
  const stmt = x.actor && x.exploits && x.in && x.gain_text
    ? (lang === "en" ? `${lists.actors[x.actor].en} exploits ${x.exploits} ${x.in} to gain ${x.gain_text}${x.affects.length ? ", affecting " + x.affects.map((a) => lists.affects[a].en).join(" and ") : ""}.`
      : `${lists.actors[x.actor].uk} використовує ${x.exploits}${x.exploits.includes(",") ? "," : ""} ${x.in}, щоб здобути ${x.gain_text}.${x.affects.length ? " Під загрозою " + x.affects.map((a) => lists.affects[a].uk).join(" і ") + "." : ""}`)
    : t("scPrStmtEmpty");
  const problems = scProposalProblems(x);
  const json = JSON.stringify(x, null, 1) + "\n";
  const slug = (x.title || "scenario").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "scenario";
  const name = `${x.date}_${slug}_${x.proposed_by || "you"}.json`;
  const repo = (CFG.repoUrl || "").replace(/\/$/, ""), branch = CFG.branch || "main";
  const url = repo ? `${repo}/new/${branch}/${CFG.folder}/scenarios/proposals?filename=${encodeURIComponent(name)}&value=${encodeURIComponent(json)}` : "";
  const field = (id, label, input, hint) => `<div class="rv-field"><label for="scp-${id}">${esc(label)}</label>${input}${hint ? `<span class="hint">${esc(hint)}</span>` : ""}</div>`;
  const text = (id, ph) => `<input id="scp-${id}" data-p="${id}" type="text" value="${esc(p[id] || "")}" placeholder="${esc(ph || "")}">`;
  const area = (id, ph, rows = 3) => `<textarea id="scp-${id}" data-p="${id}" rows="${rows}" placeholder="${esc(ph || "")}">${esc(p[id] || "")}</textarea>`;
  const repoUrl = (CFG.repoUrl || "").replace(/\/$/, "");
  return `<p class="lead">${esc(t("scPrLead"))}</p>
      ${repoUrl ? `<p class="notice">${esc(t("scPrQuick"))} <a href="${esc(repoUrl)}/issues/new?template=scenario-source.yml" target="_blank" rel="noopener">${esc(t("scPrQuickLink"))}</a></p>` : ""}
      <div class="sc-preview" aria-live="polite"><span class="muted">${esc(t("scPrPreview"))}</span><p class="sc-sentence">${esc(stmt)}</p></div>
      <div class="rv-layout"><section class="rv-box sc-form">
        <h2>${esc(t("scPrStmtH"))}</h2>
        ${field("title", t("scPrTitle"), text("title", t("scPrTitlePh")))}
        ${field("actor", t("scWho"), `<select id="scp-actor" data-p="actor"><option value=""></option>${opts("actors", p.actor)}</select>`)}
        ${field("exploits", t("scExploits"), text("exploits", t("scPrExploitsPh")), t("scPrExploitsHint"))}
        ${field("in", t("scWhere"), text("in", t("scPrInPh")), t("scPrInHint"))}
        <fieldset class="sc-checks"><legend>${esc(t("scClass"))}</legend>${Object.entries(lists.system_classes).map(([k, v]) => `<label><input type="checkbox" data-list="classes" value="${esc(k)}"${(p.classes || []).includes(k) ? " checked" : ""}> ${esc(v[lang])}</label>`).join("")}</fieldset>
        ${field("gain", t("scGain"), `<select id="scp-gain" data-p="gain"><option value=""></option>${opts("gains", p.gain)}</select>`)}
        ${field("gain_text", t("scToGain"), text("gain_text", t("scPrGainPh")))}
        <fieldset class="sc-checks"><legend>${esc(t("scAffects"))}</legend>${Object.entries(lists.affects).map(([k, v]) => `<label><input type="checkbox" data-list="affects" value="${esc(k)}"${(p.affects || []).includes(k) ? " checked" : ""}> ${esc(v[lang])}</label>`).join("")}</fieldset>
        ${field("action", t("scPrAction"), `<select id="scp-action" data-p="action"><option value=""></option>${opts("threat_actions", p.action)}</select>`)}
        <h2>${esc(t("scPrDetailsH"))}</h2>
        ${field("event", t("scEventH"), area("event", t("scPrEventPh"), 4), t("scPrEventHint"))}
        ${field("vulns", t("scVulnH"), area("vulns", t("scPrVulnsPh")), t("scPrOnePerLine"))}
        ${field("objectives", t("scObjH"), area("objectives", t("scPrObjPh"), 4), t("scPrObjHint"))}
        ${field("source_url", t("scPrSource"), text("source_url", "https://"))}
        ${field("source_ref", t("scPrSourceRef"), text("source_ref", "CERT-UA#…"))}
      </section>
      <section class="rv-box"><h2>${esc(t("rvSignWith"))}</h2>
        <div class="rv-field"><label for="rv-login">${esc(t("rvLogin"))}</label><input id="rv-login" type="text" autocomplete="username" spellcheck="false" value="${esc(RV.login || "")}"><span class="hint">${esc(t("rvLoginHint"))}</span></div>
        ${problems.length ? `<p class="notice">${esc(t("rvNeedIntro"))} ${esc(problems.join("; "))}.</p>` : ""}
        <p class="rv-actions">${!problems.length && url ? `<a class="btn btn-primary" href="${esc(url)}" target="_blank" rel="noopener">${esc(t("rvOpenPr"))}</a>` : `<button type="button" class="btn btn-primary" disabled>${esc(t("rvOpenPr"))}</button>`}
          <button type="button" class="link-btn" id="scp-reset">${esc(t("rvStartOver"))}</button></p>
        <p class="hint">${esc(t("scPrNote"))}</p>
        <p class="hint"><code>scenarios/proposals/${esc(name)}</code></p><pre class="rv-pre">${esc(json)}</pre></section></div>`;
}
export function bindScPropose() {
  let queued = false;
  const rerender = () => {
    saveSC(); saveRV();
    if (queued) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      const y = window.scrollY, focus = document.activeElement && document.activeElement.id;
      renderScenarios();
      window.scrollTo(0, y);
      const f = focus && document.getElementById(focus);
      if (f) f.focus({ preventScroll: true });
    }, 0);
  };
  app.querySelectorAll("[data-p]").forEach((el) => {
    el.oninput = () => { SC.p[el.dataset.p] = el.value; saveSC(); };
    el.onchange = () => { SC.p[el.dataset.p] = el.value; rerender(); };
  });
  app.querySelectorAll("input[data-list]").forEach((el) => { el.onchange = () => {
    SC.p[el.dataset.list] = [...app.querySelectorAll(`input[data-list="${el.dataset.list}"]:checked`)].map((x) => x.value); rerender(); }; });
  const login = app.querySelector("#rv-login");
  login.oninput = () => { RV.login = login.value.trim(); saveRV(); };
  login.onchange = rerender;
  app.querySelector("#scp-reset").onclick = () => { SC.p = {}; rerender(); };
}
