// What a document must contain, and the check of a draft.
import { D, L, S, app, esc, fmt, focusHeading, setTitle, siteBase, t } from "./core.js";
import { download, downloadWorkbook, loadXlsx } from "./files.js";
import { craftHref, provUrl } from "./links.js";
import { isNarrow } from "./lists.js";
import {
  E, addrLine, appliesText, confOf, engineState, expandedSectors, idsOfList, sParam, secLabel, shortRef, termHit,
} from "./model.js";
import { scrollToAnchor } from "./pages.js";
import { prmAct, prmVal } from "./parameters.js";
import { writeHash } from "./route.js";

// ------------------------------------------------------------------ what a document must contain (#/checklist, #98)
// data/documents.csv and data/doc_checklists.csv: every element of a key document traced to the provisions that ask
// for it, filtered by the reader's profile with the engine's addressee logic (the same as the SoA), with the legal
// values of data/parameters.csv. Exports to Excel and Markdown, a keyword check of a draft that runs in this browser
// only, and a brief for AI with placeholders the reader fills in here (nothing is sent or stored).
const CK = { all: false, doc: "", text: "", result: null, source: "", ph: {}, open: {} };
const CK_PH = { common: ["ORG_NAME", "SECTOR", "CISO", "APPROVER", "SYSTEMS"], "ir-plan": ["CSIRT_CONTACT"], "cyber-plan": ["LOCATIONS"], "bc-plan": ["CRITICAL_PROCESSES"] };
const ckDocs = () => (D.ckDocs || []).slice().sort((a, b) => +a.sort - +b.sort);
const ckItems = (doc) => (D.ckItems || []).filter((x) => x.doc_id === doc).sort((a, b) => +a.sort - +b.sort);
const ckPh = (doc) => CK_PH.common.concat(CK_PH[doc] || []);
// Whether an element reaches the reader, through which provisions, and whether one of them binds the reader (a
// substantive provision of a mandatory act) or they only recommend it. No profile: every provision, no filter.
function ckState(it) {
  const provs = idsOfList(it.provision_ids).map((id) => D.provById[id]).filter(Boolean);
  const exp = S.sectors.length ? expandedSectors() : null;
  const st = { ...engineState(), rec: true };
  const vis = exp ? provs.filter((p) => E.provisionVisible(p, exp, st)) : provs;
  const applies = !!vis.length && (!exp || !it.applies_to || !!termHit(it.applies_to));
  const binds = vis.some((p) => p.provision_type === "substantive" && (D.sourceById[p.source_id] || {}).binding === "mandatory" && confOf(D.sourceById[p.source_id]) !== "potential");
  return { provs, vis, other: provs.filter((p) => !vis.includes(p)), applies, status: binds ? "required" : "recommended" };
}
// the legal values of an element that fit the reader (all of them without a profile)
const ckParams = (it) => idsOfList(it.parameter_ids).map((id) => D.paramById[id])
  .filter((r) => r && (!S.sectors.length || !r.addressee || termHit(r.addressee)));
