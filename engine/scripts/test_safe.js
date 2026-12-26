// The site's export and page guards (engine/assets/js/safe.js): node engine/scripts/test_safe.js, exit 1 on a failure.
// CSV: a cell a spreadsheet would run as a formula (OWASP «CSV injection») gets a leading ', a lone sign and a plain
// number stay as they are, csvPlain() undoes exactly that change. Links: javascript:, vbscript: and non-picture data:
// are unsafe however they are spelled. sanitizeHtml() needs a DOM and is checked in the browser (SECURITY.md).
const { csvCell, csvSafe, csvPlain, unsafeUrl } = require("../assets/js/safe.js");

const cases = [
  // [value, the cell as written]
  ["=HYPERLINK(\"http://x\",\"y\")", "\"'=HYPERLINK(\"\"http://x\"\",\"\"y\"\")\""], // then quoted for its comma and quotes
  ["=1+1", "'=1+1"],
  ["+cmd|' /C calc'!A0", "'+cmd|' /C calc'!A0"],
  ["-2+3+cmd|' /C calc'!A0", "'-2+3+cmd|' /C calc'!A0"],
  ["@SUM(1+1)*cmd|' /C calc'!A0", "'@SUM(1+1)*cmd|' /C calc'!A0"],
  ["\t=1+1", "'\t=1+1"],
  ["\r=1+1", "\"'\r=1+1\""],
  ["- a reviewer's note", "'- a reviewer's note"],
  ["-", "-"], // the placeholder
  ["=", "="], // the «=» operator of data/parameters.csv
  ["+", "+"],
  ["-3", "-3"],
  ["+380", "+380"],
  ["-0,5", "\"-0,5\""], // a plain number, quoted only for its comma
  ["0.25", "0.25"],
  ["A.5.1", "A.5.1"],
  ["—", "—"],
  ["", ""],
  [null, ""],
  [undefined, ""],
  [42, "42"],
  ["a, b", "\"a, b\""],
  ["say \"hi\"", "\"say \"\"hi\"\"\""],
  ["x;y", "\"x;y\""],
  ["line\nbreak", "\"line\nbreak\""],
  ["ПКМУ № 1533", "ПКМУ № 1533"],
];
const fails = [];
for (const [v, want] of cases) {
  const got = csvCell(v);
  if (got !== want) fails.push(`csvCell(${JSON.stringify(v)}) = ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
  const back = csvPlain(csvSafe(v));
  if (back !== String(v == null ? "" : v)) fails.push(`csvPlain(csvSafe(${JSON.stringify(v)})) = ${JSON.stringify(back)}`);
}
// a value that starts with ' but is not one csvSafe() wrote stays as typed
for (const v of ["'quoted'", "'", "'-", "'3"]) if (csvPlain(v) !== v) fails.push(`csvPlain(${JSON.stringify(v)}) changed a typed value`);
const urls = [
  ["javascript:alert(1)", true], [" JaVaScRiPt:alert(1)", true], ["java\tscript:alert(1)", true], ["\u0001javascript:x", true],
  ["vbscript:x", true], ["data:text/html,<script>alert(1)</script>", true], ["data:image/svg+xml,<svg onload=x>", true],
  ["data:image/png;base64,AAAA", false], ["https://example.org/", false], ["#/sources?lang=uk", false], ["laws/ua-cmu-518-2019/", false],
  ["mailto:a@b.c", false], ["", false],
];
for (const [u, bad] of urls) if (unsafeUrl(u) !== bad) fails.push(`unsafeUrl(${JSON.stringify(u)}) = ${!bad}, want ${bad}`);
if (fails.length) {
  console.log("safe.js: FAILED\n  " + fails.join("\n  "));
  process.exit(1);
}
console.log(`safe.js: ok (${cases.length} CSV cells, ${urls.length} links)`);
