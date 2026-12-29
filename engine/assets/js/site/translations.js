// Translations: two editions of a framework in the country's language beside each other and the English original, for researchers.
// Each framework in TR_STDS has its editions in translation_editions.csv (one original, then the translations) and its
// rows in its own CSV, loaded when the page is opened. NIST CSF 2.0 is compared by its wording; of NIST SP 800-53 only
// the names of controls are in the data. The rows fold by function or family; a word diff marks what differs.
import { D, L, S, app, esc, fmt, focusHeading, loadCsv, setTitle, t } from "./core.js";
import { actHref } from "./links.js";
import { shortRef } from "./model.js";
import { writeHash } from "./route.js";
import { FAMILIES_53 } from "./system.js";
import { bindSearch, searchField } from "./ui.js";

const CSF = "csf-2.0", SP = "sp800-53";
const TR_STDS = {
  [CSF]: { fw: "csf-2.0", name: "NIST CSF 2.0", file: "translations_csf-2.0.csv" },
  [SP]: { fw: "sp800-53r5", name: "NIST SP 800-53", file: "translations_sp800-53.csv" },
};
// the page's state from its address: the framework, the two editions, «only what differs», the group to open
export function trFromHash(p) {
  const std = TR_STDS[p.get("std")] ? p.get("std") : CSF;
  return { std, a: p.get("a") || "", b: p.get("b") || "", only: p.get("only") === "1", fn: p.get("fn") || "" };
}
export function trToHash(p) {
  const q = S.tr;
  p.set("std", q.std);
  if (q.a && q.b && !q.usual) { p.set("a", q.a); p.set("b", q.b); }
  if (q.only) p.set("only", "1");
  if (q.fn) p.set("fn", q.fn);
}
const TR = {}; // framework -> { eds, byEd, groups }
function load(std) {
  const c = TR_STDS[std];
  if (!TR[std]) TR[std] = Promise.all([loadCsv("translation_editions.csv"), loadCsv(c.file)]).then(([all, rows]) => {
    const byEd = {};
    rows.forEach((r) => { (byEd[r.edition] = byEd[r.edition] || {})[r.id] = r; });
    // an edition without its text is not offered: a build from the archive of a release has no texts of third parties
    const eds = all.filter((e) => e.framework === c.fw && (e.kind === "original" || byEd[e.edition])).sort((x, y) => +x.sort - +y.sort);
    const orig = eds.find((e) => e.kind === "original").edition;
    // the rows in one shape: id, the group, the English text, what to compare (the name, the text or both), whether it counts
    const items = std === SP
      ? Object.values(byEd[orig]).map((r) => ({ id: r.id, g: r.id.slice(0, 2), en: r.name, wd: r.withdrawn === "yes", counted: r.withdrawn !== "yes", part: ["name"] }))
      : D.controls[CSF].map((x) => ({ id: x.id, g: x.id.slice(0, 2), en: x.level === "subcategory" ? x.text_en : `${x.name_en}. ${x.text_en}`, head: x.level !== "subcategory", counted: x.level === "subcategory", part: x.level === "subcategory" ? ["text"] : ["name", "text"] }));
    const groups = new Map();
    items.forEach((m) => { if (!groups.has(m.g)) groups.set(m.g, []); groups.get(m.g).push(m); });
    return { eds, byEd, groups };
  }).catch((e) => { delete TR[std]; throw e; });
  return TR[std];
}
// words compared without case and punctuation; the spaces and punctuation stay with the word before them
const words = (s) => (String(s || "").match(/\S+\s*/g) || []).map((raw) => ({ raw, key: raw.toLowerCase().replace(/[’ʼ']/g, "'").replace(/[^\p{L}\p{N}'-]/gu, "") }));
function diff(a, b) {
  const A = words(a), B = words(b), n = A.length, m = B.length;
  const T = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    T[i][j] = A[i].key && A[i].key === B[j].key ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const keepA = A.map((w) => !w.key), keepB = B.map((w) => !w.key); // a lone dash or bracket is not a change
  for (let i = 0, j = 0; i < n && j < m;) {
    if (A[i].key && A[i].key === B[j].key) { keepA[i++] = true; keepB[j++] = true; }
    else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++;
  }
  const mark = (ws, keep) => ws.map((w, i) => (keep[i] ? esc(w.raw) : `<mark>${esc(w.raw.trimEnd())}</mark>${esc(w.raw.slice(w.raw.trimEnd().length))}`)).join("");
  const all = A.filter((w) => w.key).length + B.filter((w) => w.key).length;
  return { a: mark(A, keepA), b: mark(B, keepB), sim: all ? (2 * T[0][0]) / all : 1 };
}
const kind = (sim) => (sim >= 0.999 ? "same" : sim >= 0.9 ? "minor" : "changed");
const edName = (e) => (e.source_id && D.sourceById[e.source_id] ? shortRef(D.sourceById[e.source_id]) : L(e, "title"));

export function renderTranslations() {
  S.tr = S.tr || trFromHash(new URLSearchParams());
  const std = S.tr.std;
  setTitle(t("navTranslations"));
  app.innerHTML = `<article class="page tr-page"><h1>${esc(t("navTranslations"))}</h1><p class="lead">${esc(t("trLead"))}</p>
      <div class="ctl-tools"><div class="seg" role="group" aria-label="${esc(t("framework"))}">${Object.entries(TR_STDS).map(([id, c]) => `<button type="button" data-std="${id}" aria-pressed="${id === std}">${esc(c.name)}</button>`).join("")}</div>${searchField()}</div>
      <div id="tr-body"><p class="hint">${esc(t("loading"))}</p></div></article>`;
  app.querySelectorAll("[data-std]").forEach((b) => { b.onclick = () => { S.tr = trFromHash(new URLSearchParams({ std: b.dataset.std })); S.q = ""; writeHash(); renderTranslations(); app.querySelector(`[data-std="${S.tr.std}"]`).focus(); }; });
  focusHeading();
  const still = () => S.view === "translations" && S.tr.std === std && document.getElementById("tr-body");
  load(std).then((tr) => { if (still()) draw(tr); })
    .catch(() => { if (still()) document.getElementById("tr-body").innerHTML = `<p class="notice">${esc(t("trError"))}</p>`; });
}
function draw(tr) {
  const q = S.tr, uk = tr.eds.filter((e) => e.kind !== "original"), has = (id) => uk.some((e) => e.edition === id);
  if (!has(q.a)) q.a = uk[0].edition; // the table's order: the first two are the ones to compare first
  if (!has(q.b) || q.b === q.a) q.b = uk.find((e) => e.edition !== q.a).edition;
  q.usual = q.a === uk[0].edition && q.b === uk[1].edition;
  const ed = (id) => uk.find((e) => e.edition === id), box = document.getElementById("tr-body");
  const joined = (r, part) => part.map((k) => r[k]).filter(Boolean).join(". ");
  const rowOf = (m) => {
    const x = tr.byEd[q.a][m.id], y = tr.byEd[q.b][m.id];
    return { m, x: x && joined(x, m.part), y: y && joined(y, m.part), d: x && y ? diff(joined(x, m.part), joined(y, m.part)) : null };
  };
  const groups = [...tr.groups].map(([g, items]) => [g, items.map(rowOf)]);
  const count = (rows) => { const n = { same: 0, minor: 0, changed: 0, alone: 0 }; rows.forEach((r) => { if (r.m.counted) n[r.d ? kind(r.d.sim) : "alone"]++; }); return n; };
  const all = count(groups.flatMap(([, rows]) => rows)), total = all.same + all.minor + all.changed + all.alone;
  const say = (n) => fmt(t("trCounts"), n.same, n.minor, n.changed) + (n.alone ? `, ${fmt(t("trAlone"), n.alone)}` : "");
  const select = (id, label, v) => `<label><span class="sr-only">${esc(label)}</span><select id="${id}">${uk.map((e) => `<option value="${esc(e.edition)}"${e.edition === v ? " selected" : ""}>${esc(edName(e))}</option>`).join("")}</select></label>`;
  const about = (e) => {
    const src = e.source_id && D.sourceById[e.source_id];
    return `<dt>${esc(L(e, "title"))}</dt><dd>${esc(L(e, "status"))} <span class="muted">${esc(L(e, "rights"))}</span> ${src ? `<a href="${actHref(src)}">${esc(t("trInRegister"))}</a>` : e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(t("openText"))} ↗</a>` : ""}</dd>`;
  };
  // the rights notice of a text that is not free stands in the open; the rest is in the fold
  const notice = [q.a, q.b].map(ed).filter((e) => e.kind === "standard").map((e) => `<p class="hint">${esc(edName(e))}: ${esc(L(e, "rights"))}</p>`).join("");
  box.innerHTML = `<div class="craft-card level-pane level-org"><div class="tr-pair">${select("tr-a", t("trFirst"), q.a)}<span>${esc(t("trWith"))}</span>${select("tr-b", t("trSecond"), q.b)}
        <label class="tr-only"><input type="checkbox" id="tr-only"${q.only ? " checked" : ""}> ${esc(t("trOnly"))}</label></div>
      <p id="tr-sum"><b>${esc(fmt(t(q.std === SP ? "trTotalNames" : "trTotalTexts"), total))}</b> ${esc(say(all))}. ${t("trLegend")}</p>${notice}
      <div class="topics" id="tr-groups"></div>
      <details class="tp-src"><summary>${esc(t("trEditions"))}</summary><dl class="tr-eds">${tr.eds.map(about).join("")}</dl></details></div>`;
  const list = box.querySelector("#tr-groups");
  const calm = (s) => (s && s === s.toUpperCase() ? s[0] + s.slice(1).toLowerCase() : s); // the editions print the functions in capitals
  const groupName = (g) => (q.std === SP ? (FAMILIES_53[g] || [])[S.lang === "uk" ? 1 : 0] : S.lang === "en" ? D.controlById[CSF][g].name_en : calm((tr.byEd[q.a][g] || {}).name)) || g;
  const side = (r, k) => {
    const e = ed(k === "a" ? q.a : q.b), text = k === "a" ? r.x : r.y;
    return `<div class="tr-side"><span class="tr-who">${esc(edName(e))}</span><span lang="uk">${r.d ? r.d[k] : text ? esc(text) : "—"}</span></div>`;
  };
  const rowHtml = (r) => `<div class="tr-row${r.m.head ? " tr-head" : ""}"><div><span class="ctl-id">${esc(r.m.id)}</span>${r.m.wd ? `<span class="hint">${esc(t("trWithdrawn"))}</span>` : r.d ? `<span class="hint">${esc(r.d.sim >= 0.999 ? t("trSame") : fmt(t("trSim"), Math.round(r.d.sim * 100)))}</span>` : ""}</div>
      ${side(r, "a")}${side(r, "b")}<p class="tr-en" lang="en">${esc(r.m.en)}</p></div>`;
  const drawGroups = () => {
    const f = S.q.trim().toLowerCase();
    const shown = (r) => !(q.only && (!r.m.counted || (r.d && r.d.sim >= 0.999))) && (!f || [r.m.id, r.m.en, r.x, r.y].join(" ").toLowerCase().includes(f));
    list.innerHTML = groups.map(([g, rows]) => {
      const xs = rows.filter(shown);
      return xs.length ? `<details class="topic" data-g="${g}"${f || q.fn === g ? " open" : ""}><summary><h2 class="topic-name">${esc(groupName(g))}</h2><span class="topic-do ctl-id">${g}</span><span class="topic-sum muted">${esc(say(count(rows)))}</span></summary><div class="tr-rows">${f || q.fn === g ? xs.map(rowHtml).join("") : ""}</div></details>` : "";
    }).join("") || `<p class="empty">${esc(t("trNothing"))}</p>`;
    list.querySelectorAll("details").forEach((d) => d.addEventListener("toggle", () => {
      const rowsBox = d.querySelector(".tr-rows");
      if (d.open && !rowsBox.innerHTML) rowsBox.innerHTML = groups.find(([g]) => g === d.dataset.g)[1].filter(shown).map(rowHtml).join("");
      if (!f) { if (d.open) q.fn = d.dataset.g; else if (q.fn === d.dataset.g) q.fn = ""; writeHash(); }
    }));
  };
  const change = (id, set) => { box.querySelector(id).onchange = (e) => { set(e.target); draw(tr); writeHash(); document.querySelector(id).focus(); }; };
  change("#tr-a", (x) => { const was = q.a; q.a = x.value; if (q.a === q.b) q.b = was; });
  change("#tr-b", (x) => { const was = q.b; q.b = x.value; if (q.a === q.b) q.a = was; });
  change("#tr-only", (x) => { q.only = x.checked; });
  bindSearch(app, drawGroups);
  drawGroups();
}
