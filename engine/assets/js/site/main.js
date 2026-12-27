// Starts the site: loads the data, then follows the address.
import { D, I18N, NAV, ORG_FWS, S, app, esc, fmt, go, ownLang, siteBase, t, viewOf } from "./core.js";
import { ensureTexts, fetchTexts, loadAll } from "./data.js";
import { revealAnchor } from "./pages.js";
import { CR, W, rememberedProfile } from "./profile.js";
import { needsTexts, render } from "./render.js";
import { readHash } from "./route.js";
import { loadScenarios } from "./scenarios.js";

// ------------------------------------------------------------------ boot
async function boot() {
  readHash();
  if (!S.lang) S.lang = ownLang();
  if (!I18N[S.lang]) S.lang = "uk";
  // the page came with its text (engine/scripts/texts.py): it stays until the site draws it, unless it is in another language
  // or the address asks for more than the page itself
  const ready = app.dataset.ready === S.lang && !location.hash;
  if (ready) NAV.title = document.title; else app.innerHTML = `<p class="loading">${esc(t("loading"))}</p>`;
  if (needsTexts()) fetchTexts().catch(() => {}); // the page will need them: download alongside the rest
  try {
    await loadAll();
  } catch (e) {
    app.innerHTML = `<p class="notice">${esc(fmt(t("loadError"), e.message))}</p>`;
    return;
  }
  loadScenarios().catch(() => {}); // control details list the scenarios that point to them
  if (S.view === "craft") ensureTexts().catch(() => {}); // the next step will need them; other pages ask when they do, in render()
  // a remembered profile (the reader ticked «remember») fills in when the address carries none
  const rp = rememberedProfile();
  if (rp && !S.sectors.length && !/[?&#]s=/.test(location.hash)) {
    S.sectors = rp.sectors.filter((id) => D.sectorById[id]);
    W.sectors = S.sectors.slice();
    if (rp.fw && ORG_FWS.includes(rp.fw)) { W.fw = rp.fw; CR.fwChosen = true; }
  }
  // Moving inside the site. A link to another page of the site, the back button and an address typed by hand all end here;
  // the page itself is not loaded again, so what the reader chose on the way stays.
  let seen = ""; // the address the back button has just brought and drawn: the browser reports it twice
  const arrive = () => { NAV.title = ""; if (readHash()) { NAV.focus = true; render(); window.scrollTo(0, 0); } else revealAnchor(location.hash.slice(1)); };
  NAV.go = (href) => { const to = new URL(href, document.baseURI).href; if (to !== location.href) history.pushState(null, "", to); setTimeout(arrive); };
  window.addEventListener("popstate", () => { if (viewOf(location.pathname) !== S.view) { seen = location.href; arrive(); } });
  window.addEventListener("hashchange", (e) => { if (e.newURL !== seen) arrive(); seen = ""; });
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.hasAttribute("download") || (a.target && a.target !== "_self")) return;
    const to = new URL(a.getAttribute("href"), document.baseURI);
    if (to.origin + to.pathname.replace(/[^/]*$/, "") !== siteBase() || !viewOf(to.pathname)) return; // an act's page, a file, another site
    if (to.pathname === location.pathname && to.hash && !/[=/]/.test(to.hash)) return; // a place on this page
    e.preventDefault();
    go(to.href);
  });
  // the header menus close on a click outside them or on Escape; opening one closes the other
  const menus = () => [...document.querySelectorAll(".nav-menu")];
  document.addEventListener("click", (e) => {
    menus().forEach((m) => { if (m.open && !m.contains(e.target)) m.open = false; });
    if (e.target.closest(".nav-menu .menu a")) menus().forEach((m) => { m.open = false; });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || "")) && !e.target.isContentEditable) {
      const q = document.getElementById("hs-q");
      if (q) {
        e.preventDefault();
        const hdr = document.getElementById("header");
        if (getComputedStyle(q).display === "none" || !q.offsetParent) { hdr.classList.add("search-open"); }
        q.focus();
      }
      return;
    }
    if (e.key !== "Escape") return;
    menus().forEach((m) => { if (m.open) { m.open = false; m.querySelector("summary").focus(); } });
  });
  render();
}
boot();
