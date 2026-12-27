// The controls page, and the acts behind one control.
import { D, GLYPH, L, S, SYSTEM_FW, app, esc, fmt, isFallback, t, uniq } from "./core.js";
import { ensureTexts } from "./data.js";
import { bindPanel, parentNoteHtml, sectorChips, toggle } from "./filters.js";
import { methodAnchor } from "./guide.js";
import { actHref, copyBtn, mappingHref, reportLink, scHref } from "./links.js";
import { bindMore, moreHtml, winBatch, winReveal, winSig, winTake } from "./lists.js";
import {
  actsInline, addrLine, amendedBy, basisOf, confBadge, controlName, covLabel, decisionsHtml, decisionsOf, driversFor,
  expandedSectors, fwLabel, fwRow, glyph, groundsBadge, groundsLabel, groundsOf, idsOfList, isDraft, policyLinks,
  policyText, provisionVisible, rawRef, relWords, reviewLabel, sParam, shortRef, sourceApplies, sourceRef,
  sourceTitle, topGroup, whyLine, withS,
} from "./model.js";
import { render } from "./render.js";
import { dataStatus, statusBadge } from "./reviews.js";
import { writeHash } from "./route.js";
import { scData } from "./scenarios.js";
import { renderSystem } from "./system.js";

// ------------------------------------------------------------------ controls
// One view for both levels: the ISMS frameworks (organisation) and SP 800-53 (information system).
export function fwPicker() {
  const radio = (f) => `<label class="radio"><input type="radio" name="fw" value="${esc(f.id)}" ${S.fw === f.id ? "checked" : ""}><span>${esc(fwLabel(f))}</span></label>`;
  const group = (tier, label) => `<p class="fw-group">${esc(label)}</p>${D.frameworks.filter((f) => f.tier === tier).map(radio).join("")}`;
  return `<fieldset><legend>${esc(t("framework"))}</legend>${group("organisation", t("fwGroupIsms"))}${group("system", t("fwGroupSystem"))}</fieldset>`;
}
// The controls page: the reader's profile on top, then the toolbar, then one row per control that opens in place.
const OPEN = new Set(); // rows the reader has opened: "c:<control id>" or "a:<act id>"; kept while the page is used
let drawerOpen = false; // the profile's filters, shown under the profile bar
const ctlExp = () => (S.all ? null : expandedSectors());
export function renderControls() {
  if (S.fw === SYSTEM_FW) return renderSystem();
  if (!D.controls[S.fw]) S.fw = "iso27001-2022";
  app.innerHTML = `<div class="ctl-page">${profileBar(true)}
      <div id="ctl-head"></div>${ctlToolbar()}
      <section class="ctl-results" id="ctl-list" aria-live="polite"></section></div>`;
  bindProfile(app);
  const fwSel = app.querySelector("#fw-select");
  fwSel.addEventListener("change", () => { S.fw = fwSel.value; render(); });
  app.querySelectorAll("[data-scope-set]").forEach((b) => b.addEventListener("click", () => { S.all = b.dataset.scopeSet === "all"; render(); }));
  app.querySelectorAll("[data-by]").forEach((b) => b.addEventListener("click", () => { S.by = b.dataset.by; render(); }));
  drawControls();
}

