// What applies to the reader, and names of acts, controls and people's decisions. The rules are in engine.js; this passes it the reader's profile.
import { D, GLYPH, IN_EFFECT, L, S, esc, fmt, isFallback, linkKey, t, uniq } from "./core.js";
import { isReviewed } from "./reviews.js";

// ------------------------------------------------------------------ selection logic
// Who an act and a provision apply to, and which controls they drive: engine/assets/js/engine.js (shared with the golden SoA
// test, engine/scripts/test_soa.js). These wrappers pass it the reader's profile and switches.
export const E = {}; // the engine's functions over the loaded data (KrEngine.create), filled in loadAll
export const presumed = () => D.presumed; // from data/sectors.csv, column «implies»
export const listOf = KrEngine.listOf;
export const engineState = () => ({ sectors: S.sectors, rec: S.rec, scope: S.scope, repealed: S.repealed, pending: S.pending, context: S.context, records: S.records });
export const expandedSectors = () => E.expandedSectors(S.sectors);
export const selectedDown = () => E.selectedDown(S.sectors);
const rowRequires = (a) => E.rowRequires(a);
export const secLabel = (id) => L(D.sectorById[id], "label") || id;
export const applLabel = (a) => {
  let s = [a.sector_id, ...rowRequires(a)].map(secLabel).join(" + ");
  const exc = listOf(a.except), unl = listOf(a.unless);
  if (exc.length) s += ` (${t("applExcept")} ${exc.map(secLabel).join(", ")}${unl.length ? `, ${t("applUnless")} ${unl.map(secLabel).join(", ")}` : ""})`;
  if (a.confidence) s += ` (${t("conf_" + a.confidence)})`;
  return s;
};
// the first term of an applies_to expression that fits the reader ("" when none or no profile)
export const termHit = (applies) => (S.sectors.length && applies ? E.termsFor(applies, expandedSectors(), selectedDown())[0] || "" : "");
const rowApplies = (a, exp, termPos) => E.rowApplies(a, exp, termPos);
// «Why you see this»: the act's applicability rows and the provision's «Стосується лише» terms that match the reader
export const whyAct = (src) => { const exp = S.sectors.length ? expandedSectors() : null; return exp ? (D.applBySource[src.id] || []).filter((a) => rowApplies(a, exp)) : []; };
const whyTerm = (p) => {
  if (!S.sectors.length || !p.applies_to) return "";
  const hit = termHit(p.applies_to);
  return hit ? hit.split("+").map((x) => (x.startsWith("!") ? `${t("applExcept")} ${secLabel(x.slice(1))}` : secLabel(x))).join(" + ") : "";
};
export const whyLine = (src, p) => {
  const acts = whyAct(src).map(applLabel), term = p ? whyTerm(p) : "";
  if (!acts.length && !term) return "";
  return `<p class="why"><b>${esc(t("whyYou"))}:</b> ${esc(acts.join("; "))}${term ? `; ${esc(t("whyProvision"))}: ${esc(term)}` : ""}</p>`;
};
export const sourceApplies = (src, exp) => E.sourceApplies(src, exp);
// How an EU act reaches a reader: directly (E.euWays) or through the country's own acts that carried it over
export const EU_WAY_ALL = ["outside", "contract", "establishment", "carried", "planned"];
export const carriedInto = (id) => (D.relsIn[id] || []).filter((r) => ["transposes", "applies"].includes(r.relation) && (D.sourceById[r.source_id] || {}).scope === "core"
  && D.sourceById[r.source_id].status !== "repealed");
