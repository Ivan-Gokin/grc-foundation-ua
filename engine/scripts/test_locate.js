// How often engine/assets/js/locate.js finds the cited paragraph: node engine/scripts/test_locate.js [--show N] [--sample P] [--source ID] [--min PCT]
// With --min, exits 1 when fewer than PCT% of the provisions with a text get a paragraph (CI uses it).
// Reads data/ via the built _site (run engine/scripts/build.py first) and the texts in corpus/.
const fs = require("fs");
const path = require("path");
const { locateIn, lines } = require("../assets/js/locate.js");
const { ROOT, COUNTRY } = require("./paths.js");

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

const args = process.argv.slice(2);
const show = args.includes("--show") ? +args[args.indexOf("--show") + 1] : 0;
const sample = args.includes("--sample") ? +args[args.indexOf("--sample") + 1] : 0;
const only = args.includes("--source") ? args[args.indexOf("--source") + 1] : "";
const idx = csv(path.join(COUNTRY, "corpus/index.csv")).filter((r) => r.text === "published" && r.file);
const bySrc = {};
idx.forEach((r) => (bySrc[r.source_id] = bySrc[r.source_id] || []).push(r));
const prov = csv(path.join(ROOT, "_site/data/provisions.csv"));
let withText = 0, found = 0;
const miss = [];
for (const p of prov) {
  if (only && p.source_id !== only) continue;
  const files = bySrc[p.source_id];
  if (!files) continue;
  withText++;
  const texts = files.map((f) => fs.readFileSync(path.join(COUNTRY, "corpus", f.file), "utf8"));
  const hit = locateIn(texts, p.ref_uk);
  if (hit) { found++; if (sample && Math.random() < sample) console.log(`${p.ref_uk.slice(0, 70)}\n    -> [${hit.how}] ${lines(texts[hit.part])[hit.start].trim().slice(0, 110)}`); }
  else miss.push(`${p.source_id} | ${p.ref_uk}`);
}
console.log(`provisions with a text: ${withText}; paragraph found: ${found} (${Math.round((100 * found) / Math.max(withText, 1))}%)`);
if (show) miss.slice(0, show).forEach((m) => console.log("  miss:", m));
const min = args.includes("--min") ? +args[args.indexOf("--min") + 1] : 0;
if (min && (100 * found) / Math.max(withText, 1) < min) { console.error(`below ${min}%`); process.exit(1); }
