// Risk scenarios: the library and the page of one scenario.
import { CFG, D, L, S, SCEN, SCEN_WIP, app, esc, fmt, focusHeading, linkKey, setTitle, store, t, uniq, wipBadge } from "./core.js";
import { csvCell, download } from "./files.js";
import { ghProfile, scHref } from "./links.js";
import { expandedSectors, sParam, selectedDown, sourceVisible, verDate, withS } from "./model.js";
import { W, recFw } from "./profile.js";
import { render } from "./render.js";
import { LOGIN_RE, REVIEW_HEAD, RV, saveRV } from "./reviews.js";
import { rkStatus } from "./risks.js";
import { craftRows, isPicked } from "./soa.js";

// ------------------------------------------------------------------ risk scenarios (work in progress)
// data/risk-scenarios.json (built from data/risk-scenarios.yaml): who exploits which weakness, in which kind of
// system, to gain what, and the control objectives that would have prevented or detected it. Likelihood, impact and
// applicability stay with the reader. Loaded on the first visit to /scenarios only.
export const SC_FW = "scenario"; // reviews/*.csv: provision_id scenario:S1, framework scenario, control statement or CO1...
export const SC = (() => { try { return JSON.parse(store.get("grc-scenarios") || "{}") || {}; } catch (e) { return {}; } })();
SC.v = SC.v || {};
SC.pick = SC.pick || null;
SC.p = SC.p || {};
export const saveSC = () => store.set("grc-scenarios", JSON.stringify(SC));
export let scData = null;
let scLoading = null;
export function loadScenarios() {
  if (!SCEN) return Promise.reject(new Error("the risk scenarios are switched off"));
  if (!scLoading) scLoading = fetch("data/risk-scenarios.json", { cache: "no-cache" })
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then((d) => { scData = d; d.byId = Object.fromEntries(d.scenarios.map((s) => [s.id, s])); return d; })
    .catch((e) => { scLoading = null; throw e; });
  return scLoading;
}
let pvData = null; // the site shows them as work in progress: { lists, example, titles }, data/scenario-preview.json
export const scList = (name, key) => ((scData || pvData).lists[name][key] || {})[S.lang] || key;
// the version a reviewer saw: the scenario's own date (the data version of the acts says nothing about it)
const scVersion = (s) => `data-${s.changed.replace(/-/g, ".")}`;
// review state of one part of a scenario, as for mappings: two confirmations make it reviewed, an open
// «wrong» or «unsure» puts it under discussion; a verdict given before the scenario last changed does not count
export function scState(s, part) {
  const all = Object.values((D.revByLink || {})[linkKey(`${SC_FW}:${s.id}`, SC_FW, part)] || {});
  const live = all.filter((r) => !/^(rejected|superseded)/.test(r.outcome || "") && !(!r.outcome && s.changed > verDate(r.data_version)));
  const yes = live.filter((r) => r.verdict === "correct").length;
  const against = live.filter((r) => !r.outcome && r.verdict !== "correct").length;
  return { state: against ? "disputed" : yes >= 2 ? "reviewed" : yes ? "checked" : "", all };
}
const scBadge = (st) => `<span class="badge ${st ? "rs-" + st : "sc-ai"}">${esc(st ? t("rs_" + st) : t("scAiDraft"))}</span>`;
// The library of scenarios (Explore), one scenario with its review form, and the proposal form (Contribute)
export function renderScenarios() {
  if (SCEN_WIP) { renderPreview(); return; }
  const head = S.sid ? t("scLibTitle") : t("scLibTitle");
  if (!scData) {
    app.innerHTML = `<article class="page review scenarios"><h1>${esc(head)}</h1><p class="muted">${esc(t("loading"))}</p></article>`;
    loadScenarios().then(() => { if (S.view === "scenarios") renderScenarios(); })
      .catch((e) => { app.innerHTML = `<article class="page"><h1>${esc(head)}</h1><p class="notice">${esc(t("scLoadErr"))} ${esc(e.message)}</p></article>`; });
    return;
  }
  const s = S.sid && scData.byId[S.sid];
  const crumbs = s ? "" : `<p class="crumbs">${esc(t("navExplore"))} › ${esc(t("scLibTitle"))}</p>`;
  const body = s ? scenarioHtml(s) : S.sid ? `<p class="notice">${esc(fmt(t("scUnknown"), S.sid))}</p>`
    : scLibraryHtml();
  app.innerHTML = `<article class="page review scenarios">${crumbs}${s ? "" : `<h1>${esc(head)}</h1>`}
      ${s ? "" : rkStatus(true)}${body}</article>`;
  if (s) { setTitle(`${s.id} ${s["title_" + S.lang]}`); bindScenarioReview(s); }
  else {
    setTitle(head);
    bindScLibrary();
  }
  focusHeading();
}
// work in progress: what a scenario is, all of them by title in grey, and one whole as an example
function renderPreview() {
  const page = (body) => { app.innerHTML = `<article class="page review scenarios"><h1>${esc(t("navScenarios"))} ${wipBadge()}</h1>${body}</article>`; };
  setTitle(t("navScenarios"));
  if (!pvData) {
    page(`<p class="muted">${esc(t("loading"))}</p>`);
    fetch("data/scenario-preview.json", { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((d) => { pvData = d; if (S.view === "scenarios") renderPreview(); })
      .catch((e) => { if (S.view === "scenarios") page(`<p class="notice">${esc(t("scLoadErr"))} ${esc(e.message)}</p>`); });
    return;
  }
  const s = pvData.example, title = (x) => `<span class="mp-id">${esc(x.id)}</span> ${esc(x["title_" + S.lang])}`;
  page(`<p class="lead">${esc(t("scPvLead"))}</p>
      <h2>${esc(fmt(t("scPvAll"), pvData.titles.length))}</h2>
      <ul class="wip-list">${pvData.titles.map((x) => (x.id === s.id ? `<li class="is-example">${title(x)} <span class="badge">${esc(t("scPvExample"))}</span></li>` : `<li class="wip">${title(x)}</li>`)).join("")}</ul>
      <h2>${esc(t("scPvExampleH"))} ${title(s)} ${scBadge("")}</h2>
      ${scenarioBody(s).replace(/<(\/?)h3/g, "<$1h4").replace(/<(\/?)h2/g, "<$1h3")}`);
  focusHeading();
}
function scFiltered() {
  const q = (S.scq || "").toLowerCase().trim();
  return scData.scenarios.filter((s) => (!S.scClass || s.system_classes.includes(S.scClass)) && (!S.scGain || s.gain === S.scGain)
    && (!q || [s.id, s.title_en, s.title_uk, s.statement_en, s.statement_uk, s.event_en, s.event_uk].join(" ").toLowerCase().includes(q)));
}
function scClassOptions(sel, withCount) {
  const groups = {};
  Object.entries(scData.lists.system_classes).forEach(([k, v]) => (groups[v.group] = groups[v.group] || []).push([k, v]));
  return Object.entries(groups).map(([g, items]) => `<optgroup label="${esc(t("scGroup_" + g))}">${items.map(([k, v]) => {
    const n = scData.scenarios.filter((s) => s.system_classes.includes(k)).length;
    return `<option value="${esc(k)}"${sel === k ? " selected" : ""}>${esc(v[S.lang])}${withCount ? ` (${n})` : ""}</option>`;
  }).join("")}</optgroup>`).join("");
}
function scCard(s) {
  const st = scState(s, "statement").state;
  return `<li class="sc-card"><h2><a href="${scHref({ id: s.id })}"><span class="mp-id">${esc(s.id)}</span> ${esc(s["title_" + S.lang])}</a></h2>
      <p class="sc-stmt">${esc(s["statement_" + S.lang])}</p>
      <p class="sc-meta"><span class="sc-gain sc-gain-${esc(s.gain)}">${esc(scList("gains", s.gain))}</span>
        ${s.system_classes.map((c) => `<a class="sc-chip" href="${scHref({ cls: c })}">${esc(scList("system_classes", c))}</a>`).join("")}
        <span class="muted">${esc(fmt(t("scObjCount"), s.objectives.length))} · v${s.version} · ${esc(s.changed)}</span> ${scBadge(st)}</p></li>`;
}
function scLibraryHtml() {
  const list = scFiltered();
  const gains = Object.keys(scData.lists.gains);
  const paths = (scData.paths || []).map((p) => `<li><b>${esc(p.profile)}</b> → ${esc(scList("gains", p.objective))}: ${scLinkIds(p["steps_" + S.lang])}<br><span class="hint">${esc(p["note_" + S.lang])}</span></li>`).join("");
  return `<p class="lead">${esc(t("scLead"))}</p>
      <p class="sc-formula">${esc(t("scFormula"))}</p>
      <div class="sc-filters">
        <label class="field"><span>${esc(t("scClass"))}</span><select id="sc-class"><option value="">${esc(fmt(t("scAllClasses"), scData.scenarios.length))}</option>${scClassOptions(S.scClass, true)}</select></label>
        <div class="field"><span>${esc(t("scGain"))}</span><div class="sc-pills" role="group">${["", ...gains].map((g) =>
        `<button type="button" class="rv-pill" data-gain="${esc(g)}" aria-pressed="${(S.scGain || "") === g}">${esc(g ? scList("gains", g) : t("scAny"))}</button>`).join("")}</div></div>
        <label class="field"><span>${esc(t("search"))}</span><input id="sc-q" type="search" value="${esc(S.scq || "")}"></label>
      </div>
      <p class="hint" role="status">${esc(fmt(t("scShown"), list.length, scData.scenarios.length))}</p>
      <ul class="sc-list">${list.map(scCard).join("") || `<li class="empty">${esc(t("scNone"))}</li>`}</ul>
      ${paths ? `<h2>${esc(t("scPathsH"))}</h2><p class="hint">${esc(t("scPathsHint"))}</p><ul class="sc-paths">${paths}</ul>` : ""}
      <p class="hint">${esc(t("scLibToWizard"))} <a href="risks#step=landscape${S.sectors.length ? `&s=${sParam()}` : ""}">${esc(t("cs_landscape"))}</a> · <a href="contribute">${esc(t("navContribute"))}</a></p>`;
}
const scLinkIds = (text) => esc(text).replace(/\bS(\d+)\b/g, (m) => (scData && scData.byId[m] ? `<a href="${scHref({ id: m })}">${m}</a>` : m));
function bindScLibrary() {
  const cls = app.querySelector("#sc-class"), q = app.querySelector("#sc-q");
  cls.onchange = () => { S.scClass = cls.value; render(); };
  app.querySelectorAll("button[data-gain]").forEach((b) => { b.onclick = () => { S.scGain = b.dataset.gain; render(); }; });
  let timer;
  q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { S.scq = q.value; const pos = q.selectionStart; render(); const n = app.querySelector("#sc-q"); n.focus(); n.setSelectionRange(pos, pos); }, 250); };
}