// an EU act the country has undertaken to implement (data/approximation.csv, plan_*): not a duty yet, but worth preparing for
export const euPlan = (src) => { const a = D.approxById[src.id]; return a && a.plan_uk && a.status !== "implemented" && IN_EFFECT(src.status) ? a : null; };
export const planWhen = (a) => {
  if (!a.plan_by) return "";
  const when = new Date(`${a.plan_by}-01T12:00:00`).toLocaleDateString(S.lang === "uk" ? "uk-UA" : "en-GB", { month: "long", year: "numeric" });
  return a.plan_by < new Date().toISOString().slice(0, 7) ? fmt(t("euPlanLate"), when) : when;
};
export const euWaysOf = (src) => E.euWays(src, null).concat(carriedInto(src.id).length ? ["carried"] : [], euPlan(src) ? ["planned"] : []);
// the act's confidence for the reader's profile ("" / low / potential), its badge and its words in a downloaded file
export const confOf = (src) => (src && S.sectors.length ? E.sourceConfidence(src, expandedSectors()) : "");
export const confBadgeOf = (c) => (c ? ` <span class="badge conf-${c}" title="${esc(t("conf_" + c + "_hint"))}">${esc(t("conf_" + c))}</span>` : "");
export const confBadge = (src) => confBadgeOf(confOf(src));
export const confText = (src) => { const c = confOf(src); return c ? t("conf_" + c) : ""; };
export const ancestorsOf = (id) => E.ancestorsOf(id);
// forSources=false: the controls table (only the country's own acts in force drive controls)
export const sourceVisible = (src, exp, forSources) => E.sourceVisible(src, exp, forSources, engineState());
export const provisionVisible = (p, exp) => E.provisionVisible(p, exp, engineState());
export const driversFor = (fw, exp, includeDrafts) => E.driversFor(fw, exp, includeDrafts, engineState());

// ------------------------------------------------------------------ labels
export const typeLabel = (id) => L(D.types[id], "label") || id;
// The body that issued an act: its type's issuer; treaties together; any other act of a type without one, «other bodies»
export const issuerOf = (x) => L(D.types[x.type], "issuer") || t(D.country.treaty_types.includes(x.type) ? "craftIntl" : "craftOtherBodies");
// Acts are named by the issuer, the number and the date in words, so the date reads at a glance:
// the short name of an act with its number and date, in the reader's language
const MONTHS = {
  uk: ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};
