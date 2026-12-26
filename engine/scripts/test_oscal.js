// Validates the OSCAL export (_site/oscal/, engine/scripts/oscal.py) against the official OSCAL 1.2.3 JSON schemas
// (engine/tools/oscal/schemas/, NIST, public domain) and checks what the schemas cannot: unique ids in each catalog,
// relationship values from the OSCAL list, and that every map points at a control that exists in its catalogs.
//   npm install --no-save ajv@8 ajv-formats@3 && node engine/scripts/test_oscal.js [dir]
const fs = require("fs");
const path = require("path");
let Ajv, addFormats;
try {
  Ajv = require("ajv"); addFormats = require("ajv-formats");
} catch (e) {
  console.error("needs ajv: npm install --no-save ajv@8 ajv-formats@3"); process.exit(2);
}
const ROOT = path.join(__dirname, "../..");
const dir = process.argv[2] || path.join(ROOT, "_site/oscal");
const RELS = new Set(["equivalent-to", "equal-to", "subset-of", "superset-of", "intersects-with", "no-relationship"]);

function validator(schemaFile) {
  const ajv = new Ajv({ allErrors: false, strict: false, unicodeRegExp: true });
  addFormats(ajv);
  return ajv.compile(JSON.parse(fs.readFileSync(path.join(ROOT, "engine/tools/oscal/schemas", schemaFile), "utf8")));
}
const V = { catalog: validator("oscal_catalog_schema.json"), "mapping-collection": validator("oscal_mapping_schema.json") };

const problems = [];
const ids = {}; // catalog file -> Set of control ids
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
const docs = Object.fromEntries(files.map((f) => [f, JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))]));
for (const [f, doc] of Object.entries(docs)) {
  const kind = Object.keys(doc)[0];
  const v = V[kind];
  if (!v) { problems.push(`${f}: unknown root ${kind}`); continue; }
  if (!v(doc)) problems.push(`${f}: ${v.errors.slice(0, 3).map((e) => `${e.instancePath} ${e.message}`).join("; ")}`);
  if (kind === "catalog") {
    const all = new Set(), ctl = new Set();
    const walk = (x, isCtl) => {
      if (x.id) { if (all.has(x.id)) problems.push(`${f}: id ${x.id} used twice`); all.add(x.id); if (isCtl) ctl.add(x.id); }
      (x.groups || []).forEach((g) => walk(g, false));
      (x.controls || []).forEach((c) => walk(c, true));
      (x.parts || []).forEach((p) => walk(p, false));
    };
    walk(doc.catalog, false);
    ids[f] = ctl;
  }
}
for (const [f, doc] of Object.entries(docs)) {
  const mc = doc["mapping-collection"];
  if (!mc) continue;
  let n = 0;
  for (const m of mc.mappings) {
    const src = ids[m["source-resource"].href], tgt = ids[m["target-resource"].href];
    if (!src || !tgt) { problems.push(`${f}: a resource href is not a catalog in ${dir}`); break; }
    for (const mp of m.maps) {
      n++;
      if (!RELS.has(mp.relationship)) problems.push(`${f}: relationship ${mp.relationship} is not an OSCAL value`);
      mp.sources.forEach((s) => { if (!src.has(s["id-ref"])) problems.push(`${f}: source ${s["id-ref"]} not in the requirements catalog`); });
      mp.targets.forEach((t) => { if (!tgt.has(t["id-ref"])) problems.push(`${f}: target ${t["id-ref"]} not in ${m["target-resource"].href}`); });
    }
  }
  console.log(`${f}: ${mc.mappings.length} mappings, ${n} maps`);
}
Object.entries(ids).forEach(([f, s]) => console.log(`${f}: ${s.size} controls`));
if (problems.length) { console.log(`${problems.length} problems:\n` + problems.slice(0, 30).join("\n")); process.exit(1); }
console.log("OSCAL export valid against the OSCAL 1.2.3 schemas; every map points at existing controls");