// The reader's profile: the chosen organisation types as chips, with every filter behind "Edit"
function profileBar(withOptions) {
  const chips = S.sectors.filter((id) => D.sectorById[id]).map((id) => {
    const label = L(D.sectorById[id], "label");
    return `<span class="pchip">${esc(label)}<button type="button" class="pchip-x" data-drop="${esc(id)}" aria-label="${esc(fmt(t("profileRemove"), label))}" title="${esc(fmt(t("profileRemove"), label))}">×</button></span>`;
  }).join("");
  const opts = withOptions ? `<fieldset><legend>${esc(t("options"))}</legend>${toggle("only", t("optOnlyMapped"))}${toggle("rec", t("optRecommended"))}${toggle("drafts", t("optDrafts"))}</fieldset>` : "";
  return `<div class="profile-bar"><div class="profile-row">
        ${chips || `<span class="muted">${esc(t("noOrgType"))}</span>`}
        <button type="button" class="link-btn" id="p-edit" aria-expanded="false" aria-controls="p-drawer">${esc(t("profileEdit"))}</button>
        <span class="profile-gap"></span>
        <button type="button" class="btn btn-line" id="p-copy">${esc(t("copyLink"))}</button></div>
      ${parentNoteHtml()}
      <div class="profile-drawer" id="p-drawer" hidden>${sectorChips(false)}${opts}</div></div>`;
}
function bindProfile(root) {
  const edit = root.querySelector("#p-edit"), drawer = root.querySelector("#p-drawer");
  const show = (on) => { drawerOpen = on; drawer.hidden = !on; edit.setAttribute("aria-expanded", String(on)); };
  show(drawerOpen);
  edit.addEventListener("click", () => show(!drawerOpen));
  root.querySelectorAll("[data-drop]").forEach((b) => b.addEventListener("click", () => { S.sectors = S.sectors.filter((x) => x !== b.dataset.drop); render(); }));
  const copy = root.querySelector("#p-copy");
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(location.href); copy.textContent = t("copied"); } catch (e) { window.prompt(t("copyLink"), location.href); }
    setTimeout(() => { copy.textContent = t("copyLink"); }, 1800);
  });
  bindPanel(root, (soft) => (soft ? (writeHash(), drawControls()) : render()));
  if (!D.texts) ensureTexts().then(fillTexts).catch(() => {});
}
function ctlToolbar() {
  const opt = (f) => `<option value="${esc(f.id)}"${S.fw === f.id ? " selected" : ""}>${esc(fwLabel(f))}</option>`;
  const seg = (attr, label, items, cur) => `<div class="seg" role="group" aria-label="${esc(label)}">${items.map(([v, l]) => `<button type="button" data-${attr}="${esc(v)}" aria-pressed="${String(cur === v)}">${esc(l)}</button>`).join("")}</div>`;
  return `<div class="ctl-tools">
      <label class="ctl-fw"><span class="sr-only">${esc(t("framework"))}</span><select id="fw-select">${D.frameworks.map(opt).join("")}</select></label>
      ${S.sectors.length ? seg("scope-set", t("scopeLabel"), [["mine", t("scopeMine")], ["all", t("scopeAll")]], S.all ? "all" : "mine") : ""}
      ${seg("by", t("modeLabel"), [["control", t("byControl")], ["act", t("byAct")]], S.by)}
      <label class="search ctl-search"><svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 13l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        <input id="q" type="search" value="${esc(S.q)}" placeholder="${esc(t("ctlSearchPh"))}" aria-label="${esc(t("search"))}" autocomplete="off"></label>
    </div>`;
}
function controlRows() {
  const exp = ctlExp();
  const drivers = driversFor(S.fw, exp, S.drafts);
  const all = D.controls[S.fw];
  const leaf = all.filter((c) => ["subcategory", "requirement", "control"].includes(c.level));
  const q = S.q.trim().toLowerCase();
  const rows = [];
  leaf.forEach((c) => {
    const ds = (drivers[c.id] || []).slice().sort((a, b) => a.provision_id.localeCompare(b.provision_id));
    if (S.only && !ds.length) return;
    if (q) {
      const hay = [c.id, controlName(S.fw, c), L(c, "name"), ...ds.map((m) => { const p = D.provById[m.provision_id]; const s = D.sourceById[p.source_id]; return `${sourceRef(s)} ${rawRef(s)} ${L(p, "ref")} ${L(p, "summary")} ${sourceTitle(s)}`; })].join(" ").toLowerCase();
      if (!hay.includes(q)) return;
    }
    rows.push({ c, ds });
  });
  return { rows, leafCount: leaf.length, drivers, exp };
}
// The texts of provisions come after the page: what is already open is drawn again once they are here
export const textWait = () => (D.texts ? "" : `<p class="prov-text muted">${esc(t("loading"))}</p>`);
function fillTexts() {
  const list = document.getElementById("ctl-list");
  if (!list) return;
  if (S.q.trim()) { drawControls(); return; } // the search looks into the texts too
  const at = document.activeElement, focus = at && at.dataset ? at.dataset.row : "";
  list.querySelectorAll(".ctl-row.open [data-row]").forEach((b) => { if (rowRender[b.dataset.row]) b.closest(".ctl-row").outerHTML = rowRender[b.dataset.row](); });
  const again = focus && list.querySelector(`[data-row="${CSS.escape(focus)}"]`);
  if (again) again.focus({ preventScroll: true });
  const gaps = document.getElementById("gaps");
  if (gaps) { const open = gaps.open; gaps.outerHTML = gapsHtml(gapRows(), fwRow(S.fw)); document.getElementById("gaps").open = open; }
}
const rowRender = {}; // row key -> function that draws the row again (after it is opened or closed)
export function drawControls() {
  const head = document.getElementById("ctl-head"), list = document.getElementById("ctl-list");
  if (!head || !list) return;
  const { rows, leafCount, drivers } = controlRows();
  const fw = fwRow(S.fw);
  const withDrivers = Object.keys(drivers).length;
  // with recommendation documents on, say how many of these controls have mandatory provisions behind them
  const withLaw = S.rec ? withS({ rec: false }, () => Object.keys(driversFor(S.fw, ctlExp(), S.drafts)).length) : withDrivers;
  const provSet = new Set(), srcSet = new Set();
  Object.values(drivers).flat().forEach((m) => { provSet.add(m.provision_id); srcSet.add(D.provById[m.provision_id].source_id); });
  const gaps = gapRows();
  const shown = rows.flatMap((r) => r.ds).concat(gaps);
  const unreviewed = shown.filter((m) => m.review_status !== "reviewed").length;

  head.innerHTML = `<div class="ctl-title"><div>
        ${S.view === "guide" ? "" : `<h1>${esc(t("navControls"))}</h1>`}
        <p class="ctl-summary">${esc(fmt(t(withLaw < withDrivers ? "ctlSummaryRec" : "ctlSummary"), withDrivers, leafCount, provSet.size, srcSet.size, withLaw))}</p>${unreviewed || shown.some((m) => groundsOf(m)) ? dataStatus(shown) : ""}</div>
      <p class="ctl-build"><a class="btn btn-primary" href="craft#step=${S.sectors.length ? "isms" : "who"}${S.sectors.length ? `&s=${sParam()}` : ""}&fw=${encodeURIComponent(S.fw)}&fwc=1">${esc(t(S.fw === "csf-2.0" ? "ctlBuildProfile" : "ctlBuildSoa"))} →</a></p></div>`;

  Object.keys(rowRender).forEach((k) => delete rowRender[k]);
  let body = "", jump = [];
  // the list in batches (by control or by act); a link to a control or a group past the batch widens it
  const winKey = "controls-" + S.by;
  const sig = winSig(S.fw, S.sectors, S.q.trim(), S.only, S.rec, S.drafts, S.all);
  const grpId = (g) => "grp-" + g.id.replace(/[^A-Za-z0-9]/g, "_");
  const grpStart = {};
  if (S.by === "control") rows.forEach(({ c }, i) => { const g = topGroup(c); if (g && !(grpId(g) in grpStart)) grpStart[grpId(g)] = i; });
  // a group: its first control and a batch after it
  const anchorIdx = (id) => (/^ctl-/.test(id || "") ? rows.findIndex((r) => `ctl-${r.c.id}` === id) : id in grpStart ? grpStart[id] + winBatch() - 1 : -1);
  let total = rows.length, shownN = 0;
  if (S.by === "act") {
    const acts = actRowsHtml(rows);
    total = acts.length;
    shownN = winTake(winKey, sig, total);
    body = acts.slice(0, shownN).join("");
  } else {
    shownN = winTake(winKey, sig, total, S.anchor ? anchorIdx(S.anchor) : -1);
    let lastGroup = null;
    rows.forEach(({ c, ds }, i) => {
      const g = topGroup(c);
      const key = "c:" + c.id;
      rowRender[key] = () => controlRow(c, ds); // every row, so «Розгорнути всі» opens the rows past the batch too
      if (g && g !== lastGroup) {
        lastGroup = g;
        jump.push([grpId(g), g.id]);
        const hTag = S.view === "guide" ? "h3" : "h2"; // inside a guide chapter the chapter's own h2s stay the contents
        if (i < shownN) body += `<${hTag} class="ctl-group" id="${esc(grpId(g))}">${esc(g.id)} ${esc(L(g, "name"))}</${hTag}>`;
      }
      if (i < shownN) body += controlRow(c, ds);
    });
  }
  if (gaps.length) jump.push(["gaps", t("gapsJump")]);
  const keys = Object.keys(rowRender);
  const anyOpen = keys.some((k) => OPEN.has(k));
  const rels = uniq(shown.map((m) => m.relationship)).filter((r) => GLYPH[r]);
  list.innerHTML = `
      <div class="ctl-bar">
        ${S.by === "control" && jump.length > 1 ? `<nav class="jump" aria-label="${esc(t("jumpTo"))}">${jump.map(([id, label]) => `<a href="#${esc(id)}" data-jump-to="${esc(id)}">${esc(label)}</a>`).join("")}</nav>` : "<span></span>"}
        <div class="ctl-bar-btns">
          ${S.by === "control" && rows.length ? `<button type="button" class="btn btn-line" id="t-chains" aria-pressed="${String(S.chains)}">${esc(t(S.chains ? "chainsHide" : "chainsShow"))}</button>` : ""}
          ${keys.length ? `<button type="button" class="btn btn-line" id="t-all">${esc(t(anyOpen ? "collapseAll" : "expandAll"))}</button>` : ""}
        </div></div>
      ${rows.length ? `<div class="ctl-list">${body}</div>${moreHtml(winKey, shownN, total)}` : `<p class="empty">${esc(t("noControls"))}</p>${otherFwHint()}`}
      ${gapsHtml(gaps, fw)}
      <p class="ctl-legend">${rels.map((r) => `${glyph(r)} ${esc(relWords(r))}`).join(" · ")}${S.chains && S.by === "control" ? ` · <span class="chain-arrow">↳</span> ${esc(t("rel_based_on"))}` : ""} · <a href="method#${methodAnchor("mapping")}">${esc(t("legendMore"))}</a><br>${esc(L(fw, "text_note"))}</p>`;

  bindMore(list, winKey, drawControls, ".ctl-list > .ctl-row");
  const sw = list.querySelector("#switch-fw");
  if (sw) sw.onclick = () => { S.fw = sw.dataset.fw; render(); };
  const ch = list.querySelector("#t-chains");
  if (ch) ch.onclick = () => { S.chains = !S.chains; writeHash(); drawControls(); };
  const tall = list.querySelector("#t-all");
  if (tall) tall.onclick = () => {
    if (keys.some((k) => OPEN.has(k))) keys.forEach((k) => OPEN.delete(k)); else keys.forEach((k) => OPEN.add(k));
    drawControls();
  };
  list.onclick = (e) => {
    const rowHead = e.target.closest("[data-row]");
    if (rowHead) {
      const k = rowHead.dataset.row;
      if (OPEN.has(k)) OPEN.delete(k); else OPEN.add(k);
      const el = rowHead.closest(".ctl-row");
      if (el && rowRender[k]) {
        el.outerHTML = rowRender[k]();
        const again = list.querySelector(`[data-row="${CSS.escape(k)}"]`);
        if (again) again.focus();
      }
      const btn = list.querySelector("#t-all");
      if (btn) btn.textContent = t(keys.some((x) => OPEN.has(x)) ? "collapseAll" : "expandAll");
      return;
    }
    const go = e.target.closest("[data-goto]");
    if (go) {
      e.preventDefault();
      S.by = "control"; OPEN.add("c:" + go.dataset.goto); S.anchor = "ctl-" + go.dataset.goto;
      render();
      return;
    }
    const j = e.target.closest("[data-jump-to]");
    if (j) {
      e.preventDefault();
      let target = document.getElementById(j.dataset.jumpTo);
      if (!target && j.dataset.jumpTo in grpStart) {
        // a group past the batch shown: widen the window to its first controls
        winReveal(winKey, anchorIdx(j.dataset.jumpTo));
        drawControls();
        target = document.getElementById(j.dataset.jumpTo);
      }
      if (target) { if (target.tagName === "DETAILS") target.open = true; target.scrollIntoView({ behavior: "smooth", block: "start" }); }
    }
  };
  if (S.anchor) {
    const id = S.anchor; S.anchor = "";
    setTimeout(() => { const x = document.getElementById(id); if (x) { if (x.tagName === "DETAILS") x.open = true; x.scrollIntoView({ block: "start" }); } }, 0);
  }
}