function niceRef(ref) {
  const lang = S.lang === "en" ? "en" : "uk";
  let out = ref;
  D.actNames[lang].forEach(([re, to]) => { out = out.replace(re, to); });
  return out.replace(/\s+(of|від)\s+(\d{2})\.(\d{2})\.(\d{4})(?=$|[\s,;)])/g, (_, w, d, m, y) =>
    lang === "en" ? ` dated ${+d} ${MONTHS.en[+m - 1]} ${y}` : ` від ${+d} ${MONTHS.uk[+m - 1]} ${y} р.`);
}
export const rawRef = (src) => (src ? L(src, "short_ref") || src.number || src.id : "");
export const sourceRef = (src) => niceRef(rawRef(src));
export const sourceTitle = (src) => L(src, "title") || sourceRef(src);
export const controlName = (fw, c) => (fw === "csf-2.0" && c.level === "subcategory" ? L(c, "text") : L(c, "name"));
export const statusLabel = (st) => ({ in_force: t("stInForce"), repealed: t("stRepealed"), not_yet_in_force: t("stNotYet"), draft: t("stDraft") }[st] || t("stUnknown"));
export const roleLabel = (r) => ({ context: t("roleContext"), procedural: t("roleProcedural"), amending: t("roleAmending") }[r] || "");
export const reviewLabel = (r) => ({ ai_draft: t("aiDraft"), draft: t("draft"), imported: t("imported"), reviewed: t("reviewed") }[r] || r);
export const isDraft = (m) => m.review_status === "draft" || m.review_status === "ai_draft";
export const reviewMark = (m) => (isDraft(m) ? ", " + reviewLabel(m.review_status) : "") + (groundsOf(m) ? ", " + groundsLabel(groundsOf(m)) : "");
// What a mapping rests on when it is not the act text: the mapping's own grounds, else its provision's
// (an author's working assumption, a regulator's position, established practice). "" for the act text.
export const groundsOf = (m) => {
  const own = m.grounds && m.grounds !== "text" ? m.grounds : ((D.provById[m.provision_id] || {}).grounds || "");
  if (own && own !== "text") return own;
  const p = D.provById[m.provision_id];
  const kinds = p ? reachDecs(p.source_id).map((id) => D.decById[id].kind) : [];
  return ["assumption", "practice", "regulator"].find((k) => kinds.includes(k)) || "";
};
// The proposed decisions an act's reach to this reader rests on: when every applicability row of the act that applies
// to the profile cites a decision, the act binds the reader only through that interpretation, so its drivers show it
// too (badge, details, «Рішення» sheet). Decided ones are left out. Cached per profile.
const reachCache = { key: "", map: new Map() };
function reachDecs(sid) {
  const exp = S.all ? null : expandedSectors();
  if (!exp) return [];
  const key = S.sectors.join(",");
  if (reachCache.key !== key) { reachCache.key = key; reachCache.map = new Map(); }
  if (!reachCache.map.has(sid)) {
    const rows = (D.applBySource[sid] || []).filter((a) => rowApplies(a, exp));
    reachCache.map.set(sid, !rows.length || rows.some((a) => !idsOf(a).length) ? []
      : uniq(rows.flatMap(idsOf)).filter((id) => D.decById[id] && D.decById[id].status === "proposed"));
  }
  return reachCache.map.get(sid);
}
export const groundsLabel = (g) => t("gr_" + g) || g;
// «Куди внести»: ids from data/policies.csv, shown by name; a base list to start from, not templates
export const policyNames = (ids) => (ids || []).map((id) => (D.polById[id] ? L(D.polById[id], "name") : id));
export const policyText = (m) => policyNames(idsOfList(m && m.policies)).join("; ");
// The same names as HTML, each linked to its CIS template when the guide links one (data/policies.csv url)
export const policyLinks = (ids) => (ids || []).map((id) => {
  const r = D.polById[id];
  if (!r) return esc(id);
  return r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener" title="${esc(t("polTemplate"))}">${esc(L(r, "name"))}</a>` : esc(L(r, "name"));
}).join("; ");
export const idsOfList = (s) => (s ? s.split(";").map((x) => x.trim()).filter(Boolean) : []); // ids may be written "A; B"
// The decisions (data/decisions.csv) a mapping rests on: its own and its provision's, each written once in the register
export const idsOf = (r) => (r && r.decisions ? idsOfList(r.decisions) : []);
export const decisionsOf = (m) => {
  const p = D.provById[m.provision_id];
  return uniq([...idsOf(m), ...idsOf(p), ...(p ? reachDecs(p.source_id) : [])]).filter((id) => D.decById[id]);
};
export const decisionText = (id) => {
  const d = D.decById[id];
  return `${id} (${d.date}${d.status === "proposed" ? ", " + t("decProposed") : ""}): ${L(d, "statement")}`;
};
export const decisionsHtml = (ids) => (ids.length ? `<ul class="decisions">${ids.map((id) =>
  `<li${isFallback(D.decById[id], "statement") ? ' lang="uk"' : ""}>${esc(decisionText(id))}</li>`).join("")}</ul>` : "");
