// The Statement of Applicability: its rows and the downloads.
import { driversBody, gapRows, gapsHtml } from "./controls.js";
import { D, GLYPH, ICON_LOCK, L, S, esc, fmt, stamp, t, uniq } from "./core.js";
import { downloadCsv, downloadWorkbook } from "./files.js";
import { craftHref, subHref } from "./links.js";
import {
  MANDATORY, WITH_REC, actsInline, appliesText, confBadgeOf, confOf, confText, controlName, covLabel, decisionsOf,
  driversFor, expandedSectors, fwLabel, fwRow, groundsBadge, groundsLabel, groundsOf, idsOfList, issuerOf, listedActs,
  policyNames, policyText, profilesOf, relWords, reviewMark, sParam, shortRef, sourceRef, sourceTitle, topGroup,
  typeLabel, withS,
} from "./model.js";
import { CR, CRAFT_STEPS, lawCount, markDirty } from "./profile.js";
import { render } from "./render.js";
import { dataStatus } from "./reviews.js";
import { rkCaZip, rkSheet } from "./risks.js";
import { SC, loadScenarios, rkIso, scData, scRegKey, scRegPicked } from "./scenarios.js";
import { drawSideSystem, guessBaseline, sysActRef, sysBaseDecIds, sysBaseText, systemRows } from "./system.js";

