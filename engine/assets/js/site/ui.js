// Shared pieces of pages: search box, key figures, tooltips of abbreviations, copy buttons.
import { D, S, app, esc, fmt, t } from "./core.js";

// The first abbreviation of each kind on a page gets a tooltip with its full form (i18n abbr). Pages render in steps
// (markdown, data, soft redraws), so a mutation observer on the content runs the pass after each change.
const ABBR_SKIP = new Set(["A", "ABBR", "BUTTON", "CODE", "INPUT", "OPTION", "SCRIPT", "SELECT", "STYLE", "SUMMARY", "TEXTAREA", "svg"]);
let abbrRe = null, abbrLang = "", abbrQueued = false;
function markAbbr() {
  abbrQueued = false;
  const dict = t("abbr") || {};
  if (abbrLang !== S.lang) {
    abbrLang = S.lang;
    const keys = Object.keys(dict).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    abbrRe = keys.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${keys.join("|")})(?![\\p{L}\\p{N}])`, "gu") : null;
  }
  if (!abbrRe) return;
  const done = new Set([...app.querySelectorAll("abbr[data-ab]")].map((x) => x.dataset.ab));
  const walker = document.createTreeWalker(app, NodeFilter.SHOW_TEXT, { acceptNode: (n) => {
    for (let e = n.parentElement; e && e !== app; e = e.parentElement) if (ABBR_SKIP.has(e.tagName) || e.hidden) return NodeFilter.FILTER_REJECT;
    return NodeFilter.FILTER_ACCEPT;
  } });
  const hits = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    abbrRe.lastIndex = 0;
    let m;
    while ((m = abbrRe.exec(n.data))) if (!done.has(m[0])) { done.add(m[0]); hits.push([n, m.index, m[0]]); }
  }
  abbrObserver.disconnect();
  // wrap from the end of each node, so earlier offsets stay valid
  hits.reverse().forEach(([n, i, k]) => {
    const tail = n.splitText(i); tail.splitText(k.length);
    const ab = document.createElement("abbr");
    ab.dataset.ab = k; ab.title = dict[k]; ab.textContent = k;
    tail.replaceWith(ab);
  });
  abbrObserver.observe(app, { childList: true, subtree: true });
}
const abbrObserver = new MutationObserver(() => { if (!abbrQueued) { abbrQueued = true; requestAnimationFrame(markAbbr); } });
abbrObserver.observe(app, { childList: true, subtree: true });
// A bar's share computed in an HTML string rides in data-grow / data-width and is set here through the CSSOM: the
// Content-Security-Policy allows no inline style="" (SECURITY.md)
function applySizes(root) {
  root.querySelectorAll("[data-grow]").forEach((n) => { n.style.flexGrow = n.dataset.grow; n.removeAttribute("data-grow"); });
  root.querySelectorAll("[data-width]").forEach((n) => { n.style.width = `${n.dataset.width}%`; n.removeAttribute("data-width"); });
}
new MutationObserver(() => applySizes(app)).observe(app, { childList: true, subtree: true });
// scroll to a row and mark it for a moment
export function flashTo(el, block = "center") {
  el.scrollIntoView({ block });
  el.classList.add("flash");
  setTimeout(() => el.classList.remove("flash"), 1600);
}

// Search field (a magnifier instead of a label) and the reset button, at the top of the "who it concerns" filter
export const searchBox = () => `<div class="find">
      <label class="search"><svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 13l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        <input id="q" type="search" value="${esc(S.q)}" placeholder="${esc(t("searchPh"))}" aria-label="${esc(t("search"))}" autocomplete="off"></label>
      <button type="button" class="btn btn-quiet" id="reset">${esc(t("reset"))}</button></div>`;
// The level a set of controls works at (the organisation, its systems), above the set itself
export const levelTitle = (tag, name, sub, count) => `<h2 class="level-title"><span class="level-tag">${esc(tag)}</span><span class="level-name">${esc(name)}</span><span class="level-sub">${esc(sub)}</span>${count ? `<span class="level-count">${esc(count)}</span>` : ""}</h2>`;
export const searchField = () => `<label class="search ctl-search"><svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 13l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      <input id="q" type="search" value="${esc(S.q)}" placeholder="${esc(t("ctlSearchPh"))}" aria-label="${esc(t("search"))}" autocomplete="off"></label>`;
export function bindSearch(body, redraw) {
  const q = body.querySelector("#q");
  let timer;
  q.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => { S.q = q.value; redraw(); }, 200); });
}

// Key figures above a table: a label, one big number, one line under it (the system view)
export function kpi(label, value, sub, cls) {
  return `<div class="kpi${cls ? " " + cls : ""}"><p class="kpi-label">${esc(label)}</p><p class="kpi-value">${esc(value)}</p>${sub ? `<p class="kpi-sub">${esc(sub)}</p>` : ""}</div>`;
}
export function kpiUpdated() {
  if (!D.meta) return "";
  const d = new Date(D.meta.date + "T00:00:00");
  const date = isNaN(d) ? D.meta.date : (S.lang === "uk" ? d.toLocaleDateString("uk-UA", { day: "2-digit", month: "2-digit", year: "numeric" }) : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }));
  return kpi(t("kpiUpdated"), date, fmt(t("kpiVersion"), D.meta.version));
}
export function kpiAi(ai, total) {
  return ai
    ? kpi(t("kpiAi"), fmt(t("kpiOf"), ai, total), t("kpiAiSub"), "kpi-warn")
    : kpi(t("kpiAi"), "0", t("kpiAiNone"));
}
// an error in words after an element; no message takes it away
export function alertBox(after, msg) {
  let p = app.querySelector("#err-box");
  if (p) p.remove();
  if (!msg) return;
  p = document.createElement("p"); p.id = "err-box"; p.className = "notice"; p.setAttribute("role", "alert");
  after.after(p);
  p.textContent = msg;
}
// «copy link» beside a provision: its permanent address (provUrl)
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("button[data-perma]");
  if (!b) return;
  const url = b.dataset.perma;
  const done = () => { b.textContent = t("copied"); setTimeout(() => { b.textContent = t("copyLink"); }, 1500); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(done, () => window.prompt(t("copyLink"), url));
  else window.prompt(t("copyLink"), url);
});
// copy buttons (subscribe page)
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("button[data-copy]");
  if (!b) return;
  const done = () => { b.textContent = t("scCopied"); setTimeout(() => { b.textContent = t("scCopy"); }, 1500); };
  if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).then(done, () => {});
});
