// NIST SP 800-53 for information systems.
import { fwPicker } from "./controls.js";
import { D, L, S, SYSTEM_FW, app, esc, fmt, t, uniq } from "./core.js";
import { downloadCsv } from "./files.js";
import { bindPanel, sectorChips, toggle, workspace } from "./filters.js";
import {
  MANDATORY, controlName, decisionText, driversFor, expandedSectors, idsOf, listedActs, profilesOf, shortRef,
  sourceRef, withS,
} from "./model.js";
import { CR } from "./profile.js";
import { render } from "./render.js";
import { writeHash } from "./route.js";
import { SYS_STATE } from "./soa.js";
import { bindSearch, kpi, kpiAi, kpiUpdated, searchField } from "./ui.js";

// ------------------------------------------------------------------ the NIST SP 800-53 target profile (craft step 6)
// The baseline profile that the kind of information in the answers points to
export function guessBaseline() {
  if (CR.sysGuessed) return;
  CR.sysGuessed = true;
  const hit = D.country.system_baselines.first.find(([id]) => S.sectors.includes(id));
  if (hit) S.baseline = hit[1];
}
// The 20 control families of NIST SP 800-53 Rev. 5: headings in the list, so the reader can find their way
const FAMILIES_53 = {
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
// an act on the craft system level: a recommended one is there only because the reader accepted it at step 5
export const sysActRef = (id) => sourceRef(D.sourceById[id]) + (D.sourceById[id].binding !== "mandatory" ? ` (${t("xActAccepted")})` : "");
// NIST SP 800-53 controls for the reader's systems, with where each one comes from
export function drawSideSystem(body) {
  guessBaseline();
  const bases = profilesOf("baseline");
  if (!bases.some((p) => p.id === S.baseline)) S.baseline = "none";
  const s = encodeURIComponent(S.sectors.join(",")).replace(/%2C/g, ",");
  body.innerHTML = `<div class="ctl-tools">
        <label class="ctl-fw"><span class="sr-only">${esc(t("sysBaseline"))}</span><select id="base-select">
          <option value="none"${S.baseline === "none" ? " selected" : ""}>${esc(t("sysBaseline"))}: ${esc(t("sysNone0"))}</option>
          ${bases.map((p) => `<option value="${esc(p.id)}"${S.baseline === p.id ? " selected" : ""}>${esc(L(p, "label"))}</option>`).join("")}</select></label>
        ${searchField()}</div>
      <div id="sys-list"></div>
      <p class="aa-links"><a href="#/controls?fw=${SYSTEM_FW}&b=${esc(S.baseline)}&s=${s}" id="sys-full">${esc(t("sideFull"))}</a></p>`;
  const list = body.querySelector("#sys-list");
  const draw = () => {
    const rows = withS(SYS_STATE, () => systemRows(true));
    const n = (f) => rows.filter(f).length;
    const tag = (label) => `<span class="badge">${esc(label)}</span>`;
    const prof = bases.find((p) => p.id === S.baseline);
    list.innerHTML = `<p class="ctl-summary">${esc(fmt(t("toolSysSum"), rows.length))}. ${esc(fmt(t("kpiSysSub"), n((c) => c._base || c._sector), n((c) => c._plan.length), n((c) => c._law.length)))}</p>
        ${prof ? `<p class="hint">${esc(sysBaseText(prof))}</p>` : ""}
        ${rows.some((c) => c._acts.length) ? `<p class="hint">${esc(t("sysActsOrgNote"))}</p>` : ""}
        <ul class="sys-list">${rows.map((c, i) => `${i === 0 || rows[i - 1].family !== c.family ? `<li class="sys-family"><span class="ctl-id">${esc(c.family)}</span><span>${esc((FAMILIES_53[c.family] || [])[S.lang === "uk" ? 1 : 0] || "")}</span></li>` : ""}<li><span class="ctl-id">${esc(c.id)}</span>
          <span class="sys-name">${esc(S.lang === "uk" && c.name_uk_machine ? c.name_uk_machine : c.name_en)}</span>
          <span class="sys-tags">${c._base || c._sector ? tag(t("sysColBaseline")) : ""}${c._plan.length ? tag(t("sysColPlan")) : ""}${c._law.length ? (c._acts.length ? `<details class="sys-acts"><summary>${esc(t("sys53Acts"))}: ${c._acts.length}</summary>${esc(c._acts.map(sysActRef).join(" · "))}</details>` : tag(t("sysColLaw"))) : ""}${c._ai ? ` <span class="badge rv-ai_draft">${esc(t("aiDraft"))}</span>` : ""}</span></li>`).join("")}</ul>`;
  };
  body.querySelector("#base-select").addEventListener("change", (e) => {
    S.baseline = e.target.value;
    body.querySelector("#sys-full").href = `#/controls?fw=${SYSTEM_FW}&b=${encodeURIComponent(S.baseline)}&s=${s}`;
    draw();
  });
  bindSearch(body, draw);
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
// craft = true on craft step 6: the reader's step-5 choice, as craftRows (the mandatory drivers and those of the
// recommended acts accepted there); the #/controls system view keeps its own «recommended documents» toggle
export function systemRows(craft) {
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
