// End-to-end smoke tests of the built site in a real browser (Playwright, Chromium): the user's paths through it
// (personas in ua/tests/golden/golden_personas.yaml).
//   1 questionnaire  the step-1 answers of every persona that has them give exactly its profile (sectors)
//   2 topics         every control stands in one topic with its lock, and so does every requirement without a control and every value
//   3 soa-export     the last step's CSV holds the controls the golden SoA requires, and the XLSX is a workbook
//     systems        the step of the systems: its profile, the way to it past the ISMS, and the file without the ISMS
//     translations   both frameworks: every row of the data is there, a changed word is marked, the choice stays in the address
//   4 old-links      addresses of the former wizard and of the pages that are gone open the right place; what the reader chose
//     keeps-choices  survives the threats pages, a reload and a redraw
//     addresses      every page opens at its own address, the way between them loads nothing again, and no answer is sent
//   5 register       the register (sources) lists the acts the golden SoA names, for every persona
//   6 review         a mapping review is marked, signed and downloaded, and the file passes engine/scripts/reviews.py check
//     search         everyday words lead to controls, and the name of a control or an act still comes first
//   7 no-egress      every view, in Ukrainian and English, renders with no script error and no request off the site
// Every test also fails on a request to another host or a script error (zero-egress: nothing leaves the browser).
//   python3 engine/scripts/build.py && node ua/tests/test_e2e.js        run all (serves _site/ on a local port)
//   node ua/tests/test_e2e.js --only register,review              run some
// Needs the «playwright» package and its Chromium (CI: npm install playwright, npx playwright install chromium).
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { execFileSync } = require("child_process");
const { chromium } = require("playwright");
const yaml = require("../../engine/scripts/mini_yaml.js");

const { ROOT, COUNTRY, SITE } = require("../../engine/scripts/paths.js");
const PERSONAS = yaml.parse(fs.readFileSync(path.join(COUNTRY, "tests/golden/golden_personas.yaml"), "utf8"), "golden_personas.yaml").personas;
const GOLDEN = JSON.parse(fs.readFileSync(path.join(COUNTRY, "tests/golden/soa.json"), "utf8"));
const TIMEOUT = 30000;

// --- a static server for _site/ (the site is plain files; no Python needed) -------------------------------------
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".csv": "text/csv", ".md": "text/markdown", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon",
  ".xml": "application/xml", ".txt": "text/plain", ".woff2": "font/woff2", ".yaml": "text/yaml", ".zip": "application/zip" };
