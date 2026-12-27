// The reader's threats and risk register.
import { D, L, S, app, esc, fmt, focusHeading, setTitle, t, uniq } from "./core.js";
import { download, downloadWorkbook } from "./files.js";
import { bindSwap, parentNoteHtml } from "./filters.js";
import { craftHref, scHref } from "./links.js";
import { sParam, secLabel } from "./model.js";
import { followFw, pageGuide, whyHtml } from "./path.js";
import { render } from "./render.js";
import {
  SC, loadScenarios, rkIso, rkSoaSet, saveSC, scData, scList, scProfileSet, scRegPicked, scSourceLine, scState,
  scWhere, scYear,
} from "./scenarios.js";
import { alertBox } from "./ui.js";

const SC_WHERE = ["sector", "any", "other"];
export function scProfileChips() {
  // no profile yet: pick an industry right here (one click), or answer the four questions
  if (!S.sectors.length) {
    const items = D.sectors.filter((x) => x.selectable === "yes" && x.group === "industry");
    return `<div class="notice rk-pick"><p>${esc(t("noOrgTypeUpd"))} ${esc(t("rkPickHere"))}</p>
        <div class="pills">${items.map((x) => `<a class="pill" href="#/${S.view}?lang=${S.lang}&s=${encodeURIComponent(x.id)}${S.view === "risks" ? `&step=${S.rkStep || "landscape"}` : ""}">${esc(L(x, "label"))}</a>`).join("")}</div>
        <p class="hint"><a href="#/craft?step=who">${esc(t("rkAnswer"))}</a></p></div>`;
  }
  return `<p class="rk-profile"><span class="muted">${esc(t("rkFromAnswers"))}</span> ${S.sectors.map((id) => `<span class="rk-chip">${esc(secLabel(id))}</span>`).join("")}
      <span class="rk-chip rk-chip-plain">${esc(t("rkUkraine"))}</span> <a href="${craftHref("who")}">${esc(t("rkChange"))}</a></p>`;
}
// one line under the title: the weakness and where, in the same order as the statement
function scBrief(s) {
  if (S.lang === "en") return `Exploits ${s.exploits_en} ${s.in_en}.`;
  return `Використовує ${s.exploits_uk}${s.exploits_uk.includes(",") ? "," : ""} ${s.in_uk}.`;
}

