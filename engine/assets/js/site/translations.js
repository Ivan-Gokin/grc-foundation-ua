// translations
import { D, L, S, app, esc, focusHeading, loadCsv, setTitle, t } from "./core.js";
import { actHref } from "./links.js";
import { writeHash } from "./route.js";

// ------------------------------------------------------------------ translations: Ukrainian editions of a framework
// Each framework in TR_STDS has its editions in translation_editions.csv (one original, then the Ukrainian ones) and
// its rows in its own CSV, loaded on first visit. The reader picks two Ukrainian editions; a word diff marks what
// differs, and a summary counts identical, nearly identical and changed rows per group.
//   csf-2.0   the English text of controls_csf-2.0.csv beside translations_csf-2.0.csv; functions → categories →
//             subcategories, compared by the text of each subcategory.
//   sp800-53  control and enhancement names only (translations_sp800-53.csv, the original edition included), grouped
//             by family and compared by name; withdrawn controls are shown but not counted.
const TR_FNS = ["GV", "ID", "PR", "DE", "RS", "RC"];
const TR_FAMS = ["AC", "AT", "AU", "CA", "CM", "CP", "IA", "IR", "MA", "MP", "PE", "PL", "PM", "PS", "PT", "RA", "SA", "SC", "SI", "SR"];
// the hub lists every framework; only those in TR_STDS have a comparison so far, the rest are marked «готується»
export const TR_STDS = ["csf-2.0", "sp800-53"];
const TR_HUB = ["csf-2.0", "sp800-53", "iso27001", "terms"];
const TR_CFG = {
  "csf-2.0": { fw: "csf-2.0", file: "translations_csf-2.0.csv", groups: TR_FNS, pair: ["ua-ssscip-75-2026", "std-04-002-2026-v"] },
  "sp800-53": { fw: "sp800-53r5", file: "translations_sp800-53.csv", groups: TR_FAMS, pair: ["ua-ndtzi-3.6-006-24", "ai-mt-sp800-53-2026-12"] },
};
const TR_PAIR = TR_CFG["csf-2.0"].pair;
export const trCfg = (std) => TR_CFG[std] || TR_CFG["csf-2.0"];
// an i18n key with a per-framework variant: trTitle → trTitle_sp800-53 where one exists
const trT = (k) => { const v = `${k}_${S.tr.std}`; return t(v) !== v ? t(v) : t(k); };
const TR = {}; // std → { p, eds, byEd, ids }
function loadTranslations(std) {
  const c = trCfg(std), tr = (TR[std] = TR[std] || { p: null, eds: [], byEd: {}, ids: [] });
  if (!tr.p) tr.p = Promise.all([loadCsv("translation_editions.csv"), loadCsv(c.file)]).then(([eds, rows]) => {
    tr.eds = eds.filter((e) => e.framework === c.fw).sort((x, y) => +x.sort - +y.sort);
    const orig = (tr.eds.find((e) => e.kind === "original") || {}).edition;
    rows.forEach((r) => {
      (tr.byEd[r.edition] = tr.byEd[r.edition] || {})[r.id] = r;
      if (r.edition === orig) tr.ids.push(r.id);
    });
  });
  return tr.p;
}
// words compared without case and punctuation; the spaces and punctuation stay with the word before them
const trWords = (s) => (String(s || "").match(/\S+\s*/g) || []).map((raw) => ({ raw, key: raw.toLowerCase().replace(/[’ʼ']/g, "'").replace(/[^\p{L}\p{N}'-]/gu, "") }));
function trDiff(a, b) {
  const A = trWords(a), B = trWords(b), n = A.length, m = B.length;
  const T = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    T[i][j] = A[i].key && A[i].key === B[j].key ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const keepA = new Array(n).fill(false), keepB = new Array(m).fill(false);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (A[i].key && A[i].key === B[j].key) { keepA[i++] = true; keepB[j++] = true; }
    else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++;
  }
  A.forEach((w, i) => { if (!w.key) keepA[i] = true; }); // a lone dash or bracket is not a change
  B.forEach((w, j) => { if (!w.key) keepB[j] = true; });
  const words = A.filter((w) => w.key).length + B.filter((w) => w.key).length;
  const same = 2 * T[0][0];
  const mark = (ws, keep, tag) => ws.map((w, i) => (keep[i] ? esc(w.raw) : `<${tag}>${esc(w.raw.trimEnd())}</${tag}>${esc(w.raw.slice(w.raw.trimEnd().length))}`)).join("");
  return { a: mark(A, keepA, "del"), b: mark(B, keepB, "ins"), sim: words ? same / words : 1 };
}
const trClass = (sim) => (sim >= 0.999 ? "same" : sim >= 0.9 ? "minor" : "changed");
export function renderTranslations() {
  S.tr = S.tr || { std: "", fn: "", a: TR_PAIR[0], b: TR_PAIR[1], only: false };
  if (!S.tr.std) return renderTranslationsHub();
  const std = S.tr.std;
  setTitle(trT("trTitle"));
  app.innerHTML = `<article class="page tr-page"><p class="crumbs"><a href="#/translations?lang=${S.lang}">${esc(t("trHubTitle"))}</a></p><h1>${esc(trT("trTitle"))}</h1><p class="lede">${esc(trT("trLede"))}</p>
      <div id="tr-body"><p class="hint">${esc(t("paraLoading"))}</p></div></article>`;
  focusHeading();
  loadTranslations(std).then(() => { if (S.tr && S.tr.std === std) drawTranslations(); })
    .catch(() => { const box = document.getElementById("tr-body"); if (box) box.innerHTML = `<p class="hint">${esc(t("trError"))}</p>`; });
}
function renderTranslationsHub() {
  setTitle(t("trHubTitle"));
  const card = (k) => {
    const live = TR_STDS.includes(k);
    const body = `<h3>${esc(t("trHub_" + k))}</h3><p>${esc(t("trHub_" + k + "D"))}</p>${live ? "" : `<p class="tr-soon">${esc(t("trSoon"))}</p>`}`;
    return live ? `<a class="card" href="#/translations?lang=${S.lang}&std=${k}">${body}</a>` : `<div class="card tr-off" aria-disabled="true">${body}</div>`;
  };
  app.innerHTML = `<article class="page"><h1>${esc(t("trHubTitle"))}</h1><p class="lede">${esc(t("trHubLede"))}</p>
      <div class="cards tr-hub">${TR_HUB.map(card).join("")}</div></article>`;
  focusHeading();
}
// The rows of one framework, in a common shape: id, level (a CSS class), counted (in the summary and the «only
// differing» filter), the English original's cell, and what to compare in each edition (name and/or text).
function trModel(std, tr, fn) {
  const text = (ed, id) => (tr.byEd[ed] && tr.byEd[ed][id]) || null;
  if (std === "sp800-53") {
    const orig = tr.eds.find((e) => e.kind === "original").edition;
    return tr.ids.filter((id) => !fn || id.startsWith(fn + "-")).map((id) => {
      const o = text(orig, id), wd = o.withdrawn === "yes";
      return { id, level: id.includes("(") ? "enhancement" : "control", wd, counted: !wd, group: id.slice(0, 2), en: esc(o.name), name: true, text: false };
    });
  }
  return (D.controls["csf-2.0"] || []).filter((c) => !fn || c.id === fn || c.id.startsWith(fn + ".")).map((c) => {
    const sub = c.level === "subcategory";
    return { id: c.id, level: c.level, counted: sub, group: c.id.slice(0, 2), en: `${sub ? "" : `<b>${esc(c.name_en)}</b>. `}${esc(c.text_en)}`, name: !sub, text: true };
  });
}
function drawTranslations() {
  const box = document.getElementById("tr-body");
  if (S.view !== "translations" || !box || !S.tr || !TR[S.tr.std]) return;
  const q = S.tr, std = q.std, cfg = trCfg(std), tr = TR[std], uk = tr.eds.filter((e) => e.kind !== "original");
  if (!uk.some((e) => e.edition === q.a)) q.a = cfg.pair[0];
  if (!uk.some((e) => e.edition === q.b) || q.b === q.a) q.b = uk.find((e) => e.edition !== q.a).edition;
  const edTitle = (e) => L(e, "title");
  const edLink = (e) => {
    const src = e.source_id && D.sourceById[e.source_id];
    return src ? `<a href="${actHref(src)}">${esc(t("trInRegister"))}</a>` : e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(t("openText"))} ↗</a>` : "";
  };
  const text = (ed, id) => (tr.byEd[ed] && tr.byEd[ed][id]) || null;
  // the share of common words decides the row's class: the text where there is one, else the name
  const diffOf = (m) => {
    const x = text(q.a, m.id), y = text(q.b, m.id);
    if (!x || !y) return null;
    const d = { name: m.name ? trDiff(x.name, y.name) : null, text: m.text ? trDiff(x.text, y.text) : null };
    d.sim = (m.text ? d.text : d.name).sim;
    return d;
  };
  const rows = trModel(std, tr, q.fn);
  const diffs = {};
  rows.forEach((m) => { const d = diffOf(m); if (d) diffs[m.id] = d; });
  // the summary always covers the whole framework, whatever the filter
  const all = q.fn ? trModel(std, tr, "") : rows;
  const tally = cfg.groups.map((g) => {
    const n = { same: 0, minor: 0, changed: 0 };
    all.forEach((m) => { if (m.counted && m.group === g) { const d = diffs[m.id] || diffOf(m); if (d) n[trClass(d.sim)]++; } });
    return [g, n];
  });
  const tot = tally.reduce((s, [, n]) => ({ same: s.same + n.same, minor: s.minor + n.minor, changed: s.changed + n.changed }), { same: 0, minor: 0, changed: 0 });
  const opt = (sel) => uk.map((e) => `<option value="${esc(e.edition)}"${e.edition === sel ? " selected" : ""}>${esc(edTitle(e))}</option>`).join("");
  const fnBtn = (f) => `<button type="button" data-fn="${f}" aria-pressed="${q.fn === f}">${f ? esc(f) : esc(t("trAll"))}</button>`;
  const cols = tr.eds;
  const wdTag = `<span class="tr-wd-tag">${esc(t("trWithdrawn"))}</span>`;
  const cell = (e, m, d) => {
    if (e.kind === "original") return `<td lang="en">${m.en}${m.wd ? ` ${wdTag}` : ""}</td>`;
    const r = text(e.edition, m.id);
    if (!r) return `<td class="tr-none">—</td>`;
    const side = e.edition === q.a ? "a" : e.edition === q.b ? "b" : "";
    const wd = r.withdrawn === "yes" && e.kind !== "machine" ? ` ${wdTag}` : ""; // the machine translation repeats the original's mark
    if (!m.text) return `<td lang="uk"${side ? ` class="tr-${side}"` : ""}>${side && d ? d.name[side] : esc(r.name)}${wd}</td>`;
    const name = m.name ? `<b>${side && d && d.name ? d.name[side] : esc(r.name)}</b>. ` : "";
    return `<td lang="uk"${side ? ` class="tr-${side}"` : ""}>${name}${side && d ? d.text[side] : esc(r.text)}</td>`;
  };
  const body = rows.map((m) => {
    const d = diffs[m.id], cls = d ? trClass(d.sim) : "";
    if (q.only && m.counted && cls === "same") return "";
    if (q.only && std === "sp800-53" && !m.counted) return ""; // withdrawn: not compared
    return `<tr class="tr-${m.level}${m.wd ? " tr-wd" : ""}${cls ? ` tr-${cls}` : ""}"><th scope="row"><code>${esc(m.id)}</code>${d ? `<span class="tr-sim" title="${esc(t("trSimTip"))}">${Math.round(d.sim * 100)}%</span>` : ""}</th>${cols.map((e) => cell(e, m, d)).join("")}</tr>`;
  }).join("");
  box.innerHTML = `<section class="tr-eds"><h2>${esc(t("trEditions"))}</h2><dl>${cols.map((e) => `<dt>${esc(edTitle(e))}</dt>
        <dd>${esc(L(e, "status"))} <span class="hint">${esc(L(e, "rights"))}</span> ${edLink(e)}</dd>`).join("")}</dl></section>
      <section class="tr-controls" aria-label="${esc(t("trCompare"))}">
        <p><label>${esc(t("trCompare"))} <select id="tr-a">${opt(q.a)}</select></label> <label>${esc(t("trWith"))} <select id="tr-b">${opt(q.b)}</select></label>
          <button type="button" class="link-btn" id="tr-swap">${esc(t("trSwap"))}</button></p>
        <p class="tr-fns"><span class="seg" role="group" aria-label="${esc(trT("trFn"))}">${["", ...cfg.groups].map(fnBtn).join("")}</span></p>
        <p><label><input type="checkbox" id="tr-only"${q.only ? " checked" : ""}> ${esc(trT("trOnly"))}</label></p>
        <p class="hint">${esc(t("trLegend"))} <del>${esc(t("trLegendDel"))}</del> <ins>${esc(t("trLegendIns"))}</ins></p></section>
      <section class="tr-sum-wrap"><h2>${esc(t("trSummary"))}</h2><div class="table-wrap"><table class="tr-sum"><thead><tr><th>${esc(trT("trFn"))}</th><th>${esc(t("trSame"))}</th><th>${esc(t("trMinor"))}</th><th>${esc(t("trChanged"))}</th></tr></thead>
        <tbody>${tally.map(([f, n]) => `<tr><th scope="row">${f}</th><td>${n.same}</td><td>${n.minor}</td><td>${n.changed}</td></tr>`).join("")}
        <tr class="tr-total"><th scope="row">${esc(t("trTotal"))}</th><td>${tot.same}</td><td>${tot.minor}</td><td>${tot.changed}</td></tr></tbody></table></div>
        <p class="hint">${esc(trT("trSumNote"))}</p></section>
      <div class="table-wrap"><table class="tr-table"><thead><tr><th>ID</th>${cols.map((e) => `<th>${esc(edTitle(e))}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>`;
  const redraw = () => { writeHash(); drawTranslations(); };
  box.querySelectorAll("[data-fn]").forEach((b) => (b.onclick = () => { q.fn = b.dataset.fn; redraw(); }));
  document.getElementById("tr-a").onchange = (e) => { q.a = e.target.value; if (q.a === q.b) q.b = uk.find((x) => x.edition !== q.a).edition; redraw(); };
  document.getElementById("tr-b").onchange = (e) => { q.b = e.target.value; if (q.a === q.b) q.a = uk.find((x) => x.edition !== q.b).edition; redraw(); };
  document.getElementById("tr-swap").onclick = () => { [q.a, q.b] = [q.b, q.a]; redraw(); };
  document.getElementById("tr-only").onchange = (e) => { q.only = e.target.checked; redraw(); };
}