// 6. The SoA (or the CSF target profile) for the organisation, and the NIST SP 800-53 target profile for its
// information systems when the information processed calls for it. Two clearly labelled levels, one tab each.
// Every control has a selector on the left: required ones (by law or by ISO/IEC 27001 clauses 4-10) are locked in;
// controls from accepted recommended acts start selected; the rest start unselected.
export function craftRows() {
  if (!D.controls[S.fw]) S.fw = "iso27001-2022";
  const exp = expandedSectors();
  const required = withS(MANDATORY, () => driversFor(S.fw, exp, true));
  const all = withS(WITH_REC, () => driversFor(S.fw, exp, true));
  const leaf = D.controls[S.fw].filter((c) => ["subcategory", "requirement", "control"].includes(c.level));
  return leaf.map((c) => {
    const req = (required[c.id] || []).slice().sort((a, b) => a.provision_id.localeCompare(b.provision_id));
    const fromRec = (all[c.id] || []).filter((m) => !req.includes(m) && CR.recActs.has(D.provById[m.provision_id].source_id));
    // ISO/IEC 27001 clauses 4-10 are required by the standard itself, whatever the law says
    const kind = req.length ? "required" : fromRec.length ? "recommended" : c.level === "requirement" ? "standard" : "optional";
    return { c, ds: req.concat(fromRec), kind };
  });
}
const isLocked = (r) => r.kind === "required" || r.kind === "standard";
export const isPicked = (r) => isLocked(r) || (r.kind === "recommended" ? !CR.unpicked.has(r.c.id) : CR.picked.has(r.c.id));
function setPicked(r, on) {
  markDirty();
  if (r.kind === "recommended") { if (on) CR.unpicked.delete(r.c.id); else CR.unpicked.add(r.c.id); }
  else if (r.kind === "optional") { if (on) CR.picked.add(r.c.id); else CR.picked.delete(r.c.id); }
}
const needsSystems = () => D.country.system_baselines.first.some(([id]) => S.sectors.includes(id));
// a CI profile without a criticality category holds the measures of both category groups of Order 75 (step 2, step 6, README)
export const noCategory = () => { const e = expandedSectors() || new Set(); return e.has(D.country.critical.operator) && !D.country.critical.categories.some((id) => e.has(id)); };
export const SYS_STATE = { drafts: true, sb: true, sp: true, sl: true, sprofile: "none" };
let craftTab = "org";
export const SOA_FILTERS = ["all", "required", "recommended", "off", "risks"];
// The controls the reader's risk register names (step 3 of the risks wizard), control → scenario ids. The scenarios name
// ISO/IEC 27001 controls, so only an ISO SoA gets them; null until the scenarios have loaded.
let soaRisk = null;
// risk scenarios the reader chose for this profile (step «Your scenarios»): they go into the download as a sheet
const rkChosen = () => !!scData && !!SC.reg && SC.reg.key === scRegKey() && SC.reg.ids.length > 0;
function soaRiskMap() {
  if (!scData || S.fw !== "iso27001-2022" || !S.sectors.length) return null;
  const ids = scRegPicked(), m = new Map();
  scData.scenarios.filter((x) => ids.has(x.id)).forEach((x) => rkIso(x).forEach((c) => { if (!m.has(c)) m.set(c, []); m.get(c).push(x.id); }));
  return m;
}
const soaOpen = new Set(); // groups the reader opened, kept across redraws of step 6
export function craftSoa(box) {
  const rows = craftRows();
  soaRisk = soaRiskMap();
  if (!scData) loadScenarios().then(() => { if (scData && S.view === "craft" && CRAFT_STEPS[S.step - 1] === "soa") render(); }).catch(() => {});
  if (CR.soaFilter === "risks" && !soaRisk) CR.soaFilter = "all";
  const fw = fwRow(S.fw);
  const sys = needsSystems();
  if (sys) guessBaseline();
  const sysCount = sys ? withS({ ...SYS_STATE, q: "" }, () => systemRows(true).length) : 0;
  const base = profilesOf("baseline").find((p) => p.id === S.baseline);
  const ai = rows.flatMap((r) => r.ds).filter((m) => m.review_status === "ai_draft").length;
  // ISO/IEC 27001 clauses 4-10 are not Annex A controls: they get their own block and are not counted as SoA rows
  const clauses = rows.filter((r) => r.c.level === "requirement");
  const soaRows = rows.filter((r) => r.c.level !== "requirement");
  const picked = soaRows.filter(isPicked).length;
  const byLaw = rows.filter((r) => r.kind === "required").length;
  const otherFw = S.fw === "csf-2.0" ? "iso27001-2022" : "csf-2.0";
  const otherN = byLaw ? 0 : lawCount(otherFw);
  const level = (key, name, sub, count) => `<span class="level-tag">${esc(t(key))}</span><span class="level-name">${esc(name)}</span><span class="level-sub">${esc(sub)}</span>${count !== undefined ? `<span class="level-count">${esc(count)}</span>` : ""}`;
  const orgName = fwLabel(fw), orgDoc = t(S.fw === "csf-2.0" ? "levelProfile" : "levelSoa");
  const sysName = "NIST SP 800-53 Rev. 5", sysDoc = base ? L(base, "label") : t("levelSysDoc");
  if (!sys) craftTab = "org";
  box.innerHTML = `<div class="craft-card craft-strip"><div id="strip-profile"></div>
        ${sys ? `<p class="hint">${esc(t("levelLeadBoth"))}</p>` : ""}
        ${ai || rows.some((r) => r.ds.some((m) => groundsOf(m))) ? dataStatus(rows.flatMap((r) => r.ds)) : ""}
        ${scData && S.fw === "iso27001-2022" && !(soaRisk && soaRisk.size) ? `<p class="data-status">${esc(t("soaRiskNone"))} · <a href="${craftHref("scenarios")}">${esc(t("soaRiskPick"))}</a></p>` : ""}
        ${noCategory() ? `<p class="craft-notice">${esc(t("craftNoCategory"))}</p>` : ""}
        ${byLaw ? "" : `<p class="craft-notice">${esc(fmt(t("soaNoLaw"), fwLabel(fw)))}${otherN ? ` <button type="button" class="link-btn" id="soa-switch">${esc(fmt(t("soaSwitch"), fwLabel(fwRow(otherFw)), otherN))}</button>` : ""}</p>`}
        <p class="craft-links"><a href="${craftHref(4)}">${esc(t("craftChangeFw"))}</a><a href="#/checklist?doc=ir-plan&s=${sParam()}">${esc(t("ckFromSoa"))}</a><a href="#soa-xlsx" class="skip-dl" id="skip-dl">${esc(t("craftSkipDl"))}</a></p></div>
      ${sys ? `<div class="level-tabs" role="tablist" aria-label="${esc(t("cs_soa"))}">
          <button type="button" role="tab" id="tab-org" aria-controls="pane-org" aria-selected="${String(craftTab === "org")}" class="level-tab level-org">${level("levelOrg", orgName, orgDoc, fmt(t("levelPicked"), picked, soaRows.length))}</button>
          <button type="button" role="tab" id="tab-sys" aria-controls="pane-sys" aria-selected="${String(craftTab === "sys")}" class="level-tab level-sys">${level("levelSys", sysName, sysDoc, fmt(t("toolSysSum"), sysCount))}</button></div>` : ""}
      <section class="craft-card level-pane level-org" id="pane-org" role="${sys ? "tabpanel" : "region"}" aria-labelledby="${sys ? "tab-org" : "org-title"}"${craftTab === "org" ? "" : " hidden"}>
        ${sys ? "" : `<h3 class="level-title" id="org-title">${level("levelOrg", orgName, orgDoc, fmt(t("levelPicked"), picked, soaRows.length))}</h3>`}
        <div class="soa-legend"><span>${ICON_LOCK} ${esc(t("soaLocked"))}</span><span class="badge">${esc(t("soaRecommended"))}</span>
          <span class="soa-bulk"><button type="button" class="link-btn" id="pick-all">${esc(t("soaPickAll"))}</button><button type="button" class="link-btn" id="pick-none">${esc(t("soaPickNone"))}</button></span></div>
        <div class="soa-tools"><span class="soa-filter" role="group" aria-label="${esc(t("soaShow"))}"><span class="muted">${esc(t("soaShow"))}:</span>${SOA_FILTERS.filter((f) => f !== "risks" || (soaRisk && soaRisk.size)).map((f) =>
        `<button type="button" class="rv-pill" data-sf="${f}" aria-pressed="${CR.soaFilter === f}">${esc(t("soaF_" + f))} <span class="soa-fn" data-fn="${f}"></span></button>`).join("")}</span>
          <span class="soa-fold"><button type="button" class="link-btn" id="soa-open">${esc(t("soaOpenAll"))}</button><button type="button" class="link-btn" id="soa-close">${esc(t("soaCloseAll"))}</button></span></div>
        ${soaRisk && soaRisk.size ? `<div class="soa-risk" id="soa-risk-line"></div>` : ""}
        ${clauses.length ? `<details class="soa-clauses"><summary>${esc(fmt(t("soaClauses"), clauses.length))}</summary><p class="hint">${esc(t("soaClausesHint"))}</p><div class="soa-list ctl-list" id="soa-clauses"></div></details>
        <h3 class="soa-annex">${esc(t("soaAnnex"))}</h3>` : ""}
        <div class="soa-list ctl-list" id="soa-list"></div>
        ${gapsHtml(withS(MANDATORY, () => gapRows()), fw)}</section>
      ${sys ? `<section class="craft-card level-pane level-sys" id="pane-sys" role="tabpanel" aria-labelledby="tab-sys"${craftTab === "sys" ? "" : " hidden"}>
        <p class="hint">${esc(t("craftSysHint"))}</p><div id="craft-sys"></div></section>` : ""}
      <div class="soa-bar" role="region" aria-label="${esc(t("craftDownload"))}">
        <div class="soa-after" id="soa-after" role="status" hidden><p>${esc(t("soaAfterText"))}</p><a class="btn btn-primary" href="${subHref()}">${esc(t("navSubscribe"))}</a></div>
        <span class="soa-bar-count"><span class="level-count" id="bar-count">${esc(craftTab === "sys" ? fmt(t("toolSysSum"), sysCount) : fmt(t("levelPicked"), picked, soaRows.length))}</span></span>
        <button type="button" class="btn btn-primary" id="soa-xlsx">${esc(t(rkChosen() ? "craftDownloadBoth" : S.fw === "csf-2.0" ? "craftDownloadCsf" : "craftDownload"))}</button><button type="button" class="btn" id="soa-csv" title="${esc(t("csvPartial"))}">CSV</button>
        ${rkChosen() ? `<button type="button" class="btn" id="soa-ca" title="${esc(t("caHintRisks"))}">${esc(t("caBtnShort"))}</button>` : `<a class="btn" href="data/ciso-assistant-libraries.zip" download title="${esc(t("caHint"))}">${esc(t("caBtnShort"))}</a>`}</div>`;
  const list = box.querySelector("#pane-org");
  // the controls fold into their groups (A.5…A.8, or the CSF functions) with what is picked in each; a filter shows
  // only what the law requires, what is recommended, or what the reader left out, with those groups open
  const byRisk = (r) => !!soaRisk && soaRisk.has(r.c.id);
  const inFilter = (r) => CR.soaFilter === "all" || (CR.soaFilter === "required" ? r.kind === "required"
    : CR.soaFilter === "recommended" ? r.kind === "recommended" : CR.soaFilter === "off" ? !isPicked(r) : CR.soaFilter === "risks" ? byRisk(r) : true);
  // what the chosen risk scenarios ask of this SoA: the controls they name, how many are not picked, and one click to add
  // them (nothing is added unasked while the library of scenarios is small)
  const riskLine = () => {
    const el = box.querySelector("#soa-risk-line");
    if (!el) return;
    const xs = soaRows.filter(byRisk), off = xs.filter((r) => !isPicked(r));
    el.innerHTML = `<p>${esc(off.length ? fmt(t("soaRiskLine"), xs.length, off.length) : fmt(t("soaRiskLineAll"), xs.length))}</p>
        ${off.length ? `<button type="button" class="btn" id="soa-risk-add">${esc(fmt(t("soaRiskAdd"), off.length))}</button>` : ""}
        <button type="button" class="link-btn" id="soa-risk-show">${esc(t("soaRiskShow"))}</button>`;
    el.querySelector("#soa-risk-show").onclick = () => { CR.soaFilter = "risks"; drawList(); box.querySelector("#soa-list").scrollIntoView({ block: "start" }); };
    const add = el.querySelector("#soa-risk-add");
    if (add) add.onclick = () => { off.forEach((r) => setPicked(r, true)); drawList(); sumOrg(); };
  };
  const groupSum = (xs) => fmt(t("soaGroupSum"), xs.filter(isPicked).length, xs.length, xs.filter((r) => r.kind === "required").length);
  const listHtml = (xs, fold) => {
    const groups = [];
    xs.filter(inFilter).forEach((r) => {
      const g = topGroup(r.c);
      const key = g ? g.id : "";
      if (!groups.length || groups[groups.length - 1].key !== key) groups.push({ key, g, rows: [] });
      groups[groups.length - 1].rows.push(r);
    });
    if (!fold) return groups.map(({ g, rows: rs }) => (g ? `<h4 class="ctl-group">${esc(g.id)} ${esc(L(g, "name"))}</h4>` : "") + rs.map(soaRow).join("")).join("");
    if (!groups.length) return `<p class="empty">${esc(t("soaFilterNone"))}</p>`;
    return groups.map(({ key, g, rows: rs }) => {
      const all = xs.filter((r) => (topGroup(r.c) || {}).id === key || (!key && !topGroup(r.c)));
      const open = CR.soaFilter !== "all" || soaOpen.has(key);
      return `<details class="soa-group" data-g="${esc(key)}"${open ? " open" : ""}><summary class="ctl-group"><span>${g ? `${esc(g.id)} ${esc(L(g, "name"))}` : ""}</span>
          <span class="soa-group-sum" data-gs="${esc(key)}">${esc(groupSum(all))}</span></summary>${rs.map(soaRow).join("")}</details>`;
    }).join("");
  };
  const filterCounts = () => SOA_FILTERS.forEach((f) => {
    const n = f === "all" ? soaRows.length : soaRows.filter((r) => (f === "required" ? r.kind === "required" : f === "recommended" ? r.kind === "recommended" : f === "risks" ? byRisk(r) : !isPicked(r))).length;
    const el = box.querySelector(`[data-fn="${f}"]`);
    if (el) el.textContent = n;
  });
  const drawList = () => {
    box.querySelector("#soa-list").innerHTML = listHtml(soaRows, true);
    const cl = box.querySelector("#soa-clauses");
    if (cl) cl.innerHTML = listHtml(clauses, false);
    box.querySelectorAll("[data-sf]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sf === CR.soaFilter)));
    filterCounts();
    riskLine();
  };
  box.querySelector("#soa-list").addEventListener("toggle", (e) => {
    const d = e.target;
    if (!d.matches || !d.matches("details.soa-group") || CR.soaFilter !== "all") return;
    if (d.open) soaOpen.add(d.dataset.g); else soaOpen.delete(d.dataset.g);
  }, true);
  box.querySelectorAll("[data-sf]").forEach((b) => { b.onclick = () => { CR.soaFilter = b.dataset.sf; drawList(); }; });
  const fold = (on) => { box.querySelectorAll("details.soa-group").forEach((d) => { d.open = on; }); if (CR.soaFilter === "all") soaRows.forEach((r) => { const g = topGroup(r.c); if (on) soaOpen.add(g ? g.id : ""); else soaOpen.delete(g ? g.id : ""); }); };
  box.querySelector("#soa-open").onclick = () => fold(true);
  box.querySelector("#soa-close").onclick = () => fold(false);
  drawList();
  box.querySelector(".soa-bar").addEventListener("click", (e) => {
    if (!e.target.closest("#soa-xlsx, #soa-csv, #soa-ca, a[download]")) return;
    const after = box.querySelector("#soa-after");
    after.hidden = false;
  });
  const caRisk = box.querySelector("#soa-ca");
  if (caRisk) caRisk.onclick = () => rkCaZip(caRisk);
  const sw = box.querySelector("#soa-switch");
  if (sw) sw.onclick = () => { S.fw = otherFw; CR.fwChosen = true; markDirty(); render(); };
  const sumOrg = () => {
    box.querySelectorAll("[data-gs]").forEach((el) => { el.textContent = groupSum(soaRows.filter((r) => ((topGroup(r.c) || {}).id || "") === el.dataset.gs)); });
    filterCounts();
    riskLine();
    const n = fmt(t("levelPicked"), soaRows.filter(isPicked).length, soaRows.length);
    box.querySelectorAll(".level-org .level-count").forEach((x) => { x.textContent = n; });
    if (craftTab === "org") box.querySelector("#bar-count").textContent = n;
  };
  list.addEventListener("toggle", (e) => {
    const d = e.target;
    if (!d.matches || !d.matches("details.soa-detail") || !d.open || d.dataset.drawn) return;
    d.dataset.drawn = "1";
    const r = rows.find((x) => x.c.id === d.dataset.ctl);
    if (r) d.querySelector(".ctl-body").innerHTML = driversBody(r.c.id, r.ds);
  }, true);
  list.addEventListener("change", (e) => {
    const c = e.target.closest("input[data-pick]");
    if (!c) return;
    const r = rows.find((x) => x.c.id === c.dataset.pick);
    if (r) { setPicked(r, c.checked); c.closest(".soa-row").classList.toggle("soa-off", !c.checked); sumOrg(); }
  });
  const bulk = (on) => { rows.filter((r) => !isLocked(r)).forEach((r) => setPicked(r, on)); drawList(); sumOrg(); };
  box.querySelector("#pick-all").onclick = () => bulk(true);
  box.querySelector("#pick-none").onclick = () => bulk(false);
  if (sys) {
    const sysBox = box.querySelector("#craft-sys");
    const show = (tab) => {
      craftTab = tab;
      ["org", "sys"].forEach((k) => {
        box.querySelector(`#tab-${k}`).setAttribute("aria-selected", String(k === tab));
        box.querySelector(`#pane-${k}`).hidden = k !== tab;
      });
      if (tab === "sys" && !sysBox.innerHTML) drawSideSystem(sysBox);
      box.querySelector("#bar-count").textContent = tab === "sys" ? fmt(t("toolSysSum"), sysCount) : fmt(t("levelPicked"), soaRows.filter(isPicked).length, soaRows.length);
    };
    box.querySelector("#tab-org").onclick = () => show("org");
    box.querySelector("#tab-sys").onclick = () => show("sys");
    box.querySelector(".level-tabs").addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const next = craftTab === "org" ? "sys" : "org";
      show(next); box.querySelector(`#tab-${next}`).focus();
    });
    if (craftTab === "sys") drawSideSystem(sysBox);
  }
  box.querySelector("#skip-dl").onclick = (e) => { e.preventDefault(); box.querySelector("#soa-xlsx").focus(); };
  box.querySelector("#soa-xlsx").onclick = () => exportCraft("xlsx");
  box.querySelector("#soa-csv").onclick = () => exportCraft("csv");
}
function soaRow(r) {
  const on = isPicked(r);
  const sel = isLocked(r)
    ? `<span class="soa-req" title="${esc(t(r.kind === "standard" ? "soaStandard" : "soaRequired"))}">${ICON_LOCK}<span class="sr-only">${esc(t(r.kind === "standard" ? "soaStandard" : "soaRequired"))}</span></span>`
    : `<input type="checkbox" data-pick="${esc(r.c.id)}"${on ? " checked" : ""} aria-label="${esc(fmt(t("soaPickLabel"), r.c.id))}">`;
  const acts = uniq(r.ds.map((m) => D.provById[m.provision_id].source_id));
  const note = r.kind === "standard" ? `<span class="ctl-acts soa-std">${esc(t("soaStandard"))}</span>`
    : actsInline(acts);
  const risk = soaRisk && soaRisk.get(r.c.id);
  const mark = (r.kind === "recommended" ? `<span class="badge">${esc(t("soaRecommended"))}</span>` : "")
    + (risk ? `<span class="badge rk-risk" title="${esc(fmt(t("soaRiskTitle"), risk.join(", ")))}">${esc(t("soaRiskBadge"))}</span>` : "")
    + uniq(r.ds.map(groundsOf).filter(Boolean)).map(groundsBadge).join("")
    // every act behind the control is of low confidence: the lock rests on them alone
    + (r.ds.length && acts.every((id) => confOf(D.sourceById[id])) ? confBadgeOf(acts.some((id) => confOf(D.sourceById[id]) === "low") ? "low" : "potential") : "");
  const head = `<span class="ctl-id">${esc(r.c.id)}</span><span class="ctl-name">${esc(controlName(S.fw, r.c))}</span>${note}<span class="soa-mark">${mark}</span>`;
  const main = r.ds.length
    ? `<details class="soa-detail" data-ctl="${esc(r.c.id)}"><summary class="ctl-head">${head}<span class="chev" aria-hidden="true"></span></summary><div class="ctl-body"></div></details>`
    : `<div class="ctl-head soa-flat">${head}<span></span></div>`;
  return `<div class="soa-row soa-${r.kind}${on ? "" : " soa-off"}"><div class="soa-sel">${sel}</div>${main}</div>`;
}
// The download. README first (what each sheet is, the columns, the symbols, the profile and the data version),
// then the SoA or target profile, ISO clauses 4-10, the provisions no control covers, the acts, the bodies that set
// the rules and, when needed, NIST SP 800-53. Blank columns are for the organisation's own work; its own controls
// and requirements go in as new rows.
// controls whose legal parameters name the incident report recipients and deadlines
// Every decision a download rests on or names: the decisions of the mapping rows it holds (drivers and «Без відповідника»
// rows), the proposed ones of the system baseline, and every register id cited in the text of any cell (act conditions,
// legal parameters, caveats) or in the statement of a decision already on the list. Tokens that are not register ids
// (RS.CO-02, AC-2) are dropped by the lookup
const DEC_TOKEN = /(?<![A-Za-z0-9-])[A-Z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)+/g;
const citedDecs = (text) => (typeof text === "string" && text.match(DEC_TOKEN) || []).filter((id) => D.decById[id]);
function fileDecisions(ds, sheets, sysBase) {
  const texts = [
    ...ds.flatMap((m) => { const p = D.provById[m.provision_id]; return [L(m, "parameter"), p.notes, L(D.sourceById[p.source_id], "act_condition")]; }),
    ...sheets.flatMap((sh) => sh.rows.flat()),
  ];
  const ids = new Set([...ds.flatMap(decisionsOf), ...texts.flatMap(citedDecs), ...(sysBase ? sysBaseDecIds(sysBase) : [])]);
  for (let todo = [...ids]; todo.length;) {
    todo = ["statement_uk", "statement_en"].flatMap((f) => todo.flatMap((id) => citedDecs(D.decById[id][f]))).filter((id) => !ids.has(id));
    todo.forEach((id) => ids.add(id));
  }
  return [...ids].sort();
}
function exportCraft(kind) {
  const rows = craftRows();
  const fwName = fwLabel(fwRow(S.fw));
  const yes = S.lang === "uk" ? "так" : "Y", no = S.lang === "uk" ? "ні" : "N";
  const reqBy = { required: t("xByLaw"), standard: "ISO/IEC 27001", recommended: t("xByRec"), optional: t("xByNone") };
  const why = { required: t("xWhyLaw"), standard: t("xWhyStandard"), recommended: t("xWhyRec"), optional: t("xWhyOwnDecision") };
  const drivers = (ds) => ds.map((m) => { const p = D.provById[m.provision_id]; return `${sourceRef(D.sourceById[p.source_id])}, ${L(p, "ref")} [${GLYPH[m.relationship]} ${covLabel(m.coverage)}${reviewMark(m)}${confText(D.sourceById[p.source_id]) ? `; ${confText(D.sourceById[p.source_id])}` : ""}]`; }).join("\n");
  const params = (ds) => ds.filter((m) => L(m, "parameter")).map((m) => `${L(m, "parameter")} (${sourceRef(D.sourceById[D.provById[m.provision_id].source_id])}, ${L(D.provById[m.provision_id], "ref")})`).join("\n");
  // As on the site under each driver: whom the provision is limited to, the decisions it rests on (proposed ones
  // marked) and the author's caveat, one line per driver that has any; then each act's condition for the whole act, once per act
  const decMark = (m) => decisionsOf(m).map((id) => id + (D.decById[id].status === "proposed" ? ` (${t("decProposed")})` : "")).join(", ");
  const scope = (ds) => ds.map((m) => {
    const p = D.provById[m.provision_id];
    const parts = [p.applies_to ? `${t("appliesOnly")}: ${appliesText(p.applies_to)}` : "", decMark(m) ? `${t("xDecRef")}: ${decMark(m)}` : "", p.notes ? `${t("driverCaveat")}: ${p.notes}` : ""].filter(Boolean);
    return parts.length ? `${sourceRef(D.sourceById[p.source_id])}, ${L(p, "ref")}: ${parts.join("; ")}` : "";
  }).filter(Boolean).join("\n");
  const conds = (ds) => uniq(ds.map((m) => D.provById[m.provision_id].source_id)).map((id) => D.sourceById[id])
    .filter((x) => L(x, "act_condition")).map((x) => `${sourceRef(x)}: ${L(x, "act_condition")}`).join("\n");
  const ctlRow = (r) => {
    const on = isPicked(r);
    const cov = r.ds.length ? (r.ds.some((m) => m.coverage === "full") ? t("fullNote") : t("partialNote")) : "";
    const pol = [...new Set(r.ds.flatMap((m) => policyNames(idsOfList(m.policies))))].join("\n");
    return [r.c.id, controlName(S.fw, r.c), reqBy[r.kind], drivers(r.ds), cov, params(r.ds), scope(r.ds), conds(r.ds), on ? yes : no, on ? why[r.kind] : "", "", "", pol, "", "", ""];
  };
  const ctlHeader = [t("xControlId"), t("xControl"), t("xReqBy"), t("xDrivers"), t("xCoverage"), t("xParam"), t("xDriverScope"), t("xConditions"),
    t("xApplicable"), t("xReason"), t("xOrgValue"), t("xPolicy"), t("xPolicySuggested"), t("xOwner"), t("xStatus"), t("xEvidence")];
  const ctlWidths = [10, 50, 16, 55, 12, 35, 50, 50, 12, 30, 30, 30, 40, 20, 20, 30];
  const soaRows = rows.filter((r) => r.c.level !== "requirement"), clauses = rows.filter((r) => r.c.level === "requirement");
  const soaName = S.fw === "csf-2.0" ? t("xSheetProfile") : "SoA";
  const fileBase = `${S.fw === "csf-2.0" ? "target-profile" : "soa"}_${stamp()}`;
  if (kind === "csv") { downloadCsv(`${fileBase}.csv`, ctlHeader, soaRows.map(ctlRow)); return; }
  const sheets = [];
  sheets.push({ name: soaName, header: ctlHeader, rows: soaRows.map(ctlRow), widths: ctlWidths, freeze: [1, 1] });
  if (clauses.length) sheets.push({ name: t("xSheetClauses"), header: ctlHeader, rows: clauses.map(ctlRow), widths: ctlWidths, freeze: [1, 1] });
  // provisions of the acts that bind you that no control of the framework covers
  const gaps = withS(MANDATORY, () => gapRows());
  sheets.push({ name: t("xSheetGaps"), header: [t("srcColRef"), t("xProvision"), t("xRequires"), t("colParam"), t("xDriverScope"), t("xConditions"), t("xPolicySuggested"), t("xPolicy"), t("xOwner"), t("xStatus"), t("xEvidence")],
    rows: gaps.map((m) => { const p = D.provById[m.provision_id]; return [sourceRef(D.sourceById[p.source_id]), L(p, "ref"), L(p, "summary"), L(m, "parameter"), scope([m]), conds([m]), policyText(m), "", "", "", ""]; }),
    widths: [36, 20, 60, 50, 50, 50, 40, 30, 20, 20, 30], freeze: [2, 1] });
  // the documents the rows point to («Куди внести»), each with its CIS template link and the controls that use it
  const docUse = new Map();
  const useDoc = (id, ref) => { if (!D.polById[id]) return; if (!docUse.has(id)) docUse.set(id, new Set()); docUse.get(id).add(ref); };
  soaRows.concat(clauses).forEach((r) => {
    r.ds.forEach((m) => idsOfList(m.policies).forEach((id) => useDoc(id, r.c.id)));
    if (S.fw === "csf-2.0") (D.cisBySub[r.c.id] || []).forEach((id) => useDoc(id, r.c.id));
  });
  gaps.forEach((m) => { const p = D.provById[m.provision_id]; idsOfList(m.policies).forEach((id) => useDoc(id, `${shortRef(D.sourceById[p.source_id], true)}, ${L(p, "ref")}`)); });
  const docRows = [...docUse].sort((x, y) => y[1].size - x[1].size).map(([id, refs]) => {
    const r = D.polById[id];
    return [L(r, "name"), r.origin === "cis-2024" ? t("xDocCis") : t("xDocUa"), r.url || (r.origin === "cis-2024" ? t("xNoTemplate") : ""), refs.size, [...refs].join("\n"), "", "", ""];
  });
  if (docRows.length) sheets.push({ name: t("xSheetDocs"), header: [t("xDocument"), t("xDocOrigin"), t("xTemplate"), t("xDocUses"), t("xDocUsedBy"), t("xPolicy"), t("xOwner"), t("xStatus")],
    rows: docRows, widths: [50, 30, 60, 10, 40, 30, 20, 20], freeze: [1, 1], links: [2] });
  // the acts, with room for an owner and the reader's own requirements
  const actRow = (x, st) => [st, sourceRef(x), sourceTitle(x), typeLabel(x.type), L(x, "description"), L(x, "act_condition"), D.mappedProvs[x.id] ? D.mappedProvs[x.id].size : 0, x.url || "", "", "", ""];
  const mandatory = withS(MANDATORY, () => listedActs("core"));
  const acts = mandatory.map((x) => actRow(x, t("xActRequired")))
    .concat(withS(WITH_REC, () => listedActs("core")).filter((x) => CR.recActs.has(x.id)).map((x) => actRow(x, t("xActAccepted"))))
    .concat(withS(WITH_REC, () => listedActs("reference")).filter((x) => CR.euActs.has(x.id) && !mandatory.some((m) => m.id === x.id)).map((x) => actRow(x, t("xActFollowed"))))
    .concat([1, 2, 3].map(() => [t("xActOwn"), "", "", "", "", "", "", "", "", "", ""]));
  sheets.push({ name: t("xSheetActs"), header: [t("xActWhy"), t("srcColRef"), t("xTitle"), t("xType"), t("xDescription"), t("actCondition"), t("xReqCount"), t("xUrl"), t("xOwner"), t("xReviewed"), t("xNotes")],
    rows: acts, widths: [22, 40, 60, 20, 60, 70, 12, 40, 20, 14, 30], freeze: [2, 1] });
  // the bodies whose acts bind you, with room for their role, contacts and reporting deadlines
  const byIssuer = new Map();
  mandatory.forEach((x) => { const who = issuerOf(x); if (!byIssuer.has(who)) byIssuer.set(who, []); byIssuer.get(who).push(x); });
  const ki = (expandedSectors() || new Set()).has(D.country.critical.operator);
  // the bodies the reader reports incidents to (CSIRT, CERT-UA, НКЦК, СБУ) mostly issue none of its acts: point to the
  // legal parameters of the incident controls the law requires, where they and the deadlines are named
  const incCtls = rows.filter((r) => r.kind === "required" && D.country.incident_controls.includes(r.c.id) && r.ds.some((m) => L(m, "parameter"))).map((r) => r.c.id);
  sheets.push({ name: t("xSheetRegulators"), header: [t("xBody"), t("xActsCount"), t("xActsList"), t("xRoleYou"), t("xContact"), t("xChannel"), t("xDeadline"), t("xOwner")],
    rows: [...byIssuer].sort((a, b) => b[1].length - a[1].length).map(([who, xs]) => [who, xs.length, xs.map((x) => sourceRef(x)).join("\n"), "", "", "", "", ""])
      // a CI operator's sectoral body for CI protection: its requirements by category are not in the register
      .concat(ki ? [[t("xSectoralBody"), "", t("xSectoralBodyActs"), "", "", "", "", ""]] : [])
      .concat(incCtls.length ? [[t("xIncidentTo"), "", fmt(t("xIncidentToActs"), incCtls.join(", "), t("xParam"), soaName), "", "", "", "", ""]] : []),
    widths: [36, 10, 50, 30, 30, 24, 24, 20], freeze: [1, 1] });
  // NIST SP 800-53 for the reader's systems; built before «Рішення» so its cells are scanned too, placed after it
  let sysBase = null, sysSheet = null, sysNote = "";
  if (needsSystems()) {
    guessBaseline();
    sysBase = profilesOf("baseline").find((p) => p.id === S.baseline) || null;
    const sys = withS({ ...SYS_STATE, q: "" }, () => systemRows(true));
    sysNote = sysBase ? `${L(sysBase, "label")}. ${sysBaseText(sysBase)}` : "";
    sysSheet = { name: "NIST SP 800-53", header: [t("sysColId"), t("x53Name"), t("x53NameUk"), t("sysColBaseline"), t("sysColParams"), t("sysColPlan"), t("sysColLaw"), t("sys53Acts"), t("xApplicable"), t("xOrgValue"), t("xPolicy"), t("xStatus"), t("xEvidence")],
      rows: sys.map((c) => [c.id, c.name_en, c.name_uk_machine, c._base ? yes : "", c._base ? c[`${S.baseline}_params_uk`] || "" : "", c._plan.join(", "), c._law.join(", "), c._acts.map(sysActRef).join("; "), c._base ? yes : "", "", "", "", ""]),
      widths: [12, 40, 40, 12, 40, 30, 30, 40, 12, 24, 24, 16, 24], freeze: [1, 1] };
  }
  // the interpretations the file rests on, each once, so a lawyer can check them in one place
  const decIds = fileDecisions([...rows.flatMap((r) => r.ds), ...gaps], sheets.concat(sysSheet || []), sysBase);
  if (decIds.length) sheets.push({ name: t("xSheetDecisions"), header: [t("xDecId"), t("colGrounds"), t("xDecStatus"), t("xDecDate"), t("xDecText")],
    rows: decIds.map((id) => { const d = D.decById[id]; return [id, groundsLabel(d.kind), d.status === "proposed" ? t("decProposed") : d.status ? t("decDecided") : "", d.date, L(d, "statement")]; }),
    widths: [14, 20, 22, 12, 100], freeze: [1, 1] });
  if (sysSheet) sheets.push(sysSheet);
  if (rkChosen()) sheets.push(rkSheet(S.fw === "iso27001-2022" ? new Set(rows.filter(isPicked).map((r) => r.c.id)) : null));
  // README: the profile, the data version, the sheets, the columns and the symbols
  const ai = rows.flatMap((r) => r.ds).filter((m) => m.review_status === "ai_draft").length;
  const prof = S.sectors.map((id) => L(D.sectorById[id], "label")).filter(Boolean).join("; ");
  const readme = [
    [t("xRmTitle"), ""],
    [t("xRmProfile"), prof || t("orgTypeGeneral")],
    [t("xRmFramework"), fwName],
    [t("xRmData"), D.meta ? fmt(t("dataVersion"), D.meta.version, D.meta.date) : ""],
    [t("xRmMade"), new Date().toISOString().slice(0, 10)],
    [t("xRmLink"), location.href],
    [t("xRmAi"), ai ? t("aiFileNote") : ""],
    [t("colGrounds"), rows.flatMap((r) => r.ds).some((m) => groundsOf(m)) ? t("groundsFileNote") : ""],
    ["", ""],
    [t("xRmSheets"), ""],
    ...sheets.map((sh) => [sh.name, t(sh.name === soaName ? (S.fw === "csf-2.0" ? "xRmSheetProfile" : "xRmSheetSoa") : sh.name === "NIST SP 800-53" ? "xRmSheet53" : ({ [t("xSheetClauses")]: "xRmSheetClauses", [t("xSheetGaps")]: "xRmSheetGaps", [t("xSheetDocs")]: "xRmSheetDocs", [t("xSheetActs")]: "xRmSheetActs", [t("xSheetRegulators")]: "xRmSheetRegulators", [t("xSheetDecisions")]: "xRmSheetDecisions", [t("xSheetRisks")]: "xRmSheetRisks" }[sh.name])) + (sh.name === "NIST SP 800-53" && sysNote ? ` (${sysNote})` : "")]),
    ["", ""],
    [t("xRmColumns"), ""],
    [t("xReqBy"), t("xRmReqBy")],
    [t("xApplicable"), t("xRmApplicable")],
    [t("xCoverage"), t("xRmCoverage")],
    [t("xParam"), t("xRmParam")],
    [t("xDriverScope"), t("xRmDriverScope")],
    [t("xConditions"), t("xRmConditions")],
    [`${t("xSheetActs")}: ${t("actCondition")}`, t("xRmActCondition")],
    [`${t("xSheetActs")}: ${t("xReqCount")}`, t("xRmReqCount")],
    // the NIST SP 800-53 sheet: the acts that reach a system control through NIST CSF are organisation-level acts
    ...(needsSystems() ? [[`NIST SP 800-53: ${t("sys53Acts")}`, t("sysActsOrgNote")]] : []),
    // a CI profile without a category holds the measures of both category groups of Order 75
    ...(noCategory() ? [[t("appliesOnly"), t("xRmNoCategory")]] : []),
    [`${t("xOwner")}, ${t("xStatus")}, ${t("xEvidence")}`, t("xRmBlank")],
    ["", ""],
    [t("xRmSymbols"), ""],
    ...["equal", "subset_of", "superset_of", "intersects_with"].map((r) => [GLYPH[r], relWords(r)]),
  ];
  sheets.unshift({ name: "README", header: [t("xRmItem"), t("xRmWhat")], rows: readme, widths: [34, 110], freeze: [0, 1], noFilter: true });
  downloadWorkbook(`${fileBase}.xlsx`, sheets, { noAbout: true });
  CR.dirty = false; // the choices are in the file now
}
