// Loading: the site's data in four files, and the indexes built from them.
import { D, linkKey } from "./core.js";
import { E } from "./model.js";
import { initQuiz } from "./profile.js";
import { indexReviews } from "./reviews.js";

// ------------------------------------------------------------------ data
// The public tables packed by engine/scripts/build.py (site_bundles) into four files, by when a page needs them:
// start.json for every page, rest.json for the register, the systems and the pages off the path, words.json (what each
// provision says) and notes.json (what the act sets for a control, the author's notes). The page names the first one with its version.
const asked = {}; // a file asked for ahead of its use (prefetch) is not fetched twice
const load = (name) => {
  const tag = document.getElementById("site-data");
  const p = asked[name] || fetch(tag ? tag.href.replace("/start.json", `/${name}.json`) : `data/site/${name}.json`)
    .then((r) => { if (!r.ok) throw new Error(`${name}.json: HTTP ${r.status}`); return r.json(); });
  delete asked[name];
  return p;
};
export const prefetch = (names) => names.forEach((n) => { asked[n] = load(n); asked[n].catch(() => {}); });
const rowsOf = ({ cols, rows }) => rows.map((r) => { const o = {}; for (let i = 0; i < cols.length; i++) o[cols[i]] = r[i]; return o; });
const by = (rows, key = "id") => Object.fromEntries(rows.map((r) => [r[key], r]));
const bySort = (rows) => rows.sort((a, b) => +a.sort - +b.sort);
const group = (rows, key) => { const out = {}; rows.forEach((r) => (out[r[key]] = out[r[key]] || []).push(r)); return out; };
const tablesOf = (file) => {
  const out = {};
  Object.entries(file.tables).forEach(([name, table]) => { out[name.replace(/\.csv$/, "")] = rowsOf(table); D.rowCounts[name] = table.rows.length; });
  return out;
};
export async function loadAll() {
  const file = await load("start");
  D.rowCounts = {};
  const T = tablesOf(file), { sources, sectors, provisions: provs, mappings: maps, policies: pols, source_relations: rels } = T;
  const country = file.country, types = T.source_types, profiles = T["sp800-53/profiles"], appl = T.applicability;
  const iso = T["controls_iso27001-2022"], csf = T["controls_csf-2.0"];
  // sources, sectors, applicability, provisions and mappings: indexed as the engine needs them (engine/assets/js/engine.js)
  // what the code has to know about the country: names, kinds of acts, notices (country.json)
  D.country = country;
  D.actNames = Object.fromEntries(["uk", "en"].map((l) => [l, country.act_names[l].map(([re, to]) => [new RegExp(re), to])]));
  KrEngine.indexCore(D, { sources, sectors, appl, provs, maps, country });
  Object.assign(E, KrEngine.create(D));
  initQuiz(T.questionnaire);
  D.sourceByEli = by(sources, "eli");
  D.types = by(types);
  D.typeOrder = types.map((r) => r.id);
  D.groups = bySort(T.sector_groups);
  D.polById = by(pols);
  // the parts of an ISMS, and the one each control belongs to
  D.topics = bySort(T.topics);
  D.topicOf = Object.fromEntries(T.control_topics.map((r) => [`${r.framework_id}|${r.control_id}`, r.topic_id]));
  D.cisBySub = {};
  T.csf_policies.forEach((r) => (D.cisBySub[r.csf_id] = D.cisBySub[r.csf_id] || []).push(r.policy_id));
  D.relsOut = group(rels, "source_id"); D.relsIn = group(rels, "related_id");
  D.frameworks = bySort(T.frameworks);
  D.orgFrameworks = D.frameworks.filter((f) => f.tier === "organisation");
  D.controls = { "iso27001-2022": bySort(iso), "csf-2.0": bySort(csf) };
  D.controlById = { "iso27001-2022": by(iso), "csf-2.0": by(csf) };
  D.profiles = profiles;
  // provisions of each act that appear in a mapping: "where the requirements live" in the chains
  D.mappedProvs = {};
  const linked = new Set(); // provisions with any mapping row, «—» (no counterpart) included
  maps.forEach((m) => {
    linked.add(m.provision_id);
    if (!m.control_id) return;
    const pr = D.provById[m.provision_id];
    if (pr) (D.mappedProvs[pr.source_id] = D.mappedProvs[pr.source_id] || new Set()).add(pr.id);
  });
  // acts whose provisions are all accounted for: each one that could be mapped (an obligation or a recommendation) has
  // a mapping row, and the rest only delegate or define (BLUEPRINT 3.4); with no control link these are «processed
  // without a counterpart» in the register chart (isProcessed)
  D.checkedActs = new Set(Object.entries(D.provsBySource).filter(([, ps]) => ps.length
    && ps.every((p) => !["substantive", "recommendation"].includes(p.provision_type) || linked.has(p.id))).map(([id]) => id));
  D.profileSources = new Set(profiles.filter((x) => x.kind === "baseline" || x.kind === "sector").map((x) => x.source_id));
  D.meta = file.meta;
  // reviews.csv: one reviewer's verdict on one link
  indexReviews(T.reviews);
  // legal parameters read out of the mappings (data/parameters.csv, /parameters)
  D.params = T.parameters;
  D.paramById = by(T.parameters);
  D.ckDocs = T.documents; // the documents that have a checklist
  D.decById = by(T.decisions);
  D.approxById = by(T.approximation, "source_id"); // what the country plans to implement; the assessments come with the rest
}
// ------------------------------------------------------------------ the rest, when a page needs it (render.js) or in the background
const join = (table, to) => rowsOf(table).forEach((r) => { if (to[r.id]) Object.assign(to[r.id], r); });
const once = (run) => { let p = null; return () => (p = p || run().catch((e) => { p = null; throw e; })); };
export const ensureRest = once(async () => {
  const file = await load("rest"), T = tablesOf(file);
  join(file.long["sources.csv"], D.sourceById);
  join(file.long["decisions.csv"], D.decById);
  D.pkg = file.package;
  // The country's approximation of EU acts (data/approximation.csv), shown on the act's row in the register
  D.approxById = by(T.approximation, "source_id");
  D.b53 = T["sp800-53/baselines_ua"];
  const pairs = (rows, key) => Object.fromEntries(Object.entries(group(rows, key)).map(([k, rs]) => [k, rs.map((r) => r.sp800_53_id)]));
  D.csfTo53 = pairs(T["sp800-53/map_csf-2.0_sp800-53r5"], "csf_id");
  D.isoTo53 = pairs(T["sp800-53/map_sp800-53r5_iso27001-2022"], "iso_id");
  D.chains = bySort(T.chains);
  D.chainSteps = group(T.chain_steps.sort((a, b) => +a.step - +b.step), "chain_id");
  // the map of the national cybersecurity system
  D.actors = bySort(T.actors);
  D.actorById = by(T.actors);
  D.actorRels = T.actor_relations;
  D.actorActs = group(T.actor_acts, "actor_id");
  D.typesByActor = {};
  Object.values(D.types).forEach((r) => { if (r.actor) (D.typesByActor[r.actor] = D.typesByActor[r.actor] || []).push(r.id); });
  // the random sample that measures the share of errors (data/review_sample.csv, engine/scripts/reviews.py sample), in its order
  D.sample = T.review_sample.map((r) => linkKey(r.provision_id, r.framework, r.control));
  D.ckItems = T.doc_checklists; // what a document must contain (/checklist)
  D.corpus = group(T["corpus-index"], "source_id");
  D.rest = true;
});
// the provisions' words alone: the search in the header needs no more
export const ensureWords = once(async () => {
  join(await load("words"), D.provById);
});
export const ensureTexts = once(async () => {
  const [notes] = await Promise.all([load("notes"), ensureWords(), ensureRest()]);
  notes.rows.forEach(([key, param, note]) => { const m = D.mapByKey[key]; if (m) { m.parameter_uk = notes.texts[param]; m.notes_uk = notes.texts[note]; } });
  D.texts = true;
});
ensureRest.files = ["rest"]; ensureTexts.files = ["rest", "words", "notes"];
