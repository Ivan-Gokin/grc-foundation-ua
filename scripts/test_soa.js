// Golden SoA: the regression test for every change to the data model.
// For a fixed set of reader profiles it computes what step 6 of the SoA shows (the controls the law requires, and with the
// recommended acts) and the acts the profile sees, with the same engine as the site (assets/js/engine.js), and compares the
// result with tests/golden/soa.json. Any change of a control, a provision behind it or an act fails the test.
//   node scripts/test_soa.js            compare (exit 1 on a difference); reads data/ via the built _site (run build.py first)
//   node scripts/test_soa.js --update   write the current result as the new golden file (only after a reviewed data change)
//   node scripts/test_soa.js --data DIR read the tables from DIR instead of _site/data
const fs = require("fs");
const path = require("path");
const KrEngine = require("../assets/js/engine.js");
const ROOT = path.join(__dirname, "..");
const GOLDEN = path.join(ROOT, "tests/golden/soa.json");

// The control profiles of the multi-jurisdiction plan (docs: "КРЕСЛЕНИК для багатьох юрисдикцій", step criterion)
const PROFILES = {
  bank: ["banks", "personal-data"],
  "ki-operator": ["ki", "cii-1-2", "telecom", "personal-data"],
  authority: ["state-bodies", "public-sir", "personal-data"],
  "cloud-provider": ["cloud", "ict-suppliers", "personal-data"],
  "private-company": ["personal-data", "cloud-users"],
  "payment-institution": ["payment-providers", "personal-data"],
  // a Ukrainian SaaS company with customers in the EU: the GDPR and NIS2 (Art. 26) bind it directly
  "saas-eu": ["cloud", "personal-data", "eu-customers", "eu-digital"],
  // a Ukrainian ICT provider to EU banks: only the DORA contract terms (Art. 30) reach it
  "ict-to-eu-finance": ["ict-suppliers", "eu-fin-ict"],
  // a Ukrainian AI developer selling on the EU market (no EU establishment): AI Act provider duties, Art. 22 representative
  "ai-provider-eu": ["ai", "eu-products"],
  // a Ukrainian company using AI whose output is used in the EU: AI Act deployer duties only
  "ai-deployer-eu": ["ai-users", "eu-ai"],
  // a Ukrainian online platform with users in the EU (no EU establishment): DSA, Art. 13 representative
  "platform-eu": ["platforms", "eu-digital"],
  // a Ukrainian maker of connected devices sold in the EU: Data Act product duties, CRA
  "iot-vendor-eu": ["vendors", "eu-products"],
};
const FRAMEWORKS = ["iso27001-2022", "csf-2.0"];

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
    sources: t("sources.csv"), sectors: t("sectors.csv"), appl: t("applicability.csv"),
    provs: t("provisions.csv"), maps: t("mappings.csv"),
  });
}

// What the reader of a profile gets: per framework, control -> provisions (required by law, and with recommended acts),
// and the acts of the register they see (the «Що вимагає закон» list, scope core, in force only).
function compute(D) {
  const E = KrEngine.create(D);
  const out = {};
  for (const [name, sectors] of Object.entries(PROFILES)) {
    const base = { sectors, scope: "core", repealed: false, pending: false, context: false, records: false };
    const exp = E.expandedSectors(sectors);
    const res = { sectors: sectors.join(","), acts: [], frameworks: {} };
    res.acts = D.sources.filter((s) => E.sourceVisible(s, exp, true, { ...base, rec: true })).map((s) => s.id).sort();
    for (const fw of FRAMEWORKS) {
      const one = (rec) => {
        const dr = E.driversFor(fw, exp, true, { ...base, rec });
        return Object.fromEntries(Object.keys(dr).sort().map((c) => [c, [...new Set(dr[c].map((m) => m.provision_id))].sort()]));
      };
      res.frameworks[fw] = { required: one(false), with_recommended: one(true) };
    }
    out[name] = res;
  }
  return out;
}

function diff(a, b, where = "", out = []) {
  if (out.length > 40) return out;
  if (Array.isArray(a) && Array.isArray(b)) {
    const sa = new Set(a), sb = new Set(b);
    const gone = a.filter((x) => !sb.has(x)), added = b.filter((x) => !sa.has(x));
    if (gone.length) out.push(`${where}: missing ${gone.slice(0, 8).join(", ")}${gone.length > 8 ? ` (+${gone.length - 8})` : ""}`);
    if (added.length) out.push(`${where}: extra ${added.slice(0, 8).join(", ")}${added.length > 8 ? ` (+${added.length - 8})` : ""}`);
    return out;
  }
  if (a && b && typeof a === "object" && typeof b === "object") {
    new Set([...Object.keys(a), ...Object.keys(b)]).forEach((k) => {
      if (!(k in b)) out.push(`${where}/${k}: missing`);
      else if (!(k in a)) out.push(`${where}/${k}: extra`);
      else diff(a[k], b[k], `${where}/${k}`, out);
    });
    return out;
  }
  if (a !== b) out.push(`${where}: ${JSON.stringify(a)} → ${JSON.stringify(b)}`);
  return out;
}

const args = process.argv.slice(2);
const dir = args.includes("--data") ? args[args.indexOf("--data") + 1] : path.join(ROOT, "_site/data");
const now = compute(load(dir));
const count = (r) => Object.entries(r).map(([n, x]) => `${n}: ${x.acts.length} acts, ISO ${Object.keys(x.frameworks["iso27001-2022"].required).length}/${Object.keys(x.frameworks["iso27001-2022"].with_recommended).length}, CSF ${Object.keys(x.frameworks["csf-2.0"].required).length}/${Object.keys(x.frameworks["csf-2.0"].with_recommended).length}`).join("\n");
if (args.includes("--update")) {
  fs.mkdirSync(path.dirname(GOLDEN), { recursive: true });
  fs.writeFileSync(GOLDEN, JSON.stringify(now, null, 1) + "\n");
  console.log(`golden written: ${path.relative(ROOT, GOLDEN)}\n${count(now)}`);
  process.exit(0);
}
const gold = JSON.parse(fs.readFileSync(GOLDEN, "utf8"));
const d = diff(gold, now);
if (d.length) {
  console.log(`SoA differs from the golden file (${d.length}${d.length > 40 ? "+" : ""} differences):\n` + d.join("\n"));
  process.exit(1);
}
console.log(`SoA matches the golden file\n${count(now)}`);
