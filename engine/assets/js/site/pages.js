// Pages written in Markdown (content/), their table of contents, and the articles.
import { drawControls } from "./controls.js";
import { ARTICLES, S, app, esc, focusHeading, mdCache, setTitle, slugify, t } from "./core.js";
import { guideLinks } from "./guide.js";
import { drawSources } from "./register.js";

// ------------------------------------------------------------------ markdown pages (home, guide, method, about)
export async function loadMd(path) {
  if (mdCache[path] === undefined) {
    try {
      const res = await fetch(path, { cache: "no-cache" });
      mdCache[path] = res.ok ? await res.text() : "";
    } catch (e) { mdCache[path] = ""; }
  }
  return mdCache[path];
}
// Renders content/<name>.<lang>.md into el; returns false if the reader has moved on meanwhile.
export async function mdInto(el, name) {
  const view = S.view, lang = S.lang, key = S.chapter + S.article;
  const md = await loadMd(`content/${name}.${lang}.md`);
  if (S.view !== view || S.lang !== lang || S.chapter + S.article !== key || !el.isConnected) return false;
  renderMarkdown(el, md);
  const h1 = el.querySelector("h1");
  setTitle(name === "home" || !h1 ? "" : h1.textContent.trim());
  focusHeading(el);
  return true;
}
// An in-page link (#src-<id>, #ctl-<id>, #grp-…) to a row past the batch a long list shows: draw the list again with it
export function revealAnchor(raw) {
  let id = raw;
  try { id = decodeURIComponent(raw); } catch (e) { /* keep it as it is */ }
  if (!id || document.getElementById(id)) return;
  const main = document.getElementById("sources-main");
  const redraw = S.view === "sources" && main && /^src-/.test(id) ? () => drawSources(main)
    : S.view === "controls" && /^(ctl|grp)-/.test(id) ? drawControls : null;
  if (!redraw) return;
  S.anchor = id;
  redraw();
}
export function scrollToAnchor() {
  if (!S.anchor) return;
  const target = document.getElementById(S.anchor);
  S.anchor = "";
  if (target) target.scrollIntoView({ block: "start" });
}
// A page with a side panel (contents or the guide's chapters) and the text
export function docLayout(panelTitle) {
  app.innerHTML = `<article class="guide"><div class="guide-body">
      <details class="toc" id="toc" open><summary>${esc(panelTitle)}</summary><nav aria-label="${esc(panelTitle)}"></nav></details>
      <div class="prose" id="doc-text"><p class="hint">${esc(t("loading"))}</p></div></div></article>`;
  return document.getElementById("doc-text");
}

// ------------------------------------------------------------------ articles (part of the guide's menu)
export async function renderArticles() {
  if (!S.article) {
    app.innerHTML = `<article class="page"><h1>${esc(t("navArticles"))}</h1><p class="lead-sm">${esc(t("articlesIntro"))}</p>
        <ul class="files">${ARTICLES.map((a) => `<li class="file"><a class="file-name" href="#/articles?a=${a}">${esc(t("art_" + a))}</a><p>${esc(t("artd_" + a))}</p></li>`).join("")}</ul></article>`;
    return;
  }
  const el = docLayout(t("navHelp"));
  if (!(await mdInto(el, `articles/${S.article}`))) return;
  buildToc(document.getElementById("toc"), el, true);
  scrollToAnchor();
}

