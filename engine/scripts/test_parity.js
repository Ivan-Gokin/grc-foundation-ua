// Engine parity cases: what engine/assets/js/engine.js returns for the golden personas under every reader switch the site has.
// Recorded on the current site before the rewrite (BLUEPRINT_V2 §9 item 2: the v2 engine must match the old engine.js
// on <country>/tests/parity/parity_cases.yaml). The golden SoA (engine/scripts/test_soa.js) covers the controls of the default view;
// these cases cover the rest: the sector expansion, the register with each of its switches, the acts that drive
// controls, the provisions a reader sees, and the controls with reviewed mappings only.
//   node engine/scripts/test_parity.js            compare (exit 1 on a difference); reads _site/data (run build.py first)
//   node engine/scripts/test_parity.js --update   record the current result (only after a reviewed data or engine change)
//   node engine/scripts/test_parity.js --data DIR read the tables from DIR instead of _site/data
// Each case names the engine function, its input and the expected result, so another implementation can replay it:
// lists of ids are sorted; a long list of provisions is kept as its count and the sha256 of the ids joined by "\n".
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const KrEngine = require("../assets/js/engine.js");
const yaml = require("./mini_yaml.js");
const { ROOT, COUNTRY } = require("./paths.js");
const CASES = path.join(COUNTRY, "tests/parity/parity_cases.yaml");
const PERSONAS = yaml.parse(fs.readFileSync(path.join(COUNTRY, "tests/golden/golden_personas.yaml"), "utf8"), "golden_personas.yaml").personas;

// the same CSV reader and loader as engine/scripts/test_soa.js
function csv(file) {
  const s = fs.readFileSync(file, "utf8");
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [h, ...b] = rows;
  return b.filter((r) => r.length > 1).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] || ""])));
}
function load(dir) {
  const t = (f) => csv(path.join(dir, f));
  return KrEngine.indexCore({}, {
    country: JSON.parse(fs.readFileSync(path.join(dir, "country.json"), "utf8")),
    sources: t("sources.csv"), sectors: t("sectors.csv"), appl: t("applicability.csv"),
    provs: t("provisions.csv"), maps: t("mappings.csv"),
  });
}

// The register's switches (#/sources): the default view and one case per switch the reader can turn
const BASE = { scope: "core", rec: true, repealed: false, pending: false, context: false, records: false };
const REGISTER = {
  default: {},
  "mandatory-only": { rec: false },
  "eu-tab": { scope: "reference" },
  "with-repealed": { repealed: true },
  "with-pending": { pending: true },
  "with-context": { context: true },
  "with-records": { records: true },
};
const FRAMEWORKS = ["iso27001-2022", "csf-2.0"];
const sorted = (xs) => [...new Set(xs)].sort();
const digest = (ids) => ({ count: ids.length, sha256: crypto.createHash("sha256").update(ids.join("\n")).digest("hex") });

function compute(D) {
  const E = KrEngine.create(D);
  const cases = [];
  const add = (id, fn, input, expect) => cases.push({ id, fn, input, expect });
  const profiles = [{ id: "no-profile", sectors: [] }].concat(PERSONAS);
  for (const { id, sectors } of profiles) {
    const exp = E.expandedSectors(sectors);
    add(`${id}/expanded`, "expandedSectors", { sectors }, exp ? sorted(exp) : null);
    if (exp) add(`${id}/selected-down`, "selectedDown", { sectors }, sorted(E.selectedDown(sectors)));
    for (const [name, sw] of Object.entries(REGISTER)) {
      const st = { sectors, ...BASE, ...sw };
      add(`${id}/register/${name}`, "sourceVisible", { sectors, forSources: true, st },
        D.sources.filter((s) => E.sourceVisible(s, exp, true, st)).map((s) => s.id).sort());
    }
    for (const rec of [false, true]) {
      const st = { sectors, ...BASE, rec };
      const tag = rec ? "with-recommended" : "required";
      add(`${id}/control-acts/${tag}`, "sourceVisible", { sectors, forSources: false, st },
        D.sources.filter((s) => E.sourceVisible(s, exp, false, st)).map((s) => s.id).sort());
      add(`${id}/provisions/${tag}`, "provisionVisible", { sectors, st },
        digest(Object.values(D.provById).filter((p) => E.provisionVisible(p, exp, st)).map((p) => p.id).sort()));
    }
    // the SoA filter «reviewed by a person only»: drafts and AI drafts left out
    for (const fw of FRAMEWORKS) {
      const st = { sectors, ...BASE, rec: true };
      add(`${id}/reviewed-controls/${fw}`, "driversFor", { fw, includeDrafts: false, sectors, st },
        Object.keys(E.driversFor(fw, exp, false, st)).sort());
    }
  }
  return cases;
}

