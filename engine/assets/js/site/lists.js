// Long lists drawn in batches.
import { S, esc, fmt, t } from "./core.js";

// ------------------------------------------------------------------ long lists in batches
// The register, the controls and the table of legal values show their first batch (20 rows on a phone, 50 on a wide
// screen) with «Показати ще» and «Показати всі» under it. The window starts again when the filters change or the
// reader comes back from another page; a link to a row past it widens it to that row; downloads always take the whole
// list. Find in page sees only the rows shown.
const NARROW_MQ = window.matchMedia("(max-width: 900px)");
export const isNarrow = () => NARROW_MQ.matches;
const WIN = {}; // list key -> { sig, n, batch }
let winView = "";
// a page opens at its first batch
export function winPage(view) { if (view !== winView) { winView = view; Object.keys(WIN).forEach((k) => delete WIN[k]); } }
// how many rows of a list to draw: the window for these filters (sig), widened to row `need` (its index) if asked
export const winBatch = () => (isNarrow() ? 20 : 50);
export function winTake(key, sig, total, need = -1) {
  const batch = winBatch();
  let w = WIN[key];
  if (!w || w.sig !== sig) w = WIN[key] = { sig, n: batch, batch };
  w.batch = batch;
  if (need >= w.n) w.n = Math.ceil((need + 1) / batch) * batch;
  return Math.min(total, w.n);
}
export const winSig = (...parts) => JSON.stringify([S.lang, ...parts]);
export function winReveal(key, idx) { if (WIN[key] && idx >= WIN[key].n) WIN[key].n = Math.ceil((idx + 1) / WIN[key].batch) * WIN[key].batch; }
export function moreHtml(key, shown, total) {
  if (shown >= total) return "";
  const next = Math.min(WIN[key].batch, total - shown);
  return `<div class="list-more" data-more="${esc(key)}"><p class="hint">${esc(fmt(t("moreShown"), shown, total))}</p>
      <button type="button" class="btn" data-more-by="next">${esc(fmt(t("moreNext"), next))}</button>
      <button type="button" class="btn btn-quiet" data-more-by="all">${esc(fmt(t("moreAll"), total))}</button></div>`;
}
// the buttons of moreHtml(): draw again with more rows, and put the focus on the first new row without moving the page
export function bindMore(root, key, redraw, rowSel) {
  const box = root.querySelector(`[data-more="${key}"]`);
  if (!box) return;
  box.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-more-by]");
    if (!b) return;
    const from = WIN[key].n;
    WIN[key].n = b.dataset.moreBy === "all" ? Infinity : from + WIN[key].batch;
    redraw();
    const row = document.querySelectorAll(rowSel)[from];
    if (row) { row.setAttribute("tabindex", "-1"); row.focus({ preventScroll: true }); }
  });
}
