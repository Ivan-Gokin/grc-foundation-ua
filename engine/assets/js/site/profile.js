// The reader's profile: the questionnaire, what is remembered, the framework to suggest.
import { D, S, go, store } from "./core.js";
import {
  MANDATORY, ancestorsOf, driversFor, expandedSectors, fwLabel, fwRow, listOf, presumed, sourceApplies, withS,
} from "./model.js";
import { SC, scData } from "./scenarios.js";

// ------------------------------------------------------------------ Craft your baseline
// Four steps. Each has short guidance (content/craft/<step>.<lang>.md) and then the answer for this reader:
// who (the questionnaire), isms (the profile, the framework and the topics), systems (the security profile of the
// information systems), take (the downloads).
// Mandatory acts and the controls they require cannot be removed; recommended ones can be accepted and the reader
// can add their own. Choices live only for this visit (nothing is stored) and end up in the download.
// The questions of step 1 come from data/questionnaire.csv: each answer, the sectors it gives, whether it is
// ticked before the reader answers and whether it clears the others. Only the questions' own wording is in the i18n files.
// «group»: a heading the answer sits under. «show_if»: the question is asked only after one of these answers
// («question:option»), as a part of the question it follows from.
export let QUIZ = {};
export let QUIZ_EXCLUSIVE = {};
export const QA = { touched: false };
let QA_START = { touched: false };
export function initQuiz(rows) {
  QUIZ = {}; QUIZ_EXCLUSIVE = {};
  rows.slice().sort((a, b) => +a.sort - +b.sort).forEach((r) => {
    const q = (QUIZ[r.question] = QUIZ[r.question] || { multi: r.multi === "yes", opts: [], labels: {}, defaults: [], showIf: listOf(r.show_if).map((x) => x.split(":")) });
    q.opts.push([r.option, listOf(r.sectors)]);
    q.labels[r.option] = r;
    if (r.exclusive === "yes") QUIZ_EXCLUSIVE[r.question] = r.option;
    if (r.default === "yes") q.defaults.push(r.option);
  });
  QA_START = { touched: false };
  Object.entries(QUIZ).forEach(([q, x]) => { QA_START[q] = x.multi ? x.defaults.slice() : x.defaults[0] || ""; });
  Object.keys(QA).forEach((k) => delete QA[k]);
  Object.assign(QA, JSON.parse(JSON.stringify(QA_START)));
}
export const quizQs = () => Object.keys(QUIZ); // in the order of the answers' «sort»
export const quizShown = (q) => !QUIZ[q].showIf.length || QUIZ[q].showIf.some(([on, id]) => [].concat(QA[on]).includes(id));
export const quizGroup = (q, id) => { const r = QUIZ[q].labels[id]; return r[`group_${S.lang}`] || r.group_uk || ""; };
export const quizLabel = (q, id) => { const r = QUIZ[q].labels[id]; return (r && (r[`label_${S.lang}`] || r.label_uk)) || id; };
export const quizSectors = () => {
  const ids = new Set(quizQs().filter(quizShown).flatMap((q) => {
    const sel = [].concat(QA[q]);
    return QUIZ[q].opts.filter(([id]) => sel.includes(id)).flatMap(([, ids]) => ids);
  }));
  // refinements (data/sectors.csv, «only_under» and «otherwise»): refinements of a kind of information hold for public-sector
  // bodies and the Defence Forces; any other holder is «state-ir», whatever the form of ownership (REV-C1)
  const REFINED = D.sectors.filter((x) => x.only_under).map((x) => x.id);
  const under = (anc) => [...ids].some((id) => !REFINED.includes(id) && ancestorsOf(id).has(anc));
  D.sectors.filter((x) => x.only_under && ids.has(x.id)).forEach((x) => {
    if (!listOf(x.only_under).some(under)) { ids.delete(x.id); listOf(x.otherwise).forEach((o) => ids.add(o)); }
  });
  for (let n = -1; n !== ids.size;) { n = ids.size; presumed().forEach(([ifId, thenId]) => { if (under(ifId)) ids.add(thenId); }); } // as expandedSectors
  return [...ids].filter((id) => D.sectorById[id]);
};
// The questionnaire's answers read back from a profile (a link or the home page's one-click types)
export function quizFromSectors() {
  if (QA.touched || !S.sectors.length) return;
  // multi-answer questions read back from the sectors; one with no match keeps its default answer («no link to the EU»)
  quizQs().filter((q) => QUIZ[q].multi).forEach((q) => {
    const hit = QUIZ[q].opts.filter(([, ids]) => ids.length && ids.some((id) => S.sectors.includes(id))).map(([id]) => id);
    QA[q] = hit.length || q === "q1" || q === "q2" ? hit : QUIZ[q].defaults.slice();
  });
  // an answer that only opens another question: ticked when that question has an answer
  quizQs().filter((q) => QUIZ[q].showIf.length && QUIZ[q].opts.some(([id, ids]) => ids.length && QA[q].includes(id))).forEach((q) => {
    if (quizShown(q)) return;
    const [on, id] = QUIZ[q].showIf.find(([o, x]) => !QUIZ[o].opts.find(([y]) => y === x)[1].length) || QUIZ[q].showIf[0];
    QA[on] = QA[on].filter((x) => x !== QUIZ_EXCLUSIVE[on]).concat(id);
  });
  // a public authority (state-bodies) reads back as the first answer only; bare public-sector as the enterprise answer
  const back = D.country.questionnaire;
  back.instead.forEach((r) => { QA[r.q] = QA[r.q].filter((x) => x !== (S.sectors.includes(r.sector) ? r.then : r.else)); });
  // a private holder of such information: state-ir without public-sector (quizSectors)
  back.holder.forEach((r) => { if (S.sectors.includes(r.sector) && !S.sectors.includes(r.not) && !QA[r.q].some((x) => r.unless.includes(x))) QA[r.q].push(r.answer); });
  quizQs().filter((q) => !QUIZ[q].multi).forEach((q) => {
    const c = QUIZ[q].opts.find(([, ids]) => ids.length && ids.some((id) => S.sectors.includes(id)));
    QA[q] = c ? c[0] : QUIZ[q].defaults[0];
  });
}
// One path in four steps: who you are, your ISMS by topic, your information systems, take it away. The reader may skip
// the ISMS; the systems are a step for those whose answers call for it, and for anyone who chooses it.
export const CRAFT_STEPS = ["who", "isms", "systems", "take"];
export const stepNo = (key) => CRAFT_STEPS.indexOf(key) + 1;
// Addresses from before: the wizard had six steps (numbered), then eight (named). Each now has a place on the path; the
// acts and their issuers are in the topic of obligations.
const OLD_STEPS = { about: "who", profile: "isms", actors: "isms", framework: "isms", acts: "isms", soa: "isms", landscape: "risks", scenarios: "risks" };
const OLD_NUMBERS = ["about", "profile", "actors", "framework", "acts", "soa"];
export function oldStep(v) {
  const name = OLD_STEPS[v] ? v : OLD_NUMBERS[Math.min(Math.max(parseInt(v, 10) || 1, 1), OLD_NUMBERS.length) - 1];
  return { step: OLD_STEPS[name], topic: ["actors", "acts"].includes(name) ? "obligations" : "", name };
}
export const CRAFT_FROM = { context: "profile", actors: "actors", standard: "framework", requirements: "acts", soa: "soa" }; // guide chapters that became steps
export const CR = { recActs: new Set(), euActs: new Set(), picked: new Set(), unpicked: new Set(), fwChosen: false, dirty: false, soaFilter: "all",
  noIsms: false, sysOwn: false, baseline: "", carry: "", sysAdd: new Set(), sysDrop: new Set() }; // the ISMS skipped; the systems chosen though no answer calls for them; the security profile picked by hand; what is carried
