// NIST SP 800-53 for information systems.
import { fwPicker } from "./controls.js";
import { D, L, S, SYSTEM_FW, app, esc, fmt, t, uniq } from "./core.js";
import { downloadCsv } from "./files.js";
import { bindPanel, sectorChips, toggle, workspace } from "./filters.js";
import { craftHref } from "./links.js";
import {
  MANDATORY, controlName, decisionText, driversFor, expandedSectors, idsOf, listedActs, profilesOf, sParam,
  shortRef, sourceRef, withS,
} from "./model.js";
import { CR, markDirty } from "./profile.js";
import { render } from "./render.js";
import { writeHash } from "./route.js";
import { SYS_STATE, systemsRule, withSystems } from "./soa.js";
import { bindSearch, kpi, kpiAi, kpiUpdated, levelTitle, searchField } from "./ui.js";

// ------------------------------------------------------------------ step 3: the reader's information systems
// The security profile: the one picked by hand, else the one the answers point to
const baseList = () => profilesOf("baseline");
export function guessBaseline() {
  const hit = systemsRule();
  const id = CR.baseline || (hit ? hit[1] : "none");
  return baseList().some((p) => p.id === id) ? id : "none";
}
// The profile and its controls, whatever is typed in the search field
export function systemProfile(q = "") {
  S.baseline = guessBaseline();
  return { base: baseList().find((p) => p.id === S.baseline) || null, rows: withS({ ...SYS_STATE, q }, () => systemRows(true)) };
}
// The 20 control families of NIST SP 800-53 Rev. 5: headings in the list, so the reader can find their way
export const FAMILIES_53 = {
  AC: ["Access Control", "Керування доступом"], AT: ["Awareness and Training", "Обізнаність і навчання"], AU: ["Audit and Accountability", "Аудит і підзвітність"],
  CA: ["Assessment, Authorization, and Monitoring", "Оцінювання, авторизація і моніторинг"], CM: ["Configuration Management", "Керування конфігурацією"],
  CP: ["Contingency Planning", "Планування на випадок надзвичайних ситуацій"], IA: ["Identification and Authentication", "Ідентифікація та автентифікація"],
  IR: ["Incident Response", "Реагування на інциденти"], MA: ["Maintenance", "Технічне обслуговування"], MP: ["Media Protection", "Захист носіїв"],
  PE: ["Physical and Environmental Protection", "Фізичний захист і захист середовища"], PL: ["Planning", "Планування"], PM: ["Program Management", "Керування програмою"],
  PS: ["Personnel Security", "Безпека персоналу"], PT: ["PII Processing and Transparency", "Обробка персональних даних і прозорість"], RA: ["Risk Assessment", "Оцінювання ризиків"],
  SA: ["System and Services Acquisition", "Придбання систем і послуг"], SC: ["System and Communications Protection", "Захист систем і комунікацій"],
  SI: ["System and Information Integrity", "Цілісність систем та інформації"], SR: ["Supply Chain Risk Management", "Керування ризиками ланцюга постачання"],
};
// What a baseline profile covers and whether its act binds this profile (else it is the state owner's condition or a choice)
// The sentence rests on the applicability rows of the profile's act; the proposed decisions on them are named
export const sysBaseDecIds = (prof) => uniq((D.applBySource[prof.source_id] || []).flatMap(idsOf))
  .filter((id) => D.decById[id] && D.decById[id].status === "proposed").sort();