// Side panel. Guide pages (inGuide): all chapters and articles, with the open one's h2 headings under it.
// Other pages: their own h2/h3 headings. The heading in view is highlighted while scrolling.
let tocObserver = null;
export function buildToc(box, el, inGuide) {
  if (!box) return;
  const heads = [...el.querySelectorAll(inGuide ? "h2" : "h2, h3")].filter((h) => !h.closest(".ncs-map, .hf-scheme")); // the who's who and the workflow scheme keep their parts out of the contents
  heads.forEach((h) => { if (!h.id) h.id = slugify(h.textContent); });
  const headList = heads.length ? `<ul class="toc-heads">${heads.map((h) => `<li class="l${h.tagName[1]}"><a href="#${esc(h.id)}">${esc(h.textContent)}</a></li>`).join("")}</ul>` : "";
  box.querySelector("nav").innerHTML = inGuide ? guideLinks(true, headList) : headList;
  const narrow = window.matchMedia("(max-width: 900px)").matches;
  box.open = !narrow;
  const inPage = [...box.querySelectorAll('a[href^="#"]:not([href^="#/"])')];
  inPage.forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    const target = document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1)));
    if (target) {
      for (let d = target.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (window.matchMedia("(max-width: 900px)").matches) box.open = false;
  }));
  if (tocObserver) tocObserver.disconnect();
  if (!("IntersectionObserver" in window) || !inPage.length) return;
  const links = Object.fromEntries(inPage.map((a) => [decodeURIComponent(a.getAttribute("href").slice(1)), a]));
  tocObserver = new IntersectionObserver((entries) => {
    const seen = entries.filter((x) => x.isIntersecting).map((x) => x.target);
    if (!seen.length) return;
    Object.values(links).forEach((a) => a.removeAttribute("aria-current"));
    const a = links[seen[0].id];
    if (a) { a.setAttribute("aria-current", "true"); if (!narrow) a.scrollIntoView({ block: "nearest" }); }
  }, { rootMargin: "-90px 0px -70% 0px" });
  heads.forEach((h) => tocObserver.observe(h));
}

// Markdown with a few conventions: a paragraph starting with **Мета.** / **Goal.**, **Результат.** / **Result.**
// or **Типові помилки** / **Common mistakes** (plus the list after it) becomes a callout; a paragraph that is
// only *italic* text under a heading is the "Covers:" line.
const CALLOUTS = [[/^(Мета|Goal)\.?$/, "goal"], [/^(Результат|Result)\.?$/, "result"], [/^(Типові помилки|Common mistakes)\.?$/, "pitfalls"]];
export function renderMarkdown(el, md) {
  // parsed in an inert <template>, cleaned of scripts, on*= handlers and javascript: links (engine/assets/js/safe.js), then shown
  const tpl = document.createElement("template");
  tpl.innerHTML = marked.parse(md);
  el.replaceChildren(KrSafe.sanitizeHtml(tpl.content));
  el.querySelectorAll("p > strong:first-child").forEach((st) => {
    const p = st.parentElement;
    if (p.firstChild !== st) return;
    const hit = CALLOUTS.find(([re]) => re.test(st.textContent.trim()));
    if (!hit) return;
    const box = document.createElement("div");
    box.className = `callout callout-${hit[1]}`;
    p.replaceWith(box);
    box.appendChild(p);
    const next = box.nextElementSibling;
    if (hit[1] === "pitfalls" && next && /^(UL|OL)$/.test(next.tagName)) box.appendChild(next);
  });
  el.querySelectorAll("p").forEach((p) => {
    const only = p.children.length === 1 && p.firstElementChild.tagName === "EM" && p.textContent.trim() === p.firstElementChild.textContent.trim();
    const prev = p.previousElementSibling;
    if (only && prev && (/^H[1-4]$/.test(prev.tagName) || prev.classList.contains("chapter-lead"))) p.classList.add("step-refs");
  });
  el.querySelectorAll("h1, h2, h3, h4").forEach((h) => { if (!h.id) h.id = slugify(h.textContent); });
  el.querySelectorAll("table").forEach((tb) => { const w = document.createElement("div"); w.className = "table-wrap"; tb.replaceWith(w); w.appendChild(tb); });
  el.querySelectorAll('a[href^="#"]:not([href^="#/"])').forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    const target = document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1)));
    if (target) {
      for (let d = target.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }));
  el.querySelectorAll('a[href^="http"]').forEach((a) => { a.target = "_blank"; a.rel = "noopener"; });
}