// provisions checked against the whole framework with no counterpart (empty control_id)
export function gapRows() {
  const exp = ctlExp();
  const q = S.q.trim().toLowerCase();
  return D.mappings.filter((m) => {
    if (m.framework_id !== S.fw || m.control_id || m.relationship !== "no_relationship") return false;
    if (!S.drafts && isDraft(m)) return false;
    const p = D.provById[m.provision_id];
    if (!p || p.provision_type === "definitional" || !provisionVisible(p, exp)) return false;
    if (!S.rec && D.sourceById[p.source_id].binding !== "mandatory") return false;
    if (q && ![sourceRef(D.sourceById[p.source_id]), L(p, "ref"), L(p, "summary"), policyText(m)].join(" ").toLowerCase().includes(q)) return false;
    return true;
  }).sort((a, b) => a.provision_id.localeCompare(b.provision_id, undefined, { numeric: true }));
}
export function gapsHtml(gaps, fw) {
  if (!gaps.length) return "";
  const items = gaps.map((m) => {
    const p = D.provById[m.provision_id]; const src = D.sourceById[p.source_id];
    const badge = statusBadge(m);
    return `<li><span class="driver-ref">${esc(sourceRef(src))}, ${esc(L(p, "ref"))}</span> ${badge}
        ${textWait() || `<p${isFallback(p, "summary") ? ' lang="uk"' : ""}>${esc(L(p, "summary"))}</p>`}${L(m, "parameter") ? `<p><b>${esc(t("colParam"))}:</b> <span${isFallback(m, "parameter") ? ' lang="uk"' : ""}>${esc(L(m, "parameter"))}</span></p>` : ""}${policyText(m) ? `<p class="muted"><b>${esc(t("driverPolicy"))}:</b> ${policyLinks(idsOfList(m.policies))}</p>` : ""}
        <p class="prov-links">${src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(t("openText"))} ↗</a>` : ""}${copyBtn(p)}${reportLink(m, "")}</p></li>`;
  }).join("");
  return `<details class="gaps" id="gaps"><summary><h2>${esc(fmt(t("gapsTitle"), fwLabel(fw), gaps.length))}</h2></summary>
      <p class="hint">${esc(t("gapsIntro"))}</p><ul class="gap-list">${items}</ul></details>`;
}
function otherFwHint() {
  const other = D.orgFrameworks.find((f) => f.id !== S.fw);
  if (!other) return "";
  const n = Object.keys(driversFor(other.id, ctlExp(), S.drafts)).length;
  return n ? `<p><button type="button" class="btn" id="switch-fw" data-fw="${esc(other.id)}">${esc(fmt(t("switchFw"), fwLabel(other), n))}</button></p>` : "";
}

// One control: id, name, the acts behind it and their fit. Opening it shows the provisions, grouped by act.
function controlRow(c, ds) {
  const key = "c:" + c.id;
  const open = ds.length && OPEN.has(key);
  const acts = uniq(ds.map((m) => D.provById[m.provision_id].source_id));
  const fits = uniq(ds.map((m) => m.relationship)).filter((r) => GLYPH[r]);
  return `<div class="ctl-row${open ? " open" : ""}" id="ctl-${esc(c.id)}">
      <button type="button" class="ctl-head" data-row="${esc(key)}" aria-expanded="${String(!!open)}"${ds.length ? "" : " disabled"}>
        <span class="ctl-id">${esc(c.id)}</span>
        <span class="ctl-name">${esc(controlName(S.fw, c))}</span>
        ${ds.length ? actsInline(acts) : `<span class="ctl-acts">${esc(t("noDrivers"))}</span>`}
        <span class="ctl-fit">${fits.map((r) => glyph(r)).join("")}</span>
        <span class="chev" aria-hidden="true"></span></button>
      ${open ? `<div class="ctl-body">${driversBody(c.id, ds)}</div>` : ""}</div>`;
}
function actHead(src, extra) {
  const am = amendedBy(src.id);
  return `<p class="act-head"><a class="act-name" href="${actHref(src)}">${esc(sourceRef(src))}</a>${extra || ""}${am.length ? ` <span class="act-amended">${esc(t("relIn_amends"))} ${esc(am.map((x) => shortRef(x, true)).join("; "))}</span>` : ""}</p>`;
}
export function driversBody(ctlId, ds) {
  const cis = S.fw === "csf-2.0" && D.cisBySub[ctlId]
    ? `<p class="muted cis-base"><b>${esc(t("cisBase"))}:</b> ${policyLinks(D.cisBySub[ctlId])}</p>` : "";
  return cis + driversActs(ctlId, ds) + scenariosFor(ctlId);
}
// threat scenarios whose control objectives point to this ISO/IEC 27001 control (work in progress; loaded at start)
function scenariosFor(ctlId) {
  if (S.fw !== "iso27001-2022" || !scData) return "";
  const hits = scData.scenarios.flatMap((s) => s.objectives.filter((o) => o.iso.includes(ctlId)).map((o) => ({ s, o })));
  if (!hits.length) return "";
  return `<div class="act-block ctl-scen"><p class="ctl-scen-head"><b>${esc(fmt(t("ctlScenH"), uniq(hits.map((h) => h.s.id)).length))}</b> <span class="badge sc-wip-badge">${esc(t("scWip"))}</span></p>
      <ul>${hits.map(({ s, o }) => `<li><a href="${scHref({ id: s.id })}">${esc(s.id)}</a> ${esc(s["title_" + S.lang])}<br><span class="hint">${esc(o.id)}: ${esc(o[S.lang])}</span></li>`).join("")}</ul></div>`;
}
function driversActs(ctlId, ds) {
  const bySrc = new Map();
  ds.forEach((m) => { const sid = D.provById[m.provision_id].source_id; if (!bySrc.has(sid)) bySrc.set(sid, []); bySrc.get(sid).push(m); });
  const block = (sid, ms, extra) => `<div class="act-block">${actHead(D.sourceById[sid], extra)}${ms.map((m) => provLine(m, ctlId)).join("")}</div>`;
  if (!S.chains) return [...bySrc].map(([sid, ms]) => block(sid, ms)).join("");
  // Full chains: each act goes under the law it shares with most other acts of this control (ties: a law in the
  // reader's profile); its other bases are named beside it. Laws outside the profile are marked.
  const exp = ctlExp();
  const inProfile = (id) => !exp || sourceApplies(D.sourceById[id], exp);
  const freq = {};
  bySrc.forEach((_, sid) => basisOf(sid).forEach((pid) => { freq[pid] = (freq[pid] || 0) + 1; }));
  const score = (pid) => freq[pid] * 10 + (inProfile(pid) ? 1 : 0);
  const groups = new Map();
  bySrc.forEach((ms, sid) => {
    const ps = basisOf(sid);
    const home = ps.slice().sort((a, b) => score(b) - score(a))[0] || "";
    if (!groups.has(home)) groups.set(home, []);
    groups.get(home).push([sid, ms, ps.filter((x) => x !== home)]);
  });
  const order = [...groups.keys()].sort((a, b) => (a === "" ? 1 : 0) - (b === "" ? 1 : 0) || (inProfile(b) ? 1 : 0) - (inProfile(a) ? 1 : 0));
  return order.map((pid) => {
    const kids = groups.get(pid).map(([sid, ms, also]) => block(sid, ms, also.length ? ` <span class="act-also">${esc(t("alsoUnder"))} ${esc(also.map((x) => shortRef(D.sourceById[x])).join(", "))}</span>` : "")).join("");
    if (!pid) return `<div class="law-group"><p class="law-head muted">${esc(t("noBasis"))}</p><div class="law-kids">${kids}</div></div>`;
    const law = D.sourceById[pid];
    const own = inProfile(pid);
    return `<div class="law-group${own ? "" : " law-pale"}"><p class="law-head"><b>${esc(sourceRef(law))}</b> <span class="muted">· ${esc(sourceTitle(law))}</span>${own ? "" : ` <span class="badge">${esc(t("notOnList"))}</span>`}</p><div class="law-kids">${kids}</div></div>`;
  }).join("");
}

// One provision: fit, reference and links on a line; its text (marked when it is the Ukrainian original), the
// author's note, and the rest of the mapping's details behind "More"
function provLine(m, ctlId) {
  const p = D.provById[m.provision_id];
  const src = D.sourceById[p.source_id];
  const orig = isFallback(p, "summary");
  const more = [
    L(m, "parameter") ? `<p><b>${esc(t("colParam"))}:</b> <span${isFallback(m, "parameter") ? ' lang="uk"' : ""}>${esc(L(m, "parameter"))}</span></p>` : "",
    whyLine(src, p),
    L(src, "act_condition") ? `<p><b>${esc(t("actCondition"))}:</b> ${esc(L(src, "act_condition"))}</p>` : "",
    L(src, "mapping_scope") ? `<p><b>${esc(t("mappingScope"))}:</b> <span${isFallback(src, "mapping_scope") ? ' lang="uk"' : ""}>${esc(L(src, "mapping_scope"))}</span></p>` : "",
    groundsOf(m) ? `<p><b>${esc(t("colGrounds"))}:</b> ${esc(groundsLabel(groundsOf(m)))}. ${esc(t("groundsHint"))}</p>${decisionsHtml(decisionsOf(m))}` : "",
    policyText(m) ? `<p><b>${esc(t("driverPolicy"))}:</b> ${policyLinks(idsOfList(m.policies))} <span class="muted">(${esc(t("policyBase"))})</span></p>` : "",
    p.notes ? `<p><b>${esc(t("driverCaveat"))}:</b> <span${S.lang === "en" ? ' lang="uk"' : ""}>${esc(p.notes)}</span></p>` : "",
    `<p class="muted">${esc(t("driverMeta"))}: ${esc(relWords(m.relationship))}, ${esc(m.rationale)}; ${esc(reviewLabel(m.review_status))}; ${esc(m.mapped_by)}${m.reviewed_by ? `, ${esc(m.reviewed_by)}` : ""}; ${esc(m.date)}</p>`,
  ].join("");
  return `<div class="prov">
      <div class="prov-line"><span class="prov-fit">${glyph(m.relationship)} ${esc(covLabel(m.coverage))}</span>
        <span class="prov-ref">${esc(L(p, "ref"))}${statusBadge(m)}${p.provision_type === "recommendation" ? ` <span class="badge">${esc(t("bRecommended"))}</span>` : ""}${groundsBadge(groundsOf(m))}${confBadge(src)}</span>
        <span class="prov-links"><a href="${mappingHref(m)}">${esc(t("rvDetails"))}</a>${src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(t("openText"))} ↗</a>` : ""}${copyBtn(p)}${reportLink(m, ctlId)}</span></div>
      ${L(p, "summary") ? `<p class="prov-text"${orig ? ' lang="uk"' : ""}>${esc(L(p, "summary"))}${orig ? ` <span class="prov-orig" lang="${esc(S.lang)}">${esc(t("originalUk"))}</span>` : ""}</p>` : textWait()}
      ${addrLine(p)}
      ${L(m, "notes") ? `<p class="prov-note"><b>${esc(t("driverNote"))}:</b> <span${isFallback(m, "notes") ? ' lang="uk"' : ""}>${esc(L(m, "notes"))}</span></p>` : ""}
      <details class="prov-more"><summary>${esc(t("provMore"))}</summary>${more}</details></div>`;
}

// "By act": each act with its provisions and the controls they map to, one HTML string per act (the list is drawn in batches)
function actRowsHtml(rows) {
  const bySrc = new Map();
  rows.forEach(({ c, ds }) => ds.forEach((m) => {
    const p = D.provById[m.provision_id];
    if (!bySrc.has(p.source_id)) bySrc.set(p.source_id, new Map());
    const pm = bySrc.get(p.source_id);
    if (!pm.has(p.id)) pm.set(p.id, []);
    pm.get(p.id).push([c, m]);
  }));
  const rank = (id) => D.typeOrder.indexOf(D.sourceById[id].type);
  return [...bySrc.keys()]
    .sort((a, b) => rank(a) - rank(b) || (D.sourceById[b].adopted || "").localeCompare(D.sourceById[a].adopted || ""))
    .map((sid) => { const key = "a:" + sid; rowRender[key] = () => actRow(sid, bySrc.get(sid)); return actRow(sid, bySrc.get(sid)); });
}
function actRow(sid, provMap) {
  const key = "a:" + sid;
  const open = OPEN.has(key);
  const src = D.sourceById[sid];
  const nCtl = new Set([...provMap.values()].flat().map(([c]) => c.id)).size;
  const am = amendedBy(sid);
  const body = open ? `<div class="ctl-body act-body">${am.length ? `<p class="act-head"><span class="act-amended">${esc(t("relIn_amends"))} ${esc(am.map((x) => shortRef(x, true)).join("; "))}</span></p>` : ""}${[...provMap].map(([pid, list]) => {
    const p = D.provById[pid];
    const orig = isFallback(p, "summary");
    return `<div class="prov">
        <div class="prov-line prov-line-act"><span class="prov-ref">${esc(L(p, "ref"))}</span>
          <span class="prov-links">${src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(t("openText"))} ↗</a>` : ""}${copyBtn(p)}${reportLink(list[0][1], "")}</span></div>
        ${L(p, "summary") ? `<p class="prov-text"${orig ? ' lang="uk"' : ""}>${esc(L(p, "summary"))}${orig ? ` <span class="prov-orig" lang="${esc(S.lang)}">${esc(t("originalUk"))}</span>` : ""}</p>` : textWait()}
        ${addrLine(p)}
        <ul class="prov-ctls">${list.map(([c, m]) => `<li>${glyph(m.relationship)} <a href="#ctl-${esc(c.id)}" data-goto="${esc(c.id)}"><b>${esc(c.id)}</b> ${esc(controlName(S.fw, c))}</a></li>`).join("")}</ul></div>`;
  }).join("")}</div>` : "";
  return `<div class="ctl-row act-row${open ? " open" : ""}" id="act-${esc(sid)}">
      <button type="button" class="ctl-head" data-row="${esc(key)}" aria-expanded="${String(open)}">
        <span class="ctl-name act-title">${esc(sourceRef(src))}<span class="muted act-sub">${esc(sourceTitle(src))}</span></span>
        <span class="ctl-acts">${esc(fmt(t("actCounts"), provMap.size, nCtl))}</span>
        <span class="chev" aria-hidden="true"></span></button>
      ${body}</div>`;
}