const ckSrcLabel = (p) => `${shortRef(D.sourceById[p.source_id])}, ${L(p, "ref")}`;
const ckPrmText = (r) => `${prmVal(r)}: ${r.subject}${r.condition_uk ? ` (${r.condition_uk})` : ""}; ${shortRef(D.sourceById[prmAct(r)])}`;
function ckRows(doc) {
  const rows = ckItems(doc.id).map((it) => ({ it, s: ckState(it) }));
  return { rows, shown: S.sectors.length && !CK.all ? rows.filter((x) => x.s.applies) : rows };
}
const ckProfileText = () => S.sectors.filter((id) => D.sectorById[id]).map(secLabel).join(" · ");
export function renderChecklist() {
  const docs = ckDocs();
  if (!docs.length) {
    app.innerHTML = `<article class="page ck-page"><h1>${esc(t("ckTitle"))}</h1><p class="empty">${esc(t("ckNoData"))}</p></article>`;
    return;
  }
  const doc = docs.find((d) => d.id === S.doc) || docs[0];
  if (S.doc !== doc.id) { S.doc = doc.id; writeHash(); }
  if (CK.doc !== doc.id) { CK.doc = doc.id; CK.result = null; }
  setTitle(`${L(doc, "name")} · ${t("ckTitle")}`);
  const sq = S.sectors.length ? `&s=${sParam()}` : "";
  // the first screen is short, so the first element shows on a phone too: one line of intro, the AI warning as a badge
  // that opens, the documents as pills (a list on a phone), and what the document rests on folded
  app.innerHTML = `<article class="page ck-page"><h1>${esc(t("ckTitle"))}</h1>
      <p class="lead-sm ck-lede">${esc(t("ckLede"))}</p>
      <details class="ai-flag"><summary><span class="badge ai-flag-badge">${esc(t("ckAiBadge"))}</span></summary><p class="notice">${esc(t("ckAi"))}</p></details>
      <nav class="ck-docs" aria-label="${esc(t("ckDocsLabel"))}">${docs.map((d) => `<a class="rv-pill" href="#/checklist?doc=${esc(d.id)}${sq}"${d.id === doc.id ? ' aria-current="page" aria-pressed="true"' : ' aria-pressed="false"'}>${esc(L(d, "name"))}</a>`).join("")}</nav>
      <label class="field ck-doc-pick"><span>${esc(t("ckDocsLabel"))}</span><select id="ck-doc">${docs.map((d) => `<option value="${esc(d.id)}"${d.id === doc.id ? " selected" : ""}>${esc(L(d, "name"))}</option>`).join("")}</select></label>
      <details class="ck-about"><summary>${esc(t("ckAbout"))}</summary><p class="ck-desc">${esc(L(doc, "description"))}</p></details>
      <div class="craft-card ck-profile" id="ck-profile"></div>
      <div id="ck-list" aria-live="polite"></div>
      <section class="craft-card ck-check" id="ck-check" aria-labelledby="ck-check-h"></section>
      <section class="craft-card ck-brief" id="ck-brief" aria-labelledby="ck-brief-h"></section></article>`;
  app.querySelector("#ck-doc").onchange = (e) => { location.hash = `#/checklist?doc=${encodeURIComponent(e.target.value)}${sq}`; };
  drawCkList(doc);
  drawCkCheck(doc);
  drawCkBrief(doc);
  focusHeading();
  setTimeout(scrollToAnchor, 0); // after the hashchange handler has scrolled to the top
}
function drawCkList(doc) {
  const { rows, shown } = ckRows(doc);
  const prof = document.getElementById("ck-profile");
  const off = rows.filter((x) => !x.s.applies).length;
  prof.innerHTML = S.sectors.length
    ? `<p class="hint">${esc(t("cs_profile"))}: ${esc(ckProfileText())} · <a href="${craftHref("profile")}">${esc(t("craftAdjust"))}</a></p>
        ${off ? `<label class="toggle"><input type="checkbox" id="ck-all"${CK.all ? " checked" : ""}><span>${esc(fmt(t("ckAll"), off))}</span></label>` : ""}`
    : `<p>${esc(t("noOrgType"))} <a href="#/craft?step=about">${esc(t("noOrgTypeLink"))}</a></p>`;
  const all = prof.querySelector("#ck-all");
  if (all) all.onchange = () => { CK.all = all.checked; drawCkList(doc); drawCkCheck(doc); };
  const req = shown.filter((x) => x.s.status === "required").length;
  const sections = [];
  shown.forEach((x) => {
    const key = L(x.it, "section");
    if (!sections.length || sections[sections.length - 1].key !== key) sections.push({ key, xs: [] });
    sections[sections.length - 1].xs.push(x);
  });
  // on a phone the sections fold under their headings, the first one open; a link to an element opens its section,
  // and the reader's own opening and closing stays while the list is drawn again (after a check)
  const narrow = isNarrow();
  const target = /^ck-/.test(S.anchor || "") ? shown.find((x) => `ck-${x.it.id}` === S.anchor) : null;
  const secKey = (sec) => `${doc.id}|${sec.key}`;
  const secOpen = (sec, i) => (target && sec.xs.includes(target)) || (CK.open[secKey(sec)] !== undefined ? CK.open[secKey(sec)] : i === 0);
  const secHtml = (sec, i) => (narrow
    ? `<details class="ck-fold" data-sec="${esc(secKey(sec))}"${secOpen(sec, i) ? " open" : ""}><summary><h2 class="ck-sec">${esc(sec.key)}</h2> <span class="muted">(${sec.xs.length})</span></summary><ol class="ck-items">${sec.xs.map(ckItemHtml).join("")}</ol></details>`
    : `<h2 class="ck-sec">${esc(sec.key)}</h2><ol class="ck-items">${sec.xs.map(ckItemHtml).join("")}</ol>`);
  const allOpen = sections.every(secOpen);
  const list = document.getElementById("ck-list");
  list.innerHTML = `<p class="craft-figure">${esc(fmt(t("ckCount"), shown.length, req, shown.length - req))}</p>
      ${S.sectors.length && !shown.length ? `<p class="craft-notice">${esc(t("ckNoneForProfile"))}</p>` : ""}
      <p class="exports"><button type="button" class="btn btn-primary" id="ck-xlsx">${esc(t("ckExcel"))}</button><button type="button" class="btn" id="ck-md">${esc(t("ckMd"))}</button>
        <a class="btn btn-quiet" href="data/doc_checklists.csv" download>CSV</a><span class="hint">${esc(t("ckExportHint"))}</span></p>
      ${narrow && sections.length > 1 ? `<p class="ck-fold-all"><button type="button" class="link-btn" id="ck-fold-all">${esc(t(allOpen ? "collapseAll" : "expandAll"))}</button></p>` : ""}
      ${sections.map(secHtml).join("")}`;
  list.querySelectorAll("details.ck-fold").forEach((d) => d.addEventListener("toggle", () => { CK.open[d.dataset.sec] = d.open; }));
  const foldAll = list.querySelector("#ck-fold-all");
  if (foldAll) foldAll.onclick = () => { sections.forEach((sec) => { CK.open[secKey(sec)] = !allOpen; }); drawCkList(doc); document.getElementById("ck-fold-all").focus(); };
  document.getElementById("ck-xlsx").onclick = () => ckXlsx(doc);
  document.getElementById("ck-md").onclick = () => download(`${ckFile(doc)}.md`, ckMd(doc), "text/markdown;charset=utf-8");
}
function ckItemHtml({ it, s }) {
  const res = CK.result && CK.result[it.id];
  const uk = S.lang === "en" ? ' lang="uk"' : "";
  const src = (p) => `<li><a href="${esc(provUrl(p))}" title="${esc(L(p, "summary"))}">${esc(ckSrcLabel(p))}</a>${p.provision_type === "recommendation" ? ` <span class="muted">(${esc(t("bRecommended"))})</span>` : ""}</li>`;
  const ps = ckParams(it);
  const resBadge = res ? ` <span class="badge ck-res ck-res-${res.state}"${res.hits.length ? ` title="${esc(t("ckResHits"))}: ${esc(res.hits.join(", "))}"` : ""}>${esc(t("ckRes_" + res.state))}</span>` : "";
  return `<li class="ck-item${s.applies ? "" : " ck-off"}" id="ck-${esc(it.id)}">
      <p class="ck-head"><span class="ctl-id">${esc(it.id)}</span> <span class="ck-el">${esc(L(it, "element"))}</span>
        <span class="badge ck-st ck-st-${s.status}">${esc(t("ckSt_" + s.status))}</span>${s.applies ? "" : ` <span class="badge">${esc(t("ckNotYou"))}</span>`}${resBadge}</p>
      ${addrLine(it, "prov-addr ck-addr")}
      <div class="ck-src"><b>${esc(t("ckSources"))}:</b><ul>${(s.vis.length ? s.vis : s.provs).map(src).join("")}</ul>
        ${s.vis.length && s.other.length ? `<details class="ck-other"><summary>${esc(fmt(t("ckOtherSources"), s.other.length))}</summary><ul>${s.other.map(src).join("")}</ul></details>` : ""}</div>
      ${it.other_refs_uk ? `<p class="hint">${esc(t("ckAlsoAt"))}: <span${uk}>${esc(it.other_refs_uk)}</span></p>` : ""}
      ${ps.length ? `<div class="ck-prm"><b>${esc(t("colParam"))}:</b><ul>${ps.map((r) => `<li><b class="prm-val">${esc(prmVal(r))}</b> <span${uk}>${esc(r.subject)}${r.condition_uk ? ` <span class="muted">(${esc(r.condition_uk)})</span>` : ""}</span> <span class="muted small">${esc(shortRef(D.sourceById[prmAct(r)]))}</span></li>`).join("")}</ul></div>` : ""}
      ${L(it, "note") ? `<p class="ck-note"><b>${esc(t("ckNote"))}:</b> ${esc(L(it, "note"))}</p>` : ""}</li>`;
}
const ckFile = (doc) => `${doc.id}${S.sectors.length ? "_" + S.sectors.join("-") : ""}_${new Date().toISOString().slice(0, 10)}`;
const ckDataLine = () => (D.meta ? fmt(t("dataVersion"), D.meta.version, D.meta.date) : "");
const ckHref = (doc) => `${siteBase()}#/checklist?doc=${doc.id}&lang=${S.lang}${S.sectors.length ? `&s=${sParam()}` : ""}`;

