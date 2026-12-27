// Constants, the loaded data (D), the reader's state (S) and small helpers. Imports nothing, so it runs first.

export const CFG = window.GRC_CONFIG;
export const I18N = window.GRC_I18N;
export const GLYPH = { equal: "=", subset_of: "⊂", superset_of: "⊃", intersects_with: "∩", no_relationship: "∅" };
export const FILES = [
  "sources.csv", "source_types.csv", "sectors.csv", "sector_groups.csv", "applicability.csv", "source_relations.csv",
  "site/provisions.csv", "site/mappings.csv", "frameworks.csv", "controls_iso27001-2022.csv", "controls_csf-2.0.csv",
  "sp800-53/baselines_ua.csv", "sp800-53/map_csf-2.0_sp800-53r5.csv", "sp800-53/map_sp800-53r5_iso27001-2022.csv", "sp800-53/profiles.csv",
  "chains.csv", "chain_steps.csv", "actors.csv", "actor_relations.csv", "actor_acts.csv", "decisions.csv", "policies.csv", "csf_policies.csv",
  "questionnaire.csv", "approximation.csv", "topics.csv", "control_topics.csv",
];
// The emblem: three 60-degree rhombuses (governance, risk, compliance) turning around a triangle, inside a hexagon.
// Decorative next to the site name, so it is hidden from screen readers.
export const BRAND_MARK = `<svg class="brand-mark" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path class="bm-frame" fill-rule="evenodd" d="M50 2.50L91.14 26.25L91.14 73.75L50 97.50L8.86 73.75L8.86 26.25ZM50 6.66L87.54 28.33L87.54 71.67L50 93.34L12.46 71.67L12.46 28.33Z"/><path class="bm-arms" d="M50 8.70L50 33.15L36.74 50.54L30.98 25.54ZM85.77 70.65L64.59 58.42L56.16 38.24L80.69 45.75ZM14.23 70.65L35.41 58.42L57.10 61.21L38.33 78.70Z"/><path class="bm-core" d="M50 36.09L62.05 56.96L37.95 56.96Z"/></svg>`;
// Theme switch icons: a sun and a crescent moon, drawn in the text colour of their button
export const ICON_MENU = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"><path d="M3 6h18M3 12h18M3 18h18"/></svg>';
export const ICON_SUN = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></g></svg>`;
export const svgIcon = (d) => `<svg class="nav-ic" aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICON_BELL = svgIcon('<path d="M4 11V7a4 4 0 0 1 8 0v4l1.5 1.5h-11z"/><path d="M6.5 14h3"/>');
export const ICON_HAND = svgIcon('<circle cx="5.5" cy="5" r="2"/><circle cx="11" cy="5.5" r="1.6"/><path d="M1.5 14c0-2.5 1.8-4 4-4s4 1.5 4 4"/><path d="M10 10.2c2.3-.2 4.3 1.2 4.5 3.8"/>');
export const ICON_BOOK = svgIcon('<path d="M8 4.2C6.6 3 4.4 2.6 1.5 2.8v10c2.9-.2 5.1.2 6.5 1.4 1.4-1.2 3.6-1.6 6.5-1.4v-10C11.6 2.6 9.4 3 8 4.2z"/><path d="M8 4.2v10"/>');
export const ICON_INFO = svgIcon('<circle cx="8" cy="8" r="6.5"/><path d="M8 7v4.5M8 4.8v.1"/>');
export const ICON_STEPS = svgIcon('<path d="M1.5 13.5h3.5v-3.5h3.5v-3.5h3.5v-3.5h2.5"/>');
export const ICON_SEARCH = svgIcon('<circle cx="7" cy="7" r="5"/><path d="M11 11l4 4"/>');
// «Як допомогти» on the contribute page: one icon per way to help (data-ic on the link in content/contribute.*.md)
export const HELP_IC = {
  review: '<path d="M2.5 4.5l1.5 1.5 2.5-3"/><path d="M8.5 4.5h5"/><path d="M2.5 10.5l1.5 1.5 2.5-3"/><path d="M8.5 10.5h5"/>',
  error: '<path d="M8 1.8l6.5 11.7h-13z"/><path d="M8 6.3v3.4M8 11.6v.1"/>',
  act: '<path d="M9.5 1.5h-6v13h9v-10z"/><path d="M9.5 1.5v3h3"/><path d="M8 7.5v4M6 9.5h4"/>',
  report: '<path d="M6.5 9.5l3-3"/><path d="M7 4.5l1.2-1.2a2.5 2.5 0 0 1 3.5 3.5L10.5 8"/><path d="M9 11.5l-1.2 1.2a2.5 2.5 0 0 1-3.5-3.5L5.5 8"/>',
  scenario: '<circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="3"/><path d="M8 8h.01"/>',
  idea: '<path d="M5.8 11.5h4.4"/><path d="M6.5 14h3"/><path d="M5.8 11.5c0-1.7-2.3-2.7-2.3-5.2a4.5 4.5 0 0 1 9 0c0 2.5-2.3 3.5-2.3 5.2"/>',
};
export const ICON_FLAG = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M5 21V4m0 0h11l-2 4 2 4H5"/></svg>`;
export const ICON_LOCK = `<svg class="lock" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path fill="currentColor" d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2h.5a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zm1.6 0h3.8V5a1.9 1.9 0 0 0-3.8 0z"/></svg>`;
export const ICON_MOON = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a8.6 8.6 0 1 0 10.8 10.8z"/></svg>`;
// Theme: light or dark; with no choice made, the system setting decides (the page head sets a saved choice before paint)
export const DARK = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
const themeNow = () => document.documentElement.getAttribute("data-theme") || (DARK && DARK.matches ? "dark" : "light");
export function themeButton() {
  const box = document.getElementById("theme");
  if (!box) return;
  const now = themeNow();
  box.dataset.current = now;
  box.querySelectorAll("button").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.set === now));
    b.onclick = () => {
      document.documentElement.setAttribute("data-theme", b.dataset.set);
      store.set("grc-theme", b.dataset.set);
      themeButton();
    };
  });
}
export const VIEWS = ["home", "craft", "guide", "controls", "sources", "method", "articles", "about", "contribute", "review", "mapping", "inbox", "risks", "subscribe", "scenarios", "text", "parameters", "checklist", "translations"];
export const SYSTEM_FW = "sp800-53r5"; // the system-level framework, shown inside Controls
export const ARTICLES = ["isms-policy-case-studies", "grc-systems-overview", "risk-internal-control"];
// "Guides" chapters: content/guide/<id>.<lang>.md, grouped in the menu and the side panel: what to settle before
// crafting the baseline, what comes after it, and reference. The baseline itself is "Craft your baseline".
export const CHAPTERS = [
  ["roles", "before"], ["compliance", "after"], ["risk", "after"], ["grc", "after"], ["ai", "after"], ["scenario", "ref"], ["glossary", "ref"],
].map(([id, stage]) => ({ id, stage }));
export const CHAPTER_MOVED = { ims: "grc" }; // old chapter ids that live on under another name
export const IN_EFFECT = (st) => st === "in_force";
export const D = {}; // indexes
export const S = {   // state (mirrored in the URL hash)
  lang: null, view: "home", chapter: "roles", step: 1, anchor: "", sectors: [], fw: "iso27001-2022", only: true, rec: true, drafts: true,
  repealed: false, context: false, q: "", type: "", baseline: "open", sprofile: "none", sb: true, sp: true, sl: true,
  scope: "core", mode: "list", pending: false, records: false, article: "",
  all: false, by: "control", chains: false, // controls: ignore the profile, group by act, show the legal basis
};
export const mdCache = {};
export const slugify = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/\s/g, "-");
export const app = document.getElementById("app");

