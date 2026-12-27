// Draws the page the address names.
import { renderAbout, renderContribute } from "./about.js";
import { renderChecklist } from "./checklist.js";
import { renderControls } from "./controls.js";
import { D, S, app, esc, fmt, focusHeading, setTitle, t } from "./core.js";
import { ensureTexts } from "./data.js";
import { renderGuide, renderMethod } from "./guide.js";
import { renderHome } from "./home.js";
import { renderInbox } from "./inbox.js";
import { winPage } from "./lists.js";
import { renderArticles } from "./pages.js";
import { renderParameters } from "./parameters.js";
import { renderCraft } from "./path.js";
import { CRAFT_STEPS } from "./profile.js";
import { renderSources } from "./register.js";
import { renderMapping, renderReview } from "./review.js";
import { renderRisks } from "./risks.js";
import { writeHash } from "./route.js";
import { renderScenarios } from "./scenarios.js";
import { renderShell } from "./shell.js";
import { renderText } from "./texts.js";
import { renderTranslations } from "./translations.js";
import { renderSubscribe } from "./updates.js";

export const needsTexts = () => ["controls", "sources", "review", "mapping", "inbox", "text", "guide", "checklist"].includes(S.view)
  || (S.view === "craft" && CRAFT_STEPS[S.step - 1] !== "who");
export function render() {
  renderShell();
  writeHash();
  winPage(S.view);
  if (needsTexts() && !D.texts) {
    app.innerHTML = `<p class="loading">${esc(t("loading"))}</p>`;
    const view = S.view;
    ensureTexts().then(() => { if (S.view === view) render(); })
      .catch((e) => { app.innerHTML = `<p class="notice">${esc(fmt(t("loadError"), e.message))}</p>`; });
    return;
  }
  ({ home: renderHome, craft: renderCraft, guide: renderGuide, controls: renderControls, sources: renderSources, method: renderMethod, articles: renderArticles, about: renderAbout, contribute: renderContribute, review: renderReview, mapping: renderMapping, text: renderText, risks: renderRisks, parameters: renderParameters, checklist: renderChecklist, inbox: renderInbox, scenarios: renderScenarios, translations: renderTranslations, subscribe: renderSubscribe })[S.view]();
  if (S.view === "controls" || S.view === "sources") { setTitle(t(S.view === "controls" ? "navControls" : "navSources")); focusHeading(); }
}
