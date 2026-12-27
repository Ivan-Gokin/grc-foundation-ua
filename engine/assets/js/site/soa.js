// The Statement of Applicability: its rows and the downloads.
import { gapRows } from "./controls.js";
import { D, GLYPH, L, S, fmt, stamp, t, uniq } from "./core.js";
import { downloadCsv, downloadWorkbook } from "./files.js";
import {
  MANDATORY, WITH_REC, appliesText, confText, controlName, covLabel, decisionsOf, driversFor, expandedSectors,
  fwLabel, fwRow, groundsLabel, groundsOf, idsOfList, issuerOf, listedActs, policyNames, policyText,
  relWords, reviewMark, shortRef, sourceRef, sourceTitle, typeLabel, withS,
} from "./model.js";
import { CR, markDirty } from "./profile.js";
import { rkSheet } from "./risks.js";
import { SC, scData, scRegKey } from "./scenarios.js";
import { carriedLines, isIn, sysActRef, sysBaseDecIds, sysBaseText, systemProfile } from "./system.js";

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
export const isLocked = (r) => r.kind === "required" || r.kind === "standard";
export const isPicked = (r) => isLocked(r) || (r.kind === "recommended" ? !CR.unpicked.has(r.c.id) : CR.picked.has(r.c.id));
export function setPicked(r, on) {
  markDirty();
  if (r.kind === "recommended") { if (on) CR.unpicked.delete(r.c.id); else CR.unpicked.add(r.c.id); }
  else if (r.kind === "optional") { if (on) CR.picked.add(r.c.id); else CR.picked.delete(r.c.id); }
}
// the answers call for a security profile of the systems; withSystems: they do, or the reader chose one
// (presumed ones count too: a public body holds information for official use even if a link does not say so)
export const systemsRule = () => { const e = expandedSectors() || new Set(); return D.country.system_baselines.first.find(([id]) => e.has(id)); };
export const needsSystems = () => !!systemsRule();
export const withSystems = () => needsSystems() || CR.sysOwn || CR.noIsms;
// a CI profile without a criticality category holds the measures of both category groups of Order 75 (the profile card, README)
export const noCategory = () => { const e = expandedSectors() || new Set(); return e.has(D.country.critical.operator) && !D.country.critical.categories.some((id) => e.has(id)); };
export const SYS_STATE = { drafts: true, sb: true, sp: true, sl: true, sprofile: "none" };
// risk scenarios the reader chose for this profile (step «Your scenarios»): they go into the download as a sheet
export const rkChosen = () => !!scData && !!SC.reg && SC.reg.key === scRegKey() && SC.reg.ids.length > 0;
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
// The NIST SP 800-53 sheet for the reader's systems, the security profile it rests on and a line about it
function systemsPart(yes) {
  const { base, rows } = systemProfile(), isms = !CR.noIsms;
  const carry = !!CR.carry || rows.some((c) => c._carried); // the reader carried something over from the ISMS
  return { sysBase: base, sysNote: base ? `${L(base, "label")}. ${sysBaseText(base)}` : "",
    sysSheet: { name: "NIST SP 800-53", header: [t("sysColId"), t("x53Name"), t("x53NameUk"), t("sysColBaseline"), t("sysColParams"), t("sysColPlan"), t("sysColLaw"), t("sys53Acts"), ...(isms ? [t("x53Isms")] : []), ...(carry ? [t("x53Carried"), t("sysReqs")] : []), t("xApplicable"), t("xOrgValue"), t("xPolicy"), t("xStatus"), t("xEvidence")],
      rows: rows.map((c) => [c.id, c.name_en, c.name_uk_machine, c._base ? yes : "", c._base ? c[`${S.baseline}_params_uk`] || "" : "", c._plan.join(", "), c._law.join(", "), c._acts.map(sysActRef).join("; "), ...(isms ? [c._isms.join(", ")] : []), ...(carry ? [c._carried ? yes : "", carriedLines(c, 20).join("\n")] : []), isIn(c) ? yes : "", "", "", "", ""]),
      widths: [12, 40, 40, 12, 40, 30, 30, 40, ...(isms ? [24] : []), ...(carry ? [14, 60] : []), 12, 24, 24, 16, 24], freeze: [1, 1] },
    sysDs: carry ? uniq(rows.filter((c) => carriedLines(c).length).flatMap((c) => c._both)) : [], sysCarry: carry };
}
export function exportCraft(kind) {
  const isms = !CR.noIsms; // skipped: the file holds the systems, the acts and the bodies, and nothing of the ISMS
  const rows = isms ? craftRows() : [];
  const fwName = isms ? fwLabel(fwRow(S.fw)) : "NIST SP 800-53 Rev. 5";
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
  const fileBase = `${!isms ? "sp800-53" : S.fw === "csf-2.0" ? "target-profile" : "soa"}_${stamp()}`;
  const { sysBase, sysSheet, sysNote, sysDs = [], sysCarry } = withSystems() ? systemsPart(yes) : {};
  if (kind === "csv" && !isms) return downloadCsv(`${fileBase}.csv`, sysSheet.header, sysSheet.rows);
  if (kind === "csv") return downloadCsv(`${fileBase}.csv`, ctlHeader, soaRows.map(ctlRow));
  const sheets = [];
  if (isms) sheets.push({ name: soaName, header: ctlHeader, rows: soaRows.map(ctlRow), widths: ctlWidths, freeze: [1, 1] });
  if (clauses.length) sheets.push({ name: t("xSheetClauses"), header: ctlHeader, rows: clauses.map(ctlRow), widths: ctlWidths, freeze: [1, 1] });
  // provisions of the acts that bind you that no control of the framework covers
  const gaps = isms ? withS(MANDATORY, () => gapRows()) : [];
  if (isms) sheets.push({ name: t("xSheetGaps"), header: [t("srcColRef"), t("xProvision"), t("xRequires"), t("colParam"), t("xDriverScope"), t("xConditions"), t("xPolicySuggested"), t("xPolicy"), t("xOwner"), t("xStatus"), t("xEvidence")],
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
    return [L(r, "name"), r.origin === "cis-2024" ? t("xDocCis") : t("xDocOwn"), r.url || (r.origin === "cis-2024" ? t("xNoTemplate") : ""), refs.size, [...refs].join("\n"), "", "", ""];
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
  // the bodies the reader reports incidents to (a CSIRT, a security service) mostly issue none of its acts: point to the
  // legal parameters of the incident controls the law requires, where they and the deadlines are named
  const incCtls = rows.filter((r) => r.kind === "required" && D.country.incident_controls.includes(r.c.id) && r.ds.some((m) => L(m, "parameter"))).map((r) => r.c.id);
  sheets.push({ name: t("xSheetRegulators"), header: [t("xBody"), t("xActsCount"), t("xActsList"), t("xRoleYou"), t("xContact"), t("xChannel"), t("xDeadline"), t("xOwner")],
    rows: [...byIssuer].sort((a, b) => b[1].length - a[1].length).map(([who, xs]) => [who, xs.length, xs.map((x) => sourceRef(x)).join("\n"), "", "", "", "", ""])
      // a CI operator's sectoral body for CI protection: its requirements by category are not in the register
      .concat(ki ? [[t("xSectoralBody"), "", t("xSectoralBodyActs"), "", "", "", "", ""]] : [])
      .concat(incCtls.length ? [[t("xIncidentTo"), "", fmt(t("xIncidentToActs"), incCtls.join(", "), t("xParam"), soaName), "", "", "", "", ""]] : []),
    widths: [36, 10, 50, 30, 30, 24, 24, 20], freeze: [1, 1] });
  // the sheet of the systems: its cells are scanned for «Рішення» too, and it is placed after it
  // the interpretations the file rests on, each once, so a lawyer can check them in one place
  const decIds = fileDecisions([...rows.flatMap((r) => r.ds), ...gaps, ...sysDs], sheets.concat(sysSheet || []), sysBase);
  if (decIds.length) sheets.push({ name: t("xSheetDecisions"), header: [t("xDecId"), t("colGrounds"), t("xDecStatus"), t("xDecDate"), t("xDecText")],
    rows: decIds.map((id) => { const d = D.decById[id]; return [id, groundsLabel(d.kind), d.status === "proposed" ? t("decProposed") : d.status ? t("decDecided") : "", d.date, L(d, "statement")]; }),
    widths: [14, 20, 22, 12, 100], freeze: [1, 1] });
  if (sysSheet) sheets.push(sysSheet);
  if (isms && rkChosen()) sheets.push(rkSheet(S.fw === "iso27001-2022" ? new Set(rows.filter(isPicked).map((r) => r.c.id)) : null));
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
    ...(isms ? [] : [[t("tkIsms"), t("xRmNoIsms")]]),
    [t("xRmAi"), ai || !isms ? t("aiFileNote") : ""],
    [t("colGrounds"), rows.flatMap((r) => r.ds).some((m) => groundsOf(m)) ? t("groundsFileNote") : ""],
    ["", ""],
    [t("xRmSheets"), ""],
    ...sheets.map((sh) => [sh.name, t(sh.name === soaName ? (S.fw === "csf-2.0" ? "xRmSheetProfile" : "xRmSheetSoa") : sh.name === "NIST SP 800-53" ? "xRmSheet53" : ({ [t("xSheetClauses")]: "xRmSheetClauses", [t("xSheetGaps")]: "xRmSheetGaps", [t("xSheetDocs")]: "xRmSheetDocs", [t("xSheetActs")]: "xRmSheetActs", [t("xSheetRegulators")]: "xRmSheetRegulators", [t("xSheetDecisions")]: "xRmSheetDecisions", [t("xSheetRisks")]: "xRmSheetRisks" }[sh.name])) + (sh.name === "NIST SP 800-53" && sysNote ? ` (${sysNote})` : "")]),
    ["", ""],
    [t("xRmColumns"), ""],
    ...(isms ? [[t("xReqBy"), t("xRmReqBy")]] : []),
    [t("xApplicable"), t("xRmApplicable")],
    ...(isms ? [[t("xCoverage"), t("xRmCoverage")], [t("xParam"), t("xRmParam")], [t("xDriverScope"), t("xRmDriverScope")], [t("xConditions"), t("xRmConditions")]] : []),
    [`${t("xSheetActs")}: ${t("actCondition")}`, t("xRmActCondition")],
    [`${t("xSheetActs")}: ${t("xReqCount")}`, t("xRmReqCount")],
    // the NIST SP 800-53 sheet: the acts that reach a system control through NIST CSF are organisation-level acts
    ...(sysSheet ? [[`NIST SP 800-53: ${t("sys53Acts")}`, t("sysActsOrgNote")], ...(isms ? [[`NIST SP 800-53: ${t("x53Isms")}`, t("xRm53Isms")]] : []), ...(sysCarry ? [[`NIST SP 800-53: ${t("x53Carried")}, ${t("sysReqs")}`, `${t("sysCarryHint")} ${t("xRm53Reqs")}`]] : [])] : []),
    // a CI profile without a category holds the measures of both category groups of Order 75
    ...(noCategory() ? [[t("appliesOnly"), t("xRmNoCategory")]] : []),
    [`${t("xOwner")}, ${t("xStatus")}, ${t("xEvidence")}`, t("xRmBlank")],
    ...(isms ? [["", ""], [t("xRmSymbols"), ""], ...["equal", "subset_of", "superset_of", "intersects_with"].map((r) => [GLYPH[r], relWords(r)])] : []),
  ];
  sheets.unshift({ name: "README", header: [t("xRmItem"), t("xRmWhat")], rows: readme, widths: [34, 110], freeze: [0, 1], noFilter: true });
  return Promise.resolve(downloadWorkbook(`${fileBase}.xlsx`, sheets, { noAbout: true })).then(() => { CR.dirty = false; }); // the choices are in the file now
}
