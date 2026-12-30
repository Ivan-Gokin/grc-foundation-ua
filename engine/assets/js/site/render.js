// Draws the page the address names.
import { renderAbout, renderContribute } from "./about.js";
import { renderChecklist } from "./checklist.js";
import { renderControls } from "./controls.js";
import { D, S, SCEN, SYSTEM_FW, app, esc, fmt, focusHeading, setTitle, t } from "./core.js";
import { ensureRest, ensureTexts, prefetch } from "./data.js";
import { renderGuide, renderMethod } from "./guide.js";
import { renderHome } from "./home.js";
import { renderInbox } from "./inbox.js";
import { winPage } from "./lists.js";
import { loadMd, renderArticles } from "./pages.js";
import { renderParameters } from "./parameters.js";
import { guideOf, renderCraft } from "./path.js";
import { CRAFT_STEPS } from "./profile.js";
import { renderSources } from "./register.js";
import { renderMapping, renderReview } from "./review.js";
import { writeHash } from "./route.js";
import { renderShell } from "./shell.js";
import { renderText } from "./texts.js";
import { loadThreats, renderThreats } from "./threats.js";
import { renderTranslations } from "./translations.js";
import { renderSubscribe } from "./updates.js";

// What a page waits for before it is drawn. The start page, the first two steps of the path and the list of controls
// open with what every page has: the long texts come while the reader looks at the headings (topics.js, controls.js).
const WITH_TEXTS = ["review", "mapping", "inbox", "text", "guide", "checklist"];
function waitsFor() {
  const step = S.view === "craft" ? CRAFT_STEPS[S.step - 1] : "";
  if (WITH_TEXTS.includes(S.view) || ["systems", "take"].includes(step) || (S.view === "controls" && S.q)) return D.texts ? null : ensureTexts;
  if (S.view === "home" || step || (S.view === "controls" && S.fw !== SYSTEM_FW)) return null;
  return D.rest ? null : ensureRest;
}
// asked for together with the first file, so that a page that needs more does not wait for it one step longer
export const askAhead = () => { const need = waitsFor(); if (need) prefetch(need.files); if (S.view === "craft") loadMd(guideOf(CRAFT_STEPS[S.step - 1])); };
// once a page is drawn, what the next one will need: the texts on the path and in the controls, the rest elsewhere
const ahead = () => {
  (S.view === "craft" || S.view === "controls" ? ensureTexts : ensureRest)().catch(() => {});
  if (SCEN && S.view !== "home") loadThreats().catch(() => {}); // a control's details name the scenarios it stands against
};
export function render() {
  renderShell();
  writeHash();
  winPage(S.view);
  const need = waitsFor();
  if (need) {
    app.innerHTML = `<p class="loading">${esc(t("loading"))}</p>`;
    const view = S.view;
    need().then(() => { if (S.view === view) render(); })
      .catch((e) => { app.innerHTML = `<p class="notice">${esc(fmt(t("loadError"), e.message))}</p>`; });
    return;
  }
  ({ home: renderHome, craft: renderCraft, guide: renderGuide, controls: renderControls, sources: renderSources, method: renderMethod, articles: renderArticles, about: renderAbout, contribute: renderContribute, review: renderReview, mapping: renderMapping, text: renderText, parameters: renderParameters, checklist: renderChecklist, inbox: renderInbox, scenarios: renderThreats, translations: renderTranslations, subscribe: renderSubscribe })[S.view]();
  if (S.view === "controls" || S.view === "sources") { setTitle(t(S.view === "controls" ? "navControls" : "navSources")); focusHeading(); }
  setTimeout(ahead, 300);
}