// ------------------------------------------------------------------ the page of threats: who attacks, and the scenarios to take
// Reached from the topic of risks; the scenarios chosen here mark controls in the topics and go into the download
export async function renderRisks() {
  followFw();
  const step = S.rkStep || "landscape", s = S.sectors.length ? `&s=${sParam()}` : "";
  const tab = (k) => `<a href="#/risks?step=${k}${s}"${k === step ? ' aria-current="page"' : ""}>${esc(t("cs_" + k))}</a>`;
  app.innerHTML = `<article class="craft"><div class="craft-main"><p class="crumbs"><a href="${craftHref("isms")}&topic=risk">${esc(t("ps_isms"))}</a> › ${esc(t("rkCrumb"))}</p>
      <p class="craft-tabs">${tab("landscape")}${tab("scenarios")}</p>
      <div class="prose craft-guide" id="craft-guide"><h1>${esc(t("cs_" + step))}</h1></div>${whyHtml()}
      ${scProfileChips()}${parentNoteHtml()}<section class="craft-answer" id="craft-answer"></section>
      <nav class="pager craft-pager"><a class="pager-prev" href="${craftHref("isms")}&topic=risk"><span>${esc(t("chPrev"))}</span>${esc(t("ps_isms"))}</a>
        ${step === "landscape" ? `<a class="pager-next" href="#/risks?step=scenarios${s}"><span>${esc(t("chNext"))}</span>${esc(t("cs_scenarios"))}</a>` : ""}</nav></div></article>`;
  setTitle(t("cs_" + step));
  bindSwap(app, () => render());
  const box = document.getElementById("craft-answer");
  if (S.sectors.length) ({ landscape: rkLandscape, scenarios: rkScenarios })[step](box);
  if (await pageGuide(`content/craft/${step}.${S.lang}.md`, () => S.view === "risks" && (S.rkStep || "landscape") === step)) focusHeading(document.getElementById("craft-guide"));
}
function scWait(box) {
  if (scData) return false;
  box.innerHTML = `<p class="muted">${esc(t("loading"))}</p>`;
  loadScenarios().then(() => { if (S.view === "risks") render(); })
    .catch((e) => { box.innerHTML = `<p class="notice">${esc(t("scLoadErr"))} ${esc(e.message)}</p>`; });
  return true;
}
// the scenarios' state in one line, as the acts' on the SoA steps: how many a person has checked, and that it may change
export function rkStatus(noLink) {
  const all = scData.scenarios, rev = all.filter((s) => scState(s, "statement").state === "reviewed").length;
  return `<p class="data-status">${esc(fmt(t("rkStatus"), rev, all.length))} · ${esc(t("rkStatusWip"))}${noLink ? "" : ` · <a href="#/scenarios?lang=${S.lang}">${esc(t("rkLibLink"))}</a>`}</p>`;
}
// Who attacks organisations like yours: the groups behind the scenarios, by where they were seen, with what they were after
function rkLandscape(box) {
  if (scWait(box)) return;
  const prof = scProfileSet();
  const groups = { sector: [], any: [], other: [] };
  (scData.profiles || []).forEach((p) => {
    const scs = (p.scenarios || []).map((id) => scData.byId[id]).filter(Boolean);
    const wh = scs.map((s) => scWhere(s, prof));
    const where = SC_WHERE.find((w) => wh.includes(w));
    if (!where) return;
    const latest = scs.flatMap((s) => s.sources).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
    groups[where].push({ p, scs, latest, gains: uniq(scs.map((s) => s.gain)) });
  });
  Object.values(groups).forEach((g) => g.sort((a, b) => String(b.latest.date).localeCompare(String(a.latest.date))));
  const aims = Object.keys(scData.lists.gains).map((g) => {
    const mine = groups.sector.filter((x) => x.gains.includes(g)), any = groups.any.filter((x) => x.gains.includes(g));
    const elsewhere = groups.other.filter((x) => x.gains.includes(g));
    if (!mine.length && !any.length && !elsewhere.length) return "";
    const line = mine.length || any.length
      ? [mine.length ? fmt(t("rkAimMine"), mine.length) : "", any.length ? fmt(t("rkAimAny"), any.length) : ""].filter(Boolean).join(" · ")
      : t("rkAimNone");
    return `<div class="rk-aim sc-gain-edge-${esc(g)}${mine.length || any.length ? "" : " rk-aim-off"}"><span class="rk-aim-name">${esc(scList("gains", g))}</span>
        <span>${esc(line)}</span><span class="muted">${esc([...mine, ...any].map((x) => x.p.id).join(", ") || elsewhere.map((x) => x.p.id).join(", "))}</span></div>`;
  }).join("");
  const card = ({ p, scs, latest, gains }) => `<article class="rk-group">
      <div class="rk-group-id"><b>${esc(p.id)}</b><span class="muted">${esc(p["confidence_" + S.lang] || p.confidence_uk)}</span>
        <span>${gains.map((g) => `<span class="sc-gain sc-gain-${esc(g)}">${esc(scList("gains", g))}</span>`).join(" ")}</span></div>
      <ul class="rk-group-sc">${scs.map((s) => `<li><a href="${scHref({ id: s.id })}">${esc(s.id)}</a> ${esc(s["title_" + S.lang])}<br><span class="hint">${esc(t("rkSeenAgainst"))} ${esc(s["seen_" + S.lang])}</span></li>`).join("")}</ul>
      <div class="rk-group-src">${esc(t("rkLatest"))}<br><a href="${esc(latest.url)}" target="_blank" rel="noopener">${esc(latest.ref.split(" (")[0])}</a>${latest.ref.split(" (")[0].includes(scYear(latest)) ? "" : `, ${esc(latest.date)}`}</div></article>`;
  const section = (key, list) => list.length ? `<h3>${esc(t("rkGroups_" + key))}</h3>${key === "any" ? `<p class="hint">${esc(t("rkGroupsAnyHint"))}</p>` : ""}${list.map(card).join("")}` : "";
  box.innerHTML = `${rkStatus()}
      <h2>${esc(t("rkAimsH"))}</h2><div class="rk-aims">${aims}</div>
      <h2>${esc(t("rkGroupsH"))}</h2>
      ${prof && !groups.sector.length ? `<p class="hint">${esc(t("rkNoneInSector"))}</p>` : ""}
      ${section("sector", groups.sector)}${section("any", groups.any)}
      ${groups.other.length ? `<details class="rk-other"><summary>${esc(fmt(t("rkGroups_other"), groups.other.length))}</summary>${groups.other.map(card).join("")}</details>` : ""}
      <p class="hint">${esc(fmt(t("rkBuiltFrom"), uniq(scData.scenarios.flatMap((s) => s.sources.map((x) => x.ref))).length))} <a href="#/subscribe">${esc(t("rkNextSub"))}</a></p>`;
}
const RK_FILTERS = ["all", "on", "off", "gap"];
let rkFilter = "all";
const rkOpen = new Set(["sector", "any"]); // groups open, kept across redraws; the other sectors start folded
// 3. The register: the scenarios to take into a risk assessment, in the layout of the SoA on step 6. The columns of the
// download follow CISO Assistant's risk assessment, cut down to what public sources can fill
function rkScenarios(box) {
  if (scWait(box)) return;
  const prof = scProfileSet(), soa = rkSoaSet();
  scRegPicked();
  const iso = D.controlById["iso27001-2022"] || {};
  const all = scData.scenarios;
  const isOn = (s) => SC.reg.ids.includes(s.id);
  const gaps = (s) => (soa ? rkIso(s).filter((c) => !soa.has(c)) : []);
  const count = () => fmt(t("levelPicked"), SC.reg.ids.length, all.length);
  const rec = all.filter((s) => scWhere(s, prof) !== "other").map((s) => s.id);
  box.innerHTML = `${rkStatus()}${soa ? "" : `<p class="hint">${esc(t("rkSoaCsf"))}</p>`}
      <div class="rk-rec" id="rk-rec"></div>
      <section class="craft-card level-pane level-org" aria-labelledby="rk-title">
        <h3 class="level-title" id="rk-title"><span class="level-tag">${esc(t("rkRegTag"))}</span><span class="level-name">${esc(t("rkRegName"))}</span><span class="level-count" id="rk-count">${esc(count())}</span></h3>
        <div class="soa-legend">${soa ? `<span><span class="ctl-id rk-in">A.8.5</span> ${esc(t("rkCtlIn"))}</span><span><span class="ctl-id rk-out">A.8.5</span> ${esc(t("rkCtlOut"))}</span>` : ""}
          <span class="soa-bulk"><button type="button" class="link-btn" id="rk-all">${esc(t("soaPickAll"))}</button><button type="button" class="link-btn" id="rk-none">${esc(t("rkClear"))}</button></span></div>
        <div class="soa-tools"><span class="soa-filter" role="group" aria-label="${esc(t("soaShow"))}"><span class="muted">${esc(t("soaShow"))}:</span>${RK_FILTERS.filter((f) => f !== "gap" || soa).map((f) =>
        `<button type="button" class="rv-pill" data-rf="${f}" aria-pressed="${rkFilter === f}">${esc(t("rkF_" + f))} <span class="soa-fn" data-rn="${f}"></span></button>`).join("")}</span>
          <span class="soa-fold"><button type="button" class="link-btn" id="rk-open">${esc(t("soaOpenAll"))}</button><button type="button" class="link-btn" id="rk-close">${esc(t("soaCloseAll"))}</button></span></div>
        <div class="soa-list ctl-list" id="rk-list"></div>
        <p class="hint">${esc(t("rkToStart"))} ${esc(t("rkLeftOut"))}</p></section>`;
  // the recommended scenarios: those seen against the reader's industry or against any organisation, one click away
  const recBox = () => {
    const missing = rec.filter((id) => !SC.reg.ids.includes(id)).length;
    box.querySelector("#rk-rec").innerHTML = !rec.length ? "" : missing
      ? `<p>${esc(fmt(t("rkRecText"), rec.length))}</p><button type="button" class="btn btn-primary" id="rk-rec-go">${esc(fmt(t("rkRecBtn"), missing))}</button>`
      : `<p>${esc(fmt(t("rkRecDone"), rec.length))}</p>`;
    const go = box.querySelector("#rk-rec-go");
    if (go) go.onclick = () => { SC.reg.ids = all.map((s) => s.id).filter((id) => SC.reg.ids.includes(id) || rec.includes(id)); saveSC(); draw(); };
  };
  if (soa === null && rkFilter === "gap") rkFilter = "all";
  const inFilter = (s) => rkFilter === "all" || (rkFilter === "on" ? isOn(s) : rkFilter === "off" ? !isOn(s) : gaps(s).length > 0);
  const ctlId = (c) => `<span class="ctl-id${soa ? (soa.has(c) ? " rk-in" : " rk-out") : ""}" title="${esc(`${c}${iso[c] ? " " + L(iso[c], "name") : ""}${soa ? " · " + t(soa.has(c) ? "rkCtlIn" : "rkCtlOut") : ""}`)}">${esc(c)}</span>`;
  const row = (s) => {
    const miss = gaps(s).length;
    const mark = miss ? `<span class="badge rk-gap">${esc(fmt(t("rkGapN"), miss))}</span>` : ""; // only the gaps are marked
    return `<div class="soa-row${isOn(s) ? "" : " soa-off"}"><div class="soa-sel"><input type="checkbox" data-reg="${esc(s.id)}"${isOn(s) ? " checked" : ""} aria-label="${esc(fmt(t("rkApplies"), s.id))}"></div>
        <details class="soa-detail"><summary class="ctl-head"><span class="ctl-id">R-${esc(s.id)}</span><span class="ctl-name">${esc(s["title_" + S.lang])}</span>
          <span class="ctl-acts">${esc(scData.lists.actors[s.actor]["label_" + S.lang])} · ${esc(fmt(t("rkAfter"), scList("gains", s.gain).toLowerCase()))}</span><span class="soa-mark">${mark}</span><span class="chev" aria-hidden="true"></span></summary>
          <div class="ctl-body rk-body"><p>${esc(scBrief(s))}</p><p class="hint">${scSourceLine(s)}</p>
            <p class="craft-answer-label">${esc(t("rkColControls"))}</p>
            <ul class="rk-ctl">${s.objectives.map((o) => `<li>${o.iso.map(ctlId).join(" ")} ${esc(o[S.lang])}</li>`).join("")}</ul>
            <p><a href="#/scenarios?lang=${S.lang}&id=${esc(s.id)}">${esc(t("rkOpen"))}</a></p></div></details></div>`;
  };
  const groupSum = (xs) => fmt(t("levelPicked"), xs.filter(isOn).length, xs.length);
  const draw = () => {
    const html = SC_WHERE.map((w) => {
      const xs = all.filter((s) => scWhere(s, prof) === w);
      const shown = xs.filter(inFilter);
      if (!shown.length) return "";
      const open = rkFilter !== "all" || rkOpen.has(w);
      return `<details class="soa-group" data-g="${w}"${open ? " open" : ""}><summary class="ctl-group"><span>${esc(t("rkGrp_" + w))}</span>
          <span class="soa-group-sum" data-gs="${w}">${esc(groupSum(xs))}</span></summary>${shown.map(row).join("")}</details>`;
    }).join("");
    box.querySelector("#rk-list").innerHTML = html || `<p class="empty">${esc(t("soaFilterNone"))}</p>`;
    box.querySelectorAll("[data-rf]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.rf === rkFilter)));
    sums();
  };
  const sums = () => {
    RK_FILTERS.forEach((f) => {
      const el = box.querySelector(`[data-rn="${f}"]`);
      if (el) el.textContent = all.filter((s) => (f === "all" ? true : f === "on" ? isOn(s) : f === "off" ? !isOn(s) : gaps(s).length > 0)).length;
    });
    box.querySelectorAll("[data-gs]").forEach((el) => { el.textContent = groupSum(all.filter((s) => scWhere(s, prof) === el.dataset.gs)); });
    box.querySelector("#rk-count").textContent = count();
    recBox();
  };
  box.querySelector("#rk-list").addEventListener("toggle", (e) => {
    const d = e.target;
    if (!d.matches || !d.matches("details.soa-group") || rkFilter !== "all") return;
    if (d.open) rkOpen.add(d.dataset.g); else rkOpen.delete(d.dataset.g);
  }, true);
  box.querySelector("#rk-list").addEventListener("change", (e) => {
    const c = e.target.closest("input[data-reg]");
    if (!c) return;
    const ids = new Set(SC.reg.ids);
    if (c.checked) ids.add(c.dataset.reg); else ids.delete(c.dataset.reg);
    SC.reg.ids = all.map((s) => s.id).filter((id) => ids.has(id));
    saveSC();
    c.closest(".soa-row").classList.toggle("soa-off", !c.checked);
    sums();
  });
  box.querySelectorAll("[data-rf]").forEach((b) => { b.onclick = () => { rkFilter = b.dataset.rf; draw(); }; });
  const bulk = (on) => { SC.reg.ids = on ? all.map((s) => s.id) : []; saveSC(); draw(); };
  box.querySelector("#rk-all").onclick = () => bulk(true);
  box.querySelector("#rk-none").onclick = () => bulk(false);
  const fold = (on) => { box.querySelectorAll("details.soa-group").forEach((d) => { d.open = on; }); if (rkFilter === "all") SC_WHERE.forEach((w) => (on ? rkOpen.add(w) : rkOpen.delete(w))); };
  box.querySelector("#rk-open").onclick = () => fold(true);
  box.querySelector("#rk-close").onclick = () => fold(false);
  draw();
}
function scRegRows(ids) {
  return scData.scenarios.filter((s) => ids.has(s.id));
}
const scDescription = (s) => `${scBrief(s)} ${scData.lists.actors[s.actor]["label_" + S.lang]}, ${fmt(t("rkAfter"), scList("gains", s.gain).toLowerCase())}. ${t("rkSeenAgainst")} ${s["seen_" + S.lang]}. ${s.sources.map((x) => `${x.ref.split(" (")[0]}${x.ref.split(" (")[0].includes(scYear(x)) ? "" : `, ${scYear(x)}`}: ${x.url}`).join("; ")}`;
// The register as a sheet of the SoA workbook (step «Where to start»): the column «not in your SoA» only when the SoA is in
// ISO/IEC 27001, as the scenarios are; the blank columns are the reader's assessment
export function rkSheet(soa) {
  const keys = ["rxId", "rxName", "rxDesc", "rxThreat", "rxGain", "rxSeen", "rxSource", "rxLink", "rxControls", ...(soa ? ["rxNotInSoa"] : []), "rxAssets", "rxExisting", "rxProb", "rxSev", "rxLevel", "rxAppetite", "rxTreat", "rxOwner"];
  const rows = scRegRows(new Set(SC.reg.ids)).map((s) => [`R-${s.id}`, s["title_" + S.lang], scBrief(s), scData.lists.actors[s.actor]["label_" + S.lang],
    scList("gains", s.gain), s["seen_" + S.lang], s.sources.map((x) => x.ref.split(" (")[0]).join("; "), s.sources[0].url,
    s.objectives.map((o) => `${o.iso.join(", ")} ${o[S.lang]}`).join("\n"), ...(soa ? [rkIso(s).filter((c) => !soa.has(c)).join(", ")] : []), "", "", "", "", "", "", "", ""]);
  return { name: t("xSheetRisks"), header: keys.map((k) => t(k)), rows, links: [7], widths: [8, 36, 50, 26, 12, 24, 24, 30, 60, ...(soa ? [18] : []), 24, 24, 12, 12, 12, 14, 14, 16], freeze: [2, 1] };
}
// One zip for CISO Assistant with the risks: the libraries of the mappings (as always), then the scenario library (load it
// first: the import links threats, it does not create them) and the risk assessment of the selected scenarios
export async function rkCaZip(btn) {
  btn.disabled = true;
  try {
    const date = new Date().toISOString().slice(0, 10);
    const sel = scRegRows(new Set(SC.reg.ids));
    const header = ["ref_id", "name", "description", "inherent_impact", "inherent_proba", "existing_controls", "current_impact", "current_proba",
      "additional_controls", "residual_impact", "residual_proba", "treatment", "assets", "threats", "justification"];
    const rows = sel.map((s) => [`R-${s.id}`, s["title_" + S.lang], scDescription(s), "", "", "", "", "", "", "", "", "open", "", s.id, ""]);
    const ra = await downloadWorkbook("", [{ name: "risk_assessment", header, rows, widths: [8, 40, 80, 12, 12, 24, 12, 12, 24, 12, 12, 12, 24, 10, 24], freeze: [0, 1] }], { noAbout: true, bytes: true });
    const get = async (url) => { const r = await fetch(url, { cache: "no-cache" }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return new Uint8Array(await r.arrayBuffer()); };
    const [lib, libs] = await Promise.all([get("data/ciso-assistant/risk-scenarios.yaml"), get("data/ciso-assistant-libraries.zip")]);
    const z = XLSX.CFB.utils.cfb_new();
    XLSX.CFB.utils.cfb_add(z, "ciso-assistant-libraries.zip", libs);
    XLSX.CFB.utils.cfb_add(z, "1-library-risk-scenarios.yaml", lib);
    XLSX.CFB.utils.cfb_add(z, "2-risk-assessment.xlsx", ra);
    XLSX.CFB.utils.cfb_add(z, "README.txt", new TextEncoder().encode(`${t("rkZipLibs")}\n\n${t("rkZipReadme").replace(/\\n/g, "\n")}\n`));
    try { XLSX.CFB.utils.cfb_del(z, "\u0001Sh33tJ5"); } catch (e) { /* not there */ }
    const out = XLSX.CFB.write(z, { fileType: "zip", type: "array" });
    download(`ciso-assistant_soa-and-risks_${date}.zip`, new Blob([new Uint8Array(out)], { type: "application/zip" }));
  } catch (e) { alertBox(fmt(t("rkZipErr"), e.message)); }
  finally { btn.disabled = false; }
}