export function sysBaseText(prof) {
  const binds = withS(MANDATORY, () => listedActs("core")).some((x) => x.id === prof.source_id);
  const decs = sysBaseDecIds(prof);
  return fmt(t(binds ? "sysBaseScope" : "sysBaseNotBinding"), L(prof, "applies"), shortRef(D.sourceById[prof.source_id]))
    + (decs.length ? " " + fmt(t("sysBaseDecs"), decs.join(", ")) : "");
}
// an act on the craft system level: a recommended one is there only because the reader accepted it in the ISMS step
export const sysActRef = (id) => sourceRef(D.sourceById[id]) + (D.sourceById[id].binding !== "mandatory" ? ` (${t("xActAccepted")})` : "");
const OPEN_FAM = new Set(); // families the reader opened, kept while the page is used
const family = (id) => (FAMILIES_53[id] || [])[S.lang === "uk" ? 1 : 0] || id;
// One control: its name, the values the profile sets, and what else asks for it
function sysRow(c) {
  const tag = (label) => `<span class="badge">${esc(label)}</span>`;
  const val = c._base && c[`${S.baseline}_params_uk`];
  return `<li><span class="ctl-id">${esc(c.id)}</span><span class="sys-name">${esc(S.lang === "uk" && c.name_uk_machine ? c.name_uk_machine : c.name_en)}</span>
      ${val ? `<span class="sys-val"><b>${esc(t("sysColParams"))}:</b> <span lang="uk">${esc(val)}</span></span>` : ""}
      <span class="sys-tags">${c._plan.length ? tag(t("sysColPlan")) : ""}${c._law.length ? (c._acts.length ? `<details class="sys-acts"><summary>${esc(t("sys53Acts"))}: ${c._acts.length}</summary>${esc(c._acts.map(sysActRef).join(" · "))}</details>` : tag(t("sysColLaw"))) : ""}${c._ai ? ` <span class="badge rv-ai_draft">${esc(t("aiDraft"))}</span>` : ""}</span></li>`;
}
// The step: the security profile on top, then the control families as folds: what the profile requires first, the
// candidates that other acts bring behind one more fold
export function drawSystems(box) {
  const acts = withS(MANDATORY, () => listedActs("core")).length;
  const who = S.sectors.filter((id) => D.sectorById[id]).map((id) => L(D.sectorById[id], "label")).join(" · ");
  const top = `<p>${esc(t("profileIs"))}: <b>${esc(who)}</b>. <a href="${craftHref("who")}">${esc(t("tkChange"))}</a></p>
      ${CR.noIsms ? `<p class="craft-notice" id="sys-skipped">${esc(fmt(t("sysSkipped"), acts))} <a href="${craftHref("isms")}">${esc(t("craftToIsms"))}</a></p>` : ""}`;
  const bar = (text) => `<div class="soa-bar" role="region" aria-label="${esc(t("ps_take"))}"><span class="soa-bar-count" id="sys-count">${esc(text)}</span>
      <a class="btn btn-primary" id="to-take" href="${craftHref("take")}">${esc(t("tpToTake"))}</a></div>`;
  if (!withSystems()) {
    box.innerHTML = `<div class="craft-card">${top}<p>${esc(t("sysNotAsked"))}</p>
        <p class="tk-buttons"><a class="btn btn-primary" id="to-take" href="${craftHref("take")}">${esc(t("tpToTake"))}</a>
          <button type="button" class="btn" id="sys-anyway">${esc(t("sysAnyway"))}</button></p></div>`;
    box.querySelector("#sys-anyway").onclick = () => { CR.sysOwn = true; markDirty(); render(); };
    return;
  }
  const all = systemProfile(), n = all.rows.filter((c) => c._base).length;
  box.innerHTML = `<div class="craft-card">${top}
        <label class="sys-pick"><b>${esc(t("sysBaseline"))}</b><select id="base-select">
          <option value="none"${all.base ? "" : " selected"}>${esc(t("sysNone0"))}</option>
          ${baseList().map((p) => `<option value="${esc(p.id)}"${S.baseline === p.id ? " selected" : ""}>${esc(L(p, "label"))}</option>`).join("")}</select></label>
        <p class="hint">${esc(all.base ? sysBaseText(all.base) : t("sysPickOne"))}</p></div>
      <div class="craft-card level-pane level-sys">${levelTitle(t("levelSys"), "NIST SP 800-53 Rev. 5", all.base ? L(all.base, "label") : t("levelProfile"), fmt(t(all.base ? "sysStepSum" : "sysStepSumNone"), n, all.rows.length - n))}
      <div class="ctl-tools">${searchField()}</div>
      <div class="topics" id="sys-list"></div>
      ${all.rows.some((c) => c._acts.length) ? `<p class="hint">${esc(t("sysActsOrgNote"))}</p>` : ""}
      <p class="hint">${esc(t("sysPreview"))} ${S.lang === "uk" ? esc(t("sysMachine")) : ""}</p>
      <p class="aa-links"><a href="#/controls?fw=${SYSTEM_FW}&b=${esc(S.baseline)}&s=${sParam()}" id="sys-full">${esc(t("sideFull"))}</a></p></div>
      ${bar(fmt(t("sysBar"), n, all.rows.length - n))}`;
  const list = box.querySelector("#sys-list");
  const draw = () => {
    const { rows, base } = systemProfile(S.q), found = !!S.q.trim();
    list.innerHTML = Object.keys(FAMILIES_53).map((id) => {
      const own = rows.filter((c) => c.family === id), must = own.filter((c) => c._base), more = own.filter((c) => !c._base);
      if (!own.length) return "";
      const ul = (xs) => (xs.length ? `<ul class="sys-list">${xs.map(sysRow).join("")}</ul>` : "");
      return `<details class="topic" data-family="${id}"${found || OPEN_FAM.has(id) ? " open" : ""}><summary><h2 class="topic-name">${esc(family(id))}</h2><span class="topic-do ctl-id">${id}</span>
          <span class="topic-sum">${base ? `<span class="${must.length ? "tp-must" : "muted"}">${esc(fmt(t("sysInProfile"), must.length))}</span>` : ""}<span class="muted">${esc(fmt(t("sysExtra"), more.length))}</span></span></summary>
        <div class="topic-body">${ul(must)}${more.length ? (must.length && !found ? `<details class="tp-src"><summary>${esc(fmt(t("sysMore"), more.length))}</summary>${ul(more)}</details>` : `<p class="hint">${esc(fmt(t("sysMore"), more.length))}</p>${ul(more)}`) : ""}</div></details>`;
    }).join("") || `<p class="empty">${esc(t("sysNone"))}</p>`;
  };
  list.addEventListener("toggle", (e) => {
    const d = e.target;
    if (d.matches("details.topic") && !S.q.trim()) { if (d.open) OPEN_FAM.add(d.dataset.family); else OPEN_FAM.delete(d.dataset.family); }
  }, true);
  box.querySelector("#base-select").addEventListener("change", (e) => {
    CR.baseline = e.target.value; markDirty(); writeHash(); drawSystems(box);
    box.querySelector("#base-select").focus();
  });
  bindSearch(box, draw);
  draw();
}
export function renderSystem() {
  const radios = (name, list, value) => [{ id: "none", label_uk: t("sysNone0"), label_en: t("sysNone0") }, ...list]
    .map((p) => `<label class="radio"><input type="radio" name="${name}" value="${esc(p.id)}" ${value === p.id ? "checked" : ""}><span>${esc(L(p, "label"))}${p.source_id ? `<span class="muted small block">${esc(sourceRef(D.sourceById[p.source_id]))}</span>` : ""}</span></label>`).join("");
  const bases = profilesOf("baseline"), sectors = profilesOf("sector");
  if (!bases.some((p) => p.id === S.baseline)) S.baseline = "none";
  if (!sectors.some((p) => p.id === S.sprofile)) S.sprofile = "none";
  const panel = `${fwPicker()}
      <fieldset><legend>${esc(t("sysBaseline"))}</legend>${radios("baseline", bases, S.baseline)}</fieldset>
      <fieldset><legend>${esc(t("sysSector"))}</legend>${sectors.length ? radios("sprofile", sectors, S.sprofile) : `<p class="hint">${esc(t("sysSectorNone"))}</p>`}</fieldset>
      ${sectorChips()}
      <fieldset><legend>${esc(t("sysShow"))}</legend>${toggle("sb", t("sysFromBaseline"))}${toggle("sp", t("sysFromPlan"))}${toggle("sl", t("sysFromLaw"))}${toggle("drafts", t("optDrafts"))}</fieldset>
`;
  const main = workspace(panel, "system-main");
  bindPanel(app, (soft) => (soft ? (writeHash(), drawSystem(main)) : render()));
  app.querySelectorAll('input[name="sprofile"]').forEach((el) => el.addEventListener("change", () => { S.sprofile = el.value; writeHash(); drawSystem(main); }));
  drawSystem(main);
}
// craft = true on the path: the reader's choice in the ISMS step, as craftRows (the mandatory drivers and those of the
// recommended acts accepted there); the #/controls system view keeps its own «recommended documents» toggle
function systemRows(craft) {
  const exp = expandedSectors();
  const planSrc = new Set(profilesOf("plan").map((p) => p.source_id));
  const plan = {}, law = {}; // CSF id -> mappings
  let byCsf = driversFor("csf-2.0", exp, S.drafts);
  if (craft) {
    const req = withS({ rec: false }, () => driversFor("csf-2.0", exp, S.drafts));
    byCsf = {};
    Object.entries(withS({ rec: true }, () => driversFor("csf-2.0", exp, S.drafts))).forEach(([csf, ms]) => {
      const keep = ms.filter((m) => (req[csf] || []).includes(m) || CR.recActs.has(D.provById[m.provision_id].source_id));
      if (keep.length) byCsf[csf] = keep;
    });
  }
  Object.entries(byCsf).forEach(([csf, ms]) => ms.forEach((m) => {
    const bucket = planSrc.has(D.provById[m.provision_id].source_id) ? plan : law;
    (bucket[csf] = bucket[csf] || []).push(m);
  }));
  const expand = (byCsf) => {
    const out = {}; // SP 800-53 id or whole family ("PT") -> CSF ids
    Object.keys(byCsf).forEach((csf) => (D.csfTo53[csf] || []).forEach((id) => (out[id] = out[id] || new Set()).add(csf)));
    return out;
  };
  const p53 = expand(plan), l53 = expand(law);
  const forCtl = (map, c) => [...new Set([...(map[c.id] || []), ...(map[c.family] || [])])].sort();
  const q = S.q.trim().toLowerCase();
  return D.b53.filter((c) => {
    c._base = S.baseline !== "none" && c[S.baseline] === "yes";
    c._sector = S.sprofile !== "none" && c[S.sprofile] === "yes";
    // withdrawn in Rev. 5: hidden, unless the chosen profile still requires it (Order 843 and SA-12)
    if (c.withdrawn === "yes" && !c._base && !c._sector) return false;
    c._plan = forCtl(p53, c);
    c._law = forCtl(l53, c);
    const lawMaps = c._law.flatMap((csf) => law[csf]);
    c._acts = [...new Set(lawMaps.map((m) => D.provById[m.provision_id].source_id))];
    c._ai = lawMaps.some((m) => m.review_status === "ai_draft") || c._plan.some((csf) => plan[csf].some((m) => m.review_status === "ai_draft"));
    if (!((S.sb && (c._base || c._sector)) || (S.sp && c._plan.length) || (S.sl && c._law.length))) return false;
    if (q && ![c.id, c.name_en, c.name_uk_machine, c[`${S.baseline}_params_uk`], ...c._plan, ...c._law].join(" ").toLowerCase().includes(q)) return false;
    return true;
  });
}
// a withdrawn control that a profile still requires: say so, and how the project reads it (PD-843-3 for SA-12)
const wdNote = (c) => (c.withdrawn !== "yes" ? "" : [t("sysWithdrawn"), ...Object.values(D.decById)
  .filter((d) => (d.statement_en.match(/\b[A-Z]{2}-\d+(\(\d+\))?/g) || []).includes(c.id)).map((d) => decisionText(d.id))].join(" "));