// over from the ISMS into it («both» or «all»), and the controls added to it and taken out one by one
export const W = { sectors: null, fw: null }; // the wizard's own profile and framework (Explore keeps its filters in S)
// choices made after the questions; once there are any, leaving the page asks first
export const markDirty = () => { CR.dirty = true; };
window.addEventListener("beforeunload", (e) => { if (CR.dirty) { e.preventDefault(); e.returnValue = ""; } });
// The profile is remembered in this browser only when the reader asks (the box in the profile line); reset forgets it
export const PROFILE_KEY = "grc-profile";
export const LAST_STEP_KEY = "grc-last-step"; // only the name of the step last seen, for «Продовжити» in the header
export const rememberedProfile = () => { try { const v = JSON.parse(store.get(PROFILE_KEY) || "null"); return v && Array.isArray(v.sectors) ? v : null; } catch (e) { return null; } };
export const saveProfile = () => store.set(PROFILE_KEY, JSON.stringify({ sectors: S.sectors, fw: CR.fwChosen ? S.fw : "" }));
export function craftReset(to) {
  store.set(PROFILE_KEY, "");
  Object.assign(QA, JSON.parse(JSON.stringify(QA_START)));
  ["recActs", "euActs", "picked", "unpicked", "sysAdd", "sysDrop"].forEach((k) => CR[k].clear());
  Object.assign(CR, { fwChosen: false, dirty: false, soaFilter: "all", noIsms: false, sysOwn: false, baseline: "", carry: "" });
  Object.assign(W, { sectors: null, fw: null });
  S.sectors = [];
  if (scData) SC.reg = null;
  go(to || "craft#step=who");
}
// How many controls of a framework have legal drivers for this profile (mandatory acts only)
export const lawCount = (fw) => withS(MANDATORY, () => Object.keys(driversFor(fw, expandedSectors(), true)).length);
// The framework the profile points to, and why: the sector rule, unless the acts mapped so far give that framework
// nothing and the other one something. Returns [framework, reason key, reason arguments, note key].
// The rules are the country's (country.json, «framework_rules»); each reason names only an act that reaches the profile.
export function recFw() {
  const exp = expandedSectors();
  const has = (id) => !!exp && exp.has(id);
  const actApplies = (id) => !D.sourceById[id] || sourceApplies(D.sourceById[id], exp);
  const r = D.country.framework_rules.list.find((x) => (!x.is || x.is.some(has)) && (!x.not || !x.not.some(has))
    && (!x.ticked || S.sectors.some((id) => x.ticked.includes(id))) && (!x.act || actApplies(x.act)));
  const rule = [r.fw, r.why];
  const other = rule[0] === "csf-2.0" ? "iso27001-2022" : "csf-2.0";
  const n = lawCount(rule[0]), m = lawCount(other);
  if (!n && m) return [other, "fwWhyCoverage", [fwLabel(fwRow(other)), m, fwLabel(fwRow(rule[0]))], ""];
  return [rule[0], rule[1], [], !n && !m ? "fwNoneMapped" : ""];
}
