// Where things are, for the Node scripts: the same folders as paths.py. COUNTRY is the country's folder (the first line of
// country.txt at the top of the repository, or KRESLENYK_COUNTRY for one run); SHARED are the folders of shared law (its other lines).
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "../..");
const [first, ...others] = fs.readFileSync(path.join(ROOT, "country.txt"), "utf8").split(/\s+/).filter(Boolean);
const COUNTRY = path.join(ROOT, process.env.KRESLENYK_COUNTRY || first);
const SHARED = others.map((d) => path.join(ROOT, d));
// the ledgers of the texts, and the file of a text from its path in the ledger (paths.py, Corpus)
const corpusLedgers = () => [COUNTRY, ...SHARED].map((d) => path.join(d, "corpus/index.csv")).filter((f) => fs.existsSync(f));
const corpusFile = (rel) => {
  const mine = path.join(COUNTRY, "corpus", rel), shared = SHARED.find((d) => rel.startsWith(path.basename(d) + "/"));
  return shared && !fs.existsSync(mine) ? path.join(shared, "corpus", rel.slice(path.basename(shared).length + 1)) : mine;
};
module.exports = { ROOT, COUNTRY, SHARED, SITE: path.join(ROOT, "_site"), corpusLedgers, corpusFile };
