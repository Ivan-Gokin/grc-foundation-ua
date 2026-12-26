// The guide and the method page.
import { fillMethod } from "./about.js";
import { aiProfileHtml } from "./checklist.js";
import { ARTICLES, CHAPTERS, GLYPH, S, esc, t } from "./core.js";
import { heroExample } from "./home.js";
import { glyph, relWords } from "./model.js";
import { buildToc, docLayout, mdInto, scrollToAnchor } from "./pages.js";

// ------------------------------------------------------------------ guide
const chapterTitle = (id) => t("ch_" + id);
// Links to every chapter (grouped by stage) and article: the header menu and the guide's side panel.
// current: the open chapter or article id, whose headings the side panel lists under it.
export function guideLinks(withCurrent, heads) {
  const cur = S.view === "guide" ? S.chapter : S.view === "articles" ? S.article : S.view === "method" || S.view === "about" ? S.view : "";
  const item = (href, id, label) => `<li${withCurrent && id === cur ? ' class="current"' : ""}><a href="${href}"${id === cur ? ' aria-current="page"' : ""}>${esc(label)}</a>${withCurrent && id === cur && heads ? heads : ""}</li>`;
  const groups = [["before", t("stage_before")], ["after", t("stage_after")], ["ref", t("stage_ref")]];
  let html = "";
  groups.forEach(([stage, label]) => {
    const chs = CHAPTERS.filter((c) => c.stage === stage);
    const items = chs.map((c) => item(`#/guide?c=${c.id}`, c.id, chapterTitle(c.id))).join("")
      + (stage === "ref" ? ARTICLES.map((a) => item(`#/articles?a=${a}`, a, t("art_" + a))).join("") + item("#/method", "method", t("navMethod")) + item("#/about", "about", t("navAbout")) : "");
    html += `${label ? `<p class="menu-group">${esc(label)}</p>` : ""}<ul>${items}</ul>`;
  });
  return html;
}
export async function renderGuide() {
  const i = CHAPTERS.findIndex((c) => c.id === S.chapter);
  const ch = CHAPTERS[i];
  const el = docLayout(t("navHelp"));
  if (!(await mdInto(el, `guide/${ch.id}`))) return;
  if (ch.stage !== "ref") el.insertAdjacentHTML("afterbegin", `<p class="kicker">${esc(t("stage_" + ch.stage))}</p>`);
  const legend = el.querySelector("#legend");
  if (legend) legend.outerHTML = relLegend();
  const aiBox = el.querySelector("#ai-profile");
  if (aiBox) aiBox.outerHTML = aiProfileHtml();
  const prev = CHAPTERS[i - 1], next = CHAPTERS[i + 1];
  el.insertAdjacentHTML("beforeend", `<nav class="pager" aria-label="${esc(t("navHelp"))}">
      ${prev ? `<a class="pager-prev" href="#/guide?c=${prev.id}"><span>${esc(t("chPrev"))}</span>${esc(chapterTitle(prev.id))}</a>` : "<span></span>"}
      ${next ? `<a class="pager-next" href="#/guide?c=${next.id}"><span>${esc(t("chNext"))}</span>${esc(chapterTitle(next.id))}</a>` : ""}</nav>`);
  buildToc(document.getElementById("toc"), el, true);
  scrollToAnchor();
}
export async function renderMethod() {
  const el = docLayout(t("tocTitle"));
  if (!(await mdInto(el, "method"))) return;
  fillMethod(el);
  const ex = el.querySelector("#mapping-example");
  if (ex) ex.outerHTML = heroExample();
  buildToc(document.getElementById("toc"), el, false);
  scrollToAnchor();
}
// ids of Methodology headings that other views link to
const METHOD_ANCHORS = {
  uk: { chains: "ланцюги-актів-і-дедублікація", mapping: "як-зіставляються-вимоги-із-заходами", grc: "імпорт-у-grc-системи",
    review: "частка-вичитаного-і-порядок-вичитки" },
  en: { chains: "chains-of-acts-and-deduplication", mapping: "how-requirements-are-mapped-to-controls", grc: "import-into-grc-systems",
    review: "review-share-and-review-order" },
};
export const methodAnchor = (k) => (METHOD_ANCHORS[S.lang] || METHOD_ANCHORS.uk)[k];
function relLegend() {
  return `<dl class="legend" aria-label="${esc(t("dataLegend"))}">${Object.keys(GLYPH).map((r) => `<div>${glyph(r)}<dt>${esc(r)}</dt><dd>${esc(relWords(r))}</dd></div>`).join("")}</dl>`;
}