function write(cases) {
  const head = `# Engine parity cases, recorded on the current site (v1, engine/assets/js/engine.js) with engine/scripts/test_parity.js --update.
# The v2 engine must give the same result on each (BLUEPRINT_V2 §9 item 2). Do not edit by hand.
#   id      persona (<country>/tests/golden/golden_personas.yaml) / what is checked / variant
#   fn      the engine.js function (create(D).fn): expandedSectors, selectedDown, sourceVisible, provisionVisible, driversFor
#   input   its arguments; «st» is the reader's switches; the data is _site/data of the commit that recorded the file
#   expect  sorted ids; provisions as {count, sha256 of the sorted ids joined by "\\n"}
# Values are JSON (a subset of YAML; engine/scripts/mini_yaml.js).
`;
  const body = cases.map((c) => `  - id: ${c.id}\n    fn: ${c.fn}\n    input: ${JSON.stringify(c.input)}\n    expect: ${JSON.stringify(c.expect)}\n`).join("");
  fs.mkdirSync(path.dirname(CASES), { recursive: true });
  fs.writeFileSync(CASES, `${head}\ncases:\n${body}`);
}

const args = process.argv.slice(2);
const dir = args.includes("--data") ? args[args.indexOf("--data") + 1] : path.join(ROOT, "_site/data");
const now = compute(load(dir));
if (args.includes("--update")) {
  write(now);
  console.log(`parity cases written: ${path.relative(ROOT, CASES)} (${now.length} cases)`);
  process.exit(0);
}
const gold = yaml.parse(fs.readFileSync(CASES, "utf8"), "parity_cases.yaml").cases;
const nowById = Object.fromEntries(now.map((c) => [c.id, c]));
const out = [];
const short = (xs) => `${xs.slice(0, 8).join(", ")}${xs.length > 8 ? ` (+${xs.length - 8})` : ""}`;
for (const g of gold) {
  const c = nowById[g.id];
  if (!c) { out.push(`${g.id}: case no longer produced`); continue; }
  delete nowById[g.id];
  if (JSON.stringify(c.input) !== JSON.stringify(g.input)) out.push(`${g.id}: input changed`);
  if (JSON.stringify(c.expect) === JSON.stringify(g.expect)) continue;
  if (Array.isArray(g.expect) && Array.isArray(c.expect)) {
    const a = new Set(g.expect), b = new Set(c.expect);
    const gone = g.expect.filter((x) => !b.has(x)), added = c.expect.filter((x) => !a.has(x));
    out.push(`${g.id}: ${[gone.length ? `missing ${short(gone)}` : "", added.length ? `extra ${short(added)}` : ""].filter(Boolean).join("; ") || "order changed"}`);
  } else out.push(`${g.id}: ${JSON.stringify(g.expect)} → ${JSON.stringify(c.expect)}`);
}
Object.keys(nowById).forEach((id) => out.push(`${id}: new case (run --update)`));
if (out.length) {
  console.log(`engine differs from the parity cases (${out.length}):\n${out.slice(0, 40).join("\n")}`);
  process.exit(1);
}
console.log(`engine matches ${gold.length} parity cases`);