// Excel: README, then the elements with their status for this profile, sources, legal values and blank columns for
// the organisation's own work. The result of the local check, if any, goes in its own column.
function ckXlsx(doc) {
  const { shown } = ckRows(doc);
  const header = [t("ckXId"), t("ckXSection"), t("ckXElement"), t("ckXStatus"), t("appliesOnly"), t("ckSources"), t("ckXLinks"), t("ckAlsoAt"),
    t("colParam"), t("ckNote"), t("ckXCheck"), t("ckXWhere"), t("xOwner"), t("xStatus")];
  const rows = shown.map(({ it, s }) => {
    const res = CK.result && CK.result[it.id];
    const list = s.vis.length ? s.vis : s.provs;
    return [it.id, L(it, "section"), L(it, "element"), t("ckSt_" + s.status) + (s.applies ? "" : ` (${t("ckNotYou")})`), it.applies_to ? appliesText(it.applies_to) : "",
      list.map(ckSrcLabel).join("\n"), list.map(provUrl).join("\n"), it.other_refs_uk, ckParams(it).map(ckPrmText).join("\n"), L(it, "note"),
      res ? t("ckRes_" + res.state) + (res.hits.length ? `: ${res.hits.join(", ")}` : "") : "", "", "", ""];
  });
  const readme = [
    [t("ckXRmTitle"), L(doc, "name")],
    [t("xRmProfile"), ckProfileText() || t("ckProfileAll")],
    [t("xRmData"), ckDataLine()],
    [t("xRmMade"), new Date().toISOString().slice(0, 10)],
    [t("xRmLink"), ckHref(doc)],
    [t("xRmAi"), t("ckAi")],
    ["", ""],
    [t("ckXStatus"), t("ckXRmStatus")],
    [t("appliesOnly"), t("ckXRmApplies")],
    [t("ckSources"), t("ckXRmSources")],
    [t("colParam"), t("ckXRmParams")],
    [t("ckXCheck"), t("ckXRmCheck")],
    [`${t("ckXWhere")}, ${t("xOwner")}, ${t("xStatus")}`, t("xRmBlank")],
  ];
  downloadWorkbook(`${ckFile(doc)}.xlsx`, [
    { name: "README", header: [t("xRmItem"), t("xRmWhat")], rows: readme, widths: [34, 110], freeze: [0, 1], noFilter: true },
    { name: t("ckXSheet"), header, rows, widths: [8, 26, 60, 18, 30, 50, 50, 30, 50, 40, 22, 30, 20, 16], freeze: [3, 1] },
  ], { noAbout: true });
}
// Markdown: a checklist to keep beside the draft, one box per element
function ckMd(doc) {
  const { shown } = ckRows(doc);
  const out = [`# ${L(doc, "name")}: ${t("ckMdTitle")}`, "",
    `${t("xRmProfile")}: ${ckProfileText() || t("ckProfileAll")}  `, `${ckDataLine()}  `, `${t("xRmMade")}: ${new Date().toISOString().slice(0, 10)}  `, `${t("xRmLink")}: ${ckHref(doc)}`, "",
    `> ${t("ckAi")}`, ""];
  let sec = "";
  shown.forEach(({ it, s }) => {
    if (L(it, "section") !== sec) { sec = L(it, "section"); out.push(`## ${sec}`, ""); }
    const res = CK.result && CK.result[it.id];
    out.push(`- [${res && res.state === "found" ? "x" : " "}] **${it.id}** ${L(it, "element")} (${t("ckSt_" + s.status)}${s.applies ? "" : `, ${t("ckNotYou")}`})`);
    if (it.applies_to) out.push(`  - ${t("appliesOnly")}: ${appliesText(it.applies_to)}`);
    out.push(`  - ${t("ckSources")}: ${(s.vis.length ? s.vis : s.provs).map((p) => `[${ckSrcLabel(p)}](${provUrl(p)})`).join("; ")}`);
    if (it.other_refs_uk) out.push(`  - ${t("ckAlsoAt")}: ${it.other_refs_uk}`);
    ckParams(it).forEach((r) => out.push(`  - ${t("colParam")}: ${ckPrmText(r)}`));
    if (L(it, "note")) out.push(`  - ${t("ckNote")}: ${L(it, "note")}`);
    if (res) out.push(`  - ${t("ckXCheck")}: ${t("ckRes_" + res.state)}${res.hits.length ? ` (${res.hits.join(", ")})` : ""}`);
  });
  return out.join("\n") + "\n";
}

