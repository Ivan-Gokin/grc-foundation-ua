// Loading: every table the site reads, and the indexes built from them.
import { D, FILES, linkKey, loadCsv } from "./core.js";
import { E, mKey } from "./model.js";
import { initQuiz } from "./profile.js";
import { indexReviews } from "./reviews.js";

// ------------------------------------------------------------------ data
// Everything the pages need, fetched at once. provisions and mappings come from the site's lighter copies (data/site/,
// engine/scripts/build.py); the mappings' texts (parameter set by law, notes) load separately, see ensureTexts().
const optional = (p, empty) => p.catch(() => empty);
export async function loadAll() {
  const json = (f) => fetch(`data/${f}`).then((r) => r.json());
  const [tables, revs, cix, meta, pkg, params, ckDocs, ckItems, sample, country] = await Promise.all([Promise.all(FILES.map(loadCsv)),
    optional(loadCsv("reviews.csv"), []), optional(loadCsv("corpus-index.csv"), []),
    optional(json("meta.json"), null), optional(json("datapackage.json"), null), optional(loadCsv("parameters.csv"), []),
    optional(loadCsv("documents.csv"), []), optional(loadCsv("doc_checklists.csv"), []), optional(loadCsv("review_sample.csv"), []), json("country.json")]);
  const by = (rows, key = "id") => Object.fromEntries(rows.map((r) => [r[key], r]));
  const [sources, types, sectors, groups, appl, rels, provs, maps, fws, iso, csf, b53, m53, mIso, profiles, chains, steps, actors, actorRels, actorActs, decs, pols, csfPols, quiz, approx, topics, ctlTopics] = tables;
  // sources, sectors, applicability, provisions and mappings: indexed as the engine needs them (engine/assets/js/engine.js)
  // what the code has to know about the country: names, kinds of acts, notices (country.json)
  D.country = country;
  D.actNames = Object.fromEntries(["uk", "en"].map((l) => [l, country.act_names[l].map(([re, to]) => [new RegExp(re), to])]));
  KrEngine.indexCore(D, { sources, sectors, appl, provs, maps, country });
  Object.assign(E, KrEngine.create(D));
  initQuiz(quiz);
  D.sourceByEli = by(sources, "eli");
  D.types = by(types);
  D.typeOrder = types.map((r) => r.id);
  D.groups = groups.sort((a, b) => +a.sort - +b.sort);
  D.decById = by(decs);
  // The country's approximation of EU acts (data/approximation.csv), shown on the act's row in the register
  D.approxById = by(approx, "source_id");
  D.polById = by(pols);
  // the parts of an ISMS, and the one each control belongs to
  D.topics = topics.sort((a, b) => +a.sort - +b.sort);
  D.topicOf = Object.fromEntries(ctlTopics.map((r) => [`${r.framework_id}|${r.control_id}`, r.topic_id]));
  D.cisBySub = {};
  csfPols.forEach((r) => (D.cisBySub[r.csf_id] = D.cisBySub[r.csf_id] || []).push(r.policy_id));
  D.relsOut = {}; D.relsIn = {};
  rels.forEach((r) => {
    (D.relsOut[r.source_id] = D.relsOut[r.source_id] || []).push(r);
    (D.relsIn[r.related_id] = D.relsIn[r.related_id] || []).push(r);
  });
  D.frameworks = fws.sort((a, b) => +a.sort - +b.sort);
  D.orgFrameworks = D.frameworks.filter((f) => f.tier === "organisation");
  D.controls = { "iso27001-2022": iso.sort((a, b) => +a.sort - +b.sort), "csf-2.0": csf.sort((a, b) => +a.sort - +b.sort) };
  D.controlById = { "iso27001-2022": by(iso), "csf-2.0": by(csf) };
  D.b53 = b53;
  D.profiles = profiles;
  D.chains = chains.sort((a, b) => +a.sort - +b.sort);
  // the map of the national cybersecurity system
  D.actors = actors.sort((a, b) => +a.sort - +b.sort);
  D.actorById = by(actors);
  D.actorRels = actorRels;
  D.actorActs = {};
  actorActs.forEach((r) => (D.actorActs[r.actor_id] = D.actorActs[r.actor_id] || []).push(r));
  D.typesByActor = {};
  types.forEach((r) => { if (r.actor) (D.typesByActor[r.actor] = D.typesByActor[r.actor] || []).push(r.id); });
  D.chainSteps = {};
  steps.forEach((r) => (D.chainSteps[r.chain_id] = D.chainSteps[r.chain_id] || []).push(r));
  Object.values(D.chainSteps).forEach((list) => list.sort((a, b) => +a.step - +b.step));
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
  D.csfTo53 = {};
  m53.forEach((r) => (D.csfTo53[r.csf_id] = D.csfTo53[r.csf_id] || []).push(r.sp800_53_id));
  D.isoTo53 = {};
  mIso.forEach((r) => (D.isoTo53[r.iso_id] = D.isoTo53[r.iso_id] || []).push(r.sp800_53_id));
  D.meta = meta; D.pkg = pkg;
  D.rowCounts = Object.fromEntries(FILES.map((f, i) => [f.replace(/^site\//, ""), tables[i].length]));
  // the reviews and the source ledger are optional, so a site built before they existed still opens
  indexReviews(revs);
  D.rowCounts["reviews.csv"] = revs.length;
  // the random sample that measures the share of errors (data/review_sample.csv, engine/scripts/reviews.py sample), in its order
  D.sample = sample.map((r) => linkKey(r.provision_id, r.framework, r.control));
  D.rowCounts["review_sample.csv"] = sample.length;
  // legal parameters read out of the mappings (data/parameters.csv, /parameters); optional like the reviews
  D.params = params;
  D.paramById = by(params);
  D.rowCounts["parameters.csv"] = params.length;
  // what a document must contain (data/documents.csv, data/doc_checklists.csv, /checklist); optional like the reviews
  D.ckDocs = ckDocs; D.ckItems = ckItems;
  D.rowCounts["documents.csv"] = ckDocs.length; D.rowCounts["doc_checklists.csv"] = ckItems.length;
  D.corpus = {};
  cix.forEach((r) => (D.corpus[r.source_id] = D.corpus[r.source_id] || []).push(r));
}
// The mappings' texts (parameter set by law, notes) and the provisions' words and caveats: pages that show or export them wait
// for them; the rest do not. fetchTexts() starts the download (at boot, for a page that needs them), ensureTexts()
// puts them into the loaded data.
let textsFetch = null, textsLoading = null, wordsLoading = null;
// the provisions' words alone: the search in the header needs no more
export const ensureWords = () => (wordsLoading = wordsLoading || loadCsv("site/provision_texts.csv")
  .then((rows) => { rows.forEach((r) => { const pr = D.provById && D.provById[r.id]; if (pr) Object.assign(pr, r); }); return rows; })
  .catch((e) => { wordsLoading = null; throw e; }));
export const fetchTexts = () => (textsFetch = textsFetch || Promise.all([loadCsv("site/mapping_texts.csv"), ensureWords()])
  .catch((e) => { textsFetch = null; throw e; }));
export function ensureTexts() {
  if (!textsLoading) textsLoading = fetchTexts().then(([maps, notes]) => {
    maps.forEach((r) => { const m = D.mapByKey[mKey(r)]; if (m) { m.parameter_uk = r.parameter_uk; m.notes_uk = r.notes_uk; } });
    notes.forEach((r) => { const pr = D.provById[r.id]; if (pr) Object.assign(pr, r); });
    D.texts = true;
  }).catch((e) => { textsLoading = null; throw e; });
  return textsLoading;
}