export const groundsBadge = (g) => (g ? ` <span class="badge gr-${esc(g)}" title="${esc(t("groundsHint").replace(/:$/, "."))}">${esc(groundsLabel(g))}</span>` : "");
export const covLabel = (c) => (c === "full" ? t("fullNote") : c === "partial" ? t("partialNote") : c);
export const relWords = (r) => (t("rel") || {})[r] || r;
export const fwRow = (id) => D.frameworks.find((f) => f.id === id);
export const fwLabel = (f) => (f ? (f.name.startsWith("ISO") ? `${f.name}:${f.version}` : `${f.name} ${f.version}`) : "");
export function glyph(rel, big) {
  return `<span class="glyph${big ? " glyph-big" : ""}" title="${esc(relWords(rel))}" aria-label="${esc(relWords(rel))}">${GLYPH[rel] || "?"}</span>`;
}
// One count of acts for the whole site (the menu, the start page, the register chart, the roadmap): an act «with
// requirements» is in the core register, in force and sets requirements, whatever access its text has. An act is
// «mapped» once at least one of its provisions is mapped to a control; «processed» (done without a control
// counterpart) when its provisions are all accounted for with no control link (D.checkedActs) or its requirements
// are mapped in the rows of other acts (sources.csv mapped_via). Done = mapped or processed. Of the rest, an act whose
// text is restricted (restricted documents, paid standards) cannot be mapped publicly and is counted apart from the work left.
// engine/scripts/quality.py counts the same way.
export const hasReqs = (x) => IN_EFFECT(x.status) && x.role === "requirements";
const isReqAct = (x) => x.scope === "core" && hasReqs(x);
const reqActs = () => (D.sources || []).filter(isReqAct);
export const isMapped = (x) => !!(D.mappedProvs[x.id] && D.mappedProvs[x.id].size);
const isProcessed = (x) => !isMapped(x) && (!!x.mapped_via || D.checkedActs.has(x.id));
const isDone = (x) => isMapped(x) || isProcessed(x);
// done, todo (public text, not yet processed), closed (text not available), for acts with requirements
export const reqPart = (x) => (isDone(x) ? "done" : x.text_access === "restricted" ? "closed" : "todo");
export function reqStats(acts = reqActs()) {
  const n = { acts, done: [], mapped: [], processed: [], todo: [], closed: [] };
  acts.forEach((x) => { const p = reqPart(x); n[p].push(x); if (p === "done") n[isMapped(x) ? "mapped" : "processed"].push(x); });
  n.open = n.done.length + n.todo.length; // the acts that can be mapped: done plus the work left
  return n;
}
export const sParam = () => encodeURIComponent(S.sectors.join(",")).replace(/%2C/g, ",");
// Runs fn with some filters set (e.g. rec=false: only the mandatory acts), then puts the reader's filters back
export function withS(patch, fn) {
  const saved = Object.fromEntries(Object.keys(patch).map((k) => [k, S[k]]));
  Object.assign(S, patch);
  try { return fn(); } finally { Object.assign(S, saved); }
}
export const MANDATORY = { rec: false, all: false, q: "", drafts: true };
export const WITH_REC = { rec: true, all: false, q: "", drafts: true };
export const hasReq = (id) => !!(D.mappedProvs[id] && D.mappedProvs[id].size) || D.profileSources.has(id);
// The register's default view for the reader's profile: in force, with requirements, records hidden
export function listedActs(scope) {
  const keys = ["scope", "repealed", "pending", "context", "records"];
  const saved = Object.fromEntries(keys.map((k) => [k, S[k]]));
  Object.assign(S, { scope, repealed: false, pending: false, context: false, records: false });
  try { const exp = expandedSectors(); return D.sources.filter((s) => sourceVisible(s, exp, true)); } finally { Object.assign(S, saved); }
}
// applies_to in words: "Банки; Державний сектор і не Банки"
export const appliesText = (a) => a.split(";").filter(Boolean).map((term) => term.split("+").map((x) => {
  const neg = x.startsWith("!"), id = neg ? x.slice(1) : x;
  return (neg ? t("notWord") + " " : "") + (L(D.sectorById[id], "label") || id);
}).join(" " + t("andWord") + " ")).join("; ");
// the addressee under a provision's text: «Стосується лише» in words, when the provision is narrower than its act
// (roles in the response system, #100, among them); a provision without it binds every addressee of the act
export const addrLine = (p, cls = "prov-addr") => (p && p.applies_to ? `<p class="${cls}"><b>${esc(t("appliesOnly"))}:</b> ${esc(appliesText(p.applies_to))}</p>` : "");
// A list names an act by kind and number (an order 95/2017); the full name and date are in the
// tooltip and on the act's own card. Kinds without a number (standards, EU acts, agreements) keep their short name.
export function shortRef(src) {
  if (!src) return "";
  const kind = D.country.act_types[src.type] || {}, k = kind.short;
  if (k && src.number) {
    const yr = kind.year && src.adopted && !/\/\d{4}$/.test(src.number) ? `/${src.adopted.slice(0, 4)}` : "";
    return `${t(k)} ${src.number}${yr}`;
  }
  const ref = rawRef(src);
  const acr = ref.match(/^([A-Z][A-Za-z0-9 .-]{1,24}) \(/); // «DORA (Regulation (EU) 2022/2554)» → «DORA»
  return acr ? acr[1] : niceRef(ref);
}
export const actsInline = (ids) => `<span class="ctl-acts" title="${esc(ids.map((id) => sourceRef(D.sourceById[id])).join("\n"))}">${esc(ids.slice(0, 4).map((id) => shortRef(D.sourceById[id])).join(" · "))}${ids.length > 4 ? ` · +${ids.length - 4}` : ""}</span>`;
export function topGroup(c) {
  const ctrls = D.controlById[S.fw];
  let cur = ctrls[c.parent];
  while (cur && cur.parent && ctrls[cur.parent] && S.fw === "iso27001-2022") cur = ctrls[cur.parent];
  return cur || null;
}

// Later acts in force that amend this one: they change the requirement itself, so they always show
export function amendedBy(id) {
  return (D.relsIn[id] || []).filter((r) => r.relation === "amends" && D.sourceById[r.source_id] && IN_EFFECT(D.sourceById[r.source_id].status)).map((r) => D.sourceById[r.source_id]);
}
// The legal-basis hierarchy of the register (the same relations the chains view draws)
export const HIER_REL = new Set(["based_on", "transposes", "applies", "ensures_implementation_of"]);
export const basisOf = (id) => uniq((D.relsOut[id] || []).filter((r) => HIER_REL.has(r.relation) && D.sourceById[r.related_id]).map((r) => r.related_id));
export const mKey = (m) => linkKey(m.provision_id, m.framework_id, m.control_id);
export const verDate = (v) => { const x = /^data-(\d{4})\.(\d{2})\.(\d{2})$/.exec(v || ""); return x ? `${x[1]}-${x[2]}-${x[3]}` : ""; };
// Unchecked links of the acts written for an industry: a row of the act names it (or a narrower code), not everyone.
// Same acts as in the sample: in force, with the text on the site. These verdicts do not make an error rate.
export const industries = () => D.sectors.filter((x) => x.selectable === "yes" && (x.group === "industry" || (["status", "critical"].includes(x.group) && !D.parents[x.id].length)));

// ------------------------------------------------------------------ system level (preview)
// Where each SP 800-53 control comes from (data/sp800-53/profiles.csv):
//   baseline / sector profiles  - a column of baselines_ua.csv named by the profile id (+ <id>_params_uk);
//   plan                        - the CSF subcategories that the plan act's provisions require;
//   CSF and legislation         - the CSF subcategories that all other acts require.
// CSF subcategories expand to SP 800-53 through the NIST mapping (map_csf-2.0_sp800-53r5.csv).
export const profilesOf = (kind) => D.profiles.filter((p) => p.kind === kind).sort((a, b) => +a.sort - +b.sort);

// ------------------------------------------------------------------ legal parameters (/parameters)
// data/parameters.csv (the country's tools/parameters/extract.py): deadlines, frequencies and minimums read out of «Параметр за
// законом». Two views: the baseline profiles side by side per SP 800-53 measure, and every value in a
// table with filters. The free text of the parameter stays the source; every row links to its mapping.
export const prmProfs = () => D.country.system_baselines.acts;
// Mapping roadmap: laws first, then regulations sector by sector. Each act in force that sets requirements goes to
// the first milestone it belongs to; progress is counted from the data (acts with mapped provisions, reviewed mappings).
// Per milestone: its acts, how many of those with a text available are done (mapped or processed, reqStats), its
// mappings and how many of them a person has reviewed
export function milestoneStats() {
  const acts = reqActs();
  const MILESTONES = D.country.milestones.list;
  const fits = (r, x, sec) => r.rest || (r.types || []).includes(x.type) || (r.sectors || []).some((id) => sec.has(id));
  const buckets = MILESTONES.map(() => []);
  acts.forEach((x) => {
    const sec = new Set((D.applBySource[x.id] || []).map((a) => a.sector_id));
    buckets[MILESTONES.findIndex((r) => fits(r, x, sec))].push(x);
  });
  return MILESTONES.map(({ id }, i) => {
    const xs = buckets[i];
    const ids = new Set(xs.map((x) => x.id));
    const ms = D.mappings.filter((m) => m.control_id && D.provById[m.provision_id] && ids.has(D.provById[m.provision_id].source_id));
    const st = reqStats(xs);
    return { id, xs, done: st.done.length, open: st.open, ms, rev: ms.filter(isReviewed).length };
  });
}