// ------------------------------------------------------------------ helpers
export const t = (k) => (I18N[S.lang] && I18N[S.lang][k] !== undefined ? I18N[S.lang][k] : I18N.uk[k] !== undefined ? I18N.uk[k] : k);
export const fmt = (s, ...a) => String(s).replace(/\{(\d)\}/g, (_, i) => a[+i]);
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const L = (row, base) => (row ? row[`${base}_${S.lang}`] || row[`${base}_uk`] || row[`${base}_en`] || "" : "");
export const isFallback = (row, base) => S.lang === "en" && row && !row[`${base}_en`] && row[`${base}_uk`];
export const store = {
  get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } },
};
export async function loadCsv(name) {
  const res = await fetch(`data/${name}`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const text = await res.text();
  return Papa.parse(text, { header: true, skipEmptyLines: true }).data;
}

// The browser tab names the page; after the reader follows a link, focus moves to the new page's heading
export const NAV = { focus: false, title: "", go: null }; // go: follows an address inside the site (main.js)
export function setTitle(page) { document.title = NAV.title || (page ? `${page} — ${t("siteName")}` : `${t("siteName")}: ${t("siteSub")}`); }
export function focusHeading(root) {
  if (!NAV.focus) return;
  NAV.focus = false;
  const h = (root || app).querySelector("h1");
  if (!h) return;
  h.setAttribute("tabindex", "-1");
  h.focus({ preventScroll: true });
}
// The design system's Meter: a row of equal segments (one segment = 4%), filled in a series colour, empty ones
// outlined; the exact figure stands to the right, so colour never replaces the number
const METER_SEGS = 25;
export function meterHtml(label, value, total, series) {
  const on = total ? Math.min(METER_SEGS, Math.max(value ? 1 : 0, Math.round((value / total) * METER_SEGS))) : 0;
  const segs = Array.from({ length: METER_SEGS }, (_, i) => `<i${i < on ? "" : ' class="e"'}></i>`).join("");
  return `<div class="dmeter${series ? " dmeter-" + series : ""}">${label ? `<span class="dmeter-label">${esc(label)}</span>` : ""}
      <span class="dmeter-bar" role="img" aria-label="${esc(`${label ? label + ": " : ""}${value} / ${total}`)}">${segs}</span>
      <span class="dmeter-v">${value}<span class="dmeter-of"> / ${total}</span></span></div>`;
}
export const ORG_FWS = ["iso27001-2022", "csf-2.0"];
export const uniq = (xs) => [...new Set(xs)];

// ------------------------------------------------------------------ reviews, attributed to the pull request author
// reviews/*.csv, built into data/reviews.csv: one reviewer's verdict on one link (provision, framework, control).
// A link's status and its history come from them; a review is attributed to the GitHub account that adds the file (not a cryptographic signature).
export const NONE_CTL = "—";
export const linkKey = (pid, fw, ctl) => `${pid}|${fw}|${ctl || NONE_CTL}`;
export const stamp = () => `${S.fw}${S.sectors.length ? "_" + S.sectors.join("-") : ""}_${new Date().toISOString().slice(0, 10)}`;
// The language of a reader whose address names none: the one chosen before, else the browser's, else the site's own
export const ownLang = () => store.get("grc-lang") || ((navigator.language || "").toLowerCase().startsWith("uk") ? "uk" : CFG.defaultLang || "uk");
export const siteBase = () => location.origin + location.pathname.replace(/[^/]*$/, "");
// Every page has an address of its own, /<view>, a copy of the same shell (engine/scripts/static_pages.py). What the reader
// chose stands after «#», which a browser never sends to a server: /craft#step=isms&s=banks. go() follows such an address
// without loading the page again (main.js), so the choices made on the way stay.
export const viewOf = (path) => { const v = path.split("/").pop().replace(/\.html$/, ""); return !v || v === "index" ? "home" : VIEWS.includes(v) ? v : ""; };
export const go = (href) => NAV.go(href);