// The local check: the text of a draft (pasted, or read from a .txt, .md or .docx file in this browser) against the
// keywords of each element. Every group of an element should match (inside a group any of its stems, at the start of a
// word); the Ukrainian and the English keywords are tried and the better result counts. A hint where to look, not an
// assessment: a word can be there without the duty being met, and a duty can be met in other words.
const ckNorm = (x) => String(x || "").toLowerCase().replace(/[’ʼ`ʹ‘]/g, "'").replace(/\s+/g, " ");
const ckReCache = new Map();
const ckRe = (stem) => {
  if (!ckReCache.has(stem)) ckReCache.set(stem, new RegExp(`(?<![\\p{L}\\p{N}])${ckNorm(stem).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")}`, "u"));
  return ckReCache.get(stem);
};
function ckMatch(kw, text) {
  const groups = (kw || "").split(";").map((g) => g.split("|").map((a) => a.trim()).filter(Boolean)).filter((g) => g.length);
  const hits = groups.map((g) => g.find((a) => ckRe(a).test(text)) || "");
  return { n: hits.filter(Boolean).length, of: groups.length, hits: hits.filter(Boolean) };
}
function ckRun(doc) {
  const text = ckNorm(CK.text);
  CK.result = {};
  ckItems(doc.id).forEach((it) => {
    const a = ckMatch(it.keywords_uk, text), b = ckMatch(it.keywords_en, text);
    const best = b.of && b.n / b.of > (a.of ? a.n / a.of : 0) ? b : a;
    CK.result[it.id] = { state: !best.of || !best.n ? "missing" : best.n === best.of ? "found" : "partial", hits: best.hits };
  });
}
// .docx is a zip: the workbook library already on the site reads it (its CFB reader handles zip), and the text is
// the paragraphs of word/document.xml
async function ckReadFile(f) {
  if (/\.docx$/i.test(f.name)) {
    await loadXlsx();
    const zip = XLSX.CFB.read(new Uint8Array(await f.arrayBuffer()), { type: "array" });
    const e = XLSX.CFB.find(zip, "/word/document.xml");
    if (!e) throw new Error("word/document.xml");
    const xml = new TextDecoder().decode(new Uint8Array(e.content));
    const tmp = document.createElement("textarea");
    tmp.innerHTML = xml.replace(/<w:tab\/>/g, " ").replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "");
    return tmp.value;
  }
  if (/\.(txt|md|markdown)$/i.test(f.name) || /^text\//.test(f.type)) return f.text();
  throw new Error(t("ckFileType"));
}
function drawCkCheck(doc) {
  const box = document.getElementById("ck-check");
  const { shown } = ckRows(doc);
  const n = (st) => shown.filter((x) => CK.result && CK.result[x.it.id] && CK.result[x.it.id].state === st).length;
  box.innerHTML = `<h2 id="ck-check-h">${esc(t("ckCheckH"))}</h2>
      <p>${esc(t("ckCheckLede"))}</p>
      <p class="notice">${esc(t("ckPrivate"))}</p>
      <div class="ck-check-in"><label class="field"><span>${esc(t("ckFile"))}</span><input type="file" id="ck-file" accept=".txt,.md,.markdown,.docx,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document"></label>
        <label class="field"><span>${esc(t("ckPaste"))}</span><textarea id="ck-text" rows="6" spellcheck="false">${esc(CK.text)}</textarea></label></div>
      <p class="exports"><button type="button" class="btn btn-primary" id="ck-run">${esc(t("ckRun"))}</button><button type="button" class="btn btn-quiet" id="ck-clear">${esc(t("ckClear"))}</button></p>
      <p class="hint" role="status" id="ck-status">${CK.result ? esc(fmt(t("ckResSummary"), n("found"), n("partial"), n("missing"), shown.length)) + (CK.source ? ` ${esc(fmt(t("ckResSource"), CK.source))}` : "") : ""}</p>`;
  const status = box.querySelector("#ck-status"), area = box.querySelector("#ck-text");
  const run = () => { CK.text = area.value; if (!CK.text.trim()) { status.textContent = t("ckEmpty"); return; } ckRun(doc); drawCkList(doc); drawCkCheck(doc); };
  box.querySelector("#ck-run").onclick = () => { CK.source = ""; run(); };
  box.querySelector("#ck-clear").onclick = () => { CK.text = ""; CK.result = null; CK.source = ""; drawCkList(doc); drawCkCheck(doc); };
  box.querySelector("#ck-file").onchange = async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    status.textContent = t("ckReading");
    try { area.value = await ckReadFile(f); CK.source = f.name; CK.text = area.value; ckRun(doc); drawCkList(doc); drawCkCheck(doc); }
    catch (err) { status.textContent = fmt(t("ckFileError"), err.message); }
  };
}

// Which ways of working with an AI model the law in the reference allows for this profile (content/guide/ai.*.md
// explains them): 1 a local model, 2 a corporate cloud model under contract, 3 a public chat. Each verdict names
// the provisions it rests on; what the reference does not settle stays an owner question there.
function aiModeKey() {
  const exp = S.sectors.length ? expandedSectors() : null;
  if (!exp) return "";
  const hit = D.country.ai_modes.list.find(([, ids]) => ids.some((id) => exp.has(id)));
  if (hit) return hit[0];
  return "general";
}
export function aiProfileHtml() {
  const k = aiModeKey();
  if (!k) return `<div class="craft-card ai-profile"><p>${esc(t("aiProfileNone"))} <a href="#/craft?step=about">${esc(t("noOrgTypeLink"))}</a></p></div>`;
  const rows = [1, 2, 3].map((m) => `<tr><th scope="row">${esc(t("aiMode" + m))}</th><td><span class="badge ai-v ai-v-${esc(t(`aiV_${k}_${m}`))}">${esc(t("aiVerdict_" + t(`aiV_${k}_${m}`)))}</span> ${esc(t(`aiW_${k}_${m}`))}</td></tr>`).join("");
  return `<div class="craft-card ai-profile"><p class="hint">${esc(t("cs_profile"))}: ${esc(ckProfileText())} · <a href="${craftHref("profile")}">${esc(t("craftAdjust"))}</a></p>
      <div class="table-wrap"><table class="system ai-modes"><thead><tr><th scope="col">${esc(t("aiColMode"))}</th><th scope="col">${esc(t("aiColYou"))}</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="hint">${esc(t("aiProfileNote"))}</p></div>`;
}
// The brief for AI: the checklist as a prompt, with {{PLACEHOLDERS}} for the organisation's data. The reader may fill
// them in the form; the substitution happens here and the values are kept in memory only, never stored or sent.
function ckBrief(doc, values) {
  const { shown } = ckRows(doc);
  const fill = (s) => (values ? s.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (values[k] && values[k].trim() ? values[k].trim() : m)) : s);
  const name = L(doc, "name");
  const line = (x) => {
    const ps = ckParams(x.it);
    return [`- **${x.it.id}** ${L(x.it, "element")}`,
      `  - ${t("ckSources")}: ${(x.s.vis.length ? x.s.vis : x.s.provs).map(ckSrcLabel).join("; ")}`,
      ...(x.it.applies_to ? [`  - ${t("appliesOnly")}: ${appliesText(x.it.applies_to)}`] : []),
      ...ps.map((r) => `  - ${t("colParam")}: ${ckPrmText(r)}`),
      ...(L(x.it, "note") ? [`  - ${t("ckNote")}: ${L(x.it, "note")}`] : [])].join("\n");
  };
  const group = (st) => {
    const xs = shown.filter((x) => x.s.status === st);
    let sec = "";
    return xs.map((x) => { const head = L(x.it, "section") !== sec ? `\n### ${(sec = L(x.it, "section"))}\n\n` : ""; return head + line(x); }).join("\n");
  };
  const ph = ckPh(doc.id).map((k) => `- ${t("ckPh_" + k)}: {{${k}}}`).join("\n");
  const md = [`# ${fmt(t("brTitle"), name)}`, "",
    `> ${t("brWarn")}`, "",
    `${t("xRmProfile")}: ${ckProfileText() || t("ckProfileAll")}  `, `${ckDataLine()}  `, `${t("xRmLink")}: ${ckHref(doc)}`, "",
    `## ${t("brHowH")}`, "", t("brHow"), "",
    `## ${t("brPromptH")}`, "", fmt(t("brPrompt"), name), "",
    `### ${t("brDataH")}`, "", ph, "",
    `### ${t("brRulesH")}`, "", t("brRules"), "",
    `## ${t("brReqH")}`, group("required") || t("brNone"), "",
    `## ${t("brRecH")}`, group("recommended") || t("brNone"), "",
    `## ${t("brAfterH")}`, "", fmt(t("brAfter"), ckHref(doc)), ""].join("\n");
  return fill(md);
}
function drawCkBrief(doc) {
  const box = document.getElementById("ck-brief");
  const k = aiModeKey();
  box.innerHTML = `<h2 id="ck-brief-h">${esc(t("ckBriefH"))}</h2>
      <p>${esc(t("ckBriefLede"))}</p>
      <p class="${k === "secret" || k === "official" ? "craft-notice" : "hint"}">${esc(k ? t("ckBriefMode_" + k) : t("aiProfileNone"))} <a href="#/guide?c=ai">${esc(t("ckBriefGuide"))}</a></p>
      <div class="ck-fields">${ckPh(doc.id).map((p) => `<label class="field"><span>${esc(t("ckPh_" + p))} <code>{{${p}}}</code></span>
        <input type="text" data-ph="${p}" autocomplete="off" value="${esc(CK.ph[p] || "")}"${p === "SECTOR" && S.sectors.length ? ` placeholder="${esc(ckProfileText())}"` : ""}></label>`).join("")}</div>
      <p class="hint">${esc(t("ckBriefLocal"))}</p>
      <p class="exports"><button type="button" class="btn btn-primary" id="ck-brief-ph">${esc(t("ckBriefPh"))}</button><button type="button" class="btn" id="ck-brief-fill">${esc(t("ckBriefFilled"))}</button></p>`;
  box.querySelectorAll("input[data-ph]").forEach((i) => { i.oninput = () => { CK.ph[i.dataset.ph] = i.value; }; });
  box.querySelector("#ck-brief-ph").onclick = () => download(`${ckFile(doc)}_ai-brief.md`, ckBrief(doc, null), "text/markdown;charset=utf-8");
  box.querySelector("#ck-brief-fill").onclick = () => download(`${ckFile(doc)}_ai-brief-filled.md`, ckBrief(doc, CK.ph), "text/markdown;charset=utf-8");
}