function serve() {
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (rel.endsWith("/")) rel += "index.html";
    if (!path.extname(rel) && fs.existsSync(path.join(SITE, `${path.normalize(rel)}.html`))) rel += ".html"; // as GitHub Pages does
    const file = path.join(SITE, path.normalize(rel));
    if (!file.startsWith(SITE) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" }); res.end(fs.readFileSync(path.join(SITE, "404.html"))); return; }
    res.writeHead(200, { "Content-Type": (TYPES[path.extname(file)] || "application/octet-stream") + "; charset=utf-8" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

// --- helpers ------------------------------------------------------------------------------------------------------
function parseCsv(s) {
  s = s.replace(/^\ufeff/, "");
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
const setDiff = (want, got) => {
  const w = new Set(want), g = new Set(got);
  const missing = [...w].filter((x) => !g.has(x)), extra = [...g].filter((x) => !w.has(x));
  const short = (xs) => `${xs.slice(0, 6).join(", ")}${xs.length > 6 ? ` (+${xs.length - 6})` : ""}`;
  return [missing.length ? `missing [${short(missing)}]` : "", extra.length ? `extra [${short(extra)}]` : ""].filter(Boolean).join(", ");
};
const sectorsOf = (url) => decodeURIComponent((url.match(/[?&#]s=([^&]*)/) || [, ""])[1]).split(",").filter(Boolean);

// A fresh browser context per check (nothing kept between personas: the site keeps choices for the visit),
// watching every request and script error.
async function withPage(browser, base, fails, label, fn) {
  const ctx = await browser.newContext({ acceptDownloads: true, locale: "uk-UA", serviceWorkers: "block" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(TIMEOUT);
  const origin = new URL(base).origin;
  page.on("request", (r) => {
    const u = r.url();
    if (!u.startsWith(origin) && !/^(data|blob|about):/.test(u)) fails.push(`${label}: request off the site: ${u.slice(0, 120)}`);
  });
  page.on("pageerror", (e) => fails.push(`${label}: script error: ${e.message.slice(0, 200)}`));
  page.on("console", (m) => { if (m.type() === "error") fails.push(`${label}: console error: ${m.text().slice(0, 200)}`); });
  try { await fn(page); } catch (e) { fails.push(`${label}: ${e.message.split("\n")[0]}`); }
  await ctx.close();
}
// a link inside the site: the page is not loaded again, as when the reader clicks one
const follow = (page, href) => page.evaluate((h) => { const a = document.body.appendChild(document.createElement("a")); a.href = h; a.click(); a.remove(); }, href);
async function download(page, selector) {
  const [d] = await Promise.all([page.waitForEvent("download"), page.click(selector)]);
  return { name: d.suggestedFilename(), file: await d.path() };
}

// --- the tests ----------------------------------------------------------------------------------------------------
// the threats can be switched off ("scenarios" in data/meta.json): their addresses then lead to the path
const SCEN_STATE = JSON.parse(fs.readFileSync(path.join(SITE, "data", "meta.json"), "utf8")).scenarios, SCEN = SCEN_STATE !== "off";

const TESTS = {
  async questionnaire(browser, base, fails) {
    const withAnswers = PERSONAS.filter((x) => x.answers);
    for (const p of withAnswers) {
      await withPage(browser, base, fails, `questionnaire/${p.id}`, async (page) => {
        await page.goto(`${base}craft#step=who`);
        await page.waitForSelector("#q-go");
        await page.$$eval("details.q-group", (ds) => ds.forEach((d) => { d.open = true; }));
        for (const box of await page.$$("#app input[type=checkbox]:checked")) if (await box.isVisible()) await box.uncheck(); // clear the defaults
        for (const [q, val] of Object.entries(p.answers)) for (const v of [].concat(val)) await page.check(`input[name="${q}"][value="${v}"]`);
        await page.click("#q-go");
        await page.waitForURL(/step=isms/);
        const d = setDiff(p.sectors, sectorsOf(page.url()));
        if (d) fails.push(`questionnaire/${p.id}: the answers give another profile: ${d}`);
        // the same answers read back from the profile: the questions opened again and sent on give the same sectors
        await page.goto(`${base}craft#step=who&s=${sectorsOf(page.url()).join(",")}`);
        await page.waitForSelector("#q-go");
        await page.click("#q-go");
        await page.waitForURL(/step=isms/);
        const e = setDiff(p.sectors, sectorsOf(page.url()));
        if (e) fails.push(`questionnaire/${p.id}: read back from the profile, the answers give another one: ${e}`);
      });
    }
    return `${withAnswers.length} personas answered`;
  },

  async "quiz-parts"(browser, base, fails) {
    const bad = (x) => fails.push(`quiz-parts: ${x}`);
    await withPage(browser, base, fails, "quiz-parts", async (page) => {
      await page.goto(`${base}craft#step=who`);
      await page.waitForSelector("#q-go");
      const shown = (q) => page.isVisible(`fieldset[data-q="${q}"]`);
      if (await shown("q9") || await shown("q5")) bad("a question that follows from an answer is asked before it");
      await page.check('input[name="q7"][value="cii"]');
      if (!(await shown("q9")) || await shown("q5")) bad("a supplier of critical infrastructure is asked for the risk level only");
      await page.check('input[name="q7"][value="eu"]');
      await page.check('input[name="q5"][value="customers"]');
      await page.uncheck('input[name="q7"][value="eu"]');
      if (await shown("q5")) bad("the EU question stays after its answer is cleared");
      await page.click("#q-go");
      await page.waitForURL(/step=isms/);
      if (sectorsOf(page.url()).includes("eu-customers")) bad("an answer to a hidden question counts");
    });
    return "the parts of the questionnaire follow the answers";
  },

  async "eu-ways"(browser, base, fails) {
    const bad = (x) => fails.push(`eu-ways: ${x}`);
    await withPage(browser, base, fails, "eu-ways", async (page) => {
      const ids = () => page.$$eval("table.sources tbody tr", (rs) => rs.map((r) => r.id.slice(4)));
      const open = async (way) => { await page.goto(`${base}sources#scope=reference&s=&way=${way}`); await page.waitForSelector(".ways a[aria-current]"); };
      await open("carried");
      const carried = await ids();
      if (!carried.includes("eu-dir-2022-2555") || carried.includes("eu-reg-2024-2847")) bad(`carried over into national law: ${carried}`);
      await open("outside");
      const outside = await ids();
      if (!outside.includes("eu-reg-2024-2847") || outside.includes("eu-dir-2015-2366")) bad(`applies outside the EU: ${outside}`);
      await page.goto(`${base}craft#lang=uk&s=banks,personal-data,cloud,eu-customers,eu-digital&step=isms&topic=obligations`);
      await page.waitForSelector('[data-fold="eu-ways"]', { state: "attached" });
      const text = await page.$eval('[data-fold="eu-ways"]', (d) => d.textContent);
      if (!text.includes("2016/679") || !text.includes("178")) bad("the profile's EU requirements miss the GDPR or the NBU act aligned with DORA");
    });
    return "EU acts are told apart by the way they reach the reader";
  },

  async topics(browser, base, fails) {
    const KrEngine = require("../../engine/assets/js/engine.js");
    const t = (f) => parseCsv(fs.readFileSync(path.join(SITE, "data", f), "utf8"));
    const D = KrEngine.indexCore({}, { country: JSON.parse(fs.readFileSync(path.join(SITE, "data/country.json"), "utf8")),
      sources: t("sources.csv"), sectors: t("sectors.csv"), appl: t("applicability.csv"), provs: t("provisions.csv"), maps: t("mappings.csv") });
    const E = KrEngine.create(D), params = t("parameters.csv");
    const table = parseCsv(fs.readFileSync(path.join(SITE, "data/control_topics.csv"), "utf8"));
    let n = 0, nv = 0;
    for (const p of PERSONAS) {
      for (const fw of ["iso27001-2022", "csf-2.0"]) {
        const label = `topics/${p.id}/${fw}`;
        await withPage(browser, base, fails, label, async (page) => {
          await page.goto(`${base}craft#lang=uk&s=${p.sectors.join(",")}&step=isms&fw=${fw}&fwc=1`);
          await page.click("#tp-open");
          const got = await page.$$eval("details.topic[data-topic]", (ts) => ts.flatMap((x) => [...x.querySelectorAll(".soa-row")].map((r) =>
            ({ topic: x.dataset.topic, id: r.querySelector(".ctl-id").textContent, law: r.classList.contains("soa-required"), locked: !r.querySelector("input[data-pick]") }))));
          const mine = table.filter((r) => r.framework_id === fw);
          const key = (r) => `${r.topic}|${r.id}`;
          if (new Set(got.map((r) => r.id)).size !== got.length) fails.push(`${label}: a control is shown twice`);
          const d = setDiff(mine.map((r) => `${r.topic_id}|${r.control_id}`), got.map(key));
          if (d) fails.push(`${label}: controls in the topics: ${d}`);
          const want = Object.keys(GOLDEN[p.id].frameworks[fw].required);
          const e = setDiff(want, got.filter((r) => r.law && r.locked).map((r) => r.id));
          if (e) fails.push(`${label}: controls locked by law differ from the golden SoA: ${e}`);
          // the count on the filter says the same
          const pill = (await page.locator('[data-fn="required"]').innerText()).trim();
          if (+pill !== want.length) fails.push(`${label}: the page says ${pill} required, the golden SoA ${want.length}`);
          // counted here from the data: the requirements no control covers, and the values the law sets
          const st = { sectors: p.sectors, scope: "core", rec: false }, exp = E.expandedSectors(p.sectors);
          const gaps = D.mappings.filter((m) => m.framework_id === fw && !m.control_id && m.relationship === "no_relationship"
            && D.provById[m.provision_id].provision_type !== "definitional" && E.provisionVisible(D.provById[m.provision_id], exp, st)).length;
          const gapsOn = await page.locator("#topic-obligations .gap-list > li").count();
          if (gaps !== gapsOn) fails.push(`${label}: ${gapsOn} requirements without a control on the page, ${gaps} in the data`);
          const topicOf = Object.fromEntries(table.map((r) => [`${r.framework_id}|${r.control_id}`, r.topic_id]));
          const values = new Set(params.filter((r) => E.provisionVisible(D.provById[r.provision_id], exp, st)
            && (!r.addressee || E.termsFor(r.addressee, exp, E.selectedDown(p.sectors)).length))
            .map((r) => [topicOf[`${r.framework_id}|${r.control_id}`], r.measure, r.subject, r.kind, r.operator, r.value, r.unit, r.provision_id.split(":")[0], r.condition_uk].join("|"))).size;
          const valuesOn = await page.locator("details.topic[data-topic] .tpv-l").count();
          if (values !== valuesOn) fails.push(`${label}: ${valuesOn} values set by law on the page, ${values} in the data`);
          // «required by law» must show all of that too
          await page.click('[data-sf="required"]');
          const law = await page.evaluate(() => ({ gaps: document.querySelectorAll("#topic-obligations .gap-list > li").length, values: document.querySelectorAll("details.topic[data-topic] .tpv-l").length,
            acts: !!document.querySelector("#topic-obligations #craft-mandatory li"), ids: [...document.querySelectorAll(".soa-row .ctl-id")].map((x) => x.textContent) }));
          if (law.gaps !== gaps || law.values !== values || !law.acts) fails.push(`${label}: the filter «required» shows ${law.gaps} of ${gaps} requirements without a control, ${law.values} of ${values} values, acts: ${law.acts}`);
          const g = setDiff(want, law.ids);
          if (g) fails.push(`${label}: controls under the filter «required»: ${g}`);
          n += want.length + gaps; nv += values;
        });
      }
    }
    return `${n} requirements and ${nv} values of ${PERSONAS.length} personas in their topics`;
  },

  async systems(browser, base, fails) {
    const bad = (x) => fails.push(`systems: ${x}`);
    const table = parseCsv(fs.readFileSync(path.join(SITE, "data/sp800-53/baselines_ua.csv"), "utf8"));
    const profile = (id) => table.filter((r) => r[id] === "yes").map((r) => r.id);
    const inProfile = (page) => page.$$eval("#sys-list details.topic", (ds) => ds.flatMap((d) => [...d.querySelectorAll(".topic-body > .sys-list > li > .ctl-id")].map((x) => x.textContent)));
    const byFile = async (page) => {
      const f = await download(page, "#soa-csv");
      return { name: f.name, ids: parseCsv(fs.readFileSync(f.file, "utf8")).filter((r) => r["Застосовний (так/ні)"] === "так").map((r) => Object.values(r)[0]) };
    };
    // a supplier of state systems goes past the ISMS: only the systems on the page and in the file
    await withPage(browser, base, fails, "systems/skip", async (page) => {
      const hash = () => new URL(page.url()).hash;
      await page.goto(`${base}craft#lang=uk&step=who`);
      await page.waitForSelector("#q-go");
      if (await page.isVisible("#q-sys")) bad("the systems are asked for before any answer");
      await page.goto(`${base}craft#lang=uk&step=who&s=state-suppliers-3`);
      await page.waitForSelector("#q-sys:not([hidden])");
      await page.click("#q-sys-go");
      await page.waitForSelector("#sys-skipped");
      if (!hash().includes("step=systems") || !hash().includes("isms=0")) bad(`skipping the ISMS opened ${hash()}`);
      const on = await inProfile(page);
      const said = +(await page.innerText("#sys-count")).match(/\d+/)[0];
      if (said !== profile("dsk").length) bad(`the page says ${said} controls in the profile, the data ${profile("dsk").length}`);
      const missing = profile("dsk").filter((x) => !new Set(on).has(x));
      if (missing.length) bad(`profile controls not on the page: ${missing.slice(0, 5).join(", ")}`);
      await page.evaluate(() => { window.onbeforeunload = null; });
      await page.reload();
      await page.waitForSelector("#sys-skipped");
      await page.click("#to-take");
      await page.waitForSelector("#soa-csv");
      const f = await byFile(page);
      if (!f.name.startsWith("sp800-53_")) bad(`the file without the ISMS is called ${f.name}`);
      const d = setDiff(profile("dsk"), f.ids);
      if (d) bad(`the file without the ISMS: ${d}`);
      const x = await download(page, "#soa-xlsx");
      if (!x.name.startsWith("sp800-53_") || fs.readFileSync(x.file).subarray(0, 2).toString("latin1") !== "PK") bad(`${x.name} is not a workbook`);
      // and back: the ISMS returns with its step
      await page.click(`.tk-list a[href*="step=isms"]`);
      await page.waitForSelector("#topics details.topic");
      await page.click("#to-next");
      await page.waitForSelector("#sys-list details.topic");
      if (hash().includes("isms=0") || await page.locator("#sys-skipped").count()) bad("the ISMS stays skipped after its step was opened");
      // another profile picked by hand survives the next step
      await page.selectOption("#base-select", "high");
      await page.click("#to-take");
      await page.waitForSelector("#soa-csv");
      if (!hash().includes("b=high")) bad(`the profile picked by hand is lost: ${hash()}`);
      if ((await byFile(page)).name.startsWith("sp800-53_")) bad("the file with the ISMS is named as if it had none");
    });
    // a public body picked in one click: what the site presumes of it counts, as it does after the questions
    await withPage(browser, base, fails, "systems/presumed", async (page) => {
      for (const s of ["state-bodies", "defence"]) {
        await page.goto(`${base}craft#lang=uk&step=systems&s=${s}`);
        const got = await page.waitForSelector("#base-select", { timeout: 5000 }).then((x) => x.inputValue()).catch(() => "no step");
        if (got !== "dsk") bad(`${s} alone gets ${got}, not the profile for information for official use`);
      }
    });
    // a bank's answers call for no such profile: past the step, unless it chooses one
    await withPage(browser, base, fails, "systems/optional", async (page) => {
      await page.goto(`${base}craft#lang=uk&step=isms&s=banks`);
      await page.click("#to-next");
      await page.waitForSelector("#soa-csv");
      await page.click('.cs-bar a[href*="step=systems"]');
      await page.click("#sys-anyway");
      await page.waitForSelector("#sys-list details.topic");
      await page.selectOption("#base-select", "low");
      const n = +(await page.innerText("#sys-count")).match(/\d+/)[0];
      if (n !== profile("low").length) bad(`the low profile has ${n} controls on the page, ${profile("low").length} in the data`);
    });
    // the ISMS carried over: what two NIST tables confirm, then one control more and one less, in the page and in the file
    await withPage(browser, base, fails, "systems/carry", async (page) => {
      await page.goto(`${base}craft#lang=uk&step=systems&s=state-bodies`);
      await page.waitForSelector("#carry-select");
      const nums = async () => (await page.innerText("#sys-count")).match(/\d+/g).map(Number);
      const [n0, free] = await nums();
      const offered = await page.$$eval("#carry-select option", (os) => os.slice(1).map((o) => +o.textContent.match(/\d+/)[0]));
      if (offered[1] !== free || !(offered[0] > 0 && offered[0] < offered[1])) bad(`offers to carry over ${offered.join(" and ")} of ${free}`);
      await page.selectOption("#carry-select", "both");
      const [n1, own] = await nums();
      if (own !== offered[0] || n1 !== n0 + own) bad(`carrying over ${offered[0]} made ${n1} of ${n0}, ${own} from the ISMS`);
      if (!new URL(page.url()).hash.includes("carry=both")) bad("the choice is not in the address");
      if (!(await page.locator("#sys-list .sys-reqs").count())) bad("the requirements of the acts did not come with the controls");
      const move = async (sel) => page.$eval(sel, (b) => { b.closest(".topic").open = true; const f = b.closest(".tp-src"); if (f) f.open = true; b.focus(); b.click(); return b.dataset.move; });
      const out = await move(".topic-body > .sys-list [data-move]"), added = await move(".topic[data-family=IR] .tp-src [data-move]");
      const focus = await page.evaluate(() => document.activeElement.dataset.move);
      if (focus !== added) bad(`the focus after ${added} is on ${focus}`);
      if ((await nums())[0] !== n1) bad(`one control out and one in: ${(await nums())[0]}, not ${n1}`);
      const shown = await inProfile(page);
      if (shown.includes(out) || !shown.includes(added)) bad(`${out} stays or ${added} is missing`);
      await page.click("#to-take");
      await page.waitForSelector("#soa-csv");
      await page.goto(`${base}craft#lang=uk&step=take&s=state-bodies&isms=0`);
      await page.waitForSelector("#soa-csv");
      const f = await byFile(page), missed = profile("dsk").filter((x) => !f.ids.includes(x));
      if (missed.length || f.ids.includes(out) || !f.ids.includes(added)) bad(`the file: ${missed.length} controls of the profile missing, ${out} or ${added} wrong`);
    });
    return "the way past the ISMS, back to it, a profile by choice, and the ISMS carried over";
  },

  async translations(browser, base, fails) {
    const bad = (x) => fails.push(`translations: ${x}`);
    const t = (f) => parseCsv(fs.readFileSync(path.join(SITE, "data", f), "utf8"));
    let n = 0;
    await withPage(browser, base, fails, "translations", async (page) => {
      for (const [std, file, orig] of [["csf-2.0", "translations_csf-2.0.csv", "ai-mt-2026-12"], ["sp800-53", "translations_sp800-53.csv", "nist-sp800-53r5"]]) {
        await page.goto(`${base}translations#lang=uk&std=${std}`);
        await page.waitForSelector("#tr-groups details");
        await page.evaluate(() => document.querySelectorAll("#tr-groups details").forEach((d) => { d.open = true; }));
        await page.waitForFunction(() => [...document.querySelectorAll("#tr-groups .tr-rows")].every((x) => x.innerHTML));
        const ids = await page.$$eval(".tr-row .ctl-id", (xs) => xs.map((x) => x.textContent));
        const want = t(file).filter((r) => r.edition === orig).map((r) => r.id), d = setDiff(want, ids);
        if (d || want.length !== ids.length) bad(`${std}: ${ids.length} rows, ${want.length} in the data ${d}`);
        n += ids.length;
        // the marks say the truth: identical texts carry none, others do
        const wrong = await page.$$eval(".tr-row", (rows) => rows.filter((r) => { const same = [...r.querySelectorAll(".tr-side > [lang]")].map((x) => x.textContent.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")); return !same.includes("") && (same[0] === same[1]) && r.querySelector("mark"); }).map((r) => r.querySelector(".ctl-id").textContent));
        if (wrong.length) bad(`${std}: marks on identical texts: ${wrong.slice(0, 5).join(", ")}`);
      }
      await page.selectOption("#tr-a", "ai-mt-sp800-53-2026-12");
      const h = new URL(page.url()).hash;
      if (!h.includes("a=ai-mt-sp800-53-2026-12") || !h.includes("b=ua-ndtzi-3.6-006-24")) bad(`the editions picked are not in the address: ${h}`);
      await page.fill("#q", "AC-2(5)");
      await page.waitForFunction(() => document.querySelectorAll(".tr-row").length === 1);
      if (!(await page.locator('#dir-menu a[href="translations"]').count())) bad("the page is not in the menu");
    });
    return `${n} rows in both frameworks`;
  },

  async "old-links"(browser, base, fails) {
    const s = "s=banks,personal-data";
    const cases = [
      ["craft?step=1", "/craft", "step=who"], ["craft?step=about", "/craft", "step=who"], ["craft?step=2&s=general", "/craft", "step=isms"],
      ["craft?step=profile", "/craft", "step=who"], [`craft?step=6&${s}`, "/craft", "step=isms"], [`craft?step=soa&${s}&fw=csf-2.0&fwc=1`, "/craft", "fw=csf-2.0"],
      [`craft?step=acts&${s}`, "/craft", "step=isms", "#topic-obligations[open]"], ...(SCEN ? [[`craft?step=landscape&${s}`, "/scenarios", s], [`craft?step=scenarios&${s}`, "/scenarios", s], [`risks?step=3&${s}`, "/scenarios", "tab=register"], [`risks?step=landscape&${s}`, "/scenarios", "tab=groups"], ["scenarios?id=protection-tool", "/scenarios", "id=protection-tool", ".th-path"], ["scenarios?id=S1", "/scenarios", "id=S1", ".th-group"]]
        : [[`craft?step=landscape&${s}`, "/craft", "step=isms"], [`risks?step=3&${s}`, "/craft", "step=isms"], ["scenarios?id=S1", "/craft", "step=who"]]),
      ["risks?step=1", "/craft", "step=who"], [`risks?step=1&${s}`, "/craft", "step=isms"],
      ["translations?std=csf-2.0&fn=PR", "/translations", "std=csf-2.0", "[data-g=PR][open] .tr-row"], ["scenarios?tab=propose", "/contribute", ""], ["inbox?tab=owner", "/inbox", ""],
      ["guide?c=requirements", "/craft", "step=isms"], ["start", "/craft", "step=who"],
      ["craft?step=isms&s=public-sir,state-bodies#isms-sys", "/craft", "step=systems", "#sys-list details.topic"],
    ];
    for (const [from, view, part, sel] of cases) {
      await withPage(browser, base, fails, `old-links/${from}`, async (page) => {
        await page.goto(`${base}#/${from}`);
        await page.waitForSelector("#app h1");
        if (sel) await page.waitForSelector(sel);
        const { pathname, hash } = new URL(page.url());
        if (pathname !== view || !hash.includes(part)) fails.push(`old-links/${from}: opened ${pathname}${hash}`);
      });
    }
    return `${cases.length} addresses`;
  },

  async addresses(browser, base, fails) {
    const bad = (x) => fails.push(`addresses: ${x}`);
    const at = (page) => { const u = new URL(page.url()); return u.pathname + u.hash; };
    const views = fs.readdirSync(SITE).filter((f) => /^[a-z]+\.html$/.test(f) && f !== "index.html").map((f) => f.slice(0, -5));
    if (views.length < 19) bad(`only ${views.length} pages of their own`);
    await withPage(browser, base, fails, "addresses/open", async (page) => {
      const sent = [];
      page.on("request", (r) => sent.push(r.url()));
      // the choices stay while the reader walks from page to page, and nothing after «#» leaves the browser
      await page.goto(`${base}craft#step=isms&s=banks,personal-data`);
      await page.waitForSelector("#topics details.topic");
      await page.evaluate(() => { window.kept = true; });
      await page.click("#to-next");
      await page.waitForSelector("#soa-csv");
      if (!at(page).startsWith("/craft#") || !at(page).includes("step=take")) bad(`the next step is at ${at(page)}`);
      await page.click('.site-footer a[href="method"]');
      await page.waitForSelector("#doc-text h1");
      if (!at(page).startsWith("/method")) bad(`the method is at ${at(page)}`);
      await page.click('a.brand-name');
      await page.waitForSelector(".home-hero h1");
      if (new URL(page.url()).pathname !== "/") bad(`home is at ${at(page)}`);
      await page.goBack();
      await page.waitForSelector("#doc-text h1");
      if (!at(page).startsWith("/method")) bad(`back leads to ${at(page)}`);
      await page.goBack();
      await page.waitForSelector("#soa-csv");
      if (!at(page).includes("step=take")) bad(`back twice leads to ${at(page)}`);
      if (!(await page.evaluate(() => window.kept))) bad("a page was loaded again on the way");
      await page.reload();
      await page.waitForSelector("#soa-csv");
      const leak = sent.find((u) => /banks|personal-data/.test(u.split("#")[0]));
      if (leak) bad(`the answers were sent: ${leak}`);
    });
    for (const v of views) {
      await withPage(browser, base, fails, `addresses/${v}`, async (page) => {
        const r = await page.goto(base + v);
        await page.waitForSelector("#app h1");
        const want = v === "home" ? "/" : v === "mapping" ? "/controls" : ["risks", "scenarios"].includes(v) ? (SCEN ? "/scenarios" : "/craft") : `/${v}`; // a mapping without its key opens the list
        if (r.status() !== 200 || new URL(page.url()).pathname !== want) bad(`/${v}: ${r.status()}, then ${at(page)}`);
      });
    }
    // the page for unknown addresses: a slash too many, an act's ELI, and no way off the site
    const page = await browser.newPage();
    for (const [from, to] of [["craft/#step=who", "/craft#step=who"], ["eli/ua/vru/law/2017/2163-viii", "/sources#act=ua-law-2163-viii"], ["/example.org/", "//example.org/"], ["nothing", "/nothing"]]) {
      await page.goto(base + from);
      await page.waitForTimeout(1500);
      const u = new URL(page.url());
      if (u.origin !== new URL(base).origin || !(u.pathname + u.hash).startsWith(to.split("#")[0])) bad(`/${from} leads to ${page.url()}`);
    }
    await page.close();
    return `${views.length} pages at their own addresses, back and forth without a reload, nothing sent`;
  },

  async "keeps-choices"(browser, base, fails) {
    const bad = (x) => fails.push(`keeps-choices: ${x}`);
    await withPage(browser, base, fails, "keeps-choices", async (page) => {
      const focus = () => page.evaluate(() => document.activeElement.value || document.activeElement.tagName);
      const hash = () => new URL(page.url()).hash;
      // the threats arrive late: that must not move the reader
      await page.route("**/threats.json*", async (r) => { await new Promise((ok) => setTimeout(ok, 900)); await r.continue(); });
      // the standard the reader picked: the same through the threats, a reload and back; the focus stays on it
      await page.goto(`${base}craft#lang=uk&s=banks&step=isms`);
      await page.click(".fw-fold > summary");
      await page.focus('input[name="craft-fw"]:checked');
      await page.keyboard.press("ArrowDown");
      await page.waitForFunction(() => location.hash.includes("fwc=1"));
      const fw = await page.$eval('input[name="craft-fw"]:checked', (x) => x.value);
      if ((await focus()) !== fw) bad(`focus after the standard is on ${await focus()}`);
      await page.waitForTimeout(1200);
      if ((await focus()) !== fw) bad(`focus once the threats have loaded is on ${await focus()}`);
      await page.reload();
      await page.waitForSelector("details.topic");
      if (!hash().includes(`fw=${fw}&fwc=1`)) bad(`a reload forgot the standard: ${hash()}`);
      // a filter left on does not hide the topic a link leads to
      await page.click('[data-sf="off"]');
      await follow(page, `craft#step=isms&s=banks&topic=risk`);
      await page.waitForSelector("#topic-risk[open]");
      await page.waitForTimeout(400);
      if (!(await page.$eval("#topic-risk", (x) => { const y = x.getBoundingClientRect().top; return y >= 0 && y < window.innerHeight; }))) bad("the linked topic is off the screen");
      // an accepted recommended act keeps the focus
      await page.goto(`${base}craft#lang=uk&s=ki&step=acts`);
      await page.click("[data-fold=mandatory] > summary");
      await page.click("[data-fold=rec] > summary");
      const rec = await page.$eval('input[data-set="rec"]', (x) => { x.focus(); return x.value; });
      const at = () => page.evaluate(() => Math.round(document.activeElement.getBoundingClientRect().top));
      const y = await at();
      await page.keyboard.press("Space");
      await page.waitForTimeout(1200);
      if (Math.abs((await at()) - y) > 40) bad(`a recommended act moved from ${y} to ${await at()} px when ticked`);
      if ((await focus()) !== rec) bad(`focus after a recommended act is on ${await focus()}`);
    });
    await withPage(browser, base, fails, "keeps-choices/late", async (page) => {
      await page.route("**/threats.json*", async (r) => { await new Promise((ok) => setTimeout(ok, 900)); await r.continue(); });
      await page.goto(`${base}craft#lang=uk&s=banks&step=isms&topic=incidents`);
      await page.waitForSelector("#topic-incidents[open]");
      await page.waitForTimeout(1300);
      const y = await page.$eval("#topic-incidents", (x) => x.getBoundingClientRect().top);
      if (y < 0 || y > 300) bad(`a linked topic is at ${Math.round(y)} px once the threats have loaded`);
    });
    // a download that fails says so, and does not say «downloaded»
    await withPage(browser, base, [], "keeps-choices/offline", async (page) => {
      await page.goto(`${base}craft#lang=uk&s=banks&step=take`);
      await page.route(/ciso-assistant-libraries\.zip|xlsx/, (r) => r.abort());
      for (const id of ["#soa-xlsx"]) {
        await page.click(id);
        await page.waitForSelector("#err-box", { timeout: 5000 }).catch(() => bad(`${id} failed without a word`));
        if (await page.isVisible("#soa-after")) bad(`${id} failed and the page says it was downloaded`);
      }
    });
    return "the standard, the focus, the linked topic and an honest error";
  },

  async "soa-export"(browser, base, fails) {
    const runs = [["bank", "iso27001-2022"], ["saas-eu", "csf-2.0"], ["municipal-enterprise", "iso27001-2022"]];
    for (const [id, fw] of runs) {
      const p = PERSONAS.find((x) => x.id === id);
      const label = `soa-export/${id}/${fw}`;
      await withPage(browser, base, fails, label, async (page) => {
        await page.goto(`${base}craft#lang=uk&s=${p.sectors.join(",")}&step=take&fw=${fw}&fwc=1`);
        await page.waitForSelector("#soa-csv");
        // CSV: the rows the law requires (applicable, «Закон») are the golden SoA's required controls among the rows
        const csv = await download(page, "#soa-csv");
        if (!csv.name.endsWith(".csv") || !csv.name.includes(fw)) fails.push(`${label}: CSV file name ${csv.name}`);
        const rows = parseCsv(fs.readFileSync(csv.file, "utf8"));
        const need = ["Ідентифікатор", "Чого вимагає", "Застосовний (так/ні)"];
        if (!rows.length || need.some((k) => !(k in rows[0]))) { fails.push(`${label}: CSV has no rows or lacks ${need.join(", ")}`); return; }
        const ids = new Set(rows.map((r) => r["Ідентифікатор"]));
        const law = rows.filter((r) => r["Чого вимагає"] === "Закон" && r["Застосовний (так/ні)"] === "так").map((r) => r["Ідентифікатор"]);
        const want = Object.keys(GOLDEN[id].frameworks[fw].required).filter((c) => ids.has(c));
        const d = setDiff(want, law);
        if (d) fails.push(`${label}: CSV rows required by law differ from the golden SoA: ${d}`);
        // XLSX: a workbook (a ZIP file) under the expected name
        const x = await download(page, "#soa-xlsx");
        const head = fs.readFileSync(x.file).subarray(0, 2).toString("latin1");
        if (!x.name.endsWith(".xlsx") || head !== "PK" || fs.statSync(x.file).size < 10000) fails.push(`${label}: XLSX ${x.name} is not a workbook`);
      });
    }
    return `${runs.length} SoAs downloaded`;
  },

  async register(browser, base, fails) {
    for (const p of PERSONAS) {
      await withPage(browser, base, fails, `register/${p.id}`, async (page) => {
        await page.goto(`${base}sources#lang=uk&scope=core&s=${p.sectors.join(",")}`);
        await page.waitForSelector("#app tr[id^='src-']");
        // a long list shows its first rows and a button for the rest
        const all = page.locator('[data-more="sources"] button[data-more-by="all"]');
        if (await all.count()) { await all.click(); await page.waitForSelector('[data-more="sources"]', { state: "detached" }); }
        const ids = await page.$$eval("#app tr[id^='src-']", (trs) => trs.map((tr) => tr.id.slice(4)));
        const d = setDiff(GOLDEN[p.id].acts, ids);
        if (d) fails.push(`register/${p.id}: the register differs from the golden SoA's acts: ${d}`);
      });
    }
    return `${PERSONAS.length} registers`;
  },

  async review(browser, base, fails) {
    const login = "e2e-tester";
    let summary = "";
    await withPage(browser, base, fails, "review", async (page) => {
      await page.goto(`${base}review#lang=uk&step=pick`);
      await page.click("#rv-start");
      await page.waitForURL(/step=run/);
      await page.waitForSelector(".rv-card button[data-v]");
      const cards = page.locator(".rv-card");
      if (await cards.count() < 2) throw new Error("the review batch has fewer than 2 mappings");
      await cards.nth(0).locator('button[data-v="correct"]').click();
      await cards.nth(1).locator('button[data-v="wrong"]').click();
      await cards.nth(1).locator('[data-f="c"]').fill("e2e: smoke test comment");
      const bar = await page.locator("#rv-bar").innerText();
      if (!/\b2\b/.test(bar)) fails.push(`review: the progress bar does not count 2 marked: ${bar.replace(/\s+/g, " ")}`);
      await page.locator("#rv-bar a.btn-primary").click(); // «Звірити й надіслати»
      await page.waitForURL(/step=sign/);
      await page.waitForSelector("#rv-login");
      await page.fill("#rv-login", login);
      await page.press("#rv-login", "Tab"); // the form is drawn again when the field is left
      await page.check("#rv-consent");
      // the form is checked again as it is filled in; the button stays disabled while it names a problem
      await page.waitForSelector("#rv-csv:not([disabled])", { timeout: 5000 }).catch(async () => {
        const why = await page.locator("#rv-problems").allInnerTexts();
        throw new Error(`the review cannot be downloaded: ${why.join(" ") || "the button stays disabled"}`);
      });
      const f = await download(page, "#rv-csv");
      const rows = parseCsv(fs.readFileSync(f.file, "utf8"));
      const verdicts = rows.map((r) => r.verdict).sort().join(",");
      if (verdicts !== "correct,wrong" || rows.some((r) => r.reviewer !== login)) fails.push(`review: the file holds ${verdicts || "nothing"}`);
      // the downloaded file is what a reviewer commits to reviews/: the repository's own check must accept it
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kr-e2e-"));
      const copy = path.join(dir, f.name);
      fs.copyFileSync(f.file, copy);
      try {
        execFileSync("python3", [path.join(ROOT, "engine/scripts/reviews.py"), "check", "--author", login, copy], { cwd: ROOT, stdio: "pipe" });
      } catch (e) { fails.push(`review: engine/scripts/reviews.py check rejects the file: ${String(e.stdout || e.message).trim().slice(0, 300)}`); }
      fs.rmSync(dir, { recursive: true, force: true });
      summary = `${rows.length} verdicts in ${f.name}`;
    });
    // the random sample: rows of several acts and both frameworks in one batch, sent as one file
    await withPage(browser, base, fails, "review sample", async (page) => {
      await page.goto(`${base}review#lang=uk&step=pick`);
      await page.click("#rv-sample");
      await page.waitForURL(/step=run/);
      await page.waitForSelector(".rv-card button[data-v]");
      const n = await page.locator(".rv-card:not(.rv-gone)").count();
      if (n !== 10) fails.push(`review sample: ${n} mappings in the batch, not 10`);
      await page.locator(".rv-card").nth(0).locator('button[data-v="correct"]').click();
      await page.locator("#rv-bar a.btn-primary").click();
      await page.waitForSelector("#rv-login");
      await page.fill("#rv-login", login);
      await page.press("#rv-login", "Tab");
      await page.waitForSelector("#rv-csv:not([disabled])", { timeout: 5000 });
      const f = await download(page, "#rv-csv");
      if (!/_sample_e2e-tester\.csv$/.test(f.name)) fails.push(`review sample: the file is called ${f.name}`);
      await page.goto(`${base}review#lang=uk&step=pick`); // what was sent is not offered again
      await page.waitForSelector("#rv-sample");
      await page.click("#rv-sample");
      await page.waitForSelector(".rv-card button[data-v]");
      const first = parseCsv(fs.readFileSync(f.file, "utf8"))[0];
      const keys = await page.locator(".rv-card").evaluateAll((xs) => xs.map((x) => x.dataset.card));
      if (keys.includes([first.provision_id, first.framework, first.control].join("|"))) fails.push("review sample: a mapping already sent is offered again");
      await page.goto(`${base}review#lang=uk&step=pick`); // the same for one industry: only its own acts
      await page.selectOption("#rv-ind", "banks");
      await page.click("#rv-sample");
      await page.waitForSelector(".rv-card button[data-v]");
      const bank = await page.locator(".rv-card").evaluateAll((xs) => xs.map((x) => x.dataset.card.split(":")[0]));
      const appl = parseCsv(fs.readFileSync(path.join(SITE, "data/applicability.csv"), "utf8"));
      const foreign = bank.filter((id) => !appl.some((r) => r.source_id === id && (r.sector_id !== "general" || r.requires)));
      if (bank.length !== 10 || foreign.length) fails.push(`review sample: banks got ${bank.length} mappings, not from bank acts: ${foreign.join(", ")}`);
      summary += `; ${n} from the sample`;
    });
    return summary;
  },

  // the path and the controls open before the long texts have come; what the reader has opened by then is filled in place
  async "early-pages"(browser, base, fails) {
    await withPage(browser, base, fails, "early pages", async (page) => {
      let free; const held = new Promise((r) => { free = r; });
      await page.route(/site\/(notes|words)\.json/, async (route) => { await held; await route.continue(); });
      await page.goto(`${base}craft#lang=uk&step=isms&s=banks`);
      await page.locator("details.topic > summary").nth(3).click();
      const row = page.locator("details.topic[open] details.soa-detail").first();
      await row.locator("> summary").click();
      await row.locator(".prov-text.muted").first().waitFor({ timeout: 5000 })
        .catch(() => fails.push("early pages: an open control does not say that its texts are on the way"));
      const top = (await row.boundingBox()).y;
      free();
      await page.waitForFunction(() => { const d = document.querySelector("details.soa-detail[open]"); return d && d.querySelector(".prov-text") && !d.querySelector(".prov-text.muted"); }, null, { timeout: 15000 })
        .catch(() => fails.push("early pages: the texts did not come into the open control"));
      const now = await page.locator("details.topic[open] details.soa-detail").first().boundingBox();
      if (!now || Math.abs(now.y - top) > 2) fails.push(`early pages: the open control moved by ${now ? Math.round(now.y - top) : "?"} px when the texts came`);
    });
    return "the texts come into what is open";
  },

  // switched off, the threats leave no link, file or word behind; as a preview, they carry the mark «у роботі» in the menu
  // and on their page
  async "threats-switch"(browser, base, fails) {
    const bad = (x) => fails.push(`threats-switch: ${x}`);
    const files = fs.readdirSync(path.join(SITE, "data")).filter((f) => /threat/.test(f));
    if (files.join() !== (SCEN ? "threats.json" : "")) bad(`the switch is ${SCEN_STATE}, files: ${files.join(", ") || "none"}`);
    await withPage(browser, base, fails, "threats-switch", async (page) => {
      for (const v of ["home", "craft#step=isms&s=banks", "craft#step=take&s=banks", "about", "contribute", "subscribe", "guide#c=risk", "scenarios"]) {
        const [at, h] = v.split("#");
        await page.goto(`${base}${at}#lang=uk${h ? `&${h}` : ""}`);
        await page.reload();
        await page.locator("#app h1").first().waitFor();
        await page.waitForLoadState("networkidle");
        const got = await page.evaluate(() => ({ links: document.querySelectorAll('a[href^="risks"], a[href^="scenarios"]').length, wip: document.querySelectorAll("#dir-menu .wip a[href=scenarios]").length, mark: /\{\/?(noscen|scen|wip)\}/.test(document.body.innerHTML) }));
        if (got.mark) bad(`${v} shows a mark of the switch`);
        if (SCEN ? !got.links : got.links) bad(`${v}: ${got.links} links to the threats`);
        if ((SCEN_STATE === "preview") !== !!got.wip) bad(`${v}: the menu ${got.wip ? "marks" : "does not mark"} the threats as work in progress`);
      }
    });
    return { on: "on", preview: "on, marked as work in progress", off: "off: no link, no file, no mark" }[SCEN_STATE];
  },

  // the threats: every tab and every scenario, risk and attack in both languages; a control added there is in the ISMS;
  // a look at another kind of organisation leaves the reader's own profile as it is; the rows for a register paste as a table
  async threats(browser, base, fails) {
    if (!SCEN) return "switched off";
    const bad = (x) => fails.push(`threats: ${x}`);
    const d = JSON.parse(fs.readFileSync(path.join(SITE, "data", "threats.json"), "utf8")), all = [...d.scenarios, ...d.risks, ...d.attacks];
    const open = async (page, h) => { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(30); };
    const missing = (page) => page.evaluate(() => (document.querySelector("#app").innerText.match(/undefined|\bnull\b|NaN|\bth[A-Z]\w+/g) || []).join());
    for (const lang of ["uk", "en"]) {
      await withPage(browser, base, fails, `threats/${lang}`, async (page) => {
        await page.goto(`${base}scenarios#lang=${lang}`);
        await page.waitForSelector(".th-group");
        const marks = await page.$$eval(".th-group summary .th-mark", (xs) => xs.map((a) => [a.textContent, a.href, a.title]));
        const odd = marks.filter(([m, href, title]) => !/^\[[A-F][1-6]\]$/.test(m) || !href.startsWith("https://") || /\{\d\}|undefined/.test(title));
        if (!marks.length || odd.length) bad(`${marks.length} marks beside the groups (${lang}), wrong: ${odd[0] || "none"}`);
        for (const x of all) {
          await open(page, `lang=${lang}&id=${x.id}`);
          const h = await page.$eval("#app h1", (e) => e.textContent);
          if (!h.startsWith(x.name[lang])) bad(`${x.id} (${lang}) opens «${h}»`);
          if (await missing(page)) bad(`${x.id} (${lang}) shows ${await missing(page)}`);
        }
        for (const o of [{ id: "nobody", sectors: [] }, ...d.organisations]) for (const tab of ["groups", "heat", "protect", "register", "attacks"]) {
          await open(page, `lang=${lang}&tab=${tab}&s=${o.sectors.join()}`);
          if (await missing(page)) bad(`${tab} for ${o.id} (${lang}) shows ${await missing(page)}`);
          if (!(await page.$("#th-body > *"))) bad(`${tab} for ${o.id} (${lang}) is empty`);
        }
      });
    }
    await withPage(browser, base, fails, "threats/isms", async (page) => {
      await page.goto(`${base}craft#lang=uk&s=banks&step=isms&fw=iso27001-2022&fwc=1`);
      await page.waitForSelector("details.topic");
      const picked = () => page.$eval("#bar-count", (e) => +e.textContent.match(/\d+/)[0]), before = await picked();
      await follow(page, "scenarios#tab=protect&s=banks");
      await page.waitForSelector(".th-matrix");
      const id = await page.$eval('.th-matrix [data-ctl][aria-pressed="false"]', (e) => { e.click(); return e.dataset.ctl; });
      if (await page.getAttribute(`.th-matrix [data-ctl="${id}"]`, "aria-pressed") !== "true") bad(`${id} is not added`);
      await follow(page, "craft#step=isms");
      await page.waitForSelector("details.topic");
      if ((await picked()) !== before + 1) bad(`the ISMS has ${await picked()} controls picked after ${id}, not ${before + 1}`);
      await follow(page, "scenarios#tab=groups&s=defence,personal-data");
      await page.waitForSelector(".th-group");
      await follow(page, "craft#step=isms");
      await page.waitForSelector("details.topic");
      if (!new URL(page.url()).hash.includes("s=banks&")) bad(`the reader's profile became ${new URL(page.url()).hash}`);
      await follow(page, "scenarios#tab=register&s=banks");
      await page.waitForSelector(".th-reg");
      await page.evaluate(() => { navigator.clipboard.writeText = (x) => { window.copied = x; return Promise.resolve(); }; });
      if (!(await page.locator(".th-reg .th-ctl.law").count())) bad("the register marks no control as required by law");
      const first = () => page.$eval(".th-reg button[data-ctl]", (e) => `${e.dataset.ctl} ${e.getAttribute("aria-pressed")}`), was = await first();
      if (was !== `${id} true`) bad(`the register shows ${was}, though ${id} was added among the scenarios`);
      await page.locator(".th-reg button[data-ctl]").first().click();
      if ((await first()) !== `${id} false`) bad(`the register does not take ${id} back: ${await first()}`);
      const rows = await page.locator(".th-reg tbody tr").count();
      await page.uncheck(".th-reg [data-risk]");
      await page.click("#th-copy");
      const lines = (await page.evaluate(() => window.copied)).split("\n").map((x) => x.split("\t").length);
      if (lines.length !== rows || new Set(lines).size !== 1) bad(`the register copies ${lines.length} lines of ${[...new Set(lines)].join()} cells for ${rows} risks, one left out`);
    });
    return `${all.length} pages and 5 tabs for ${d.organisations.length + 1} readers, in two languages`;
  },

  // the button on the controls page keeps the framework it was pressed under, also where the path would advise another
  async "build-button"(browser, base, fails) {
    await withPage(browser, base, fails, "build button", async (page) => {
      await page.goto(`${base}controls#lang=uk&fw=csf-2.0&s=banks`);
      await page.locator(".ctl-build a").click();
      await page.locator("details.topic").first().waitFor();
      await page.waitForFunction(() => /fw=csf-2\.0/.test(location.hash), null, { timeout: 5000 })
        .catch(() => fails.push("build button: a bank that chose NIST CSF on the controls page got another framework"));
    });
    return "the framework stays";
  },

  async search(browser, base, fails) {
    const want = [["пароль", "A.5.17"], ["резервні копії", "A.8.13"], ["72 години", "A.5.24"], ["фаєрвол", "A.8.22"], ["backup", "A.8.13"], ["A.8.13", "A.8.13"]];
    await withPage(browser, base, fails, "search", async (page) => {
      const asked = [];
      page.on("request", (r) => { if (/site\/words\.json/.test(r.url())) asked.push(r.url()); });
      await page.goto(`${base}home#lang=uk`);
      await page.waitForSelector("#hs-q");
      if (asked.length) fails.push("search: the start page loads the texts of the requirements before anyone searches");
      for (const [q, id] of want) {
        await page.fill("#hs-q", q);
        await page.waitForSelector("#hs-pop a.hs-row").catch(() => {});
        const first = (await page.locator("#hs-pop a.hs-row .hs-id").allInnerTexts())[0];
        if (first !== id) fails.push(`search: «${q}» gives ${first || "nothing"} first, not ${id}`);
      }
      await page.fill("#hs-q", "DORA");
      if (await page.locator("#hs-pop .hs-row small").count()) fails.push("search: the name of an act is looked up as a word too");
    });
    return `${want.length} words`;
  },

  async "no-egress"(browser, base, fails) {
    const craft = ["who", "isms", "systems", "take"].map((s) => `craft?step=${s}&s=banks,personal-data`).concat(["groups", "heat", "protect", "register", "attacks"].map((s) => `scenarios?tab=${s}&s=banks,personal-data`));
    const views = ["home", ...craft, "controls?s=banks,personal-data", "sources", "method", "articles", "about", "contribute", "review",
      "mapping", "inbox", "scenarios", "subscribe", "parameters", "checklist", "translations?std=csf-2.0", "translations?std=sp800-53", "guide"];
    let n = 0;
    for (const lang of ["uk", "en"]) {
      await withPage(browser, base, fails, `no-egress/${lang}`, async (page) => {
        for (const v of views) {
          const url = `${base}${v.replace("?", "#")}${v.includes("?") ? "&" : "#"}lang=${lang}`;
          await page.goto(url);
          await page.waitForFunction(() => document.querySelector("#app h1"), null, { timeout: TIMEOUT })
            .catch(() => fails.push(`no-egress/${lang}: /${v} shows no heading`));
          await page.waitForLoadState("networkidle");
          n++;
        }
      });
    }
    return `${n} views`;
  },
};

// --- run ----------------------------------------------------------------------------------------------------------
(async () => {
  if (!fs.existsSync(path.join(SITE, "index.html"))) { console.error("no _site/: run python3 engine/scripts/build.py first"); process.exit(2); }
  const args = process.argv.slice(2);
  const only = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : Object.keys(TESTS);
  const unknown = only.filter((x) => !TESTS[x]);
  if (unknown.length) { console.error(`unknown test: ${unknown.join(", ")} (have ${Object.keys(TESTS).join(", ")})`); process.exit(2); }
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  let failed = 0;
  for (const name of only) {
    const fails = [];
    const t0 = Date.now();
    let note = "";
    try { note = await TESTS[name](browser, base, fails); } catch (e) { fails.push(`${name}: ${e.message.split("\n")[0]}`); }
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    if (fails.length) {
      failed++;
      console.log(`FAIL ${name} (${secs}s)\n  ${[...new Set(fails)].slice(0, 30).join("\n  ")}`);
    } else console.log(`ok   ${name} (${secs}s): ${note}`);
  }
  await browser.close();
  server.close();
  process.exit(failed ? 1 : 0);
})();