// one scenario: the statement taken apart, how it unfolded, the weaknesses, the objectives with their crosswalks,
// where it was seen, sources and history, and a review form attributed to a GitHub login
function scenarioBody(s) {
  const lang = S.lang, iso = D.controlById ? D.controlById["iso27001-2022"] || {} : {};
  const parts = [["scWho", scList("actors", s.actor)], ["scExploits", s["exploits_" + lang]], ["scWhere", s["in_" + lang]],
    ["scToGain", `${s["gain_" + lang]} (${scList("gains", s.gain)})`], ["scAffects", s.affects.map((a) => scList("affects", a)).join(", ")]];
  const isoCell = (ids) => ids.map((c) => `<span class="sc-iso" title="${esc(iso[c] ? L(iso[c], "name") : "")}"><a href="controls#lang=${lang}&fw=iso27001-2022&q=${encodeURIComponent(c)}">${esc(c)}</a>${iso[c] ? ` <span class="muted">${esc(L(iso[c], "name"))}</span>` : ""}</span>`).join("<br>");
  const objRows = s.objectives.map((o) => `<tr><th scope="row">${esc(o.id)}</th><td><b>${esc(o[lang])}</b><br><span class="hint">${esc(t("scGapPrefix"))} ${esc(o["gap_" + lang])}</span></td>
      <td>${isoCell(o.iso)}</td><td>${esc((o.nist || []).join(", ") || "—")}</td><td>${esc((o.cis || []).join(", ") || "—")}</td>
      <td>${esc(t("scCsf_" + o.csf))}</td><td>${scBadge(scState(s, o.id).state)}</td></tr>`).join("");
  const chip = (c) => (SCEN ? `<a class="sc-chip" href="${scHref({ cls: c })}">${esc(scList("system_classes", c))}</a>` : `<span class="sc-chip">${esc(scList("system_classes", c))}</span>`);
  const attack = (s.attack || []).map((x) => `<a href="https://attack.mitre.org/techniques/${esc(x.replace(".", "/"))}/" target="_blank" rel="noopener">${esc(x)}</a>`).join(", ");
  const profiles = ((scData || {}).profiles || []).filter((p) => (p.scenarios || []).includes(s.id));
  const paths = ((scData || {}).paths || []).filter((p) => new RegExp(`\\b${s.id}\\b`).test(p.steps_en));
  return `<section class="sc-statement" aria-labelledby="sc-st-h"><h2 id="sc-st-h">${esc(t("scStatementH"))}</h2>
        <p class="sc-sentence">${esc(s["statement_" + lang])}</p>
        <dl class="sc-parts">${parts.map(([k, v]) => `<div><dt>${esc(t(k))}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
        <p class="sc-meta">${s.system_classes.map(chip).join("")}
          <span class="sc-chip sc-chip-plain">${esc(scList("threat_actions", s.threat_action))}</span>
          ${(s.sectors || []).length ? `<span class="muted">${esc(t("scSectors"))} ${esc(s.sectors.join(", "))}</span>` : ""}</p></section>
      <h2>${esc(t("scEventH"))}</h2><p>${esc(s["event_" + lang])}</p>
      <h2>${esc(t("scVulnH"))}</h2><ul>${s.vulnerabilities.map((v) => `<li>${esc(v[lang])}</li>`).join("")}</ul>
      <h2>${esc(t("scObjH"))}</h2><p class="hint">${esc(t("scObjHint"))}</p>
      <div class="table-wrap"><table class="sc-obj"><thead><tr><th>#</th><th>${esc(t("scObjCol"))}</th><th>ISO/IEC 27001:2022</th><th>NIST SP 800-53</th><th>CIS v8.1</th><th>${esc(t("scCsfCol"))}</th><th>${esc(t("scStatusCol"))}</th></tr></thead><tbody>${objRows}</tbody></table></div>
      ${attack ? `<p class="hint">MITRE ATT&amp;CK: ${attack}</p>` : ""}
      ${scExplainHtml(s)}
      <section class="sc-left"><h2>${esc(t("scLeftH"))}</h2><p>${esc(t("scLeft"))}</p></section>
      ${profiles.length ? `<h2>${esc(t("scSeenH"))}</h2><ul>${profiles.map((p) => `<li><b>${esc(p.id)}</b>: ${esc(p["confidence_" + lang])}. ${esc(t("scAlso"))} ${scLinkIds(p.scenarios.filter((x) => x !== s.id).join(", ") || "—")}</li>`).join("")}</ul>` : ""}
      ${paths.length ? `<ul class="sc-paths">${paths.map((p) => `<li>${esc(t("scPath"))} ${esc(scList("gains", p.objective))}: ${scLinkIds(p["steps_" + lang])}<br><span class="hint">${esc(p["note_" + lang])}</span></li>`).join("")}</ul>` : ""}
      <h2>${esc(t("scSourcesH"))}</h2><ul>${s.sources.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.ref)}</a> <span class="muted">(${esc(x.date)}, ${esc(t("scVia"))} ${esc(x.via)})</span></li>`).join("")}</ul>
      <h2>${esc(t("scHistoryH"))}</h2><ul>${s.history.slice().reverse().map((h) => `<li>v${h.version}, ${esc(h.date)}: ${esc(h[lang])}</li>`).join("")}</ul>`;
}
function scenarioHtml(s) {
  const ids = scData.scenarios.map((x) => x.id), i = ids.indexOf(s.id);
  const nav = (j, k) => (ids[j] ? `<a href="${scHref({ id: ids[j] })}">${esc(t(k))} ${ids[j]}</a>` : "<span></span>");
  return `<p class="crumbs">${esc(t("navExplore"))} › <a href="${scHref()}">${esc(t("scLibTitle"))}</a> › ${esc(s.id)}</p>
      <h1><span class="mp-id sc-id">${esc(s.id)}</span> ${esc(s["title_" + S.lang])} <span class="badge">v${s.version}</span> ${scBadge(scState(s, "statement").state)}</h1>
      ${scenarioBody(s)}
      ${scReviewHtml(s)}
      <p class="sc-prevnext">${nav(i - 1, "scPrev")}${nav(i + 1, "scNext")}</p>`;
}

