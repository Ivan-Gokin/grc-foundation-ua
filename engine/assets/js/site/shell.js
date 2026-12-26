// Header, menus, theme and footer.
import {
  BRAND_MARK, CFG, D, DARK, ICON_BELL, ICON_BOOK, ICON_FLAG, ICON_HAND, ICON_INFO, ICON_MENU, ICON_MOON, ICON_SEARCH,
  ICON_STEPS, ICON_SUN, S, esc, fmt, store, t, themeButton,
} from "./core.js";
import { craftHref } from "./links.js";
import { sParam } from "./model.js";
import { CRAFT_STEPS, LAST_STEP_KEY, PARTS, partOf } from "./profile.js";
import { render } from "./render.js";
import { actsMenuLine, bindHeaderSearch } from "./search.js";

if (DARK && DARK.addEventListener) DARK.addEventListener("change", themeButton);

// ------------------------------------------------------------------ shell
export function renderShell() {
  document.documentElement.lang = S.lang === "uk" ? "uk" : "en";
  document.title = `${t("siteName")}: ${t("siteSub")}`;
  const link = ([v, k]) => `<a href="#/${v}" data-view="${v}" ${S.view === v ? 'aria-current="page"' : ""}>${esc(t(k))}</a>`;
  const cur = (on) => (on ? ' aria-current="page"' : "");
  const menu = (id, label, on, body) => `<details class="nav-menu" id="${id}"><summary${cur(on)}>${esc(label)}</summary><div class="menu">${body}</div></details>`;
  const sub = ([v, k]) => `<li><a href="#/${v}"${cur(S.view === v)}>${esc(t(k))}</a></li>`;
  // Intro, the baseline wizard, the register to explore freely, and the help chapters; Methodology is also in the footer
  // the reader's path: the SoA, then the risks that go with it, then the register to explore freely
  // the path (who you are … where to start) is the strip under the header; the header holds the rest
  // the Reference menu (acts, controls, scenarios, map and the tools), Updates, Contribute (the call to action) and
  // About; the reference also opens from the search field. Guides and articles live in the footer and in links from the steps.
  const repoUrl = (CFG.repoUrl || "").replace(/\/$/, "");
  const rich = (href, on, k, d, ext) => `<li><a href="${href}"${cur(on)}${ext ? ' target="_blank" rel="noopener"' : ""}><b>${esc(t(k))}</b><span>${esc(d)}</span></a></li>`;
  // two menus: «Довідник» (the reference: acts, controls, scenarios and the tools built on them) and «Про проєкт»
  const dirOn = ["sources", "controls", "translations", "parameters", "checklist"].includes(S.view) || (S.view === "scenarios" && S.stab !== "propose");
  const dirBody = `<ul class="menu-rich">
        ${rich("#/sources", S.view === "sources", "navSources", actsMenuLine())}
        ${rich("#/controls", S.view === "controls", "navControls", t("navControlsD"))}
        ${rich("#/scenarios", S.view === "scenarios" && S.stab !== "propose", "navScenarios", t("navScenariosD"))}
        ${rich("#/about#about-ncs", false, "navMap", t("navMapD"))}
        ${rich("#/parameters", S.view === "parameters", "navParams", t("navParamsD"))}
        ${rich(`#/checklist${S.sectors.length ? `?s=${sParam()}` : ""}`, S.view === "checklist", "navChecklist", t("navChecklistD"))}
        ${rich("#/translations", S.view === "translations", "navTranslations", t("navTranslationsD"))}</ul>`;
  const aboutBody = `<ul class="menu-rich">
        ${rich("#/about", S.view === "about", "navAboutWhat", t("navAboutWhatD"))}
        ${rich("#/method", S.view === "method", "navMethod", t("navMethodD"))}
        ${repoUrl ? rich(repoUrl, false, "navGithub", t("navGithubD"), true) : ""}</ul>`;
  // the way into the wizard: «Почати»; once there is a profile, «Продовжити · крок N з 4» to the step last seen
  const onCraft = S.view === "craft", last = store.get(LAST_STEP_KEY);
  const goStep = onCraft ? CRAFT_STEPS[S.step - 1] : S.sectors.length && CRAFT_STEPS.includes(last) ? last : "";
  const goPart = goStep ? PARTS.indexOf(partOf(goStep)) + 1 : 0;
  // on the wizard, a part of several screens says which one: «Крок 2/4 · 3/3»
  const goScreens = goStep ? partOf(goStep).steps : [];
  const goLabel = !goStep ? t("navStart") : !onCraft ? fmt(t("navContinue"), goPart, PARTS.length)
    : goScreens.length > 1 ? fmt(t("navStepSub"), goPart, PARTS.length, goScreens.indexOf(goStep) + 1, goScreens.length) : fmt(t("navStepShort"), goPart, PARTS.length);
  const go = `<a href="${goStep ? craftHref(goStep) : "#/craft?step=about"}" data-view="craft" class="nav-go nav-cta"${cur(onCraft)}>${ICON_STEPS}<span>${esc(goLabel)}</span></a>`;
  const dropdown = (id, icon, k, on, body, cls = "") => `<details class="nav-menu" id="${id}"><summary${cur(on)}>${icon}<span>${esc(t(k))}</span></summary><div class="menu menu-wide${cls}">${body}</div></details>`;
  const nav = go + dropdown("dir-menu", ICON_BOOK, "navDirectory", dirOn, dirBody)
    + `<a href="#/subscribe" data-view="subscribe"${cur(S.view === "subscribe")}>${ICON_BELL}<span>${esc(t("navUpdates"))}</span></a>`
    + `<a href="#/contribute" data-view="contribute"${cur(S.view === "contribute" || (S.view === "scenarios" && S.stab === "propose"))}>${ICON_HAND}<span>${esc(t("navContributeShort"))}</span></a>`
    + dropdown("about-menu", ICON_INFO, "navAbout", ["about", "method", "guide", "articles"].includes(S.view), aboutBody, " menu-narrow");
  const repo = (CFG.repoUrl || "").replace(/\/$/, "");
  document.getElementById("header").innerHTML = `
      <div class="brand">${BRAND_MARK}<div class="brand-text"><a href="#/home" class="brand-name"${S.view === "home" ? ' aria-current="page"' : ""}>${esc(t("siteName"))}<span class="flag-ua" role="img" aria-label="${esc(t("flagUa"))}"></span></a></div></div>
      <div class="hsearch" id="hsearch" role="search">
        <label class="hsearch-box">${ICON_SEARCH}<span class="sr-only">${esc(t("searchLabel"))}</span><input id="hs-q" type="search" autocomplete="off" spellcheck="false"
          placeholder="${esc(t("searchPh"))}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="hs-pop"><kbd aria-hidden="true">/</kbd></label>
        <div class="hsearch-pop" id="hs-pop" role="listbox" aria-label="${esc(t("searchLabel"))}" hidden></div></div>
      <button type="button" class="search-toggle" id="search-toggle" aria-expanded="false" aria-controls="hsearch" aria-label="${esc(t("searchOpen"))}">${ICON_SEARCH}</button>
      <button type="button" class="nav-toggle" id="nav-toggle" aria-expanded="false" aria-controls="site-nav">${ICON_MENU}<span>${esc(t("navMenu"))}</span></button>
      <nav class="nav" id="site-nav" aria-label="${esc(t("siteName"))}">${nav}</nav>
      <div class="header-tools"><div class="theme-switch" id="theme" role="group" aria-label="${esc(t("themeGroup"))}"><button type="button" data-set="light" aria-label="${esc(t("themeLight"))}" title="${esc(t("themeLight"))}">${ICON_SUN}</button><button type="button" data-set="dark" aria-label="${esc(t("themeDark"))}" title="${esc(t("themeDark"))}">${ICON_MOON}</button></div><button class="lang" type="button" id="lang" aria-label="${esc(t("langSwitchLabel"))}">${esc(t("langSwitch"))}</button></div>`;
  document.getElementById("lang").onclick = () => { S.lang = S.lang === "uk" ? "en" : "uk"; store.set("grc-lang", S.lang); render(); };
  // narrow screens: the menu folds behind one button; it closes again on every page change (the shell is redrawn)
  const hdr = document.getElementById("header"), tog = document.getElementById("nav-toggle");
  hdr.classList.remove("nav-open");
  tog.onclick = () => { const open = hdr.classList.toggle("nav-open"); tog.setAttribute("aria-expanded", open ? "true" : "false"); };
  const stog = document.getElementById("search-toggle");
  hdr.classList.remove("search-open");
  stog.onclick = () => { const open = hdr.classList.toggle("search-open"); stog.setAttribute("aria-expanded", open ? "true" : "false"); if (open) document.getElementById("hs-q").focus(); };
  bindHeaderSearch();
  themeButton();
  const pv = document.getElementById("preview");
  // narrow screens show the one-line form (site.css), with the full sentence as its tooltip
  if (pv) { pv.hidden = !CFG.preview; pv.title = CFG.preview ? t("previewBannerShort") : "";
    pv.innerHTML = CFG.preview ? `<span class="pv-full">${esc(t("previewBannerShort"))}</span><span class="pv-tiny">${esc(t("previewBannerTiny"))}</span>` : ""; }
  const meta = D.meta ? fmt(t("dataVersion"), D.meta.version, D.meta.date) : "";
  const report = repo ? `<a id="report" href="${esc(repo)}/issues/new?template=report.yml" target="_blank" rel="noopener" title="${esc(t("reportHint"))}">${ICON_FLAG} ${esc(t("footerReport"))}</a>` : "";
  document.getElementById("footer").innerHTML = `<p>${esc(t("footer"))} ${esc(meta)}</p>
      <p class="footer-links"><a href="#/about">${esc(t("navAbout"))}</a><a href="#/guide">${esc(t("navHelp"))}</a><a href="#/method">${esc(t("navMethod"))}</a>${report}${repo ? `<a href="${esc(repo)}" target="_blank" rel="noopener">GitHub</a>` : ""}</p>`;
  // the issue form gets the address of the page as it is at the moment of the click
  const rep = document.getElementById("report");
  if (rep) rep.addEventListener("click", () => { rep.href = `${repo}/issues/new?template=report.yml&page=${encodeURIComponent(location.href)}`; });
}