function drawSystem(main) {
  const rows = systemRows();
  const prof = (id) => D.profiles.find((p) => p.id === id);
  const base = prof(S.baseline), sector = prof(S.sprofile);
  const pcol = `${S.baseline}_params_uk`, scol = `${S.sprofile}_params_uk`;
  const n = (f) => rows.filter(f).length;
  const outside = base ? n((c) => !c._base && (c._plan.length || c._law.length)) : 0;
  const csfTitle = (id) => { const c = D.controlById["csf-2.0"][id]; return c ? controlName("csf-2.0", c) : ""; };
  const csfList = (ids) => (ids.length ? ids.map((id) => `<code title="${esc(csfTitle(id))}">${esc(id)}</code>`).join(" ") : `<span class="muted">—</span>`);
  const src = (k, title, text) => `<div class="sys-src"><dt>${esc(title)}</dt><dd>${esc(text)}</dd></div>`;
  const cols = [base && t("sysColBaseline"), sector && t("sysColSector"), t("sysColPlan"), t("sysColLaw")].filter(Boolean);
  const cell = (c) => [
    base && `<td data-label="${esc(t("sysColBaseline"))}">${c._base ? `<span class="mark">✓</span> ${esc(c[pcol] || "")}` : `<span class="muted">—</span>`}</td>`,
    sector && `<td data-label="${esc(t("sysColSector"))}">${c._sector ? `<span class="mark">✓</span> ${esc(c[scol] || "")}` : `<span class="muted">—</span>`}</td>`,
    `<td data-label="${esc(t("sysColPlan"))}">${csfList(c._plan)}</td>`,
    `<td data-label="${esc(t("sysColLaw"))}">${csfList(c._law)}${c._acts.length ? `<span class="muted small block">${esc(c._acts.map((id) => sourceRef(D.sourceById[id])).join("; "))}</span>` : ""}${c._ai ? ` <span class="badge rv-ai_draft">${esc(t("aiDraft"))}</span>` : ""}</td>`,
  ].filter(Boolean).join("");
  main.innerHTML = `<div class="results-head kpi-head">
        <h1>NIST SP 800-53 Rev. 5</h1>
        <div class="kpis">
          ${kpi(t("kpiSys"), String(rows.length), fmt(t("kpiSysSub"), n((c) => c._base || c._sector), n((c) => c._plan.length), n((c) => c._law.length)) + (outside ? " " + fmt(t("sysOutside"), outside) : ""))}
          ${kpiUpdated()}
          ${kpiAi(n((c) => c._ai), rows.length)}
        </div>
        <p class="lead-sm">${esc(t("sysIntro"))}</p>
        <dl class="sys-sources">${src("b", t("sysSrcBaselineT"), t("sysSrcBaseline"))}${src("p", t("sysSrcPlanT"), t("sysSrcPlan"))}${src("l", t("sysSrcLawT"), t("sysSrcLaw"))}${src("s", t("sysSrcSectorT"), profilesOf("sector").length ? t("sysSrcSector") : t("sysSrcSector") + " " + t("sysSectorNone"))}</dl>
        <p class="notice">${esc(t("sysPreview"))}</p>
        <p class="hint">${esc(t("sysIsoNote"))} ${S.lang === "uk" ? esc(t("sysMachine")) : ""}</p>
        <div class="exports"><button type="button" class="btn btn-primary" id="y-csv">${esc(t("sysDownload"))}</button></div>
      </div>
      ${rows.length ? `<div class="table-wrap"><table class="system">
        <thead><tr><th scope="col">${esc(t("sysColId"))}</th>${cols.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead>
        <tbody>${rows.map((c) => `<tr><th scope="row"><span class="ctl-id">${esc(c.id)}</span><span class="ctl-name">${esc(c.name_en)}</span>${S.lang === "uk" ? `<span class="muted small block">${esc(c.name_uk_machine)}</span>` : ""}${c.withdrawn === "yes" ? `<span class="muted small block">${esc(wdNote(c))}</span>` : ""}</th>${cell(c)}</tr>`).join("")}</tbody>
      </table></div>` : `<p class="empty">${esc(t("sysNone"))}</p>`}`;
  main.querySelector("#y-csv").onclick = () => {
    const header = [t("sysColId"), "name_en", "name_uk_machine", t("sysColBaseline"), t("sysColParams"), t("sysColSector"), t("sysColPlan"), t("sysColLaw"), t("sys53Acts"),
      t("xApplicable"), t("xOrgValue"), t("xPolicy"), t("xStatus"), t("xEvidence"), t("sysColNote")];
    const yes = S.lang === "uk" ? "так" : "Y";
    downloadCsv(`sp800-53_${S.baseline}_${new Date().toISOString().slice(0, 10)}.csv`, header,
      rows.map((c) => [c.id, c.name_en, c.name_uk_machine, c._base ? yes : "", c._base ? c[pcol] : "", c._sector ? yes : "", c._plan.join(", "), c._law.join(", "),
        c._acts.map((id) => sourceRef(D.sourceById[id])).join("; "), "", "", "", "", "", wdNote(c)]));
  };
}