// "Explanation" (issue 129), folded: how the attack unfolds, why these objectives (each with what stays open without
// it), questions for likelihood and impact, an example register entry, and the source; an AI draft like the scenario
function scExplainHtml(s) {
  const ex = s.explain, lang = S.lang;
  if (!ex) return "";
  const li = (xs) => (xs || []).map((x) => `<li>${scLinkIds(x)}</li>`).join("");
  return `<details class="sc-explain"><summary>${esc(t("scExplainH"))} <span class="badge">${esc(t("scExplainAi"))}</span></summary>
      <p class="hint">${esc(t(SCEN ? "scExplainHint" : "scPvExplainHint"))}${SCEN ? ` <a href="guide#c=scenario">${esc(t("ch_scenario"))}</a>` : ""}</p>
      <h3>${esc(t("scExSteps"))}</h3><ol>${li(ex["steps_" + lang])}</ol>
      <h3>${esc(t("scExWhy"))}</h3><p>${scLinkIds(ex["why_" + lang])}</p>
      <ul>${s.objectives.map((o) => `<li><b>${esc(o.id)}</b> ${esc(o[lang])}. <span class="hint">${esc(t("scExWithout"))} ${esc(o["gap_" + lang])}.</span></li>`).join("")}</ul>
      <h3>${esc(t("scExApply"))}</h3><p>${esc(t("scExLikelihood"))}</p><ul>${li(ex["likelihood_" + lang])}</ul>
      <p>${esc(t("scExImpact"))}</p><ul>${li(ex["impact_" + lang])}</ul>
      <p>${esc(t("scExRegister"))}</p><blockquote class="sc-ex-reg">${scLinkIds(ex["register_" + lang])}</blockquote>
      <h3>${esc(t("scExSource"))}</h3><ul>${s.sources.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.ref)}</a> <span class="muted">(${esc(x.date)}, ${esc(t("scVia"))} ${esc(x.via)})</span></li>`).join("")}</ul>
    </details>`;
}

// the review form: a verdict on the statement and on each objective, attributed to a GitHub login, sent as a CSV to
// reviews/ through GitHub's "new file" page; the same log as mapping reviews, so the same CI check applies
const scParts = (s) => [["statement", t("scStatementH")], ...s.objectives.map((o) => [o.id, `${o.id}: ${o[S.lang]}`])];
const scKey = (s, part) => `${s.id}|${part}`;
function scMarked(s) { return scParts(s).map(([p]) => p).filter((p) => (SC.v[scKey(s, p)] || {}).v); }
function scProblems(s) {
  const out = [];
  if (!LOGIN_RE.test((RV.login || "").trim())) out.push(t("rvNeedLogin"));
  const ms = scMarked(s);
  if (!ms.length) out.push(t("rvNeedVerdict"));
  if (ms.some((p) => { const v = SC.v[scKey(s, p)]; return v.v !== "correct" && !(v.c || "").trim(); })) out.push(t("scNeedWhy"));
  return out;
}
function scCsv(s) {
  const credit = RV.consent ? (RV.credit || "").trim() : "";
  const rows = scMarked(s).map((p) => { const v = SC.v[scKey(s, p)];
    return [`${SC_FW}:${s.id}`, SC_FW, p, v.v, "", (v.c || "").replace(/\s+/g, " ").trim(), (RV.login || "").trim(), credit, scVersion(s), "", ""]; });
  return [REVIEW_HEAD, ...rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
}
const scFileName = (s) => `${new Date().toISOString().slice(0, 10)}_scenario-${s.id}_${(RV.login || "reviewer").trim()}.csv`;
function scReviewHtml(s) {
  const lang = S.lang;
  const others = (part) => scState(s, part).all.map((r) => `<li><a href="${esc(ghProfile(r.reviewer))}" target="_blank" rel="noopener">${esc(r.reviewer)}</a>: <span class="badge rv-b-${esc(r.verdict)}">${esc(t("rv_" + r.verdict))}</span>${r.comment ? ` ${esc(r.comment)}` : ""}${s.changed > verDate(r.data_version) && !r.outcome ? ` <span class="badge rv-b-changed">${esc(t("rvChanged"))}</span>` : ""}${r.outcome ? ` <span class="muted">(${esc(r.outcome)})</span>` : ""}</li>`).join("");
  const rows = scParts(s).map(([p, label]) => {
    const v = SC.v[scKey(s, p)] || {};
    const radio = (x) => `<label class="sc-v"><input type="radio" name="scv-${esc(p)}" value="${x}"${v.v === x ? " checked" : ""}> ${esc(t("rv_" + x))}</label>`;
    const prev = others(p);
    return `<fieldset class="sc-rv-row"><legend>${esc(label)}</legend>${["correct", "wrong", "unsure"].map(radio).join("")}
        <label class="sc-rv-c"><span class="sr-only">${esc(t("scComment"))}</span><textarea data-part="${esc(p)}" rows="2" placeholder="${esc(t(p === "statement" ? "scCommentStmt" : "scCommentObj"))}">${esc(v.c || "")}</textarea></label>
        ${prev ? `<ul class="sc-prev">${prev}</ul>` : ""}</fieldset>`;
  }).join("");
  const problems = scProblems(s), csv = scCsv(s);
  const repo = (CFG.repoUrl || "").replace(/\/$/, ""), branch = CFG.branch || "main";
  const url = repo ? `${repo}/new/${branch}/${CFG.folder}/reviews?filename=${encodeURIComponent(scFileName(s))}&value=${encodeURIComponent(csv)}` : "";
  return `<details class="sc-review" id="sc-review"${SC.open ? " open" : ""}><summary><h2>${esc(t("scReviewH"))}</h2></summary>
      <p class="hint">${esc(t("scReviewHint"))}</p>
      ${rows}
      <div class="rv-layout"><section class="rv-box"><h3>${esc(t("rvSignWith"))}</h3>
        <div class="rv-field"><label for="rv-login">${esc(t("rvLogin"))}</label><input id="rv-login" type="text" autocomplete="username" spellcheck="false" value="${esc(RV.login || "")}"><span class="hint">${esc(t("rvLoginHint"))}</span></div>
        <div class="rv-field"><label for="rv-credit">${esc(t("rvCredit"))}</label><input id="rv-credit" type="text" autocomplete="name" value="${esc(RV.credit || "")}"></div>
        <label class="rv-check"><input type="checkbox" id="rv-consent"${RV.consent ? " checked" : ""}> ${esc(t("rvConsent"))}</label>
        ${problems.length ? `<p class="notice">${esc(t("rvNeedIntro"))} ${esc(problems.join("; "))}.</p>` : ""}
        <p class="rv-actions">${!problems.length && url ? `<a class="btn btn-primary" href="${esc(url)}" target="_blank" rel="noopener">${esc(t("rvOpenPr"))}</a>` : `<button type="button" class="btn btn-primary" disabled>${esc(t("rvOpenPr"))}</button>`}
          <button type="button" class="btn" id="sc-csv"${problems.length ? " disabled" : ""}>${esc(t("rvCsv"))}</button></p>
        <p class="hint">${esc(t("rvPrNote"))}</p></section>
        <section class="rv-box rv-file"><h3>${esc(t("rvPreview"))}</h3><p class="hint"><code>${esc(CFG.folder)}/reviews/${esc(scFileName(s))}</code></p><pre class="rv-pre">${esc(csv)}</pre></section></div>
    </details>`;
}
function bindScenarioReview(s) {
  let queued = false;
  const rerender = () => {
    saveSC(); saveRV();
    if (queued) return;
    queued = true;
    setTimeout(() => { // after the event finishes (a change fires on blur), keeping scroll and focus
      queued = false;
      const y = window.scrollY, focus = document.activeElement;
      const key = focus && (focus.id || (focus.dataset && focus.dataset.part ? "part:" + focus.dataset.part : ""));
      renderScenarios();
      window.scrollTo(0, y);
      const f = key && (key.startsWith("part:") ? app.querySelector(`textarea[data-part="${key.slice(5)}"]`) : document.getElementById(key));
      if (f) f.focus({ preventScroll: true });
    }, 0);
  };
  const det = app.querySelector("#sc-review");
  det.addEventListener("toggle", () => { SC.open = det.open; saveSC(); });
  app.querySelectorAll('.sc-rv-row input[type="radio"]').forEach((r) => { r.onchange = () => {
    const p = r.name.slice(4), k = scKey(s, p);
    SC.v[k] = { ...(SC.v[k] || {}), v: r.value }; rerender(); }; });
  app.querySelectorAll(".sc-rv-row textarea").forEach((ta) => {
    ta.oninput = () => { const k = scKey(s, ta.dataset.part); SC.v[k] = { ...(SC.v[k] || {}), c: ta.value }; saveSC(); };
    ta.onchange = rerender;
  });
  const login = app.querySelector("#rv-login"), credit = app.querySelector("#rv-credit"), consent = app.querySelector("#rv-consent");
  login.oninput = () => { RV.login = login.value.trim(); saveRV(); };
  credit.oninput = () => { RV.credit = credit.value.trim(); saveRV(); };
  login.onchange = credit.onchange = rerender;
  consent.onchange = () => { RV.consent = consent.checked; rerender(); };
  const csvBtn = app.querySelector("#sc-csv");
  if (csvBtn) csvBtn.onclick = () => download(scFileName(s), scCsv(s), "text/csv;charset=utf-8");
}

// ------------------------------------------------------------------ explore your cyber risks: landscape and register
// Where a scenario was seen, against the reader's profile from the questionnaire: their sectors with the broader and
// narrower ones. "sector": the advisory named one of them; "any": it named none, or a role every organisation has;
// "other": it named sectors outside the profile.
export function scProfileSet() {
  if (!S.sectors.length) return null;
  const out = new Set([...expandedSectors(), ...selectedDown()]);
  out.delete("general");
  return out;
}
export function scWhere(s, prof) {
  const seen = s.seen_against || [];
  if (prof && seen.some((x) => prof.has(x))) return "sector";
  return seen.includes("any") ? "any" : "other";
}
export const scYear = (src) => String(src.date || "").slice(0, 4);
export const scSourceLine = (s) => `${esc(t("rkSeenAgainst"))} ${esc(s["seen_" + S.lang] || s.seen_uk)} · ${s.sources.map((x) =>
  `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.ref.split(" (")[0])}</a>${x.ref.split(" (")[0].includes(scYear(x)) ? "" : `, ${esc(scYear(x))}`}`).join("; ")}`;

// Your cyber risk register: the scenarios to take into a risk assessment. The columns follow CISO Assistant's risk
// assessment, cut down to what public sources can fill; assets, ratings, appetite and treatment are the reader's work
export const scRegKey = () => S.sectors.slice().sort().join(",");
export function scRegPicked() {
  if (!SC.reg || SC.reg.key !== scRegKey()) {
    // nothing is selected until the reader chooses: the library is still small (one click selects the recommended ones)
    SC.reg = { key: scRegKey(), ids: [] };
    saveSC();
  }
  return new Set(SC.reg.ids);
}
// acts in the reader's profile that set duties when an incident happens, or for personal data: for weighing consequences
export function scLegalActs() {
  const exp = expandedSectors();
  if (!exp) return [];
  const out = new Map();
  D.mappings.forEach((m) => {
    if (m.framework_id !== "iso27001-2022" || !D.country.duty_controls.includes(m.control_id)) return;
    const pr = D.provById[m.provision_id], src = pr && D.sourceById[pr.source_id];
    if (src && sourceVisible(src, exp, false)) out.set(src.id, src);
  });
  return [...out.values()].slice(0, 4);
}
// The ISO/IEC 27001 controls of the reader's SoA as step 6 would pick them now (what the law requires, the recommended
// ones not unticked, the ones ticked). Null when the reader's SoA is in NIST CSF 2.0: the scenarios name ISO controls.
export function rkSoaSet() {
  const fw = W.fw || recFw()[0];
  if (fw !== "iso27001-2022") return null;
  return withS({ fw }, () => new Set(craftRows().filter(isPicked).map((r) => r.c.id)));
}
export const rkIso = (s) => uniq(s.objectives.flatMap((o) => o.iso));
