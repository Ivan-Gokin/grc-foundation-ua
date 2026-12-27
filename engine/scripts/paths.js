// Where things are, for the Node scripts: the same folders as paths.py. COUNTRY is the country's folder (country.txt at
// the top of the repository, or KRESLENYK_COUNTRY for one run).
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "../..");
const COUNTRY = path.join(ROOT, process.env.KRESLENYK_COUNTRY || fs.readFileSync(path.join(ROOT, "country.txt"), "utf8").trim());
module.exports = { ROOT, COUNTRY, SITE: path.join(ROOT, "_site") };
