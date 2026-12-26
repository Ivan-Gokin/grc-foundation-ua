// Texts of acts (corpus/): the text page and the paragraph beside a mapping.
import { D, S, app, esc, fmt, focusHeading, setTitle, t } from "./core.js";
import { actHref, permaLine, staticActUrl, textHref } from "./links.js";
import { sourceRef, sourceTitle } from "./model.js";

// ------------------------------------------------------------------ texts of the acts (corpus/)
// The copy each mapping was checked against: where it came from, its edition, and the paragraph a provision cites.
const corpusRows = (id) => (D.corpus && D.corpus[id]) || [];
export const corpusTexts = (id) => corpusRows(id).filter((r) => r.text === "published" && r.file);
const textLang = (r) => (/^(eu|intl)\//.test(r.file || "") ? "en" : "uk");
const hostOf = (u) => { try { return new URL(u).host.replace(/^www\./, ""); } catch (e) { return u || ""; } };
const textCache = {};
function fetchText(file) {
  if (!textCache[file]) textCache[file] = fetch(`corpus/${file}`).then((r) => { if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`); return r.text(); });
  return textCache[file];
}
// «ред. 13.11.2026, підстава — 1397-2026-п, взято 2026-12-02 з zakon.rada.gov.ua»
function provenance(r) {
  const ed = r.edition ? `<span lang="uk">${esc(r.edition)}</span>` : esc(t("corpusNoEdition"));
  const from = r.retrieved_from ? `<a href="${esc(r.retrieved_from)}" target="_blank" rel="noopener">${esc(hostOf(r.retrieved_from))}</a>` : "";
  return `${ed}, ${fmt(esc(t("corpusTaken")), esc(r.retrieved || "?"), from)}`;
}
export function corpusLine(s) {
  const rows = corpusRows(s.id);
  if (!rows.length) return "";
  const pub = corpusTexts(s.id);
  return `<p class="muted corpus-line"><b>${esc(t("corpusText"))}:</b> ${provenance(pub[0] || rows[0])}${rows.length > 1 ? ` ${esc(fmt(t("corpusParts"), rows.length))}` : ""}
      · ${pub.length ? `<a href="${textHref(s.id)}">${esc(t("corpusOpen"))}</a>` : esc(t("corpusNoCopy"))}</p>`;
}
// the panel beside a mapping: filled from the act's text when it comes into view (see fillParas)
export function paraPanel(src, p) {
  if (!corpusTexts(src.id).length) return "";
  return `<details class="para" open data-src="${esc(src.id)}" data-ref="${esc(p.ref_uk)}"><summary>${esc(t("paraTitle"))}</summary><div class="para-body"><p class="hint">${esc(t("paraLoading"))}</p></div></details>`;
}
const PARA_MAX = 30;
async function fillPara(el) {
  el.dataset.done = "1";
  const body = el.querySelector(".para-body");
  const rows = corpusTexts(el.dataset.src), ref = el.dataset.ref;
  try {
    const texts = await Promise.all(rows.map((r) => fetchText(r.file)));
    const hit = window.KrLocate ? KrLocate.locateIn(texts, ref) : null;
    if (!hit) {
      body.innerHTML = `<p class="hint">${esc(t("paraNotFound"))} <a href="${textHref(el.dataset.src)}">${esc(t("corpusOpen"))}</a></p>`;
      return;
    }
    const row = rows[hit.part];
    const ls = KrLocate.lines(texts[hit.part]).slice(hit.start, hit.end).filter((l) => l.trim());
    const shown = ls.slice(0, PARA_MAX);
    body.innerHTML = `<blockquote class="para-text" lang="${textLang(row)}">${shown.map((l) => `<p>${esc(l)}</p>`).join("")}</blockquote>
        <p class="hint">${ls.length > shown.length ? `${esc(fmt(t("paraMore"), ls.length - shown.length))} ` : ""}${esc(t("paraFound"))} ${esc(t("corpusText"))}: ${provenance(row)}.
        <a href="${textHref(el.dataset.src, rows.length > 1 ? row.part : "", ref)}">${esc(t("paraOpenAt"))}</a></p>`;
  } catch (e) {
    body.innerHTML = `<p class="hint">${esc(t("paraError"))}</p>`;
  }
}
// panels are filled when they near the screen, so a review page of 25 links fetches each act's text once and only as needed
const paraObserver = "IntersectionObserver" in window
  ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { paraObserver.unobserve(e.target); fillPara(e.target); } }), { rootMargin: "400px" })
  : null;
function fillParas() {
  app.querySelectorAll("details.para:not([data-done]):not([data-watched])").forEach((el) => {
    el.dataset.watched = "1";
    if (paraObserver) paraObserver.observe(el); else fillPara(el);
  });
}
new MutationObserver(() => fillParas()).observe(app, { childList: true, subtree: true });

// #/text?id=…[&part=…][&ref=…]: the whole text, with the cited paragraph highlighted
export function renderText() {
  const q = S.text || {};
  const src = D.sourceById[q.id];
  const rows = corpusTexts(q.id);
  setTitle(src ? `${t("textTitle")}: ${sourceRef(src)}` : t("textTitle"));
  if (!src || !rows.length) {
    app.innerHTML = `<article class="page"><h1>${esc(t("textTitle"))}</h1><p>${esc(t("textNone"))} <a href="#/sources?lang=${S.lang}">${esc(t("navSources"))}</a></p></article>`;
    focusHeading();
    return;
  }
  app.innerHTML = `<article class="page text-page">
      <p class="crumbs"><a href="${actHref(src)}">${esc(sourceRef(src))}</a> › ${esc(t("textTitle"))}</p>
      <h1>${esc(sourceTitle(src))}</h1>
      ${(() => { const p = q.ref && (D.provsBySource[src.id] || []).find((x) => x.ref_uk === q.ref); return p ? permaLine(p) : ""; })()}
      <p class="hint"><a href="${esc(staticActUrl(src.id))}">${esc(t("staticAct"))}</a></p>
      <div id="text-head"></div>
      <div id="text-body" class="corpus-text"><p class="hint">${esc(t("paraLoading"))}</p></div></article>`;
  focusHeading();
  Promise.all(rows.map((r) => fetchText(r.file))).then((texts) => {
    if (S.view !== "text" || S.text !== q) return; // the reader moved on
    let k = Math.max(0, rows.findIndex((r) => r.part === q.part));
    let hit = null;
    if (q.ref) {
      hit = q.part ? KrLocate.locate(texts[k], q.ref) : KrLocate.locateIn(texts, q.ref);
      if (hit && !q.part) k = hit.part;
    }
    const row = rows[k];
    const tabs = rows.length > 1 ? `<p class="text-parts">${esc(t("textParts"))}: ${rows.map((r, i) =>
      i === k ? `<b>${i + 1}</b>` : `<a href="${textHref(q.id, r.part, q.ref)}">${i + 1}</a>`).join(" · ")}</p>` : "";
    document.getElementById("text-head").innerHTML = `<p class="callout">${fmt(esc(t("textOfficial")), provenance(row))}
        ${src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(t("openText"))} ↗</a>` : ""}</p>${tabs}
        ${q.ref ? `<p>${hit ? `<button type="button" class="link-btn" id="text-jump">${esc(fmt(t("textHit"), q.ref))}</button> <span class="hint">${esc(t("paraFound"))}</span>` : esc(fmt(t("textNoHit"), q.ref))}</p>` : ""}`;
    const ls = KrLocate.lines(texts[k]);
    const inHit = (i) => hit && i >= hit.start && i < hit.end;
    const body = document.getElementById("text-body");
    body.lang = textLang(row);
    body.innerHTML = ls.map((l, i) => (l.trim() ? `<p id="l${i}"${inHit(i) ? ' class="hl"' : ""}>${esc(l)}</p>` : "")).join("");
    // in-page anchors would replace the route in the address, so the jump is a button
    const jump = () => { const el = document.getElementById(`l${hit.start}`); if (el) el.scrollIntoView({ block: "center" }); };
    if (hit) { jump(); document.getElementById("text-jump").onclick = jump; }
  }).catch(() => { document.getElementById("text-body").innerHTML = `<p class="hint">${esc(t("paraError"))}</p>`; });
}
