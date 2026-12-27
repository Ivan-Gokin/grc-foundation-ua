/* Compliant ISMS Kreslenyk: static site logic. No build step, no tracking.
 * Loads CSV files from data/, filters them in the browser, and exports results. */
(function () {
  "use strict";

  const CFG = window.GRC_CONFIG;
  const I18N = window.GRC_I18N;
  const GLYPH = { equal: "=", subset_of: "⊂", superset_of: "⊃", intersects_with: "∩", no_relationship: "∅" };
  const FILES = [
    "sources.csv", "source_types.csv", "sectors.csv", "sector_groups.csv", "applicability.csv", "source_relations.csv",
    "site/provisions.csv", "site/mappings.csv", "frameworks.csv", "controls_iso27001-2022.csv", "controls_csf-2.0.csv",
    "sp800-53/baselines_ua.csv", "sp800-53/map_csf-2.0_sp800-53r5.csv", "sp800-53/profiles.csv",
    "chains.csv", "chain_steps.csv", "actors.csv", "actor_relations.csv", "actor_acts.csv", "decisions.csv", "policies.csv", "csf_policies.csv",
    "questionnaire.csv", "approximation.csv",
  ];
  // The emblem: three 60-degree rhombuses (governance, risk, compliance) turning around a triangle, inside a hexagon.
  // Decorative next to the site name, so it is hidden from screen readers.
  const BRAND_MARK = `<svg class="brand-mark" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path class="bm-frame" fill-rule="evenodd" d="M50 2.50L91.14 26.25L91.14 73.75L50 97.50L8.86 73.75L8.86 26.25ZM50 6.66L87.54 28.33L87.54 71.67L50 93.34L12.46 71.67L12.46 28.33Z"/><path class="bm-arms" d="M50 8.70L50 33.15L36.74 50.54L30.98 25.54ZM85.77 70.65L64.59 58.42L56.16 38.24L80.69 45.75ZM14.23 70.65L35.41 58.42L57.10 61.21L38.33 78.70Z"/><path class="bm-core" d="M50 36.09L62.05 56.96L37.95 56.96Z"/></svg>`;
  // Theme switch icons: a sun and a crescent moon, drawn in the text colour of their button
  const ICON_MENU = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"><path d="M3 6h18M3 12h18M3 18h18"/></svg>';
  const ICON_SUN = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></g></svg>`;
  const svgIcon = (d) => `<svg class="nav-ic" aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICON_BELL = svgIcon('<path d="M4 11V7a4 4 0 0 1 8 0v4l1.5 1.5h-11z"/><path d="M6.5 14h3"/>');
  const ICON_HAND = svgIcon('<circle cx="5.5" cy="5" r="2"/><circle cx="11" cy="5.5" r="1.6"/><path d="M1.5 14c0-2.5 1.8-4 4-4s4 1.5 4 4"/><path d="M10 10.2c2.3-.2 4.3 1.2 4.5 3.8"/>');
  const ICON_BOOK = svgIcon('<path d="M8 4.2C6.6 3 4.4 2.6 1.5 2.8v10c2.9-.2 5.1.2 6.5 1.4 1.4-1.2 3.6-1.6 6.5-1.4v-10C11.6 2.6 9.4 3 8 4.2z"/><path d="M8 4.2v10"/>');
  const ICON_INFO = svgIcon('<circle cx="8" cy="8" r="6.5"/><path d="M8 7v4.5M8 4.8v.1"/>');
  const ICON_STEPS = svgIcon('<path d="M1.5 13.5h3.5v-3.5h3.5v-3.5h3.5v-3.5h2.5"/>');
  const ICON_SEARCH = svgIcon('<circle cx="7" cy="7" r="5"/><path d="M11 11l4 4"/>');
  // «Як допомогти» on the contribute page: one icon per way to help (data-ic on the link in content/contribute.*.md)
  const HELP_IC = {
    review: '<path d="M2.5 4.5l1.5 1.5 2.5-3"/><path d="M8.5 4.5h5"/><path d="M2.5 10.5l1.5 1.5 2.5-3"/><path d="M8.5 10.5h5"/>',
    error: '<path d="M8 1.8l6.5 11.7h-13z"/><path d="M8 6.3v3.4M8 11.6v.1"/>',
    act: '<path d="M9.5 1.5h-6v13h9v-10z"/><path d="M9.5 1.5v3h3"/><path d="M8 7.5v4M6 9.5h4"/>',
    report: '<path d="M6.5 9.5l3-3"/><path d="M7 4.5l1.2-1.2a2.5 2.5 0 0 1 3.5 3.5L10.5 8"/><path d="M9 11.5l-1.2 1.2a2.5 2.5 0 0 1-3.5-3.5L5.5 8"/>',
    scenario: '<circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="3"/><path d="M8 8h.01"/>',
    idea: '<path d="M5.8 11.5h4.4"/><path d="M6.5 14h3"/><path d="M5.8 11.5c0-1.7-2.3-2.7-2.3-5.2a4.5 4.5 0 0 1 9 0c0 2.5-2.3 3.5-2.3 5.2"/>',
  };
  const ICON_FLAG = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M5 21V4m0 0h11l-2 4 2 4H5"/></svg>`;
  const ICON_LOCK = `<svg class="lock" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path fill="currentColor" d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2h.5a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zm1.6 0h3.8V5a1.9 1.9 0 0 0-3.8 0z"/></svg>`;
  const ICON_MOON = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a8.6 8.6 0 1 0 10.8 10.8z"/></svg>`;
  // Theme: light or dark; with no choice made, the system setting decides (the page head sets a saved choice before paint)
  const DARK = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  const themeNow = () => document.documentElement.getAttribute("data-theme") || (DARK && DARK.matches ? "dark" : "light");
  function themeButton() {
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
  if (DARK && DARK.addEventListener) DARK.addEventListener("change", themeButton);
  const VIEWS = ["home", "craft", "guide", "controls", "sources", "method", "articles", "about", "contribute", "review", "mapping", "inbox", "risks", "subscribe", "scenarios", "text", "translations", "parameters", "checklist"];
  const SYSTEM_FW = "sp800-53r5"; // the system-level framework, shown inside Controls
  const ARTICLES = ["isms-policy-case-studies", "grc-systems-overview", "risk-internal-control"];
  // "Guides" chapters: content/guide/<id>.<lang>.md, grouped in the menu and the side panel: what to settle before
  // crafting the baseline, what comes after it, and reference. The baseline itself is "Craft your baseline".
  const CHAPTERS = [
    ["roles", "before"], ["compliance", "after"], ["risk", "after"], ["grc", "after"], ["ai", "after"], ["scenario", "ref"], ["glossary", "ref"],
  ].map(([id, stage]) => ({ id, stage }));
  const CHAPTER_MOVED = { ims: "grc" }; // old chapter ids that live on under another name
  const IN_EFFECT = (st) => st === "in_force";

  const D = {}; // indexes
  const S = {   // state (mirrored in the URL hash)
    lang: null, view: "home", chapter: "roles", step: 1, anchor: "", sectors: [], fw: "iso27001-2022", only: true, rec: true, drafts: true,
    repealed: false, context: false, q: "", type: "", baseline: "open", sprofile: "none", sb: true, sp: true, sl: true,
    scope: "core", mode: "list", pending: false, records: false, article: "",
    all: false, by: "control", chains: false, // controls: ignore the profile, group by act, show the legal basis
  };
  const mdCache = {};
  const slugify = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/\s/g, "-");
  const app = document.getElementById("app");

  // ------------------------------------------------------------------ helpers
  const t = (k) => (I18N[S.lang] && I18N[S.lang][k] !== undefined ? I18N[S.lang][k] : I18N.uk[k] !== undefined ? I18N.uk[k] : k);
  const fmt = (s, ...a) => String(s).replace(/\{(\d)\}/g, (_, i) => a[+i]);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const L = (row, base) => (row ? row[`${base}_${S.lang}`] || row[`${base}_uk`] || row[`${base}_en`] || "" : "");
  const isFallback = (row, base) => S.lang === "en" && row && !row[`${base}_en`] && row[`${base}_uk`];
  const store = {
    get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } },
  };

  async function loadCsv(name) {
    const res = await fetch(`data/${name}`, { cache: "no-cache" });
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    const text = await res.text();
    return Papa.parse(text, { header: true, skipEmptyLines: true }).data;
  }

  // ------------------------------------------------------------------ data
  // Everything the pages need, fetched at once. provisions and mappings come from the site's lighter copies (data/site/,
  // scripts/build.py); the mappings' texts (parameter set by law, notes) load separately, see ensureTexts().
  const optional = (p, empty) => p.catch(() => empty);
  async function loadAll() {
    const json = (f) => fetch(`data/${f}`).then((r) => r.json());
    const [tables, revs, cix, meta, pkg, params, ckDocs, ckItems, sample] = await Promise.all([Promise.all(FILES.map(loadCsv)),
      optional(loadCsv("reviews.csv"), []), optional(loadCsv("corpus-index.csv"), []),
      optional(json("meta.json"), null), optional(json("datapackage.json"), null), optional(loadCsv("parameters.csv"), []),
      optional(loadCsv("documents.csv"), []), optional(loadCsv("doc_checklists.csv"), []), optional(loadCsv("review_sample.csv"), [])]);
    const by = (rows, key = "id") => Object.fromEntries(rows.map((r) => [r[key], r]));
    const [sources, types, sectors, groups, appl, rels, provs, maps, fws, iso, csf, b53, m53, profiles, chains, steps, actors, actorRels, actorActs, decs, pols, csfPols, quiz, approx] = tables;
    // sources, sectors, applicability, provisions and mappings: indexed as the engine needs them (assets/js/engine.js)
    KrEngine.indexCore(D, { sources, sectors, appl, provs, maps });
    E = KrEngine.create(D);
    initQuiz(quiz);
    D.sourceByEli = by(sources, "eli");
    D.types = by(types);
    D.typeOrder = types.map((r) => r.id);
    D.groups = groups.sort((a, b) => +a.sort - +b.sort);
    D.decById = by(decs);
    // Ukraine's approximation of EU acts (data/approximation.csv), shown on the act's row in the register
    D.approxById = by(approx, "source_id");
    D.polById = by(pols);
    D.cisBySub = {};
    csfPols.forEach((r) => (D.cisBySub[r.csf_id] = D.cisBySub[r.csf_id] || []).push(r.policy_id));
    D.relsOut = {}; D.relsIn = {};
    rels.forEach((r) => {
      (D.relsOut[r.source_id] = D.relsOut[r.source_id] || []).push(r);
      (D.relsIn[r.related_id] = D.relsIn[r.related_id] || []).push(r);
    });
    D.frameworks = fws.sort((a, b) => +a.sort - +b.sort);
    D.orgFrameworks = D.frameworks.filter((f) => f.tier === "organisation");
    D.controls = { "iso27001-2022": iso.sort((a, b) => +a.sort - +b.sort), "csf-2.0": csf.sort((a, b) => +a.sort - +b.sort) };
    D.controlById = { "iso27001-2022": by(iso), "csf-2.0": by(csf) };
    D.b53 = b53;
    D.profiles = profiles;
    D.chains = chains.sort((a, b) => +a.sort - +b.sort);
    // the map of the national cybersecurity system
    D.actors = actors.sort((a, b) => +a.sort - +b.sort);
    D.actorById = by(actors);
    D.actorRels = actorRels;
    D.actorActs = {};
    actorActs.forEach((r) => (D.actorActs[r.actor_id] = D.actorActs[r.actor_id] || []).push(r));
    D.typesByActor = {};
    types.forEach((r) => { if (r.actor) (D.typesByActor[r.actor] = D.typesByActor[r.actor] || []).push(r.id); });
    D.chainSteps = {};
    steps.forEach((r) => (D.chainSteps[r.chain_id] = D.chainSteps[r.chain_id] || []).push(r));
    Object.values(D.chainSteps).forEach((list) => list.sort((a, b) => +a.step - +b.step));
    // provisions of each act that appear in a mapping: "where the requirements live" in the chains
    D.mappedProvs = {};
    const linked = new Set(); // provisions with any mapping row, «—» (no counterpart) included
    maps.forEach((m) => {
      linked.add(m.provision_id);
      if (!m.control_id) return;
      const pr = D.provById[m.provision_id];
      if (pr) (D.mappedProvs[pr.source_id] = D.mappedProvs[pr.source_id] || new Set()).add(pr.id);
    });
    // acts whose provisions are all accounted for: each one that could be mapped (an obligation or a recommendation) has
    // a mapping row, and the rest only delegate or define (BLUEPRINT 3.4); with no control link these are «processed
    // without a counterpart» in the register chart (isProcessed)
    D.checkedActs = new Set(Object.entries(D.provsBySource).filter(([, ps]) => ps.length
      && ps.every((p) => !["substantive", "recommendation"].includes(p.provision_type) || linked.has(p.id))).map(([id]) => id));
    D.profileSources = new Set(profiles.filter((x) => x.kind === "baseline" || x.kind === "sector").map((x) => x.source_id));
    D.csfTo53 = {};
    m53.forEach((r) => (D.csfTo53[r.csf_id] = D.csfTo53[r.csf_id] || []).push(r.sp800_53_id));
    D.meta = meta; D.pkg = pkg;
    D.rowCounts = Object.fromEntries(FILES.map((f, i) => [f.replace(/^site\//, ""), tables[i].length]));
    // the reviews and the source ledger are optional, so a site built before they existed still opens
    indexReviews(revs);
    D.rowCounts["reviews.csv"] = revs.length;
    // the random sample that measures the share of errors (data/review_sample.csv, scripts/reviews.py sample), in its order
    D.sample = sample.map((r) => linkKey(r.provision_id, r.framework, r.control));
    D.rowCounts["review_sample.csv"] = sample.length;
    // legal parameters read out of the mappings (data/parameters.csv, #/parameters); optional like the reviews
    D.params = params;
    D.paramById = by(params);
    D.rowCounts["parameters.csv"] = params.length;
    // what a document must contain (data/documents.csv, data/doc_checklists.csv, #/checklist); optional like the reviews
    D.ckDocs = ckDocs; D.ckItems = ckItems;
    D.rowCounts["documents.csv"] = ckDocs.length; D.rowCounts["doc_checklists.csv"] = ckItems.length;
    D.corpus = {};
    cix.forEach((r) => (D.corpus[r.source_id] = D.corpus[r.source_id] || []).push(r));
  }

  // ------------------------------------------------------------------ state <-> URL
  function readHash() {
    if (location.hash && !location.hash.startsWith("#/")) return false; // in-page anchor
    const [route, anchor] = location.hash.replace(/^#\/?/, "").split("#");
    const [view, query] = route.split("?");
    S.view = VIEWS.includes(view) ? view : "home";
    if (view === "start") { S.view = "craft"; S.step = 1; } // the old questionnaire
    if (view === "system") { S.view = "controls"; S.fw = SYSTEM_FW; } // old links
    if (view === "data") S.view = "about";
    try { S.anchor = anchor ? decodeURIComponent(anchor) : ""; } catch (e) { S.anchor = ""; }
    const p = new URLSearchParams(query || "");
    if (p.has("lang") && I18N[p.get("lang")]) S.lang = p.get("lang");
    if (p.has("s")) S.sectors = p.get("s").split(",").filter(Boolean);
    if (p.has("fw")) S.fw = p.get("fw");
    ["only", "rec", "drafts", "repealed", "context", "sb", "sp", "sl", "pending", "records"].forEach((k) => { if (p.has(k)) S[k] = p.get(k) === "1"; });
    S.q = p.get("q") || "";
    S.type = p.get("type") || "";
    if (p.has("b")) S.baseline = p.get("b");
    if (p.has("gp")) S.sprofile = p.get("gp");
    if (p.has("scope")) S.scope = p.get("scope") === "reference" ? "reference" : "core";
    // the register was three views (list, chains, map); it is one page now, and the map of bodies lives on About
    if (S.view === "sources" && p.get("mode") === "map") { S.view = "about"; S.anchor = S.anchor || "about-ncs"; }
    S.actor = p.get("ac") || "";
    S.article = ARTICLES.includes(p.get("a")) ? p.get("a") : "";
    const ch = CHAPTER_MOVED[p.get("c")] || p.get("c");
    S.chapter = CHAPTERS.some((c) => c.id === ch) ? ch : CHAPTERS[0].id;
    if (S.view === "guide" && CRAFT_FROM[ch]) { S.view = "craft"; S.step = stepNo(CRAFT_FROM[ch]); } // chapters that became steps
    // Cyber risks were a wizard of their own (#/risks?step=1-3, and tabs before that): now they are the third part of
    // the one path. The library and a scenario's page live under Explore (#/scenarios), the proposal form under Contribute.
    const rtab = p.get("tab");
    if (S.view === "risks" && rtab === "subscribe") S.view = "subscribe"; // tabs of the first version
    if (S.view === "risks" && (p.get("id") || rtab === "library" || rtab === "propose")) S.view = "scenarios";
    if (S.view === "scenarios" && ["landscape", "register", "ciso"].includes(rtab)) S.view = "risks";
    let stepKey = "";
    if (S.view === "risks") {
      const st = p.get("step");
      S.view = "craft";
      stepKey = rtab === "landscape" || st === "2" ? "landscape" : ["register", "ciso"].includes(rtab) || st === "3" ? "scenarios" : st === "1" ? "profile"
        : p.has("s") || (W.sectors && W.sectors.length) ? "landscape" : "about"; // the old header link: to the landscape once there is a profile
    } else if (S.view === "craft" && p.has("step")) {
      // steps are named in the address; a number is an address from before the risks joined (1-6, the SoA was 6)
      const v = p.get("step");
      stepKey = CRAFT_STEPS.includes(v) ? v : CRAFT_OLD[Math.min(Math.max(parseInt(v, 10) || 1, 1), CRAFT_OLD.length) - 1];
    }
    if (stepKey) S.step = stepNo(stepKey);
    if (S.view === "craft") {
      // a link with s= or fw= sets the wizard's answers; a plain link (the header) resumes them, whatever Explore did
      if (p.has("s")) W.sectors = S.sectors.slice(); else if (W.sectors) S.sectors = W.sectors.slice();
      if (ORG_FWS.includes(p.get("fw"))) W.fw = p.get("fw"); else if (W.fw) S.fw = W.fw;
      if (!ORG_FWS.includes(S.fw)) S.fw = W.fw || "iso27001-2022";
      if (p.get("fwc") === "1") CR.fwChosen = true; // a link to a framework the reader picked on purpose
    }
    S.act = p.get("act") || ""; // an ELI or id, e.g. from an /eli/... link resolved by 404.html
    S.all = p.get("all") === "1";
    S.by = p.get("by") === "act" ? "act" : "control";
    S.chains = p.get("chains") === "1";
    if (S.view === "review") {
      S.rstep = ["pick", "run", "sign"].includes(p.get("step")) ? p.get("step") : "pick";
      S.ract = p.get("act") || ""; // applied once the data is loaded (renderReview)
      S.rarea = p.get("area") || ""; // a link from «Як долучитися»: start in this area, at its least-reviewed act
      if (ORG_FWS.includes(p.get("fw"))) RV.fw = p.get("fw");
    }
    if (S.view === "inbox") S.ibTab = p.get("tab") === "owner" ? "owner" : "reviews";
    if (S.view === "translations") {
      // std picks the framework; old links with only fn/a/b/only (before the hub) still open NIST CSF
      const legacy = ["fn", "a", "b", "only"].some((k) => p.has(k));
      const std = TR_STDS.includes(p.get("std")) ? p.get("std") : legacy ? "csf-2.0" : "";
      const c = trCfg(std);
      S.tr = { std, fn: c.groups.includes(p.get("fn")) ? p.get("fn") : "", a: p.get("a") || c.pair[0], b: p.get("b") || c.pair[1], only: p.get("only") === "1" };
    }
    if (S.view === "text") S.text = { id: p.get("id") || "", part: p.get("part") || "", ref: p.get("ref") || "" };
    if (S.view === "checklist") S.doc = p.get("doc") || "";
    if (S.view === "mapping") S.mid = { id: p.get("id") || "", fw: p.get("fw") || "", c: p.get("c") || "" };
    // a mapping address without its key (a cut link, or typed by hand) opens the list of controls, where every mapping is
    if (S.view === "mapping" && !S.mid.id) { S.view = "controls"; S.mid = null; history.replaceState(null, "", "#/controls" + (p.has("fw") ? `?fw=${encodeURIComponent(p.get("fw"))}` : "")); }
    if (S.view === "scenarios") {
      S.sid = p.get("id") || "";
      S.stab = rtab === "propose" ? "propose" : "library";
      S.scClass = p.get("cls") || "";
      S.scGain = p.get("gain") || "";
    }
    if (S.view === "craft" && SOA_FILTERS.includes(p.get("sf"))) soaFilter = p.get("sf");
    return true;
  }
  function writeHash() {
    const p = new URLSearchParams();
    p.set("lang", S.lang);
    if (S.sectors.length) p.set("s", S.sectors.join(","));
    if (S.view === "controls" && S.fw !== SYSTEM_FW) {
      p.set("fw", S.fw); p.set("only", S.only ? "1" : "0");
      if (S.all) p.set("all", "1");
      if (S.by === "act") p.set("by", "act");
      if (S.chains) p.set("chains", "1");
    }
    if (S.view === "controls" || S.view === "sources") { p.set("rec", S.rec ? "1" : "0"); }
    if (S.view === "controls" && S.fw !== SYSTEM_FW) p.set("drafts", S.drafts ? "1" : "0");
    if (S.view === "sources") {
      p.set("scope", S.scope);
      ["repealed", "context", "pending", "records"].forEach((k) => p.set(k, S[k] ? "1" : "0"));
      if (S.type) p.set("type", S.type);
    }
    if (S.view === "about" && S.actor) p.set("ac", S.actor);
    if (S.view === "articles" && S.article) p.set("a", S.article);
    if (S.view === "guide") p.set("c", S.chapter);
    if (S.view === "craft") { p.set("step", CRAFT_STEPS[S.step - 1]); if (S.step >= stepNo("framework")) { p.set("fw", S.fw); if (CR.fwChosen) p.set("fwc", "1"); } }
    if (S.view === "controls" && S.fw === SYSTEM_FW) { p.set("fw", S.fw); p.set("b", S.baseline); if (S.sprofile !== "none") p.set("gp", S.sprofile); ["sb", "sp", "sl", "drafts"].forEach((k) => p.set(k, S[k] ? "1" : "0")); }
    if (S.q && (S.view === "controls" || S.view === "sources")) p.set("q", S.q);
    if (S.view === "review") { p.set("step", S.rstep || "pick"); p.delete("s"); }
    if (S.view === "inbox") { p.delete("s"); if (S.ibTab === "owner") p.set("tab", "owner"); }
    if (S.view === "scenarios") {
      p.delete("s");
      if (S.sid) p.set("id", S.sid);
      else {
        if (S.stab === "propose") p.set("tab", "propose");
        if (S.stab === "library" && S.scClass) p.set("cls", S.scClass);
        if (S.stab === "library" && S.scGain) p.set("gain", S.scGain);
      }
    }
    if (S.view === "translations" && S.tr) {
      p.delete("s");
      if (S.tr.std) p.set("std", S.tr.std);
      if (S.tr.std && S.tr.fn) p.set("fn", S.tr.fn);
      if (S.tr.std && (S.tr.a !== trCfg(S.tr.std).pair[0] || S.tr.b !== trCfg(S.tr.std).pair[1])) { p.set("a", S.tr.a); p.set("b", S.tr.b); }
      if (S.tr.std && S.tr.only) p.set("only", "1");
    }
    if (S.view === "checklist" && S.doc) p.set("doc", S.doc);
    if (S.view === "text" && S.text) { p.delete("s"); p.set("id", S.text.id); if (S.text.part) p.set("part", S.text.part); if (S.text.ref) p.set("ref", S.text.ref); }
    if (S.view === "mapping" && S.mid) { p.delete("s"); p.set("id", S.mid.id); p.set("fw", S.mid.fw); p.set("c", S.mid.c); }
    const next = `#/${S.view}?${p.toString().replace(/%2C/g, ",")}`; // plain commas: s=finance,personal-data
    if (location.hash !== next) history.replaceState(null, "", next);
  }

  // ------------------------------------------------------------------ selection logic
  // Who an act and a provision apply to, and which controls they drive: assets/js/engine.js (shared with the golden SoA
  // test, scripts/test_soa.js). These wrappers pass it the reader's profile and switches.
  let E = null; // KrEngine.create(D), once the data is loaded
  const presumed = () => D.presumed || KrEngine.PRESUMED; // from data/sectors.csv, column «implies»
  const listOf = KrEngine.listOf;
  const engineState = () => ({ sectors: S.sectors, rec: S.rec, scope: S.scope, repealed: S.repealed, pending: S.pending, context: S.context, records: S.records });
  const expandedSectors = () => E.expandedSectors(S.sectors);
  const selectedDown = () => E.selectedDown(S.sectors);
  const rowRequires = (a) => E.rowRequires(a);
  const secLabel = (id) => L(D.sectorById[id], "label") || id;
  const applLabel = (a) => {
    let s = [a.sector_id, ...rowRequires(a)].map(secLabel).join(" + ");
    const exc = listOf(a.except), unl = listOf(a.unless);
    if (exc.length) s += ` (${t("applExcept")} ${exc.map(secLabel).join(", ")}${unl.length ? `, ${t("applUnless")} ${unl.map(secLabel).join(", ")}` : ""})`;
    if (a.confidence) s += ` (${t("conf_" + a.confidence)})`;
    return s;
  };
  const rowApplies = (a, exp, termPos) => E.rowApplies(a, exp, termPos);
  // «Why you see this»: the act's applicability rows and the provision's «Стосується лише» terms that match the reader
  const whyAct = (src) => { const exp = S.sectors.length ? expandedSectors() : null; return exp ? (D.applBySource[src.id] || []).filter((a) => rowApplies(a, exp)) : []; };
  const whyTerm = (p) => {
    if (!S.sectors.length || !p.applies_to) return "";
    const exp = expandedSectors(), down = selectedDown();
    const hit = p.applies_to.split(";").find((term) => term.split("+").filter(Boolean).every((x) => (x.startsWith("!") ? !exp.has(x.slice(1)) : down.has(x))));
    return hit ? hit.split("+").map((x) => (x.startsWith("!") ? `${t("applExcept")} ${secLabel(x.slice(1))}` : secLabel(x))).join(" + ") : "";
  };
  const whyLine = (src, p) => {
    const acts = whyAct(src).map(applLabel), term = p ? whyTerm(p) : "";
    if (!acts.length && !term) return "";
    return `<p class="why"><b>${esc(t("whyYou"))}:</b> ${esc(acts.join("; "))}${term ? `; ${esc(t("whyProvision"))}: ${esc(term)}` : ""}</p>`;
  };
  const sourceApplies = (src, exp) => E.sourceApplies(src, exp);
  // the act's confidence for the reader's profile ("" / low / potential), its badge and its words in a downloaded file
  const confOf = (src) => (src && S.sectors.length ? E.sourceConfidence(src, expandedSectors()) : "");
  const confBadgeOf = (c) => (c ? ` <span class="badge conf-${c}" title="${esc(t("conf_" + c + "_hint"))}">${esc(t("conf_" + c))}</span>` : "");
  const confBadge = (src) => confBadgeOf(confOf(src));
  const confText = (src) => { const c = confOf(src); return c ? t("conf_" + c) : ""; };
  const ancestorsOf = (id) => E.ancestorsOf(id);
  // forSources=false: the controls table (only Ukrainian acts in force drive controls)
  const sourceVisible = (src, exp, forSources) => E.sourceVisible(src, exp, forSources, engineState());
  const provisionVisible = (p, exp) => E.provisionVisible(p, exp, engineState());
  const driversFor = (fw, exp, includeDrafts) => E.driversFor(fw, exp, includeDrafts, engineState());

  // ------------------------------------------------------------------ labels
  const typeLabel = (id) => L(D.types[id], "label") || id;
  // The body that issued an act: its type's issuer; treaties together; any other act of a type without one, «other bodies»
  const issuerOf = (x) => L(D.types[x.type], "issuer") || t(x.type === "international_agreement" ? "craftIntl" : "craftOtherBodies");
  // Acts are named by the issuer, the number and the date in words, so the date reads at a glance:
  // "CMU No. 373 dated 20 August 2022", "КМУ № 373 від 20 серпня 2022 р."
  const REF_TYPES = {
    uk: [[/^Постанов[аи] Правління (Національного банку України|НБУ)/, "НБУ"], [/^Постанов[аи] (Кабінету Міністрів України|КМУ)/, "КМУ"], [/^Наказ Держспецзв[’']язку/, "Держспецзв’язку"],
      [/^Закон України/, "Закон"], [/^Указ Президента України/, "Указ Президента"], [/^Наказ СБУ/, "СБУ"]],
    en: [[/^NBU Board Resolutions?/, "NBU"], [/^CMU Resolutions?/, "CMU"], [/^SSSCIP Order/, "SSSCIP"], [/^Law of Ukraine/, "Law"], [/^SBU Order/, "SBU"]],
  };
  const MONTHS = {
    uk: ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"],
    en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  };
  function niceRef(ref) {
    const lang = S.lang === "en" ? "en" : "uk";
    let out = ref;
    REF_TYPES[lang].forEach(([re, to]) => { out = out.replace(re, to); });
    return out.replace(/\s+(of|від)\s+(\d{2})\.(\d{2})\.(\d{4})(?=$|[\s,;)])/g, (_, w, d, m, y) =>
      lang === "en" ? ` dated ${+d} ${MONTHS.en[+m - 1]} ${y}` : ` від ${+d} ${MONTHS.uk[+m - 1]} ${y} р.`);
  }
  const rawRef = (src) => (src ? L(src, "short_ref") || src.number || src.id : "");
  const sourceRef = (src) => niceRef(rawRef(src));
  const sourceTitle = (src) => L(src, "title") || sourceRef(src);
  const controlName = (fw, c) => (fw === "csf-2.0" && c.level === "subcategory" ? L(c, "text") : L(c, "name"));
  const statusLabel = (st) => ({ in_force: t("stInForce"), repealed: t("stRepealed"), not_yet_in_force: t("stNotYet"), draft: t("stDraft") }[st] || t("stUnknown"));
  const roleLabel = (r) => ({ context: t("roleContext"), procedural: t("roleProcedural"), amending: t("roleAmending") }[r] || "");
  const reviewLabel = (r) => ({ ai_draft: t("aiDraft"), draft: t("draft"), imported: t("imported"), reviewed: t("reviewed") }[r] || r);
  const isDraft = (m) => m.review_status === "draft" || m.review_status === "ai_draft";
  const reviewMark = (m) => (isDraft(m) ? ", " + reviewLabel(m.review_status) : "") + (groundsOf(m) ? ", " + groundsLabel(groundsOf(m)) : "");
  // What a mapping rests on when it is not the act text: the mapping's own grounds, else its provision's
  // (an author's working assumption, a regulator's position, established practice). "" for the act text.
  const groundsOf = (m) => {
    const own = m.grounds && m.grounds !== "text" ? m.grounds : ((D.provById[m.provision_id] || {}).grounds || "");
    if (own && own !== "text") return own;
    const p = D.provById[m.provision_id];
    const kinds = p ? reachDecs(p.source_id).map((id) => D.decById[id].kind) : [];
    return ["assumption", "practice", "regulator"].find((k) => kinds.includes(k)) || "";
  };
  // The proposed decisions an act's reach to this reader rests on: when every applicability row of the act that applies
  // to the profile cites a decision, the act binds the reader only through that interpretation, so its drivers show it
  // too (badge, details, «Рішення» sheet). Decided ones are left out. Cached per profile.
  const reachCache = { key: "", map: new Map() };
  function reachDecs(sid) {
    const exp = S.all ? null : expandedSectors();
    if (!exp) return [];
    const key = S.sectors.join(",");
    if (reachCache.key !== key) { reachCache.key = key; reachCache.map = new Map(); }
    if (!reachCache.map.has(sid)) {
      const rows = (D.applBySource[sid] || []).filter((a) => rowApplies(a, exp));
      reachCache.map.set(sid, !rows.length || rows.some((a) => !idsOf(a).length) ? []
        : uniq(rows.flatMap(idsOf)).filter((id) => D.decById[id] && D.decById[id].status === "proposed"));
    }
    return reachCache.map.get(sid);
  }
  const groundsLabel = (g) => t("gr_" + g) || g;
  // «Куди внести»: ids from data/policies.csv, shown by name; a base list to start from, not templates
  const policyNames = (ids) => (ids || []).map((id) => (D.polById[id] ? L(D.polById[id], "name") : id));
  const policyText = (m) => policyNames(idsOfList(m && m.policies)).join("; ");
  // The same names as HTML, each linked to its CIS template when the guide links one (data/policies.csv url)
  const policyLinks = (ids) => (ids || []).map((id) => {
    const r = D.polById[id];
    if (!r) return esc(id);
    return r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener" title="${esc(t("polTemplate"))}">${esc(L(r, "name"))}</a>` : esc(L(r, "name"));
  }).join("; ");
  const idsOfList = (s) => (s ? s.split(";").map((x) => x.trim()).filter(Boolean) : []); // ids may be written "A; B"
  // The decisions (data/decisions.csv) a mapping rests on: its own and its provision's, each written once in the register
  const idsOf = (r) => (r && r.decisions ? idsOfList(r.decisions) : []);
  const decisionsOf = (m) => {
    const p = D.provById[m.provision_id];
    return uniq([...idsOf(m), ...idsOf(p), ...(p ? reachDecs(p.source_id) : [])]).filter((id) => D.decById[id]);
  };
  const decisionText = (id) => {
    const d = D.decById[id];
    return `${id} (${d.date}${d.status === "proposed" ? ", " + t("decProposed") : ""}): ${L(d, "statement")}`;
  };
  const decisionsHtml = (ids) => (ids.length ? `<ul class="decisions">${ids.map((id) =>
    `<li${isFallback(D.decById[id], "statement") ? ' lang="uk"' : ""}>${esc(decisionText(id))}</li>`).join("")}</ul>` : "");
  const groundsBadge = (g) => (g ? ` <span class="badge gr-${esc(g)}" title="${esc(t("groundsHint").replace(/:$/, "."))}">${esc(groundsLabel(g))}</span>` : "");
  const covLabel = (c) => (c === "full" ? t("fullNote") : c === "partial" ? t("partialNote") : c);
  const relWords = (r) => (t("rel") || {})[r] || r;
  const fwRow = (id) => D.frameworks.find((f) => f.id === id);
  const fwLabel = (f) => (f ? (f.name.startsWith("ISO") ? `${f.name}:${f.version}` : `${f.name} ${f.version}`) : "");

  function glyph(rel, big) {
    return `<span class="glyph${big ? " glyph-big" : ""}" title="${esc(relWords(rel))}" aria-label="${esc(relWords(rel))}">${GLYPH[rel] || "?"}</span>`;
  }

  // ------------------------------------------------------------------ shell
  function renderShell() {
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

  // ------------------------------------------------------------------ search in the header
  // One field for the reference: acts, ISO/IEC 27001 and NIST CSF 2.0 controls, risk scenarios. Empty, it offers the four
  // parts of the reference and a few example queries; typing lists matches by group; Enter opens the highlighted one,
  // and the last line searches every provision of every act (the acts page with q). Everything is in the browser already.
  let searchIx = null, searchLang = "";
  // One count of acts for the whole site (the menu, the start page, the register chart, the roadmap): an act «with
  // requirements» is in the core register, in force and sets requirements, whatever access its text has. An act is
  // «mapped» once at least one of its provisions is mapped to a control; «processed» (done without a control
  // counterpart) when its provisions are all accounted for with no control link (D.checkedActs) or its requirements
  // are mapped in the rows of other acts (sources.csv mapped_via). Done = mapped or processed. Of the rest, an act whose
  // text is restricted (ДСК, NATO, paid standards) cannot be mapped publicly and is counted apart from the work left.
  // scripts/quality.py counts the same way.
  const hasReqs = (x) => IN_EFFECT(x.status) && x.role === "requirements";
  const isReqAct = (x) => x.scope === "core" && hasReqs(x);
  const reqActs = () => (D.sources || []).filter(isReqAct);
  const isMapped = (x) => !!(D.mappedProvs[x.id] && D.mappedProvs[x.id].size);
  const isProcessed = (x) => !isMapped(x) && (!!x.mapped_via || D.checkedActs.has(x.id));
  const isDone = (x) => isMapped(x) || isProcessed(x);
  // done, todo (public text, not yet processed), closed (text not available), for acts with requirements
  const reqPart = (x) => (isDone(x) ? "done" : x.text_access === "restricted" ? "closed" : "todo");
  function reqStats(acts = reqActs()) {
    const n = { acts, done: [], mapped: [], processed: [], todo: [], closed: [] };
    acts.forEach((x) => { const p = reqPart(x); n[p].push(x); if (p === "done") n[isMapped(x) ? "mapped" : "processed"].push(x); });
    n.open = n.done.length + n.todo.length; // the acts that can be mapped: done plus the work left
    return n;
  }
  const actsMenuLine = () => { const s = reqStats(); return fmt(t("navSourcesD"), s.done.length, s.open, s.closed.length, (D.sources || []).length); };
  const normQ = (x) => String(x || "").toLowerCase().replace(/[’'ʼ`]/g, "'").replace(/\s+/g, " ").trim();
  function searchIndex() {
    if (searchIx && searchLang === S.lang && (searchIx.sc || !scData)) return searchIx;
    searchLang = S.lang;
    // an act shows what it is about: its title, or the first sentence of its description when the title is only the formal
    // «Постанова … № 95»; both are searched
    const about = (x) => { const ti = L(x, "title") || "", de = (L(x, "description") || "").split(/(?<=\.)\s/)[0];
      return /№|No\./.test(ti) && de ? de.replace(/\.$/, "") : ti; };
    const acts = D.sources.map((x) => ({ g: "acts", id: shortRef(x), name: about(x), extra: `${L(x, "title")} ${L(x, "description")}`, href: `#/sources?act=${encodeURIComponent(x.id)}` }));
    const ctl = (fw, g) => (D.controls[fw] || []).filter((c) => ["control", "subcategory", "requirement"].includes(c.level))
      .map((c) => ({ g, id: c.id, name: controlName(fw, c), href: `#/controls?fw=${fw}&all=1&drafts=1&only=0&q=${encodeURIComponent(c.id)}` }));
    const sc = scData ? scData.scenarios.map((x) => ({ g: "sc", id: x.id, name: x["title_" + S.lang] || x.title_uk, href: `#/scenarios?id=${encodeURIComponent(x.id)}` })) : [];
    const all = [...acts, ...ctl("iso27001-2022", "iso"), ...ctl("csf-2.0", "csf"), ...sc];
    all.forEach((r) => { r.key = normQ(`${r.id} ${r.name} ${r.extra || ""}`); r.idk = normQ(r.id); });
    searchIx = { all, sc: !!scData };
    return searchIx;
  }
  const SEARCH_GROUPS = ["acts", "iso", "csf", "sc"];
  function searchFind(q) {
    const words = normQ(q).split(" ").filter(Boolean);
    if (!words.length) return [];
    const hits = searchIndex().all.filter((r) => words.every((w) => r.key.includes(w)));
    const score = (r) => { const nm = normQ(`${r.id} ${r.name}`);
      return r.idk === normQ(q) ? 0 : r.idk.startsWith(words[0]) ? 1 : normQ(r.name).startsWith(words[0]) ? 2 : words.every((w) => nm.includes(w)) ? 3 : 4; };
    return SEARCH_GROUPS.flatMap((g) => hits.filter((r) => r.g === g).sort((a, b) => score(a) - score(b) || a.id.localeCompare(b.id, undefined, { numeric: true })).slice(0, 5));
  }
  function markHit(text, q) {
    let out = esc(text);
    normQ(q).split(" ").filter((w) => w.length > 1).forEach((w) => {
      const re = new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "giu");
      out = out.replace(re, "<mark>$1</mark>");
    });
    return out;
  }
  function bindHeaderSearch() {
    const box = document.getElementById("hsearch"), q = document.getElementById("hs-q"), pop = document.getElementById("hs-pop");
    if (!box) return;
    let active = -1;
    const options = () => [...pop.querySelectorAll("[role=option]")];
    const setActive = (i) => {
      const os = options();
      active = os.length ? (i + os.length) % os.length : -1;
      os.forEach((o, j) => o.setAttribute("aria-selected", String(j === active)));
      q.setAttribute("aria-activedescendant", active >= 0 ? os[active].id : "");
      if (active >= 0) os[active].scrollIntoView({ block: "nearest" });
    };
    const open = (on) => { pop.hidden = !on; q.setAttribute("aria-expanded", String(on)); };
    const draw = () => {
      const v = q.value.trim();
      active = -1;
      if (!v) {
        const card = (href, k, d) => `<a class="hs-card" href="${href}"><b>${esc(t(k))}</b><span>${esc(d)}</span></a>`;
        pop.innerHTML = `<p class="hs-head">${esc(t("searchBrowse"))}</p><div class="hs-cards">
            ${card("#/sources", "navSources", actsMenuLine())}${card("#/controls", "navControls", t("navControlsD"))}
            ${card("#/scenarios", "navScenarios", t("navScenariosD"))}${card("#/about#about-ncs", "navMap", t("navMapD"))}</div>
          <p class="hs-head">${esc(t("searchTry"))}</p><p class="hs-try">${t("searchExamples").split("|").map((x) => `<button type="button" class="link-btn" data-try="${esc(x)}">${esc(x)}</button>`).join(" · ")}</p>`;
        pop.querySelectorAll("[data-try]").forEach((b) => b.addEventListener("mousedown", (e) => { e.preventDefault(); q.value = b.dataset.try; draw(); }));
        open(true);
        return;
      }
      const hits = searchFind(v);
      let n = 0;
      const groups = SEARCH_GROUPS.map((g) => {
        const rows = hits.filter((r) => r.g === g);
        if (!rows.length) return "";
        return `<p class="hs-head">${esc(t("searchGroup_" + g))}</p>${rows.map((r) => `<a class="hs-row" role="option" id="hs-o${n++}" aria-selected="false" href="${r.href}"><span class="hs-id">${markHit(r.id, v)}</span><span>${markHit(r.name, v)}</span></a>`).join("")}`;
      }).join("");
      pop.innerHTML = `${hits.length ? `<p class="hs-count">${esc(fmt(t("searchCount"), hits.length, v))}</p>${groups}` : `<p class="hs-count">${esc(fmt(t("searchNone"), v))}</p>`}
        <a class="hs-all" role="option" id="hs-o${n}" aria-selected="false" href="#/sources?q=${encodeURIComponent(v)}">${esc(fmt(t("searchAll"), v))}</a>`;
      open(true);
    };
    q.addEventListener("focus", draw);
    q.addEventListener("input", draw);
    q.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (pop.hidden) draw(); setActive(active + (e.key === "ArrowDown" ? 1 : -1)); }
      else if (e.key === "Enter") {
        const os = options(), o = os[active >= 0 ? active : 0];
        if (o) { e.preventDefault(); location.hash = o.getAttribute("href"); open(false); q.blur(); }
      } else if (e.key === "Escape") { open(false); q.blur(); }
    });
    // a click on a result navigates (mousedown keeps focus long enough for the link to work); leaving the box closes it
    pop.addEventListener("mousedown", (e) => { if (e.target.closest("a")) e.preventDefault(); });
    pop.addEventListener("click", (e) => { const a = e.target.closest("a"); if (a) { location.hash = a.getAttribute("href"); open(false); q.value = ""; } });
    box.addEventListener("focusout", () => setTimeout(() => { if (!box.contains(document.activeElement)) open(false); }, 0));
  }

  // The browser tab names the page; after the reader follows a link, focus moves to the new page's heading
  let focusNext = false;
  function setTitle(page) { document.title = page ? `${page} — ${t("siteName")}` : `${t("siteName")}: ${t("siteSub")}`; }
  function focusHeading(root) {
    if (!focusNext) return;
    focusNext = false;
    const h = (root || app).querySelector("h1");
    if (!h) return;
    h.setAttribute("tabindex", "-1");
    h.focus({ preventScroll: true });
  }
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
  // The mappings' texts (parameter set by law, notes) and the provisions' caveats: pages that show or export them wait
  // for them; the rest do not. fetchTexts() starts the download (at boot, for a page that needs them), ensureTexts()
  // puts them into the loaded data.
  let textsFetch = null, textsLoading = null;
  const fetchTexts = () => (textsFetch = textsFetch || Promise.all([loadCsv("site/mapping_texts.csv"), loadCsv("site/provision_notes.csv")])
    .catch((e) => { textsFetch = null; throw e; }));
  function ensureTexts() {
    if (!textsLoading) textsLoading = fetchTexts().then(([maps, notes]) => {
      maps.forEach((r) => { const m = D.mapByKey[mKey(r)]; if (m) { m.parameter_uk = r.parameter_uk; m.notes_uk = r.notes_uk; } });
      notes.forEach((r) => { const pr = D.provById[r.id]; if (pr) pr.notes = r.notes; });
      D.texts = true;
    }).catch((e) => { textsLoading = null; throw e; });
    return textsLoading;
  }
  const needsTexts = () => ["controls", "sources", "review", "mapping", "inbox", "text", "guide"].includes(S.view)
    || (S.view === "craft" && CRAFT_STEPS[S.step - 1] === "soa");
  function render() {
    renderShell();
    writeHash();
    if (S.view !== winView) { winView = S.view; Object.keys(WIN).forEach((k) => delete WIN[k]); } // a page opens at its first batch
    if (needsTexts() && !D.texts) {
      app.innerHTML = `<p class="loading">${esc(t("loading"))}</p>`;
      const view = S.view;
      ensureTexts().then(() => { if (S.view === view) render(); })
        .catch((e) => { app.innerHTML = `<p class="notice">${esc(fmt(t("loadError"), e.message))}</p>`; });
      return;
    }
    ({ home: renderHome, craft: renderCraft, guide: renderGuide, controls: renderControls, sources: renderSources, method: renderMethod, articles: renderArticles, about: renderAbout, contribute: renderContribute, review: renderReview, mapping: renderMapping, text: renderText, translations: renderTranslations, parameters: renderParameters, checklist: renderChecklist, inbox: renderInbox, scenarios: renderScenarios, subscribe: renderSubscribe })[S.view]();
    if (S.view === "controls" || S.view === "sources") { setTitle(t(S.view === "controls" ? "navControls" : "navSources")); focusHeading(); }
  }

  // ------------------------------------------------------------------ filter panel (shared)
  // a ticked industry code whose narrower industry codes are all unticked (bare «Фінансовий сектор»): acts addressed only
  // to a sub-group are not in the profile; offer the sub-groups in its place. Shown on craft steps 2-6, in #/controls
  // and in the Explore filter panel, so a reader who skips step 2 (a side-pick pill, a shared link) still sees it
  const kidsOf = (id) => (D.children[id] || []).filter((k) => D.sectorById[k] && D.sectorById[k].selectable === "yes" && D.sectorById[k].group === "industry");
  function parentNoteHtml() {
    const bare = S.sectors.filter((id) => D.sectorById[id] && D.sectorById[id].group === "industry" && kidsOf(id).length && !kidsOf(id).some((k) => S.sectors.includes(k)));
    return bare.map((id) => `<p class="craft-notice parent-note">${esc(fmt(t("craftParentOnly"), secLabel(id)))}${t("craftParentOnly_" + id) !== "craftParentOnly_" + id ? " " + esc(t("craftParentOnly_" + id)) : ""}
      ${esc(t("craftParentPick"))} ${kidsOf(id).map((k) => `<button type="button" class="link-btn" data-swap="${esc(id)}" data-to="${esc(k)}">${esc(secLabel(k))}</button>`).join(" · ")}</p>`).join("");
  }
  // the swap buttons of parentNoteHtml(): replace the bare code by the picked narrower one
  function bindSwap(root, rerender) {
    root.querySelectorAll("button[data-swap]").forEach((b) => { b.onclick = () => { S.sectors = S.sectors.filter((x) => x !== b.dataset.swap).concat(b.dataset.to); rerender(); }; });
  }
  function sectorChips(withSearch = true) {
    const chip = (s) => `<label class="chip${D.parents[s.id].length ? " chip-sub" : ""}" title="${esc(L(s, "description"))}"><input type="checkbox" name="sector" value="${esc(s.id)}" ${S.sectors.includes(s.id) ? "checked" : ""}><span>${esc(L(s, "label"))}</span></label>`;
    const groups = D.groups.map((g) => {
      const items = D.sectors.filter((s) => s.selectable === "yes" && s.group === g.id);
      const open = g.sort === "0" || items.some((s) => S.sectors.includes(s.id));
      return `<details class="chip-group"${open ? " open" : ""}><summary>${esc(L(g, "label"))}</summary>${items.map(chip).join("")}</details>`;
    }).join("");
    return `<fieldset class="chips"><legend>${esc(t("orgType"))}</legend>
      <p class="hint">${esc(t("orgTypeHint"))} <a href="#/craft?step=1">${esc(t("orgTypeQuiz"))}</a></p>
      ${withSearch ? searchBox() : ""}
      ${!S.sectors.length ? (withSearch ? `<p class="none-note">${esc(t("noOrgType"))}</p>` : "") : S.sectors.every((id) => id === "general") ? `<p class="none-note">${esc(t("orgTypeGeneral"))}</p>` : ""}
      ${withSearch ? parentNoteHtml() : ""}
      ${groups}
    </fieldset>`;
  }
  function toggle(key, label) {
    return `<label class="toggle"><input type="checkbox" data-toggle="${key}" ${S[key] ? "checked" : ""}><span>${esc(label)}</span></label>`;
  }
  function bindPanel(root, rerender) {
    bindSwap(root, () => rerender());
    root.querySelectorAll('input[name="sector"]').forEach((el) => el.addEventListener("change", () => {
      S.sectors = [...root.querySelectorAll('input[name="sector"]:checked')].map((x) => x.value);
      rerender();
    }));
    root.querySelectorAll("input[data-toggle]").forEach((el) => el.addEventListener("change", () => { S[el.dataset.toggle] = el.checked; rerender(); }));
    root.querySelectorAll('input[name="fw"]').forEach((el) => el.addEventListener("change", () => { S.fw = el.value; rerender(); }));
    root.querySelectorAll('input[name="baseline"]').forEach((el) => el.addEventListener("change", () => { S.baseline = el.value; rerender(); }));
    const typeSel = root.querySelector("#type");
    if (typeSel) typeSel.addEventListener("change", () => { S.type = typeSel.value; rerender(); });
    const q = root.querySelector("#q");
    if (q) {
      let timer;
      q.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => { S.q = q.value; rerender(true); }, 200); });
    }
    const reset = root.querySelector("#reset");
    if (reset) reset.addEventListener("click", () => {
      Object.assign(S, { sectors: [], only: true, rec: true, drafts: true, repealed: false, context: false, q: "", type: "", sb: true, sp: true, sl: true, pending: false, records: false, all: false });
      render();
    });
  }
  function workspace(panel, mainId) {
    app.innerHTML = `<div class="workspace">
      <details class="panel" open><summary>${esc(t("filters"))}</summary><div class="panel-body">${panel}</div></details>
      <section class="results" id="${mainId}" aria-live="polite"></section></div>`;
    const narrow = window.matchMedia("(max-width: 900px)").matches;
    if (narrow) app.querySelector(".panel").removeAttribute("open");
    return app.querySelector(`#${mainId}`);
  }
  // ------------------------------------------------------------------ long lists in batches
  // The register, the controls and the table of legal values show their first batch (20 rows on a phone, 50 on a wide
  // screen) with «Показати ще» and «Показати всі» under it. The window starts again when the filters change or the
  // reader comes back from another page; a link to a row past it widens it to that row; downloads always take the whole
  // list. Find in page sees only the rows shown.
  const NARROW_MQ = window.matchMedia("(max-width: 900px)");
  const isNarrow = () => NARROW_MQ.matches;
  const WIN = {}; // list key -> { sig, n, batch }
  let winView = "";
  // how many rows of a list to draw: the window for these filters (sig), widened to row `need` (its index) if asked
  const winBatch = () => (isNarrow() ? 20 : 50);
  function winTake(key, sig, total, need = -1) {
    const batch = winBatch();
    let w = WIN[key];
    if (!w || w.sig !== sig) w = WIN[key] = { sig, n: batch, batch };
    w.batch = batch;
    if (need >= w.n) w.n = Math.ceil((need + 1) / batch) * batch;
    return Math.min(total, w.n);
  }
  const winSig = (...parts) => JSON.stringify([S.lang, ...parts]);
  function winReveal(key, idx) { if (WIN[key] && idx >= WIN[key].n) WIN[key].n = Math.ceil((idx + 1) / WIN[key].batch) * WIN[key].batch; }
  function moreHtml(key, shown, total) {
    if (shown >= total) return "";
    const next = Math.min(WIN[key].batch, total - shown);
    return `<div class="list-more" data-more="${esc(key)}"><p class="hint">${esc(fmt(t("moreShown"), shown, total))}</p>
      <button type="button" class="btn" data-more-by="next">${esc(fmt(t("moreNext"), next))}</button>
      <button type="button" class="btn btn-quiet" data-more-by="all">${esc(fmt(t("moreAll"), total))}</button></div>`;
  }
  // the buttons of moreHtml(): draw again with more rows, and put the focus on the first new row without moving the page
  function bindMore(root, key, redraw, rowSel) {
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
  // scroll to a row and mark it for a moment
  function flashTo(el, block = "center") {
    el.scrollIntoView({ block });
    el.classList.add("flash");
    setTimeout(() => el.classList.remove("flash"), 1600);
  }

  // Search field (a magnifier instead of a label) and the reset button, at the top of the "who it concerns" filter
  const searchBox = () => `<div class="find">
      <label class="search"><svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 13l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        <input id="q" type="search" value="${esc(S.q)}" placeholder="${esc(t("searchPh"))}" aria-label="${esc(t("search"))}" autocomplete="off"></label>
      <button type="button" class="btn btn-quiet" id="reset">${esc(t("reset"))}</button></div>`;

  // ------------------------------------------------------------------ markdown pages (home, guide, method, about)
  async function loadMd(path) {
    if (mdCache[path] === undefined) {
      try {
        const res = await fetch(path, { cache: "no-cache" });
        mdCache[path] = res.ok ? await res.text() : "";
      } catch (e) { mdCache[path] = ""; }
    }
    return mdCache[path];
  }
  // Renders content/<name>.<lang>.md into el; returns false if the reader has moved on meanwhile.
  async function mdInto(el, name) {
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
  function revealAnchor(raw) {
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
  function scrollToAnchor() {
    if (!S.anchor) return;
    const target = document.getElementById(S.anchor);
    S.anchor = "";
    if (target) target.scrollIntoView({ block: "start" });
  }
  // A page with a side panel (contents or the guide's chapters) and the text
  function docLayout(panelTitle) {
    app.innerHTML = `<article class="guide"><div class="guide-body">
      <details class="toc" id="toc" open><summary>${esc(panelTitle)}</summary><nav aria-label="${esc(panelTitle)}"></nav></details>
      <div class="prose" id="doc-text"><p class="hint">${esc(t("loading"))}</p></div></div></article>`;
    return document.getElementById("doc-text");
  }

  // ------------------------------------------------------------------ home
  async function renderHome() {
    app.innerHTML = `<article class="home" id="home-text"><p class="hint">${esc(t("loading"))}</p></article>`;
    const el = document.getElementById("home-text");
    if (!(await mdInto(el, "home"))) return;
    const fill = (id, html) => { const x = el.querySelector(`#${id}`); if (x) x.outerHTML = html; };
    const st = homeActStats();
    fill("home-count", `<a href="#stan">${esc(fmt(t("homeCount"), st.done.length, st.open))}</a>`);
    fill("home-more", `<li class="hf-more">${esc(fmt(t("homeMore"), st.acts.length))}</li>`);
    fill("home-acts", `<p class="ac-headline"><span>${esc(t("homeActsMapped"))}:</span> <b>${st.done.length}</b> <span class="muted">${esc(fmt(t("acOf"), st.open, st.closed.length))}</span></p>${actsChartHtml()}`);
    fill("home-review", homeInvite(st));
    fill("home-changes", `<div>${homeChanges()}</div>`);
    scrollToAnchor();
  }
  // "Not sure, or just looking?": the way past the questions, on Home and in step 1
  const quizSkip = () => `<p class="q-skip-top">${esc(t("qSkipLead"))} <a href="#/craft?step=2&s=general">${esc(t("qSkipAll"))}</a><span aria-hidden="true"> · </span><a href="#/sources?scope=core&s=">${esc(t("qSkipBrowse"))}</a></p>`;
  // The design system's Meter: a row of equal segments (one segment = 4%), filled in a series colour, empty ones
  // outlined; the exact figure stands to the right, so colour never replaces the number
  const METER_SEGS = 25;
  function meterHtml(label, value, total, series) {
    const on = total ? Math.min(METER_SEGS, Math.max(value ? 1 : 0, Math.round((value / total) * METER_SEGS))) : 0;
    const segs = Array.from({ length: METER_SEGS }, (_, i) => `<i${i < on ? "" : ' class="e"'}></i>`).join("");
    return `<div class="dmeter${series ? " dmeter-" + series : ""}">${label ? `<span class="dmeter-label">${esc(label)}</span>` : ""}
      <span class="dmeter-bar" role="img" aria-label="${esc(`${label ? label + ": " : ""}${value} / ${total}`)}">${segs}</span>
      <span class="dmeter-v">${value}<span class="dmeter-of"> / ${total}</span></span></div>`;
  }
  // The start page counts acts, not mappings: how many acts with requirements (reqStats) are done, how many of the
  // rest have a text to map, and how many of the mapped ones a person has checked in full
  function homeActStats() {
    const st = reqStats();
    st.reviewed = st.mapped.filter((x) => {
      const ms = D.mappings.filter((m) => m.control_id && D.provById[m.provision_id] && D.provById[m.provision_id].source_id === x.id);
      return ms.length && ms.every(isReviewed);
    });
    return st;
  }
  // Acts in the register by kind of document: one bar per group, scaled to 100% of the group's acts and split into
  // done (mapped, or processed without a control counterpart), with requirements and a public text but not yet
  // processed, with requirements but no text available (restricted: ДСК, NATO, paid standards), and without
  // requirements in force (context, repealed, drafts, not yet in force). The groups are a small table over
  // source_types.csv; every type it does not name falls into «Інше». Ukrainian law (the core register, NATO and
  // international acts included) first, its total, then EU law apart.
  const ACT_GROUPS = [
    ["laws", ["law", "ua_bill"]], ["cmu", ["cmu_resolution", "cmu_order"]], ["ssscip", ["ssscip_order"]], ["nbu", ["nbu_resolution"]],
    ["std", ["nd_tzi", "ssscip_std", "dstu", "vst"]], ["nato", ["nato_policy"]], ["other", null],
  ];
  const AC_PARTS = ["done", "todo", "closed", "none"];
  const actPart = (x) => (!hasReqs(x) ? "none" : reqPart(x));
  function actsChartStats() {
    const count = (xs) => {
      const n = { done: 0, todo: 0, closed: 0, none: 0, mapped: 0, processed: 0, all: xs.length };
      xs.forEach((x) => { const p = actPart(x); n[p]++; if (p === "done") n[isMapped(x) ? "mapped" : "processed"]++; });
      return n;
    };
    const core = D.sources.filter((x) => x.scope === "core");
    const named = new Set(ACT_GROUPS.flatMap(([, ts]) => ts || []));
    const groups = ACT_GROUPS.map(([id, ts]) => ({ id, n: count(core.filter((x) => (ts ? ts.includes(x.type) : !named.has(x.type)))) }))
      .filter((g) => g.n.all);
    return { groups, ua: count(core), eu: count(D.sources.filter((x) => x.scope === "reference")) };
  }
  // the words for a segment: done says how much of it is mapped and how much processed without a counterpart
  const acSegWords = (p, n) => `${t("acPart_" + p)}: ${n[p]}${p === "done" && n.processed ? ` (${fmt(t("acDoneSplit"), n.mapped, n.processed)})` : ""}`;
  // a segment under 6% of its row keeps its number in the tooltip only
  function acRow(label, n, cls = "") {
    const seg = (p) => (n[p] ? `<span class="ac-seg ac-${p}" data-grow="${n[p]}" title="${esc(`${label}. ${acSegWords(p, n)}`)}"><span>${n[p] / n.all < 0.06 ? "" : n[p]}</span></span>` : "");
    return `<div class="ac-row${cls}"><span class="ac-label">${esc(label)}</span><span class="ac-bar">${AC_PARTS.map(seg).join("")}</span><span class="ac-n">${n.all}</span></div>`;
  }
  function actsChartHtml(compact) {
    const { groups, ua, eu } = actsChartStats();
    const rows = [...groups.map((g) => [t("acGroup_" + g.id), g.n, ""]), [t("acTotalUa"), ua, " ac-total"], [t("acGroup_eu"), eu, " ac-eu"]];
    const legend = AC_PARTS.map((p) => `<li><i class="ac-key ac-${p}"></i>${esc(t("acPart_" + p))}</li>`).join("");
    const aria = fmt(t("acAria"), ua.done + ua.todo, ua.done, ua.mapped, ua.processed, ua.closed, ua.all, eu.all);
    // the table spells done out as its two parts, so the reader of a screen reader gets what the tooltip says
    const cols = ["mapped", "processed", "todo", "closed", "none"];
    const table = `<div class="sr-only"><table><caption>${esc(t("acTitle"))}</caption><thead><tr><th scope="col">${esc(t("acColGroup"))}</th>
      ${cols.map((p) => `<th scope="col">${esc(t("acCol_" + p))}</th>`).join("")}<th scope="col">${esc(t("acColAll"))}</th></tr></thead>
      <tbody>${rows.map(([label, n]) => `<tr><th scope="row">${esc(label)}</th>${cols.map((p) => `<td>${n[p]}</td>`).join("")}<td>${n.all}</td></tr>`).join("")}</tbody></table></div>`;
    return `<figure class="acts-chart${compact ? " ac-compact" : ""}"><figcaption class="ac-cap"><b>${esc(t("acTitle"))}</b> <span class="muted">${esc(t("acScale"))}</span></figcaption>
      <ul class="ac-legend" aria-hidden="true">${legend}</ul>
      <div class="ac-rows" role="img" aria-label="${esc(aria)}">${rows.map(([label, n, cls]) => acRow(label, n, cls)).join("")}</div>${table}</figure>`;
  }
  // The invitation to review on the start page: the honest state of the mappings, why a person's check matters, and the
  // way to the review order on #/contribute. Once a person has checked some, the tile counts them as progress.
  function homeInvite(st = homeActStats()) {
    const total = D.mappings.length, done = D.mappings.filter(isReviewed).length, once = D.mappings.filter(isChecked).length;
    const status = done ? [fmt(t("inviteDone"), done, total), st.reviewed.length ? fmt(t("inviteActs"), st.reviewed.length) : "", once > done ? fmt(t("homeCheckedOnce"), once) : ""].filter(Boolean).join(" ")
      : once ? fmt(t("inviteOnce"), once, total) : t("inviteNone");
    return `<section class="hf-card hf-invite" aria-labelledby="hf-invite-t"><h3 class="hf-kicker" id="hf-invite-t">${esc(t("inviteKicker"))}</h3>
      <p class="hf-invite-status">${esc(status)}</p><p class="hf-invite-why">${esc(t("inviteWhy"))}</p>
      <p class="hf-invite-cta"><a class="btn btn-primary" href="#/contribute#review-order">${esc(t("inviteCta"))}</a></p></section>`;
  }
  // How many mappings a second person has checked, counted from the data
  function homeReview() {
    const total = D.mappings.length;
    const done = D.mappings.filter(isReviewed).length;
    const once = D.mappings.filter(isChecked).length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    return `<div class="meter-box"><p class="meter-line">${esc(t("homeReviewedLabel"))}<span class="muted">${pct}%</span></p>
      ${meterHtml("", done, total, "teal")}<p class="dmeter-legend">${esc(t("meterLegend"))}${once > done ? " " + esc(fmt(t("homeCheckedOnce"), once)) : ""}</p>
      <p class="meter-cta"><a class="btn btn-primary" href="#/review?lang=${S.lang}&step=pick">${esc(t("rvCta"))}</a></p></div>`;
  }
  // The current data version and what it changed; the full history is the changelog
  function homeChanges() {
    const repo = (CFG.repoUrl || "").replace(/\/$/, "");
    const m = D.meta;
    const note = m ? (S.lang === "uk" ? m.note_uk : m.note_en) : "";
    const date = m && S.lang === "uk" ? String(m.date).split("-").reverse().join(".") : m && m.date;
    return `${m ? `<p class="change-head"><b>${esc(date)}:</b> <span class="muted">${esc(note)}</span> <span class="change-v">${esc(m.version)}</span></p>` : ""}
      ${repo ? `<p class="change-links"><a href="${esc(repo)}/blob/${esc(CFG.branch || "main")}/CHANGELOG.md" target="_blank" rel="noopener">${esc(t("homeAllChanges"))}</a><a href="${esc(repo)}" target="_blank" rel="noopener">${esc(t("homeWatch"))}</a></p>` : ""}`;
  }
  function heroExample() {
    const ex = CFG.heroExample || {};
    const m = D.mappings.find((x) => x.provision_id === ex.provision && x.framework_id === ex.framework && x.control_id === ex.control);
    const p = m && D.provById[m.provision_id];
    const src = p && D.sourceById[p.source_id];
    const c = m && D.controlById[m.framework_id] && D.controlById[m.framework_id][m.control_id];
    if (!(m && p && src && c)) return "";
    const capT = (t("heroCaption") || {})[m.relationship] || "";
    const provRef = `${L(p, "ref")}`;
    return `<figure class="hero-example">
      <div class="hero-pair">
        <div class="hero-card"><span class="hero-kicker">${esc(sourceRef(src))}, ${esc(provRef)}${isDraft(m) ? ` <span class="badge rv-${esc(m.review_status)}">${esc(reviewLabel(m.review_status))}</span>` : ""}</span><span class="hero-text">${esc(L(p, "summary"))}</span></div>
        ${glyph(m.relationship, true)}
        <div class="hero-card"><span class="hero-kicker">${esc(fwLabel(fwRow(m.framework_id)))}, ${esc(c.id)}</span><span class="hero-text">${esc(controlName(m.framework_id, c))}</span></div>
      </div>
      <figcaption>${esc(fmt(capT, provRef, c.id))}</figcaption></figure>`;
  }

  // ------------------------------------------------------------------ Craft your baseline
  // Six steps. Each has short guidance (content/craft/<step>.<lang>.md) and then the answer for this reader:
  // 1 the questionnaire, 2 the profile it gives, 3 who sets the rules, 4 the framework, 5 the acts, 6 the SoA.
  // Mandatory acts and the controls they require cannot be removed; recommended ones can be accepted and the reader
  // can add their own. Choices live only for this visit (nothing is stored) and end up in the download.
  // The questions of step 1 come from data/questionnaire.csv: each answer, the sectors it gives, whether it is
  // ticked before the reader answers and whether it clears the others. Only the questions' own wording is in the i18n files.
  let QUIZ = {};
  let QUIZ_EXCLUSIVE = {};
  const QA = { touched: false };
  let QA_START = { touched: false };
  function initQuiz(rows) {
    QUIZ = {}; QUIZ_EXCLUSIVE = {};
    rows.slice().sort((a, b) => +a.sort - +b.sort).forEach((r) => {
      const q = (QUIZ[r.question] = QUIZ[r.question] || { multi: r.multi === "yes", opts: [], labels: {}, defaults: [] });
      q.opts.push([r.option, listOf(r.sectors)]);
      q.labels[r.option] = r;
      if (r.exclusive === "yes") QUIZ_EXCLUSIVE[r.question] = r.option;
      if (r.default === "yes") q.defaults.push(r.option);
    });
    QA_START = { touched: false };
    Object.entries(QUIZ).forEach(([q, x]) => { QA_START[q] = x.multi ? x.defaults.slice() : x.defaults[0] || ""; });
    Object.keys(QA).forEach((k) => delete QA[k]);
    Object.assign(QA, JSON.parse(JSON.stringify(QA_START)));
  }
  const quizQs = () => Object.keys(QUIZ).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const quizLabel = (q, id) => { const r = QUIZ[q].labels[id]; return (r && (r[`label_${S.lang}`] || r.label_uk)) || id; };
  const quizSectors = () => {
    const ids = new Set(quizQs().flatMap((q) => {
      const sel = [].concat(QA[q]);
      return QUIZ[q].opts.filter(([id]) => sel.includes(id)).flatMap(([, ids]) => ids);
    }));
    // refinements (data/sectors.csv, «only_under» and «otherwise»): the SSSCIP refinements of ДІР / ДСК hold for public-sector
    // bodies and the Defence Forces; any other holder is «state-ir», whatever the form of ownership (REV-C1)
    const REFINED = D.sectors.filter((x) => x.only_under).map((x) => x.id);
    const under = (anc) => [...ids].some((id) => !REFINED.includes(id) && ancestorsOf(id).has(anc));
    D.sectors.filter((x) => x.only_under && ids.has(x.id)).forEach((x) => {
      if (!listOf(x.only_under).some(under)) { ids.delete(x.id); listOf(x.otherwise).forEach((o) => ids.add(o)); }
    });
    for (let n = -1; n !== ids.size;) { n = ids.size; presumed().forEach(([ifId, thenId]) => { if (under(ifId)) ids.add(thenId); }); } // as expandedSectors
    return [...ids].filter((id) => D.sectorById[id]);
  };
  // The questionnaire's answers read back from a profile (a link or the home page's one-click types)
  function quizFromSectors() {
    if (QA.touched || !S.sectors.length) return;
    // multi-answer questions read back from the sectors; one with no match keeps its default answer («no link to the EU»)
    quizQs().filter((q) => QUIZ[q].multi).forEach((q) => {
      const hit = QUIZ[q].opts.filter(([, ids]) => ids.length && ids.some((id) => S.sectors.includes(id))).map(([id]) => id);
      QA[q] = hit.length || q === "q1" || q === "q2" ? hit : QUIZ[q].defaults.slice();
    });
    // a public authority (state-bodies) reads back as the first answer only; bare public-sector as the enterprise answer
    QA.q1 = QA.q1.filter((x) => x !== (S.sectors.includes("state-bodies") ? "publicEnt" : "public"));
    // a private holder of ДСК or ДІР: state-ir without public-sector (quizSectors)
    if (S.sectors.includes("state-ir") && !S.sectors.includes("public-sector") && !QA.q2.some((x) => x === "sir" || x === "restricted")) QA.q2.push("restricted");
    const c =QUIZ.q3.opts.find(([, ids]) => ids.length && ids.some((id) => S.sectors.includes(id)));
    QA.q3 = c ? c[0] : "no";
  }
  // One path in four parts, each a question: who you are, what the law requires, who is attacking you, where to start.
  // The parts hold the steps; the strip under the header shows the parts on every page, the tabs above a step its part's steps.
  const CRAFT_STEPS = ["about", "profile", "actors", "framework", "acts", "landscape", "scenarios", "soa"];
  const CRAFT_OLD = ["about", "profile", "actors", "framework", "acts", "soa"]; // numbered addresses before the risks joined
  const PARTS = [{ id: "who", steps: ["about", "profile"] }, { id: "law", steps: ["actors", "framework", "acts"] },
    { id: "threats", steps: ["landscape", "scenarios"] }, { id: "start", steps: ["soa"] }];
  const stepNo = (key) => CRAFT_STEPS.indexOf(key) + 1;
  const partOf = (key) => PARTS.find((x) => x.steps.includes(key));
  // Only step 1 asks questions; steps 2–5 are filled in from the answers (the reader reviews them and may adjust);
  // step 6 is the file. The rail shows these three groups on one connected line.
  const CRAFT_FROM = { context: "profile", actors: "actors", standard: "framework", requirements: "acts", soa: "soa" }; // old guide chapters now live here
  const CR = { recActs: new Set(), euActs: new Set(), picked: new Set(), unpicked: new Set(), fwChosen: false, dirty: false };
  const W = { sectors: null, fw: null }; // the wizard's own profile and framework (Explore keeps its filters in S)
  const ORG_FWS = ["iso27001-2022", "csf-2.0"];
  // choices made after the questions; once there are any, leaving the page asks first
  const markDirty = () => { CR.dirty = true; };
  window.addEventListener("beforeunload", (e) => { if (CR.dirty) { e.preventDefault(); e.returnValue = ""; } });
  // The profile is remembered in this browser only when the reader asks (the box in the profile line); reset forgets it
  const PROFILE_KEY = "grc-profile";
  const LAST_STEP_KEY = "grc-last-step"; // only the name of the step last seen, for «Продовжити» in the header
  const rememberedProfile = () => { try { const v = JSON.parse(store.get(PROFILE_KEY) || "null"); return v && Array.isArray(v.sectors) ? v : null; } catch (e) { return null; } };
  const saveProfile = () => store.set(PROFILE_KEY, JSON.stringify({ sectors: S.sectors, fw: CR.fwChosen ? S.fw : "" }));
  function craftReset(to) {
    store.set(PROFILE_KEY, "");
    Object.assign(QA, JSON.parse(JSON.stringify(QA_START)));
    ["recActs", "euActs", "picked", "unpicked"].forEach((k) => CR[k].clear());
    Object.assign(CR, { fwChosen: false, dirty: false });
    Object.assign(W, { sectors: null, fw: null });
    S.sectors = [];
    sysBaseGuessed = false;
    if (scData) SC.reg = null;
    location.hash = to || "#/craft?step=1";
  }
  const CSF_SECTORS = ["public-sector", "state-bodies", "defence", "defence-industry", "cii-1-2", "cii-3-4", "ki"];
  // How many controls of a framework have legal drivers for this profile (mandatory acts only)
  const lawCount = (fw) => withS(MANDATORY, () => Object.keys(driversFor(fw, expandedSectors(), true)).length);
  // The framework the profile points to, and why: the sector rule, unless the acts mapped so far give that framework
  // nothing and the other one something. Returns [framework, reason key, reason arguments, note key].
  // Each reason names only an act that reaches the profile: banks → НБУ № 95 (ISO/IEC 27001 ISMS); a CSF sector → Order 75
  // (written in CSF) when it applies; a financial profile that Order 75 does not reach (its ki/kii rows except finance)
  // is supervised by the NBU, so ISO; defence without Order 75 → CSF as a common language; non-bank FIs → НБУ № 143.
  function recFw() {
    const exp = expandedSectors();
    const has = (id) => !!exp && exp.has(id);
    const o75 = D.sourceById["ua-ssscip-75-2026"];
    const has75 = !o75 || sourceApplies(o75, exp);
    const csf = S.sectors.some((id) => CSF_SECTORS.includes(id)) && (has75 || !has("finance"));
    const rule = has("banks") ? ["iso27001-2022", "fwWhyBank"]
      : csf ? ["csf-2.0", has75 ? "fwWhyCsf" : "fwWhyCsfNo75"]
      : has("nonbank-fi") ? ["iso27001-2022", "fwWhyNonbank"] : ["iso27001-2022", "fwWhyIso"];
    const other = rule[0] === "csf-2.0" ? "iso27001-2022" : "csf-2.0";
    const n = lawCount(rule[0]), m = lawCount(other);
    if (!n && m) return [other, "fwWhyCoverage", [fwLabel(fwRow(other)), m, fwLabel(fwRow(rule[0]))], ""];
    return [rule[0], rule[1], [], !n && !m ? "fwNoneMapped" : ""];
  }
  const subHref = () => `#/subscribe${S.sectors.length ? `?s=${sParam()}` : ""}`;
  const sParam = () => encodeURIComponent(S.sectors.join(",")).replace(/%2C/g, ",");
  const craftHref = (k) => `#/craft?step=${typeof k === "number" ? CRAFT_STEPS[k - 1] : k}${S.sectors.length ? `&s=${sParam()}` : ""}`;
  // Runs fn with some filters set (e.g. rec=false: only the mandatory acts), then puts the reader's filters back
  function withS(patch, fn) {
    const saved = Object.fromEntries(Object.keys(patch).map((k) => [k, S[k]]));
    Object.assign(S, patch);
    try { return fn(); } finally { Object.assign(S, saved); }
  }
  const MANDATORY = { rec: false, all: false, q: "", drafts: true };
  const WITH_REC = { rec: true, all: false, q: "", drafts: true };

  async function renderCraft() {
    // until the reader picks a framework, it follows the recommendation for the current profile
    if (!CR.fwChosen && S.sectors.length) { S.fw = recFw()[0]; writeHash(); }
    W.sectors = S.sectors.slice();
    if (ORG_FWS.includes(S.fw)) W.fw = S.fw;
    const n = S.step;
    const step = CRAFT_STEPS[n - 1];
    // back and forward below the step, styled as buttons: they move the reader on (the bar above moves between parts)
    const pager = (where) => `<nav class="pager craft-pager craft-pager-${where}" aria-label="${esc(t("navCraft"))} ${esc(t("craftPagerEnd"))}">
          ${n > 1 ? `<a class="pager-prev" href="${craftHref(n - 1)}"><span>${esc(t("chPrev"))}</span>${esc(t("cs_" + CRAFT_STEPS[n - 2]))}</a>` : "<span></span>"}
          ${n < CRAFT_STEPS.length && n > 1 ? `<a class="pager-next" href="${craftHref(n + 1)}"><span>${esc(t("chNext"))}</span>${esc(t("cs_" + CRAFT_STEPS[n]))}</a>` : ""}
          ${n === CRAFT_STEPS.length ? `<a class="pager-next" href="${subHref()}"><span>${esc(t("craftAfter"))}</span>${esc(t("craftSubscribe"))}</a>` : ""}
          </nav>`;
    store.set(LAST_STEP_KEY, step);
    app.innerHTML = wizardHtml({ n, step, note: step === "about" || step === "soa", bottom: pager("bottom") });
    setTitle(`${t("cs_" + step)} · ${t("ps_" + partOf(step).id)}`);
    bindWizard("#/craft?step=about");
    const box = document.getElementById("craft-answer");
    if (step !== "about" && !S.sectors.length) box.innerHTML = craftPick();
    else ({ about: craftAbout, profile: craftProfile, actors: craftActors, framework: craftFramework, acts: craftActs, landscape: rkLandscape, scenarios: rkScenarios, soa: craftSoa })[step](box);
    if (S.sectors.length && !["about", "profile"].includes(step)) profileLine(box, craftHref("profile"));
    if (["landscape", "scenarios"].includes(step) && !scData) return; // they draw themselves again once the scenarios load
    if (!(await wizardGuide(`content/craft/${step}.${S.lang}.md`, step === "soa", () => S.view === "craft" && S.step === n))) return;
    // the duties an incident brings in this profile, for weighing consequences: after the text of the scenarios step
    const legal = step === "scenarios" && S.sectors.length ? scLegalActs() : [];
    if (legal.length) document.getElementById("craft-why-body").insertAdjacentHTML("beforeend",
      `<p>${esc(t("rkLegalLine"))} ${legal.map((x) => `<a href="#/sources?act=${esc(x.id)}">${esc(shortRef(x))}</a>`).join(", ")}.</p>`);
    // arriving from the home page's first question: continue at question 2
    const q = /^q-\d$/.test(S.anchor) && document.getElementById(S.anchor);
    if (q && focusNext) { focusNext = false; const first = q.querySelector("input"); if (first) first.focus({ preventScroll: true }); }
    focusHeading(document.getElementById("craft-guide"));
    scrollToAnchor();
  }
  let craftWhyOpen = false;
  // The wizard's frame: «Step N of 4» (with «screen 2 of 3» in a part of several steps) with a bar of the four parts and
  // the part's steps as tabs, the step heading with
  // its first paragraph, «Why this, and what to do» folded, the step's own content, and back and forward below it
  function wizardHtml(w) {
    const part = partOf(w.step), pi = PARTS.indexOf(part);
    const tabs = part.steps.length > 1 ? `<span class="craft-tabs">${part.steps.map((k) => `<a href="${craftHref(k)}"${k === w.step ? ' aria-current="step"' : ""}>${esc(t("cs_" + k))}</a>`).join("")}</span>` : "";
    const bar = `<ol class="cs-bar">${PARTS.map((x, i) => {
      const first = x.id === "who" && S.sectors.length ? "profile" : x.steps[0];
      return `<li class="${i === pi ? "on" : i < pi ? "done" : ""}"><a href="${craftHref(first)}"${i === pi ? ' aria-current="step"' : ""}><span class="cs-seg" aria-hidden="true"></span>
        <span class="cs-lab"><span class="cs-n">${i + 1}</span> ${esc(t("ps_" + x.id))}</span></a></li>`;
    }).join("")}</ol>`;
    return `<article class="craft"><div class="craft-main">
        <nav class="craft-steps" aria-label="${esc(t("psLabel"))}">
          <div class="cs-head"><span class="cs-of">${esc(fmt(t("navStepOf"), pi + 1, PARTS.length))}${part.steps.length > 1 ? `<span class="cs-screen"> · ${esc(fmt(t("navScreenOf"), part.steps.indexOf(w.step) + 1, part.steps.length))}</span>` : ""}<span class="cs-name"> · ${esc(t("ps_" + part.id))}</span></span>
            <button type="button" class="link-btn craft-reset" id="craft-reset">${esc(t("craftReset"))}</button></div>
          ${bar}${tabs}</nav>
        <div class="prose craft-guide" id="craft-guide"><h1>${esc(t("cs_" + w.step))}</h1></div>
        <details class="craft-why" id="craft-why" hidden${craftWhyOpen ? " open" : ""}><summary>${esc(t("craftWhy"))}</summary><div class="prose" id="craft-why-body"></div></details>
        <section class="craft-answer" id="craft-answer" aria-live="polite"></section>
        ${w.bottom || ""}
        ${w.note ? `<p class="craft-note">${esc(t("craftNote"))}</p>` : ""}
      </div></article>`;
  }
  // «Start again» asks once more before it forgets the answers; «Why this» remembers whether the reader keeps it open
  function bindWizard(resetTo) {
    const reset = document.getElementById("craft-reset");
    let armed = null;
    reset.onclick = () => {
      if (armed) { clearTimeout(armed); craftReset(resetTo); return; }
      reset.textContent = t("craftResetConfirm");
      armed = setTimeout(() => { armed = null; reset.textContent = t("craftReset"); }, 4000);
    };
    const why = document.getElementById("craft-why");
    why.addEventListener("toggle", () => { craftWhyOpen = why.open; });
  }
  // the step's text: the heading and the first paragraph stay on top, the rest waits behind «Why this»; on the last step
  // the answer comes first, so its first paragraph goes behind «Why this» too. Returns false if the reader moved on.
  async function wizardGuide(path, leadToWhy, still) {
    const md = await loadMd(path);
    const g = document.getElementById("craft-guide");
    if (!g || !still()) return false;
    const tmp = document.createElement("div");
    renderMarkdown(tmp, md);
    const h1 = tmp.querySelector("h1");
    const lead = h1 && h1.nextElementSibling && h1.nextElementSibling.tagName === "P" ? h1.nextElementSibling : null;
    g.innerHTML = "";
    if (h1) g.appendChild(h1);
    const body = document.getElementById("craft-why-body");
    if (lead && !leadToWhy) g.appendChild(lead);
    else if (lead) body.appendChild(lead);
    while (tmp.firstChild) body.appendChild(tmp.firstChild);
    document.getElementById("craft-why").hidden = !body.textContent.trim();
    return true;
  }
  // the profile in one line with «adjust» and «remember», and the bare-parent notice; on a last step it fills the strip
  function profileLine(box, adjustHref) {
    const note = parentNoteHtml();
    const line = `<p class="hint">${esc(t("cs_profile"))}: ${esc(S.sectors.filter((id) => D.sectorById[id]).map(secLabel).join(" · "))} · <a href="${adjustHref}">${esc(t("craftAdjust"))}</a>
      <label class="remember"><input type="checkbox" id="remember"${rememberedProfile() ? " checked" : ""}> ${esc(t("craftRemember"))}</label></p>${note}`;
    const strip = box.querySelector("#strip-profile");
    if (strip) { strip.innerHTML = line; strip.classList.add("craft-profile-line"); }
    else box.insertAdjacentHTML("afterbegin", `<div class="craft-card craft-profile-line">${line}</div>`);
    const rem = box.querySelector("#remember");
    rem.onchange = () => { if (rem.checked) saveProfile(); else store.set(PROFILE_KEY, ""); };
    if (rem.checked) saveProfile(); // the profile changed on an earlier step: keep the remembered one current
    if (note) bindSwap(box.querySelector(".craft-profile-line"), () => { QA.touched = false; render(); });
  }
  // No answers yet
  function craftPick() {
    // an industry code's narrower industry codes (Банки, Небанківські фінансові установи under «Фінансовий сектор») are
    // offered too: acts addressed only to them apply only when they are picked
    const subIndustry = (x) => x.group === "industry" && D.parents[x.id].length && D.parents[x.id].every((p) => D.sectorById[p] && D.sectorById[p].group === "industry");
    const items = D.sectors.filter((x) => x.selectable === "yes" && (!D.parents[x.id].length || subIndustry(x)));
    return `<div class="craft-card side-pick"><p>${esc(t("craftPickText"))}</p>
      <p><a class="btn btn-primary" href="#/craft?step=1">${esc(t("craftStart"))}</a></p>
      <p class="hint">${esc(t("sidePickOr"))}</p>
      <div class="pills">${items.map((x) => `<a class="pill" href="#/craft?step=${S.step}&s=${encodeURIComponent(x.id)}">${esc(L(x, "label"))}</a>`).join("")}</div></div>`;
  }
  const answerHead = (key) => `<h2 class="craft-answer-label">${esc(t(key))}</h2>`;

  // 1. The questions
  function craftAbout(box) {
    quizFromSectors();
    const opt = (q, [id]) => {
      const multi = QUIZ[q].multi;
      const on = multi ? QA[q].includes(id) : QA[q] === id;
      return `<label class="q-opt"><input type="${multi ? "checkbox" : "radio"}" name="${q}" value="${esc(id)}" ${on ? "checked" : ""}><span>${esc(quizLabel(q, id))}</span></label>`;
    };
    // the explanation of each question folds behind «?»: the options come first, the help is one click away
    const question = (q, i) => `<fieldset class="q" id="q-${i}"><legend><span class="q-num">${i}</span>${esc(t(q))}</legend>
      ${t(q + "Hint") !== q + "Hint" ? `<details class="q-help"><summary><span aria-hidden="true">?</span><span class="sr-only">${esc(t("qHelp"))}</span><span class="q-help-label">${esc(t("qHelp"))}</span></summary><p class="hint">${esc(t(q + "Hint"))}</p></details>` : ""}
      <div class="q-opts${QUIZ[q].opts.length > 6 ? " q-opts-wide" : ""}">${QUIZ[q].opts.map((o) => opt(q, o)).join("")}</div></fieldset>`;
    box.innerHTML = `${quizSkip()}<form id="quiz" class="quiz">${quizQs().map((q, i) => question(q, i + 1)).join("")}
      <div class="q-actions"><button type="submit" class="btn btn-primary btn-lg" id="q-go">${esc(t("craftToProfile"))}</button>
        <button type="button" class="btn btn-lg" id="q-soa">${esc(t("craftToSoa"))}</button>
        <span class="hint q-actions-hint">${esc(t("craftToSoaHint"))}</span></div></form>`;
    const form = box.querySelector("#quiz");
    form.addEventListener("submit", (e) => e.preventDefault()); // the buttons move on; the form itself goes nowhere
    form.addEventListener("change", (e) => {
      const q = e.target.name;
      if (!QUIZ[q]) return;
      QA.touched = true;
      if (QUIZ[q].multi) {
        const ex = QUIZ_EXCLUSIVE[q];
        if (e.target.checked && e.target.value === ex) form.querySelectorAll(`input[name="${q}"]`).forEach((x) => { if (x.value !== ex) x.checked = false; });
        else if (e.target.checked) { const x = form.querySelector(`input[name="${q}"][value="${ex}"]`); if (x) x.checked = false; }
        QA[q] = [...form.querySelectorAll(`input[name="${q}"]:checked`)].map((x) => x.value);
      } else QA[q] = e.target.value;
      presetQ2();
    });
    // answers to question 2 that question 1 presumes (data/sectors.csv, «implies»: a public body or the Defence Forces hold
    // information for official use) are ticked in advance and stay ticked, with a line that says why; a tick set this way
    // goes when the answer to question 1 that brought it goes
    const autoQ2 = new Set();
    const presetQ2 = () => {
      const q1 = QUIZ.q1.opts.filter(([id]) => QA.q1.includes(id)).flatMap(([, ids]) => ids);
      const exp = q1.length ? E.expandedSectors(q1) : new Set();
      const want = presumed().filter(([ifId]) => exp.has(ifId)).map(([, thenId]) => thenId);
      QUIZ.q2.opts.forEach(([id, ids]) => {
        const box2 = form.querySelector(`input[name="q2"][value="${id}"]`);
        if (!box2) return;
        if (ids.some((x) => want.includes(x))) { if (!box2.checked) { box2.checked = true; autoQ2.add(id); } }
        else if (autoQ2.has(id)) { box2.checked = false; autoQ2.delete(id); }
      });
      QA.q2 = [...form.querySelectorAll('input[name="q2"]:checked')].map((x) => x.value);
      const names = QUIZ.q2.opts.filter(([, ids]) => ids.some((x) => want.includes(x))).map(([id]) => quizLabel("q2", id));
      let note = form.querySelector("#q2-preset");
      if (!note) { form.querySelector("#q-2").insertAdjacentHTML("beforeend", '<p class="hint" id="q2-preset" aria-live="polite"></p>'); note = form.querySelector("#q2-preset"); }
      note.textContent = names.length ? fmt(t("q2Preset"), names.join("; ")) : "";
      note.hidden = !names.length;
    };
    if (QA.touched || S.sectors.length) presetQ2();
    // «show my profile» walks through the review steps; «straight to the SoA» skips them (they stay in the step rail)
    const go = (step) => {
      S.sectors = quizSectors();
      if (!S.sectors.length) S.sectors = ["general"];
      if (!CR.fwChosen) S.fw = recFw()[0];
      location.hash = craftHref(step);
    };
    box.querySelector("#q-go").addEventListener("click", () => go("profile"));
    box.querySelector("#q-soa").addEventListener("click", () => go("soa"));
  }

  // 2. The profile the answers give, grouped as in the register; adjustable here
  const profGroupsHtml = () => D.groups.map((g) => {
    const items = S.sectors.map((id) => D.sectorById[id]).filter((x) => x && x.group === g.id);
    if (!items.length) return "";
    return `<div class="prof-group"><p class="prof-group-label">${esc(L(g, "label"))}</p><ul>${items.map((x) => `<li><b>${esc(L(x, "label"))}</b>${L(x, "description") ? `<span>${esc(L(x, "description"))}</span>` : ""}</li>`).join("")}</ul></div>`;
  }).join("");
  function craftProfile(box) {
    const groups = profGroupsHtml();
    const acts = withS(MANDATORY, () => listedActs("core")).length;
    const exp = expandedSectors() || new Set();
    // CI operator and CII owner brought only by a category code from question 3 (cii-1-2, cii-3-4 have both as parents):
    // the generic «untick the code» advice would drop the category too, so they are explained by their own notice
    const byCat = S.sectors.some((id) => CATEGORY_CODES.includes(id)) ? ["ki", "kii"].filter((id) => exp.has(id) && !S.sectors.includes(id)) : [];
    // codes the profile holds without the reader ticking them: broader groups of the ticked ones, and presumptions
    const implied = [...exp].filter((id) => id !== "general" && !S.sectors.includes(id) && D.sectorById[id] && D.sectorById[id].selectable === "yes" && !byCat.includes(id));
    // CII owner is a status of its own (Law 2163-VIII Art. 1(1)(19)); a category code from question 3 brings it, «don't know» does not.
    // CI operator (Law 1882-IX Art. 1(1)(14)) is another: a category brings both, and the reader may hold only one of them
    const kiiNote = exp.has("ki") && !exp.has("kii")
      ? `<p class="craft-notice">${esc(t("craftKiiMissing"))} <button type="button" class="link-btn" id="add-kii">${esc(t("craftKiiAdd"))}</button></p>`
      : byCat.length === 2 ? `<p class="craft-notice">${esc(fmt(t("craftCatBoth"), secLabel("ki"), secLabel("kii"), t("appliesOnly")))}</p>`
      : byCat.includes("kii") ? `<p class="craft-notice">${esc(t("craftKiiByCategory"))}</p>` : "";
    const parentNote = parentNoteHtml(); // its swap buttons are bound by bindPanel(box, …) below
    // a non-bank FI that participates in NBU information systems also applies НБУ № 95 розд. III (п. 5 розд. I)
    const nbuIsNote = exp.has("finance") && !exp.has("nbu-is-participants") && !exp.has("banks") && D.sectorById["nbu-is-participants"]
      ? `<p class="craft-notice">${esc(t("craftNbuIsHint"))} <button type="button" class="link-btn" id="add-nbuis">${esc(fmt(t("craftAddCode"), secLabel("nbu-is-participants")))}</button></p>` : "";
    box.innerHTML = `<div class="craft-card">${answerHead("craftYourAnswer")}
      <div class="prof-groups">${groups || `<p>${esc(t("orgTypeGeneral"))}</p>`}</div>
      ${implied.length ? `<p class="hint">${esc(fmt(t("craftImplied"), implied.map(secLabel).join(", ")))}</p>` : ""}
      <p class="craft-figure">${esc(fmt(t("craftProfileActs"), acts))}</p>
      ${kiiNote}${noCategory() ? `<p class="craft-notice">${esc(t("craftNoCategory"))}</p>` : ""}${parentNote}${nbuIsNote}
      <details class="craft-adjust"><summary>${esc(t("craftAdjust"))}</summary>${sectorChips(false)}</details></div>`;
    bindPanel(box, () => { QA.touched = false; render(); });
    const addKii = box.querySelector("#add-kii");
    if (addKii) addKii.onclick = () => { S.sectors = [...S.sectors, "kii"]; QA.touched = false; render(); };
    const addNbuIs = box.querySelector("#add-nbuis");
    if (addNbuIs) addNbuIs.onclick = () => { S.sectors = [...S.sectors, "nbu-is-participants"]; QA.touched = false; render(); };
    const det = box.querySelector(".craft-adjust");
    if (craftAdjustOpen) det.open = true;
    det.addEventListener("toggle", () => { craftAdjustOpen = det.open; });
  }
  let craftAdjustOpen = false;

  // 3. Who issued the acts that apply: the bodies that set the rules for this reader
  function craftActors(box) {
    const acts = withS(MANDATORY, () => listedActs("core"));
    const byIssuer = new Map();
    acts.forEach((x) => {
      const who = issuerOf(x);
      if (!byIssuer.has(who)) byIssuer.set(who, []);
      byIssuer.get(who).push(x);
    });
    const rows = [...byIssuer].sort((a, b) => b[1].length - a[1].length).map(([who, xs]) => {
      const types = uniq(xs.map((x) => x.type));
      return `<li><span class="actor-name">${esc(who)}</span><span class="actor-count">${esc(fmt(t(xs.length === 1 ? "craftActs1" : "craftActs"), xs.length))}</span>
        <span class="actor-acts">${esc(xs.slice(0, 4).map((x) => shortRef(x, true)).join("; "))}${xs.length > 4 ? "…" : ""}</span>
        <a href="#/sources?scope=core&s=${sParam()}${types.length === 1 ? `&type=${esc(types[0])}` : ""}">${esc(t("craftSeeActs"))}</a></li>`;
    }).join("");
    // a CI operator also answers to the sectoral body for CI protection, whose acts are not in the register
    const sect = (expandedSectors() || new Set()).has("ki") ? `<p class="craft-notice">${esc(t("craftSectoralBody"))}</p>` : "";
    box.innerHTML = `<div class="craft-card">${answerHead("craftYourAnswer")}<ul class="actor-list">${rows}</ul>${sect}</div>`;
  }

  // 4. The recommended framework, with the reason, and the choice
  function craftFramework(box) {
    const [rec, why, args, note] = recFw();
    if (!CR.fwChosen) S.fw = rec;
    const count = lawCount;
    const leafs = (fw) => D.controls[fw].filter((c) => ["subcategory", "requirement", "control"].includes(c.level)).length;
    // ISO/IEC 27001: Annex A controls and clauses 4-10 counted apart, as step 6 counts them
    const fwCountText = (fw) => {
      const clauses = new Set(D.controls[fw].filter((c) => c.level === "requirement").map((c) => c.id));
      if (!clauses.size) return fmt(t("craftFwCount"), count(fw), leafs(fw));
      const got = withS(MANDATORY, () => Object.keys(driversFor(fw, expandedSectors(), true)));
      const inClauses = got.filter((id) => clauses.has(id)).length;
      return fmt(t("craftFwCountIso"), got.length - inClauses, leafs(fw) - clauses.size, inClauses, clauses.size);
    };
    box.innerHTML = `<div class="craft-card">${answerHead("craftYourAnswer")}
      <p class="craft-figure">${esc(fmt(t("craftFwRec"), fwLabel(fwRow(rec))))}</p><p>${esc(fmt(t(why), ...args))}</p>
      ${note ? `<p class="craft-notice">${esc(t(note))}</p>` : ""}
      <fieldset class="fw-choice"><legend>${esc(t("craftFwPick"))}</legend>
        ${D.orgFrameworks.map((f) => `<label class="fw-option${S.fw === f.id ? " on" : ""}"><input type="radio" name="craft-fw" value="${esc(f.id)}"${S.fw === f.id ? " checked" : ""}>
          <span><b>${esc(fwLabel(f))}</b>${f.id === rec ? ` <span class="badge cov-full">${esc(t("craftRecommended"))}</span>` : ""}
          <span class="hint block">${esc(fwCountText(f.id))}</span></span></label>`).join("")}</fieldset></div>`;
    box.querySelectorAll('input[name="craft-fw"]').forEach((r) => r.addEventListener("change", () => {
      S.fw = r.value; W.fw = r.value; CR.fwChosen = true; markDirty(); writeHash();
      box.querySelectorAll(".fw-option").forEach((l) => l.classList.toggle("on", l.querySelector("input").checked));
    }));
  }

  // 5. The acts: mandatory ones as chains (locked), recommended to accept, EU law to follow.
  // The reader's own requirements (contracts, the parent company) are added later in the downloaded file.
  function craftActs(box) {
    const rec = withS(WITH_REC, () => listedActs("core")).filter((x) => x.binding !== "mandatory" || confOf(x) === "potential");
    // EU acts that bind the reader directly (a link to the EU market) are among the mandatory ones; the rest are to follow
    const euDirectIds = new Set(withS(MANDATORY, () => listedActs("core")).filter((x) => x.scope === "reference").map((x) => x.id));
    const eu = withS(WITH_REC, () => listedActs("reference")).filter((x) => !euDirectIds.has(x.id));
    const euOwn = [...euDirectIds].map((id) => D.sourceById[id]).filter((x) => !hasReq(x.id));
    const euItem = (x) => `<li><a href="#/sources?scope=reference&act=${esc(x.id)}">${esc(sourceRef(x))}</a> <span class="badge badge-eu-direct">${esc(t("badgeEuDirect"))}</span>
      ${L(x, "act_condition") ? `<span class="aa-desc block">${esc(L(x, "act_condition"))}</span>` : ""}</li>`;
    const check = (set, x) => `<li><label class="craft-check"><input type="checkbox" data-set="${set}" value="${esc(x.id)}"${(set === "rec" ? CR.recActs : CR.euActs).has(x.id) ? " checked" : ""}>
      <span><a href="#/sources?act=${esc(x.id)}">${esc(sourceRef(x))}</a>${set === "rec" ? confBadge(x) : ""}${L(x, "description") ? `<span class="aa-desc block">${esc(L(x, "description"))}</span>` : ""}</span></label></li>`;
    box.innerHTML = `<h2 class="sr-only">${esc(t("craftYourAnswer"))}</h2><div class="craft-card"><h3 class="craft-sub">${esc(t("craftRequired"))}</h3><div id="craft-mandatory"></div></div>
      ${euOwn.length ? `<div class="craft-card"><h3 class="craft-sub">${esc(fmt(t("aaEuDirect"), euOwn.length))}</h3><p class="hint">${esc(t("aaEuDirectHint"))}</p><ul class="aa-list">${euOwn.map(euItem).join("")}</ul></div>` : ""}
      ${rec.length ? `<div class="craft-card"><h3 class="craft-sub">${esc(fmt(t("craftRecActs"), rec.length))}</h3><ul class="aa-list">${rec.map((x) => check("rec", x)).join("")}</ul></div>` : ""}
      ${eu.length ? `<div class="craft-card"><h3 class="craft-sub">${esc(fmt(t("aaEu"), eu.length))}</h3><ul class="aa-list">${eu.map((x) => check("eu", x)).join("")}</ul></div>` : ""}`;
    drawApplicable(box.querySelector("#craft-mandatory"), true);
    box.querySelectorAll("input[data-set]").forEach((c) => c.addEventListener("change", () => {
      const set = c.dataset.set === "rec" ? CR.recActs : CR.euActs;
      if (c.checked) set.add(c.value); else set.delete(c.value);
      markDirty();
    }));
  }

  // 6. The SoA (or the CSF target profile) for the organisation, and the NIST SP 800-53 target profile for its
  // information systems when the information processed calls for it. Two clearly labelled levels, one tab each.
  // Every control has a selector on the left: required ones (by law or by ISO/IEC 27001 clauses 4-10) are locked in;
  // controls from accepted recommended acts start selected; the rest start unselected.
  function craftRows() {
    if (!D.controls[S.fw]) S.fw = "iso27001-2022";
    const exp = expandedSectors();
    const required = withS(MANDATORY, () => driversFor(S.fw, exp, true));
    const all = withS(WITH_REC, () => driversFor(S.fw, exp, true));
    const leaf = D.controls[S.fw].filter((c) => ["subcategory", "requirement", "control"].includes(c.level));
    return leaf.map((c) => {
      const req = (required[c.id] || []).slice().sort((a, b) => a.provision_id.localeCompare(b.provision_id));
      const fromRec = (all[c.id] || []).filter((m) => !req.includes(m) && CR.recActs.has(D.provById[m.provision_id].source_id));
      // ISO/IEC 27001 clauses 4-10 are required by the standard itself, whatever the law says
      const kind = req.length ? "required" : fromRec.length ? "recommended" : c.level === "requirement" ? "standard" : "optional";
      return { c, ds: req.concat(fromRec), kind };
    });
  }
  const isLocked = (r) => r.kind === "required" || r.kind === "standard";
  const isPicked = (r) => isLocked(r) || (r.kind === "recommended" ? !CR.unpicked.has(r.c.id) : CR.picked.has(r.c.id));
  function setPicked(r, on) {
    markDirty();
    if (r.kind === "recommended") { if (on) CR.unpicked.delete(r.c.id); else CR.unpicked.add(r.c.id); }
    else if (r.kind === "optional") { if (on) CR.picked.add(r.c.id); else CR.picked.delete(r.c.id); }
  }
  const needsSystems = () => S.sectors.some((id) => ["public-sir", "public-restricted", "nato-info"].includes(id));
  // a CI profile without a criticality category holds the measures of both category groups of Order 75 (step 2, step 6, README)
  const CATEGORY_CODES = ["cii-1-2", "cii-3-4"];
  const noCategory = () => { const e = expandedSectors() || new Set(); return e.has("ki") && !CATEGORY_CODES.some((id) => e.has(id)); };
  const SYS_STATE = { drafts: true, sb: true, sp: true, sl: true, sprofile: "none" };
  let craftTab = "org";
  const SOA_FILTERS = ["all", "required", "recommended", "off", "risks"];
  let soaFilter = "all";
  // The controls the reader's risk register names (step 3 of the risks wizard), control → scenario ids. The scenarios name
  // ISO/IEC 27001 controls, so only an ISO SoA gets them; null until the scenarios have loaded.
  let soaRisk = null;
  // risk scenarios the reader chose for this profile (step «Your scenarios»): they go into the download as a sheet
  const rkChosen = () => !!scData && !!SC.reg && SC.reg.key === scRegKey() && SC.reg.ids.length > 0;
  function soaRiskMap() {
    if (!scData || S.fw !== "iso27001-2022" || !S.sectors.length) return null;
    const ids = scRegPicked(), m = new Map();
    scData.scenarios.filter((x) => ids.has(x.id)).forEach((x) => rkIso(x).forEach((c) => { if (!m.has(c)) m.set(c, []); m.get(c).push(x.id); }));
    return m;
  }
  const soaOpen = new Set(); // groups the reader opened, kept across redraws of step 6
  function craftSoa(box) {
    const rows = craftRows();
    soaRisk = soaRiskMap();
    if (!scData) loadScenarios().then(() => { if (scData && S.view === "craft" && CRAFT_STEPS[S.step - 1] === "soa") render(); }).catch(() => {});
    if (soaFilter === "risks" && !soaRisk) soaFilter = "all";
    const fw = fwRow(S.fw);
    const sys = needsSystems();
    if (sys) guessBaseline();
    const sysCount = sys ? withS({ ...SYS_STATE, q: "" }, () => systemRows(true).length) : 0;
    const base = profilesOf("baseline").find((p) => p.id === S.baseline);
    const ai = rows.flatMap((r) => r.ds).filter((m) => m.review_status === "ai_draft").length;
    // ISO/IEC 27001 clauses 4-10 are not Annex A controls: they get their own block and are not counted as SoA rows
    const clauses = rows.filter((r) => r.c.level === "requirement");
    const soaRows = rows.filter((r) => r.c.level !== "requirement");
    const picked = soaRows.filter(isPicked).length;
    const byLaw = rows.filter((r) => r.kind === "required").length;
    const otherFw = S.fw === "csf-2.0" ? "iso27001-2022" : "csf-2.0";
    const otherN = byLaw ? 0 : lawCount(otherFw);
    const level = (key, name, sub, count) => `<span class="level-tag">${esc(t(key))}</span><span class="level-name">${esc(name)}</span><span class="level-sub">${esc(sub)}</span>${count !== undefined ? `<span class="level-count">${esc(count)}</span>` : ""}`;
    const orgName = fwLabel(fw), orgDoc = t(S.fw === "csf-2.0" ? "levelProfile" : "levelSoa");
    const sysName = "NIST SP 800-53 Rev. 5", sysDoc = base ? L(base, "label") : t("levelSysDoc");
    if (!sys) craftTab = "org";
    box.innerHTML = `<div class="craft-card craft-strip"><div id="strip-profile"></div>
        ${sys ? `<p class="hint">${esc(t("levelLeadBoth"))}</p>` : ""}
        ${ai || rows.some((r) => r.ds.some((m) => groundsOf(m))) ? dataStatus(rows.flatMap((r) => r.ds)) : ""}
        ${scData && S.fw === "iso27001-2022" && !(soaRisk && soaRisk.size) ? `<p class="data-status">${esc(t("soaRiskNone"))} · <a href="${craftHref("scenarios")}">${esc(t("soaRiskPick"))}</a></p>` : ""}
        ${noCategory() ? `<p class="craft-notice">${esc(t("craftNoCategory"))}</p>` : ""}
        ${byLaw ? "" : `<p class="craft-notice">${esc(fmt(t("soaNoLaw"), fwLabel(fw)))}${otherN ? ` <button type="button" class="link-btn" id="soa-switch">${esc(fmt(t("soaSwitch"), fwLabel(fwRow(otherFw)), otherN))}</button>` : ""}</p>`}
        <p class="craft-links"><a href="${craftHref(4)}">${esc(t("craftChangeFw"))}</a><a href="#/checklist?doc=ir-plan&s=${sParam()}">${esc(t("ckFromSoa"))}</a><a href="#soa-xlsx" class="skip-dl" id="skip-dl">${esc(t("craftSkipDl"))}</a></p></div>
      ${sys ? `<div class="level-tabs" role="tablist" aria-label="${esc(t("cs_soa"))}">
          <button type="button" role="tab" id="tab-org" aria-controls="pane-org" aria-selected="${String(craftTab === "org")}" class="level-tab level-org">${level("levelOrg", orgName, orgDoc, fmt(t("levelPicked"), picked, soaRows.length))}</button>
          <button type="button" role="tab" id="tab-sys" aria-controls="pane-sys" aria-selected="${String(craftTab === "sys")}" class="level-tab level-sys">${level("levelSys", sysName, sysDoc, fmt(t("toolSysSum"), sysCount))}</button></div>` : ""}
      <section class="craft-card level-pane level-org" id="pane-org" role="${sys ? "tabpanel" : "region"}" aria-labelledby="${sys ? "tab-org" : "org-title"}"${craftTab === "org" ? "" : " hidden"}>
        ${sys ? "" : `<h3 class="level-title" id="org-title">${level("levelOrg", orgName, orgDoc, fmt(t("levelPicked"), picked, soaRows.length))}</h3>`}
        <div class="soa-legend"><span>${ICON_LOCK} ${esc(t("soaLocked"))}</span><span class="badge">${esc(t("soaRecommended"))}</span>
          <span class="soa-bulk"><button type="button" class="link-btn" id="pick-all">${esc(t("soaPickAll"))}</button><button type="button" class="link-btn" id="pick-none">${esc(t("soaPickNone"))}</button></span></div>
        <div class="soa-tools"><span class="soa-filter" role="group" aria-label="${esc(t("soaShow"))}"><span class="muted">${esc(t("soaShow"))}:</span>${SOA_FILTERS.filter((f) => f !== "risks" || (soaRisk && soaRisk.size)).map((f) =>
          `<button type="button" class="rv-pill" data-sf="${f}" aria-pressed="${soaFilter === f}">${esc(t("soaF_" + f))} <span class="soa-fn" data-fn="${f}"></span></button>`).join("")}</span>
          <span class="soa-fold"><button type="button" class="link-btn" id="soa-open">${esc(t("soaOpenAll"))}</button><button type="button" class="link-btn" id="soa-close">${esc(t("soaCloseAll"))}</button></span></div>
        ${soaRisk && soaRisk.size ? `<div class="soa-risk" id="soa-risk-line"></div>` : ""}
        ${clauses.length ? `<details class="soa-clauses"><summary>${esc(fmt(t("soaClauses"), clauses.length))}</summary><p class="hint">${esc(t("soaClausesHint"))}</p><div class="soa-list ctl-list" id="soa-clauses"></div></details>
        <h3 class="soa-annex">${esc(t("soaAnnex"))}</h3>` : ""}
        <div class="soa-list ctl-list" id="soa-list"></div>
        ${gapsHtml(withS(MANDATORY, () => gapRows()), fw)}</section>
      ${sys ? `<section class="craft-card level-pane level-sys" id="pane-sys" role="tabpanel" aria-labelledby="tab-sys"${craftTab === "sys" ? "" : " hidden"}>
        <p class="hint">${esc(t("craftSysHint"))}</p><div id="craft-sys"></div></section>` : ""}
      <div class="soa-bar" role="region" aria-label="${esc(t("craftDownload"))}">
        <div class="soa-after" id="soa-after" role="status" hidden><p>${esc(t("soaAfterText"))}</p><a class="btn btn-primary" href="${subHref()}">${esc(t("navSubscribe"))}</a></div>
        <span class="soa-bar-count"><span class="level-count" id="bar-count">${esc(craftTab === "sys" ? fmt(t("toolSysSum"), sysCount) : fmt(t("levelPicked"), picked, soaRows.length))}</span></span>
        <button type="button" class="btn btn-primary" id="soa-xlsx">${esc(t(rkChosen() ? "craftDownloadBoth" : S.fw === "csf-2.0" ? "craftDownloadCsf" : "craftDownload"))}</button><button type="button" class="btn" id="soa-csv" title="${esc(t("csvPartial"))}">CSV</button>
        ${rkChosen() ? `<button type="button" class="btn" id="soa-ca" title="${esc(t("caHintRisks"))}">${esc(t("caBtnShort"))}</button>` : `<a class="btn" href="data/ciso-assistant-libraries.zip" download title="${esc(t("caHint"))}">${esc(t("caBtnShort"))}</a>`}</div>`;
    const list = box.querySelector("#pane-org");
    // the controls fold into their groups (A.5…A.8, or the CSF functions) with what is picked in each; a filter shows
    // only what the law requires, what is recommended, or what the reader left out, with those groups open
    const byRisk = (r) => !!soaRisk && soaRisk.has(r.c.id);
    const inFilter = (r) => soaFilter === "all" || (soaFilter === "required" ? r.kind === "required"
      : soaFilter === "recommended" ? r.kind === "recommended" : soaFilter === "off" ? !isPicked(r) : soaFilter === "risks" ? byRisk(r) : true);
    // what the chosen risk scenarios ask of this SoA: the controls they name, how many are not picked, and one click to add
    // them (nothing is added unasked while the library of scenarios is small)
    const riskLine = () => {
      const el = box.querySelector("#soa-risk-line");
      if (!el) return;
      const xs = soaRows.filter(byRisk), off = xs.filter((r) => !isPicked(r));
      el.innerHTML = `<p>${esc(off.length ? fmt(t("soaRiskLine"), xs.length, off.length) : fmt(t("soaRiskLineAll"), xs.length))}</p>
        ${off.length ? `<button type="button" class="btn" id="soa-risk-add">${esc(fmt(t("soaRiskAdd"), off.length))}</button>` : ""}
        <button type="button" class="link-btn" id="soa-risk-show">${esc(t("soaRiskShow"))}</button>`;
      el.querySelector("#soa-risk-show").onclick = () => { soaFilter = "risks"; drawList(); box.querySelector("#soa-list").scrollIntoView({ block: "start" }); };
      const add = el.querySelector("#soa-risk-add");
      if (add) add.onclick = () => { off.forEach((r) => setPicked(r, true)); drawList(); sumOrg(); };
    };
    const groupSum = (xs) => fmt(t("soaGroupSum"), xs.filter(isPicked).length, xs.length, xs.filter((r) => r.kind === "required").length);
    const listHtml = (xs, fold) => {
      const groups = [];
      xs.filter(inFilter).forEach((r) => {
        const g = topGroup(r.c);
        const key = g ? g.id : "";
        if (!groups.length || groups[groups.length - 1].key !== key) groups.push({ key, g, rows: [] });
        groups[groups.length - 1].rows.push(r);
      });
      if (!fold) return groups.map(({ g, rows: rs }) => (g ? `<h4 class="ctl-group">${esc(g.id)} ${esc(L(g, "name"))}</h4>` : "") + rs.map(soaRow).join("")).join("");
      if (!groups.length) return `<p class="empty">${esc(t("soaFilterNone"))}</p>`;
      return groups.map(({ key, g, rows: rs }) => {
        const all = xs.filter((r) => (topGroup(r.c) || {}).id === key || (!key && !topGroup(r.c)));
        const open = soaFilter !== "all" || soaOpen.has(key);
        return `<details class="soa-group" data-g="${esc(key)}"${open ? " open" : ""}><summary class="ctl-group"><span>${g ? `${esc(g.id)} ${esc(L(g, "name"))}` : ""}</span>
          <span class="soa-group-sum" data-gs="${esc(key)}">${esc(groupSum(all))}</span></summary>${rs.map(soaRow).join("")}</details>`;
      }).join("");
    };
    const filterCounts = () => SOA_FILTERS.forEach((f) => {
      const n = f === "all" ? soaRows.length : soaRows.filter((r) => (f === "required" ? r.kind === "required" : f === "recommended" ? r.kind === "recommended" : f === "risks" ? byRisk(r) : !isPicked(r))).length;
      const el = box.querySelector(`[data-fn="${f}"]`);
      if (el) el.textContent = n;
    });
    const drawList = () => {
      box.querySelector("#soa-list").innerHTML = listHtml(soaRows, true);
      const cl = box.querySelector("#soa-clauses");
      if (cl) cl.innerHTML = listHtml(clauses, false);
      box.querySelectorAll("[data-sf]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sf === soaFilter)));
      filterCounts();
      riskLine();
    };
    box.querySelector("#soa-list").addEventListener("toggle", (e) => {
      const d = e.target;
      if (!d.matches || !d.matches("details.soa-group") || soaFilter !== "all") return;
      if (d.open) soaOpen.add(d.dataset.g); else soaOpen.delete(d.dataset.g);
    }, true);
    box.querySelectorAll("[data-sf]").forEach((b) => { b.onclick = () => { soaFilter = b.dataset.sf; drawList(); }; });
    const fold = (on) => { box.querySelectorAll("details.soa-group").forEach((d) => { d.open = on; }); if (soaFilter === "all") soaRows.forEach((r) => { const g = topGroup(r.c); if (on) soaOpen.add(g ? g.id : ""); else soaOpen.delete(g ? g.id : ""); }); };
    box.querySelector("#soa-open").onclick = () => fold(true);
    box.querySelector("#soa-close").onclick = () => fold(false);
    drawList();
    box.querySelector(".soa-bar").addEventListener("click", (e) => {
      if (!e.target.closest("#soa-xlsx, #soa-csv, #soa-ca, a[download]")) return;
      const after = box.querySelector("#soa-after");
      after.hidden = false;
    });
    const caRisk = box.querySelector("#soa-ca");
    if (caRisk) caRisk.onclick = () => rkCaZip(caRisk);
    const sw = box.querySelector("#soa-switch");
    if (sw) sw.onclick = () => { S.fw = otherFw; CR.fwChosen = true; markDirty(); render(); };
    const sumOrg = () => {
      box.querySelectorAll("[data-gs]").forEach((el) => { el.textContent = groupSum(soaRows.filter((r) => ((topGroup(r.c) || {}).id || "") === el.dataset.gs)); });
      filterCounts();
      riskLine();
      const n = fmt(t("levelPicked"), soaRows.filter(isPicked).length, soaRows.length);
      box.querySelectorAll(".level-org .level-count").forEach((x) => { x.textContent = n; });
      if (craftTab === "org") box.querySelector("#bar-count").textContent = n;
    };
    list.addEventListener("toggle", (e) => {
      const d = e.target;
      if (!d.matches || !d.matches("details.soa-detail") || !d.open || d.dataset.drawn) return;
      d.dataset.drawn = "1";
      const r = rows.find((x) => x.c.id === d.dataset.ctl);
      if (r) d.querySelector(".ctl-body").innerHTML = driversBody(r.c.id, r.ds);
    }, true);
    list.addEventListener("change", (e) => {
      const c = e.target.closest("input[data-pick]");
      if (!c) return;
      const r = rows.find((x) => x.c.id === c.dataset.pick);
      if (r) { setPicked(r, c.checked); c.closest(".soa-row").classList.toggle("soa-off", !c.checked); sumOrg(); }
    });
    const bulk = (on) => { rows.filter((r) => !isLocked(r)).forEach((r) => setPicked(r, on)); drawList(); sumOrg(); };
    box.querySelector("#pick-all").onclick = () => bulk(true);
    box.querySelector("#pick-none").onclick = () => bulk(false);
    if (sys) {
      const sysBox = box.querySelector("#craft-sys");
      const show = (tab) => {
        craftTab = tab;
        ["org", "sys"].forEach((k) => {
          box.querySelector(`#tab-${k}`).setAttribute("aria-selected", String(k === tab));
          box.querySelector(`#pane-${k}`).hidden = k !== tab;
        });
        if (tab === "sys" && !sysBox.innerHTML) drawSideSystem(sysBox);
        box.querySelector("#bar-count").textContent = tab === "sys" ? fmt(t("toolSysSum"), sysCount) : fmt(t("levelPicked"), soaRows.filter(isPicked).length, soaRows.length);
      };
      box.querySelector("#tab-org").onclick = () => show("org");
      box.querySelector("#tab-sys").onclick = () => show("sys");
      box.querySelector(".level-tabs").addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        const next = craftTab === "org" ? "sys" : "org";
        show(next); box.querySelector(`#tab-${next}`).focus();
      });
      if (craftTab === "sys") drawSideSystem(sysBox);
    }
    box.querySelector("#skip-dl").onclick = (e) => { e.preventDefault(); box.querySelector("#soa-xlsx").focus(); };
    box.querySelector("#soa-xlsx").onclick = () => exportCraft("xlsx");
    box.querySelector("#soa-csv").onclick = () => exportCraft("csv");
  }
  function soaRow(r) {
    const on = isPicked(r);
    const sel = isLocked(r)
      ? `<span class="soa-req" title="${esc(t(r.kind === "standard" ? "soaStandard" : "soaRequired"))}">${ICON_LOCK}<span class="sr-only">${esc(t(r.kind === "standard" ? "soaStandard" : "soaRequired"))}</span></span>`
      : `<input type="checkbox" data-pick="${esc(r.c.id)}"${on ? " checked" : ""} aria-label="${esc(fmt(t("soaPickLabel"), r.c.id))}">`;
    const acts = uniq(r.ds.map((m) => D.provById[m.provision_id].source_id));
    const note = r.kind === "standard" ? `<span class="ctl-acts soa-std">${esc(t("soaStandard"))}</span>`
      : actsInline(acts);
    const risk = soaRisk && soaRisk.get(r.c.id);
    const mark = (r.kind === "recommended" ? `<span class="badge">${esc(t("soaRecommended"))}</span>` : "")
      + (risk ? `<span class="badge rk-risk" title="${esc(fmt(t("soaRiskTitle"), risk.join(", ")))}">${esc(t("soaRiskBadge"))}</span>` : "")
      + uniq(r.ds.map(groundsOf).filter(Boolean)).map(groundsBadge).join("")
      // every act behind the control is of low confidence: the lock rests on them alone
      + (r.ds.length && acts.every((id) => confOf(D.sourceById[id])) ? confBadgeOf(acts.some((id) => confOf(D.sourceById[id]) === "low") ? "low" : "potential") : "");
    const head = `<span class="ctl-id">${esc(r.c.id)}</span><span class="ctl-name">${esc(controlName(S.fw, r.c))}</span>${note}<span class="soa-mark">${mark}</span>`;
    const main = r.ds.length
      ? `<details class="soa-detail" data-ctl="${esc(r.c.id)}"><summary class="ctl-head">${head}<span class="chev" aria-hidden="true"></span></summary><div class="ctl-body"></div></details>`
      : `<div class="ctl-head soa-flat">${head}<span></span></div>`;
    return `<div class="soa-row soa-${r.kind}${on ? "" : " soa-off"}"><div class="soa-sel">${sel}</div>${main}</div>`;
  }
  // The download. README first (what each sheet is, the columns, the symbols, the profile and the data version),
  // then the SoA or target profile, ISO clauses 4-10, the provisions no control covers, the acts, the bodies that set
  // the rules and, when needed, NIST SP 800-53. Blank columns are for the organisation's own work; its own controls
  // and requirements go in as new rows.
  // controls whose legal parameters name the incident report recipients and deadlines
  const INCIDENT_CTLS = ["RS.MA-01", "RS.CO-02", "RS.CO-03", "A.5.24", "A.5.25", "A.5.26"];
  // Every decision a download rests on or names: the decisions of the mapping rows it holds (drivers and «Без відповідника»
  // rows), the proposed ones of the system baseline, and every register id cited in the text of any cell (act conditions,
  // legal parameters, caveats) or in the statement of a decision already on the list. Tokens that are not register ids
  // (RS.CO-02, AC-2) are dropped by the lookup
  const DEC_TOKEN = /(?<![A-Za-z0-9-])[A-Z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)+/g;
  const citedDecs = (text) => (typeof text === "string" && text.match(DEC_TOKEN) || []).filter((id) => D.decById[id]);
  function fileDecisions(ds, sheets, sysBase) {
    const texts = [
      ...ds.flatMap((m) => { const p = D.provById[m.provision_id]; return [L(m, "parameter"), p.notes, L(D.sourceById[p.source_id], "act_condition")]; }),
      ...sheets.flatMap((sh) => sh.rows.flat()),
    ];
    const ids = new Set([...ds.flatMap(decisionsOf), ...texts.flatMap(citedDecs), ...(sysBase ? sysBaseDecIds(sysBase) : [])]);
    for (let todo = [...ids]; todo.length;) {
      todo = ["statement_uk", "statement_en"].flatMap((f) => todo.flatMap((id) => citedDecs(D.decById[id][f]))).filter((id) => !ids.has(id));
      todo.forEach((id) => ids.add(id));
    }
    return [...ids].sort();
  }
  function exportCraft(kind) {
    const rows = craftRows();
    const fwName = fwLabel(fwRow(S.fw));
    const yes = S.lang === "uk" ? "так" : "Y", no = S.lang === "uk" ? "ні" : "N";
    const reqBy = { required: t("xByLaw"), standard: "ISO/IEC 27001", recommended: t("xByRec"), optional: t("xByNone") };
    const why = { required: t("xWhyLaw"), standard: t("xWhyStandard"), recommended: t("xWhyRec"), optional: t("xWhyOwnDecision") };
    const drivers = (ds) => ds.map((m) => { const p = D.provById[m.provision_id]; return `${sourceRef(D.sourceById[p.source_id])}, ${L(p, "ref")} [${GLYPH[m.relationship]} ${covLabel(m.coverage)}${reviewMark(m)}${confText(D.sourceById[p.source_id]) ? `; ${confText(D.sourceById[p.source_id])}` : ""}]`; }).join("\n");
    const params = (ds) => ds.filter((m) => L(m, "parameter")).map((m) => `${L(m, "parameter")} (${sourceRef(D.sourceById[D.provById[m.provision_id].source_id])}, ${L(D.provById[m.provision_id], "ref")})`).join("\n");
    // As on the site under each driver: whom the provision is limited to, the decisions it rests on (proposed ones
    // marked) and the author's caveat, one line per driver that has any; then each act's condition for the whole act, once per act
    const decMark = (m) => decisionsOf(m).map((id) => id + (D.decById[id].status === "proposed" ? ` (${t("decProposed")})` : "")).join(", ");
    const scope = (ds) => ds.map((m) => {
      const p = D.provById[m.provision_id];
      const parts = [p.applies_to ? `${t("appliesOnly")}: ${appliesText(p.applies_to)}` : "", decMark(m) ? `${t("xDecRef")}: ${decMark(m)}` : "", p.notes ? `${t("driverCaveat")}: ${p.notes}` : ""].filter(Boolean);
      return parts.length ? `${sourceRef(D.sourceById[p.source_id])}, ${L(p, "ref")}: ${parts.join("; ")}` : "";
    }).filter(Boolean).join("\n");
    const conds = (ds) => uniq(ds.map((m) => D.provById[m.provision_id].source_id)).map((id) => D.sourceById[id])
      .filter((x) => L(x, "act_condition")).map((x) => `${sourceRef(x)}: ${L(x, "act_condition")}`).join("\n");
    const ctlRow = (r) => {
      const on = isPicked(r);
      const cov = r.ds.length ? (r.ds.some((m) => m.coverage === "full") ? t("fullNote") : t("partialNote")) : "";
      const pol = [...new Set(r.ds.flatMap((m) => policyNames(idsOfList(m.policies))))].join("\n");
      return [r.c.id, controlName(S.fw, r.c), reqBy[r.kind], drivers(r.ds), cov, params(r.ds), scope(r.ds), conds(r.ds), on ? yes : no, on ? why[r.kind] : "", "", "", pol, "", "", ""];
    };
    const ctlHeader = [t("xControlId"), t("xControl"), t("xReqBy"), t("xDrivers"), t("xCoverage"), t("xParam"), t("xDriverScope"), t("xConditions"),
      t("xApplicable"), t("xReason"), t("xOrgValue"), t("xPolicy"), t("xPolicySuggested"), t("xOwner"), t("xStatus"), t("xEvidence")];
    const ctlWidths = [10, 50, 16, 55, 12, 35, 50, 50, 12, 30, 30, 30, 40, 20, 20, 30];
    const soaRows = rows.filter((r) => r.c.level !== "requirement"), clauses = rows.filter((r) => r.c.level === "requirement");
    const soaName = S.fw === "csf-2.0" ? t("xSheetProfile") : "SoA";
    const fileBase = `${S.fw === "csf-2.0" ? "target-profile" : "soa"}_${stamp()}`;
    if (kind === "csv") { downloadCsv(`${fileBase}.csv`, ctlHeader, soaRows.map(ctlRow)); return; }
    const sheets = [];
    sheets.push({ name: soaName, header: ctlHeader, rows: soaRows.map(ctlRow), widths: ctlWidths, freeze: [1, 1] });
    if (clauses.length) sheets.push({ name: t("xSheetClauses"), header: ctlHeader, rows: clauses.map(ctlRow), widths: ctlWidths, freeze: [1, 1] });
    // provisions of the acts that bind you that no control of the framework covers
    const gaps = withS(MANDATORY, () => gapRows());
    sheets.push({ name: t("xSheetGaps"), header: [t("srcColRef"), t("xProvision"), t("xRequires"), t("colParam"), t("xDriverScope"), t("xConditions"), t("xPolicySuggested"), t("xPolicy"), t("xOwner"), t("xStatus"), t("xEvidence")],
      rows: gaps.map((m) => { const p = D.provById[m.provision_id]; return [sourceRef(D.sourceById[p.source_id]), L(p, "ref"), L(p, "summary"), L(m, "parameter"), scope([m]), conds([m]), policyText(m), "", "", "", ""]; }),
      widths: [36, 20, 60, 50, 50, 50, 40, 30, 20, 20, 30], freeze: [2, 1] });
    // the documents the rows point to («Куди внести»), each with its CIS template link and the controls that use it
    const docUse = new Map();
    const useDoc = (id, ref) => { if (!D.polById[id]) return; if (!docUse.has(id)) docUse.set(id, new Set()); docUse.get(id).add(ref); };
    soaRows.concat(clauses).forEach((r) => {
      r.ds.forEach((m) => idsOfList(m.policies).forEach((id) => useDoc(id, r.c.id)));
      if (S.fw === "csf-2.0") (D.cisBySub[r.c.id] || []).forEach((id) => useDoc(id, r.c.id));
    });
    gaps.forEach((m) => { const p = D.provById[m.provision_id]; idsOfList(m.policies).forEach((id) => useDoc(id, `${shortRef(D.sourceById[p.source_id], true)}, ${L(p, "ref")}`)); });
    const docRows = [...docUse].sort((x, y) => y[1].size - x[1].size).map(([id, refs]) => {
      const r = D.polById[id];
      return [L(r, "name"), r.origin === "cis-2024" ? t("xDocCis") : t("xDocUa"), r.url || (r.origin === "cis-2024" ? t("xNoTemplate") : ""), refs.size, [...refs].join("\n"), "", "", ""];
    });
    if (docRows.length) sheets.push({ name: t("xSheetDocs"), header: [t("xDocument"), t("xDocOrigin"), t("xTemplate"), t("xDocUses"), t("xDocUsedBy"), t("xPolicy"), t("xOwner"), t("xStatus")],
      rows: docRows, widths: [50, 30, 60, 10, 40, 30, 20, 20], freeze: [1, 1], links: [2] });
    // the acts, with room for an owner and the reader's own requirements
    const actRow = (x, st) => [st, sourceRef(x), sourceTitle(x), typeLabel(x.type), L(x, "description"), L(x, "act_condition"), D.mappedProvs[x.id] ? D.mappedProvs[x.id].size : 0, x.url || "", "", "", ""];
    const mandatory = withS(MANDATORY, () => listedActs("core"));
    const acts = mandatory.map((x) => actRow(x, t("xActRequired")))
      .concat(withS(WITH_REC, () => listedActs("core")).filter((x) => CR.recActs.has(x.id)).map((x) => actRow(x, t("xActAccepted"))))
      .concat(withS(WITH_REC, () => listedActs("reference")).filter((x) => CR.euActs.has(x.id) && !mandatory.some((m) => m.id === x.id)).map((x) => actRow(x, t("xActFollowed"))))
      .concat([1, 2, 3].map(() => [t("xActOwn"), "", "", "", "", "", "", "", "", "", ""]));
    sheets.push({ name: t("xSheetActs"), header: [t("xActWhy"), t("srcColRef"), t("xTitle"), t("xType"), t("xDescription"), t("actCondition"), t("xReqCount"), t("xUrl"), t("xOwner"), t("xReviewed"), t("xNotes")],
      rows: acts, widths: [22, 40, 60, 20, 60, 70, 12, 40, 20, 14, 30], freeze: [2, 1] });
    // the bodies whose acts bind you, with room for their role, contacts and reporting deadlines
    const byIssuer = new Map();
    mandatory.forEach((x) => { const who = issuerOf(x); if (!byIssuer.has(who)) byIssuer.set(who, []); byIssuer.get(who).push(x); });
    const ki = (expandedSectors() || new Set()).has("ki");
    // the bodies the reader reports incidents to (CSIRT, CERT-UA, НКЦК, СБУ) mostly issue none of its acts: point to the
    // legal parameters of the incident controls the law requires, where they and the deadlines are named
    const incCtls = rows.filter((r) => r.kind === "required" && INCIDENT_CTLS.includes(r.c.id) && r.ds.some((m) => L(m, "parameter"))).map((r) => r.c.id);
    sheets.push({ name: t("xSheetRegulators"), header: [t("xBody"), t("xActsCount"), t("xActsList"), t("xRoleYou"), t("xContact"), t("xChannel"), t("xDeadline"), t("xOwner")],
      rows: [...byIssuer].sort((a, b) => b[1].length - a[1].length).map(([who, xs]) => [who, xs.length, xs.map((x) => sourceRef(x)).join("\n"), "", "", "", "", ""])
        // a CI operator's sectoral body for CI protection: its requirements by category are not in the register
        .concat(ki ? [[t("xSectoralBody"), "", t("xSectoralBodyActs"), "", "", "", "", ""]] : [])
        .concat(incCtls.length ? [[t("xIncidentTo"), "", fmt(t("xIncidentToActs"), incCtls.join(", "), t("xParam"), soaName), "", "", "", "", ""]] : []),
      widths: [36, 10, 50, 30, 30, 24, 24, 20], freeze: [1, 1] });
    // NIST SP 800-53 for the reader's systems; built before «Рішення» so its cells are scanned too, placed after it
    let sysBase = null, sysSheet = null, sysNote = "";
    if (needsSystems()) {
      guessBaseline();
      sysBase = profilesOf("baseline").find((p) => p.id === S.baseline) || null;
      const sys = withS({ ...SYS_STATE, q: "" }, () => systemRows(true));
      sysNote = sysBase ? `${L(sysBase, "label")}. ${sysBaseText(sysBase)}` : "";
      sysSheet = { name: "NIST SP 800-53", header: [t("sysColId"), t("x53Name"), t("x53NameUk"), t("sysColBaseline"), t("sysColParams"), t("sysColPlan"), t("sysColLaw"), t("sys53Acts"), t("xApplicable"), t("xOrgValue"), t("xPolicy"), t("xStatus"), t("xEvidence")],
        rows: sys.map((c) => [c.id, c.name_en, c.name_uk_machine, c._base ? yes : "", c._base ? c[`${S.baseline}_params_uk`] || "" : "", c._plan.join(", "), c._law.join(", "), c._acts.map(sysActRef).join("; "), c._base ? yes : "", "", "", "", ""]),
        widths: [12, 40, 40, 12, 40, 30, 30, 40, 12, 24, 24, 16, 24], freeze: [1, 1] };
    }
    // the interpretations the file rests on, each once, so a lawyer can check them in one place
    const decIds = fileDecisions([...rows.flatMap((r) => r.ds), ...gaps], sheets.concat(sysSheet || []), sysBase);
    if (decIds.length) sheets.push({ name: t("xSheetDecisions"), header: [t("xDecId"), t("colGrounds"), t("xDecStatus"), t("xDecDate"), t("xDecText")],
      rows: decIds.map((id) => { const d = D.decById[id]; return [id, groundsLabel(d.kind), d.status === "proposed" ? t("decProposed") : d.status ? t("decDecided") : "", d.date, L(d, "statement")]; }),
      widths: [14, 20, 22, 12, 100], freeze: [1, 1] });
    if (sysSheet) sheets.push(sysSheet);
    if (rkChosen()) sheets.push(rkSheet(S.fw === "iso27001-2022" ? new Set(rows.filter(isPicked).map((r) => r.c.id)) : null));
    // README: the profile, the data version, the sheets, the columns and the symbols
    const ai = rows.flatMap((r) => r.ds).filter((m) => m.review_status === "ai_draft").length;
    const prof = S.sectors.map((id) => L(D.sectorById[id], "label")).filter(Boolean).join("; ");
    const readme = [
      [t("xRmTitle"), ""],
      [t("xRmProfile"), prof || t("orgTypeGeneral")],
      [t("xRmFramework"), fwName],
      [t("xRmData"), D.meta ? fmt(t("dataVersion"), D.meta.version, D.meta.date) : ""],
      [t("xRmMade"), new Date().toISOString().slice(0, 10)],
      [t("xRmLink"), location.href],
      [t("xRmAi"), ai ? t("aiFileNote") : ""],
      [t("colGrounds"), rows.flatMap((r) => r.ds).some((m) => groundsOf(m)) ? t("groundsFileNote") : ""],
      ["", ""],
      [t("xRmSheets"), ""],
      ...sheets.map((sh) => [sh.name, t(sh.name === soaName ? (S.fw === "csf-2.0" ? "xRmSheetProfile" : "xRmSheetSoa") : sh.name === "NIST SP 800-53" ? "xRmSheet53" : ({ [t("xSheetClauses")]: "xRmSheetClauses", [t("xSheetGaps")]: "xRmSheetGaps", [t("xSheetDocs")]: "xRmSheetDocs", [t("xSheetActs")]: "xRmSheetActs", [t("xSheetRegulators")]: "xRmSheetRegulators", [t("xSheetDecisions")]: "xRmSheetDecisions", [t("xSheetRisks")]: "xRmSheetRisks" }[sh.name])) + (sh.name === "NIST SP 800-53" && sysNote ? ` (${sysNote})` : "")]),
      ["", ""],
      [t("xRmColumns"), ""],
      [t("xReqBy"), t("xRmReqBy")],
      [t("xApplicable"), t("xRmApplicable")],
      [t("xCoverage"), t("xRmCoverage")],
      [t("xParam"), t("xRmParam")],
      [t("xDriverScope"), t("xRmDriverScope")],
      [t("xConditions"), t("xRmConditions")],
      [`${t("xSheetActs")}: ${t("actCondition")}`, t("xRmActCondition")],
      [`${t("xSheetActs")}: ${t("xReqCount")}`, t("xRmReqCount")],
      // the NIST SP 800-53 sheet: the acts that reach a system control through NIST CSF are organisation-level acts
      ...(needsSystems() ? [[`NIST SP 800-53: ${t("sys53Acts")}`, t("sysActsOrgNote")]] : []),
      // a CI profile without a category holds the measures of both category groups of Order 75
      ...(noCategory() ? [[t("appliesOnly"), t("xRmNoCategory")]] : []),
      [`${t("xOwner")}, ${t("xStatus")}, ${t("xEvidence")}`, t("xRmBlank")],
      ["", ""],
      [t("xRmSymbols"), ""],
      ...["equal", "subset_of", "superset_of", "intersects_with"].map((r) => [GLYPH[r], relWords(r)]),
    ];
    sheets.unshift({ name: "README", header: [t("xRmItem"), t("xRmWhat")], rows: readme, widths: [34, 110], freeze: [0, 1], noFilter: true });
    downloadWorkbook(`${fileBase}.xlsx`, sheets, { noAbout: true });
    CR.dirty = false; // the choices are in the file now
  }

  // ------------------------------------------------------------------ guide
  const chapterTitle = (id) => t("ch_" + id);
  // Links to every chapter (grouped by stage) and article: the header menu and the guide's side panel.
  // current: the open chapter or article id, whose headings the side panel lists under it.
  function guideLinks(withCurrent, heads) {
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
  async function renderGuide() {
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
  // ------------------------------------------------------------------ the NIST SP 800-53 target profile (craft step 6)
  let sysBaseGuessed = false;
  // The baseline profile that the kind of information in the answers points to
  function guessBaseline() {
    if (sysBaseGuessed) return;
    sysBaseGuessed = true;
    if (S.sectors.includes("nato-info")) S.baseline = "nato";
    else if (S.sectors.includes("public-restricted")) S.baseline = "dsk";
    else if (S.sectors.includes("public-sir")) S.baseline = "open";
  }
  const searchField = () => `<label class="search ctl-search"><svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 13l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      <input id="q" type="search" value="${esc(S.q)}" placeholder="${esc(t("ctlSearchPh"))}" aria-label="${esc(t("search"))}" autocomplete="off"></label>`;
  function bindSearch(body, redraw) {
    const q = body.querySelector("#q");
    let timer;
    q.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => { S.q = q.value; redraw(); }, 200); });
  }
  // The 20 control families of NIST SP 800-53 Rev. 5: headings in the list, so the reader can find their way
  const FAMILIES_53 = {
    AC: ["Access Control", "Керування доступом"], AT: ["Awareness and Training", "Обізнаність і навчання"], AU: ["Audit and Accountability", "Аудит і підзвітність"],
    CA: ["Assessment, Authorization, and Monitoring", "Оцінювання, авторизація і моніторинг"], CM: ["Configuration Management", "Керування конфігурацією"],
    CP: ["Contingency Planning", "Планування на випадок надзвичайних ситуацій"], IA: ["Identification and Authentication", "Ідентифікація та автентифікація"],
    IR: ["Incident Response", "Реагування на інциденти"], MA: ["Maintenance", "Технічне обслуговування"], MP: ["Media Protection", "Захист носіїв"],
    PE: ["Physical and Environmental Protection", "Фізичний захист і захист середовища"], PL: ["Planning", "Планування"], PM: ["Program Management", "Керування програмою"],
    PS: ["Personnel Security", "Безпека персоналу"], PT: ["PII Processing and Transparency", "Обробка персональних даних і прозорість"], RA: ["Risk Assessment", "Оцінювання ризиків"],
    SA: ["System and Services Acquisition", "Придбання систем і послуг"], SC: ["System and Communications Protection", "Захист систем і комунікацій"],
    SI: ["System and Information Integrity", "Цілісність систем та інформації"], SR: ["Supply Chain Risk Management", "Керування ризиками ланцюга постачання"],
  };
  // What a baseline profile covers and whether its act binds this profile (else it is the state owner's condition or a choice)
  // The sentence rests on the applicability rows of the profile's act; the proposed decisions on them are named
  const sysBaseDecIds = (prof) => uniq((D.applBySource[prof.source_id] || []).flatMap(idsOf))
    .filter((id) => D.decById[id] && D.decById[id].status === "proposed").sort();
  function sysBaseText(prof) {
    const binds = withS(MANDATORY, () => listedActs("core")).some((x) => x.id === prof.source_id);
    const decs = sysBaseDecIds(prof);
    return fmt(t(binds ? "sysBaseScope" : "sysBaseNotBinding"), L(prof, "applies"), shortRef(D.sourceById[prof.source_id]))
      + (decs.length ? " " + fmt(t("sysBaseDecs"), decs.join(", ")) : "");
  }
  // an act on the craft system level: a recommended one is there only because the reader accepted it at step 5
  const sysActRef = (id) => sourceRef(D.sourceById[id]) + (D.sourceById[id].binding !== "mandatory" ? ` (${t("xActAccepted")})` : "");
  // NIST SP 800-53 controls for the reader's systems, with where each one comes from
  function drawSideSystem(body) {
    guessBaseline();
    const bases = profilesOf("baseline");
    if (!bases.some((p) => p.id === S.baseline)) S.baseline = "none";
    const s = encodeURIComponent(S.sectors.join(",")).replace(/%2C/g, ",");
    body.innerHTML = `<div class="ctl-tools">
        <label class="ctl-fw"><span class="sr-only">${esc(t("sysBaseline"))}</span><select id="base-select">
          <option value="none"${S.baseline === "none" ? " selected" : ""}>${esc(t("sysBaseline"))}: ${esc(t("sysNone0"))}</option>
          ${bases.map((p) => `<option value="${esc(p.id)}"${S.baseline === p.id ? " selected" : ""}>${esc(L(p, "label"))}</option>`).join("")}</select></label>
        ${searchField()}</div>
      <div id="sys-list"></div>
      <p class="aa-links"><a href="#/controls?fw=${SYSTEM_FW}&b=${esc(S.baseline)}&s=${s}" id="sys-full">${esc(t("sideFull"))}</a></p>`;
    const list = body.querySelector("#sys-list");
    const draw = () => {
      const rows = withS(SYS_STATE, () => systemRows(true));
      const n = (f) => rows.filter(f).length;
      const tag = (label) => `<span class="badge">${esc(label)}</span>`;
      const prof = bases.find((p) => p.id === S.baseline);
      list.innerHTML = `<p class="ctl-summary">${esc(fmt(t("toolSysSum"), rows.length))}. ${esc(fmt(t("kpiSysSub"), n((c) => c._base || c._sector), n((c) => c._plan.length), n((c) => c._law.length)))}</p>
        ${prof ? `<p class="hint">${esc(sysBaseText(prof))}</p>` : ""}
        ${rows.some((c) => c._acts.length) ? `<p class="hint">${esc(t("sysActsOrgNote"))}</p>` : ""}
        <ul class="sys-list">${rows.map((c, i) => `${i === 0 || rows[i - 1].family !== c.family ? `<li class="sys-family"><span class="ctl-id">${esc(c.family)}</span><span>${esc((FAMILIES_53[c.family] || [])[S.lang === "uk" ? 1 : 0] || "")}</span></li>` : ""}<li><span class="ctl-id">${esc(c.id)}</span>
          <span class="sys-name">${esc(S.lang === "uk" && c.name_uk_machine ? c.name_uk_machine : c.name_en)}</span>
          <span class="sys-tags">${c._base || c._sector ? tag(t("sysColBaseline")) : ""}${c._plan.length ? tag(t("sysColPlan")) : ""}${c._law.length ? tag(c._acts.length ? `${t("sys53Acts")}: ${c._acts.map(sysActRef).join(" · ")}` : t("sysColLaw")) : ""}${c._ai ? ` <span class="badge rv-ai_draft">${esc(t("aiDraft"))}</span>` : ""}</span></li>`).join("")}</ul>`;
    };
    body.querySelector("#base-select").addEventListener("change", (e) => {
      S.baseline = e.target.value;
      body.querySelector("#sys-full").href = `#/controls?fw=${SYSTEM_FW}&b=${encodeURIComponent(S.baseline)}&s=${s}`;
      draw();
    });
    bindSearch(body, draw);
    draw();
  }

  // ------------------------------------------------------------------ craft step 5: the reader's mandatory acts as chains
  // An act has direct requirements when its provisions are mapped to controls or it is a baseline security profile.
  // Chains keep only such acts: each sits under the nearest act above it that has them too, so a law that only
  // empowers a regulator is skipped but the link through it is kept. Acts that only amend another act are shown on
  // it ("amended by"). "Show full chains" puts every applicable act back.
  let actsFull = false;
  const hasReq = (id) => !!(D.mappedProvs[id] && D.mappedProvs[id].size) || D.profileSources.has(id);
  // The register's default view for the reader's profile: in force, with requirements, records hidden
  function listedActs(scope) {
    const keys = ["scope", "repealed", "pending", "context", "records"];
    const saved = Object.fromEntries(keys.map((k) => [k, S[k]]));
    Object.assign(S, { scope, repealed: false, pending: false, context: false, records: false });
    try { const exp = expandedSectors(); return D.sources.filter((s) => sourceVisible(s, exp, true)); } finally { Object.assign(S, saved); }
  }
  function drawApplicable(box, compact) {
    // EU acts that bind the reader directly join the chains once their provisions are mapped; until then step 5 lists them apart
    const acts = withS(MANDATORY, () => listedActs("core")).filter((x) => x.scope === "core" || hasReq(x.id));
    const set = new Set(acts.map((x) => x.id));
    const rank = (id) => { const x = D.sourceById[id]; return [D.typeOrder.indexOf(x.type), x.adopted || "9999"]; };
    const byRank = (a, b) => { const ra = rank(a), rb = rank(b); return ra[0] - rb[0] || ra[1].localeCompare(rb[1]); };
    const amender = (id) => !hasReq(id) && (D.relsOut[id] || []).some((r) => r.relation === "amends" && set.has(r.related_id));
    const keep = new Set(acts.map((x) => x.id).filter((id) => !amender(id) && (actsFull || hasReq(id))));
    const ups = (id) => (D.relsOut[id] || []).filter((r) => HIER_REL.has(r.relation)).map((r) => r.related_id);
    const shownParent = (id) => {
      const seen = new Set([id]);
      let level = ups(id);
      while (level.length) {
        const hit = level.filter((p) => keep.has(p) && p !== id).sort(byRank)[0];
        if (hit) return hit;
        const next = [];
        level.forEach((p) => { if (!seen.has(p)) { seen.add(p); next.push(...ups(p)); } });
        level = next;
      }
      return null;
    };
    const kids = {}, parent = {};
    [...keep].forEach((id) => { const p = shownParent(id); if (p) { parent[id] = p; (kids[p] = kids[p] || []).push(id); } });
    const roots = [...keep].filter((id) => !parent[id]).sort(byRank);
    const chained = roots.filter((id) => kids[id]);
    const alone = roots.filter((id) => !kids[id]);
    const others = acts.map((x) => x.id).filter((id) => !keep.has(id) && !amender(id)).sort(byRank);
    // amending acts are counted in the total but shown only as «amended by» under the act they amend
    const amenders = acts.filter((x) => amender(x.id)).length;
    const node = (id) => {
      const x = D.sourceById[id];
      const am = amendedBy(id);
      const desc = L(x, "description");
      return `<span class="aa-node${hasReq(id) ? "" : " aa-pale"}"><a href="#/sources?act=${esc(id)}">${esc(sourceRef(x))}</a> ${chainWeight(x)}${confBadge(x)}
        ${desc ? `<span class="aa-desc"${isFallback(x, "description") ? ' lang="uk"' : ""}>${esc(desc)}</span>` : ""}
        ${L(x, "act_condition") ? `<details class="aa-cond"><summary>${esc(t("actCondition"))}</summary><span${isFallback(x, "act_condition") ? ' lang="uk"' : ""}>${esc(L(x, "act_condition"))}</span></details>` : ""}
        ${am.length ? `<span class="act-amended">${esc(t("relIn_amends"))} ${esc(am.map((a) => shortRef(a, true)).join("; "))}</span>` : ""}</span>`;
    };
    let inChains = 0;
    const walk = (id, depth, seen) => {
      inChains++;
      const ch = (kids[id] || []).filter((k) => !seen.has(k)).sort(byRank);
      ch.forEach((k) => seen.add(k));
      return `<li>${node(id)}${ch.length && depth < 8 ? `<ul>${ch.map((k) => walk(k, depth + 1, seen)).join("")}</ul>` : ""}</li>`;
    };
    const chainsHtml = chained.map((id) => `<ul class="tree aa-chain">${walk(id, 0, new Set([id]))}</ul>`).join("");
    // on the wizard's step the acts come first as one flat list; how they hang together folds away
    const flat = [...keep].sort(byRank);
    if (compact) {
      box.innerHTML = `<section class="aa" id="aa">
        <p class="aa-summary">${esc(fmt(t("aaSummaryFlat2"), flat.length) + (amenders ? " " + fmt(t("aaAmenders"), amenders) : ""))}</p>
        <ul class="aa-list aa-compact">${flat.map((id) => `<li>${node(id)}</li>`).join("")}</ul>
        ${chained.length ? `<details class="aa-more"><summary>${esc(fmt(t("aaChainsFold"), chained.length))}</summary><p class="hint">${esc(t("aaChainsHint"))}</p><div class="chains aa-chains">${chainsHtml}</div></details>` : ""}
        ${others.length ? `<details class="aa-more"><summary>${esc(fmt(t("aaOther"), others.length))}</summary><p class="hint">${esc(t("aaOtherHint"))}</p><ul class="aa-list">${others.map((id) => `<li>${node(id)}</li>`).join("")}</ul></details>` : ""}
        <p class="aa-links"><a href="#/sources?scope=core&s=${sParam()}">${esc(t("aaOpenActs"))}</a></p></section>`;
      return;
    }
    box.innerHTML = `<section class="aa" id="aa">
      <div class="aa-head"><p class="aa-summary">${esc((chained.length ? fmt(t("aaSummary"), acts.length, inChains, alone.length) : fmt(t("aaSummaryFlat"), acts.length, alone.length)) + (amenders ? " " + fmt(t("aaAmenders"), amenders) : ""))}</p>
        <button type="button" class="btn btn-line" id="aa-full" aria-pressed="${String(actsFull)}">${esc(t(actsFull ? "chainsHide" : "chainsShow"))}</button></div>
      ${chained.length ? `<h4>${esc(t("aaChains"))}</h4><p class="hint">${esc(t(actsFull ? "aaChainsHintFull" : "aaChainsHint"))}</p><div class="chains aa-chains">${chainsHtml}</div>` : ""}
      ${alone.length ? `<h4>${esc(t(chained.length ? "aaAlone" : "aaDirect"))}</h4><ul class="aa-list">${alone.map((id) => `<li>${node(id)}</li>`).join("")}</ul>` : ""}
      ${others.length ? `<details class="aa-more"><summary>${esc(fmt(t("aaOther"), others.length))}</summary><p class="hint">${esc(t("aaOtherHint"))}</p><ul class="aa-list">${others.map((id) => `<li>${node(id)}</li>`).join("")}</ul></details>` : ""}
      <p class="aa-links"><a href="#/sources?scope=core&s=${sParam()}">${esc(t("aaOpenActs"))}</a></p>
    </section>`;
    const btn = document.getElementById("aa-full");
    if (btn) btn.onclick = () => {
      actsFull = !actsFull;
      drawApplicable(box);
      const again = document.getElementById("aa-full");
      if (again) again.focus();
    };
  }

  async function renderMethod() {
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
  const methodAnchor = (k) => (METHOD_ANCHORS[S.lang] || METHOD_ANCHORS.uk)[k];
  function relLegend() {
    return `<dl class="legend" aria-label="${esc(t("dataLegend"))}">${Object.keys(GLYPH).map((r) => `<div>${glyph(r)}<dt>${esc(r)}</dt><dd>${esc(relWords(r))}</dd></div>`).join("")}</dl>`;
  }

  // ------------------------------------------------------------------ controls
  // One view for both levels: the ISMS frameworks (organisation) and SP 800-53 (information system).
  function fwPicker() {
    const radio = (f) => `<label class="radio"><input type="radio" name="fw" value="${esc(f.id)}" ${S.fw === f.id ? "checked" : ""}><span>${esc(fwLabel(f))}</span></label>`;
    const group = (tier, label) => `<p class="fw-group">${esc(label)}</p>${D.frameworks.filter((f) => f.tier === tier).map(radio).join("")}`;
    return `<fieldset><legend>${esc(t("framework"))}</legend>${group("organisation", t("fwGroupIsms"))}${group("system", t("fwGroupSystem"))}</fieldset>`;
  }
  // The controls page: the reader's profile on top, then the toolbar, then one row per control that opens in place.
  const OPEN = new Set(); // rows the reader has opened: "c:<control id>" or "a:<act id>"; kept while the page is used
  let drawerOpen = false; // the profile's filters, shown under the profile bar
  const ctlExp = () => (S.all ? null : expandedSectors());
  const uniq = (xs) => [...new Set(xs)];
  // applies_to in words: "Банки; Державний сектор і не Банки"
  const appliesText = (a) => a.split(";").filter(Boolean).map((term) => term.split("+").map((x) => {
    const neg = x.startsWith("!"), id = neg ? x.slice(1) : x;
    return (neg ? t("notWord") + " " : "") + (L(D.sectorById[id], "label") || id);
  }).join(" " + t("andWord") + " ")).join("; ");
  // the addressee under a provision's text: «Стосується лише» in words, when the provision is narrower than its act
  // (roles in the response system, #100, among them); a provision without it binds every addressee of the act
  const addrLine = (p, cls = "prov-addr") => (p && p.applies_to ? `<p class="${cls}"><b>${esc(t("appliesOnly"))}:</b> ${esc(appliesText(p.applies_to))}</p>` : "");
  // A list names an act by kind and number («НБУ 95/2017», «Закон 2297-VI»); the full name and date are in the
  // tooltip and on the act's own card. Kinds without a number (standards, EU acts, agreements) keep their short name.
  const SHORT_KIND = { law: "kLaw", presidential_decree: "kDecree", cmu_resolution: "kCmu", cmu_order: "kCmu", nbu_resolution: "kNbu",
    ssscip_order: "kSsscip", sbu_order: "kSbu", moj_order: "kMoj", ombudsman_order: "kOmbudsman", nccc_decision: "kNccc", ua_bill: "kBill" };
  const YEAR_KINDS = new Set(["cmu_resolution", "cmu_order", "nbu_resolution", "ssscip_order", "sbu_order", "nccc_decision"]);
  function shortRef(src) {
    if (!src) return "";
    const k = SHORT_KIND[src.type];
    if (k && src.number) {
      const yr = YEAR_KINDS.has(src.type) && src.adopted && !/\/\d{4}$/.test(src.number) ? `/${src.adopted.slice(0, 4)}` : "";
      return `${t(k)} ${src.number}${yr}`;
    }
    const ref = rawRef(src);
    const acr = ref.match(/^([A-Z][A-Za-z0-9 .-]{1,24}) \(/); // «DORA (Regulation (EU) 2022/2554)» → «DORA»
    return acr ? acr[1] : niceRef(ref);
  }
  const actsInline = (ids) => `<span class="ctl-acts" title="${esc(ids.map((id) => sourceRef(D.sourceById[id])).join("\n"))}">${esc(ids.map((id) => shortRef(D.sourceById[id])).join(" · "))}</span>`;
  // One quiet line instead of the warnings: how much a person has checked, how much rests on an interpretation
  function dataStatus(ms) {
    const checked = ms.filter((m) => m.review_status === "reviewed").length;
    const interp = ms.filter((m) => groundsOf(m)).length;
    return `<p class="data-status">${esc(fmt(t("dsLine"), checked, ms.length))}${interp ? ` · ${esc(fmt(t("dsInterp"), interp))}` : ""} · <a href="#/about#${esc(t("dsAnchor"))}">${esc(t("dsWhat"))}</a></p>`;
  }

  function renderControls() {
    if (S.fw === SYSTEM_FW) return renderSystem();
    if (!D.controls[S.fw]) S.fw = "iso27001-2022";
    app.innerHTML = `<div class="ctl-page">${profileBar(true)}
      <div id="ctl-head"></div>${ctlToolbar()}
      <section class="ctl-results" id="ctl-list" aria-live="polite"></section></div>`;
    bindProfile(app);
    const fwSel = app.querySelector("#fw-select");
    fwSel.addEventListener("change", () => { S.fw = fwSel.value; render(); });
    app.querySelectorAll("[data-scope-set]").forEach((b) => b.addEventListener("click", () => { S.all = b.dataset.scopeSet === "all"; render(); }));
    app.querySelectorAll("[data-by]").forEach((b) => b.addEventListener("click", () => { S.by = b.dataset.by; render(); }));
    drawControls();
  }

  // The reader's profile: the chosen organisation types as chips, with every filter behind "Edit"
  function profileBar(withOptions) {
    const chips = S.sectors.filter((id) => D.sectorById[id]).map((id) => {
      const label = L(D.sectorById[id], "label");
      return `<span class="pchip">${esc(label)}<button type="button" class="pchip-x" data-drop="${esc(id)}" aria-label="${esc(fmt(t("profileRemove"), label))}" title="${esc(fmt(t("profileRemove"), label))}">×</button></span>`;
    }).join("");
    const opts = withOptions ? `<fieldset><legend>${esc(t("options"))}</legend>${toggle("only", t("optOnlyMapped"))}${toggle("rec", t("optRecommended"))}${toggle("drafts", t("optDrafts"))}</fieldset>` : "";
    return `<div class="profile-bar"><div class="profile-row">
        ${chips || `<span class="muted">${esc(t("noOrgType"))}</span>`}
        <button type="button" class="link-btn" id="p-edit" aria-expanded="false" aria-controls="p-drawer">${esc(t("profileEdit"))}</button>
        <span class="profile-gap"></span>
        <button type="button" class="btn btn-line" id="p-copy">${esc(t("copyLink"))}</button></div>
      ${parentNoteHtml()}
      <div class="profile-drawer" id="p-drawer" hidden>${sectorChips(false)}${opts}</div></div>`;
  }
  function bindProfile(root) {
    const edit = root.querySelector("#p-edit"), drawer = root.querySelector("#p-drawer");
    const show = (on) => { drawerOpen = on; drawer.hidden = !on; edit.setAttribute("aria-expanded", String(on)); };
    show(drawerOpen);
    edit.addEventListener("click", () => show(!drawerOpen));
    root.querySelectorAll("[data-drop]").forEach((b) => b.addEventListener("click", () => { S.sectors = S.sectors.filter((x) => x !== b.dataset.drop); render(); }));
    const copy = root.querySelector("#p-copy");
    copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(location.href); copy.textContent = t("copied"); } catch (e) { window.prompt(t("copyLink"), location.href); }
      setTimeout(() => { copy.textContent = t("copyLink"); }, 1800);
    });
    bindPanel(root, (soft) => (soft ? (writeHash(), drawControls()) : render()));
  }

  function ctlToolbar() {
    const opt = (f) => `<option value="${esc(f.id)}"${S.fw === f.id ? " selected" : ""}>${esc(fwLabel(f))}</option>`;
    const seg = (attr, label, items, cur) => `<div class="seg" role="group" aria-label="${esc(label)}">${items.map(([v, l]) => `<button type="button" data-${attr}="${esc(v)}" aria-pressed="${String(cur === v)}">${esc(l)}</button>`).join("")}</div>`;
    return `<div class="ctl-tools">
      <label class="ctl-fw"><span class="sr-only">${esc(t("framework"))}</span><select id="fw-select">${D.frameworks.map(opt).join("")}</select></label>
      ${S.sectors.length ? seg("scope-set", t("scopeLabel"), [["mine", t("scopeMine")], ["all", t("scopeAll")]], S.all ? "all" : "mine") : ""}
      ${seg("by", t("modeLabel"), [["control", t("byControl")], ["act", t("byAct")]], S.by)}
      <label class="search ctl-search"><svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 13l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        <input id="q" type="search" value="${esc(S.q)}" placeholder="${esc(t("ctlSearchPh"))}" aria-label="${esc(t("search"))}" autocomplete="off"></label>
    </div>`;
  }

  function controlRows() {
    const exp = ctlExp();
    const drivers = driversFor(S.fw, exp, S.drafts);
    const all = D.controls[S.fw];
    const leaf = all.filter((c) => ["subcategory", "requirement", "control"].includes(c.level));
    const q = S.q.trim().toLowerCase();
    const rows = [];
    leaf.forEach((c) => {
      const ds = (drivers[c.id] || []).slice().sort((a, b) => a.provision_id.localeCompare(b.provision_id));
      if (S.only && !ds.length) return;
      if (q) {
        const hay = [c.id, controlName(S.fw, c), L(c, "name"), ...ds.map((m) => { const p = D.provById[m.provision_id]; const s = D.sourceById[p.source_id]; return `${sourceRef(s)} ${rawRef(s)} ${L(p, "ref")} ${L(p, "summary")} ${sourceTitle(s)}`; })].join(" ").toLowerCase();
        if (!hay.includes(q)) return;
      }
      rows.push({ c, ds });
    });
    return { rows, leafCount: leaf.length, drivers, exp };
  }

  // Key figures above a table: a label, one big number, one line under it (the system view)
  function kpi(label, value, sub, cls) {
    return `<div class="kpi${cls ? " " + cls : ""}"><p class="kpi-label">${esc(label)}</p><p class="kpi-value">${esc(value)}</p>${sub ? `<p class="kpi-sub">${esc(sub)}</p>` : ""}</div>`;
  }
  function kpiUpdated() {
    if (!D.meta) return "";
    const d = new Date(D.meta.date + "T00:00:00");
    const date = isNaN(d) ? D.meta.date : (S.lang === "uk" ? d.toLocaleDateString("uk-UA", { day: "2-digit", month: "2-digit", year: "numeric" }) : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }));
    return kpi(t("kpiUpdated"), date, fmt(t("kpiVersion"), D.meta.version));
  }
  function kpiAi(ai, total) {
    return ai
      ? kpi(t("kpiAi"), fmt(t("kpiOf"), ai, total), t("kpiAiSub"), "kpi-warn")
      : kpi(t("kpiAi"), "0", t("kpiAiNone"));
  }

  const rowRender = {}; // row key -> function that draws the row again (after it is opened or closed)
  function drawControls() {
    const head = document.getElementById("ctl-head"), list = document.getElementById("ctl-list");
    if (!head || !list) return;
    const { rows, leafCount, drivers } = controlRows();
    const fw = fwRow(S.fw);
    const withDrivers = Object.keys(drivers).length;
    // with recommendation documents on, say how many of these controls have mandatory provisions behind them
    const withLaw = S.rec ? withS({ rec: false }, () => Object.keys(driversFor(S.fw, ctlExp(), S.drafts)).length) : withDrivers;
    const provSet = new Set(), srcSet = new Set();
    Object.values(drivers).flat().forEach((m) => { provSet.add(m.provision_id); srcSet.add(D.provById[m.provision_id].source_id); });
    const gaps = gapRows();
    const shown = rows.flatMap((r) => r.ds).concat(gaps);
    const unreviewed = shown.filter((m) => m.review_status !== "reviewed").length;

    head.innerHTML = `<div class="ctl-title"><div>
        ${S.view === "guide" ? "" : `<h1>${esc(t("navControls"))}</h1>`}
        <p class="ctl-summary">${esc(fmt(t(withLaw < withDrivers ? "ctlSummaryRec" : "ctlSummary"), withDrivers, leafCount, provSet.size, srcSet.size, withLaw))}</p>${unreviewed || shown.some((m) => groundsOf(m)) ? dataStatus(shown) : ""}</div>
      <p class="ctl-build"><a class="btn btn-primary" href="#/craft?step=${S.sectors.length ? 6 : 1}${S.sectors.length ? `&s=${sParam()}` : ""}&fw=${encodeURIComponent(S.fw)}">${esc(t(S.fw === "csf-2.0" ? "ctlBuildProfile" : "ctlBuildSoa"))} →</a>
        <span class="hint">${esc(t("ctlBuildHint"))}</span></p></div>`;

    Object.keys(rowRender).forEach((k) => delete rowRender[k]);
    let body = "", jump = [];
    // the list in batches (by control or by act); a link to a control or a group past the batch widens it
    const winKey = "controls-" + S.by;
    const sig = winSig(S.fw, S.sectors, S.q.trim(), S.only, S.rec, S.drafts, S.all);
    const grpId = (g) => "grp-" + g.id.replace(/[^A-Za-z0-9]/g, "_");
    const grpStart = {};
    if (S.by === "control") rows.forEach(({ c }, i) => { const g = topGroup(c); if (g && !(grpId(g) in grpStart)) grpStart[grpId(g)] = i; });
    // a group: its first control and a batch after it
    const anchorIdx = (id) => (/^ctl-/.test(id || "") ? rows.findIndex((r) => `ctl-${r.c.id}` === id) : id in grpStart ? grpStart[id] + winBatch() - 1 : -1);
    let total = rows.length, shownN = 0;
    if (S.by === "act") {
      const acts = actRowsHtml(rows);
      total = acts.length;
      shownN = winTake(winKey, sig, total);
      body = acts.slice(0, shownN).join("");
    } else {
      shownN = winTake(winKey, sig, total, S.anchor ? anchorIdx(S.anchor) : -1);
      let lastGroup = null;
      rows.forEach(({ c, ds }, i) => {
        const g = topGroup(c);
        const key = "c:" + c.id;
        rowRender[key] = () => controlRow(c, ds); // every row, so «Розгорнути всі» opens the rows past the batch too
        if (g && g !== lastGroup) {
          lastGroup = g;
          jump.push([grpId(g), g.id]);
          const hTag = S.view === "guide" ? "h3" : "h2"; // inside a guide chapter the chapter's own h2s stay the contents
          if (i < shownN) body += `<${hTag} class="ctl-group" id="${esc(grpId(g))}">${esc(g.id)} ${esc(L(g, "name"))}</${hTag}>`;
        }
        if (i < shownN) body += controlRow(c, ds);
      });
    }
    if (gaps.length) jump.push(["gaps", t("gapsJump")]);
    const keys = Object.keys(rowRender);
    const anyOpen = keys.some((k) => OPEN.has(k));
    const rels = uniq(shown.map((m) => m.relationship)).filter((r) => GLYPH[r]);
    list.innerHTML = `
      <div class="ctl-bar">
        ${S.by === "control" && jump.length > 1 ? `<nav class="jump" aria-label="${esc(t("jumpTo"))}">${jump.map(([id, label]) => `<a href="#${esc(id)}" data-jump-to="${esc(id)}">${esc(label)}</a>`).join("")}</nav>` : "<span></span>"}
        <div class="ctl-bar-btns">
          ${S.by === "control" && rows.length ? `<button type="button" class="btn btn-line" id="t-chains" aria-pressed="${String(S.chains)}">${esc(t(S.chains ? "chainsHide" : "chainsShow"))}</button>` : ""}
          ${keys.length ? `<button type="button" class="btn btn-line" id="t-all">${esc(t(anyOpen ? "collapseAll" : "expandAll"))}</button>` : ""}
        </div></div>
      ${rows.length ? `<div class="ctl-list">${body}</div>${moreHtml(winKey, shownN, total)}` : `<p class="empty">${esc(t("noControls"))}</p>${otherFwHint()}`}
      ${gapsHtml(gaps, fw)}
      <p class="ctl-legend">${rels.map((r) => `${glyph(r)} ${esc(relWords(r))}`).join(" · ")}${S.chains && S.by === "control" ? ` · <span class="chain-arrow">↳</span> ${esc(t("rel_based_on"))}` : ""} · <a href="#/method#${methodAnchor("mapping")}">${esc(t("legendMore"))}</a><br>${esc(L(fw, "text_note"))}</p>`;

    bindMore(list, winKey, drawControls, ".ctl-list > .ctl-row");
    const sw = list.querySelector("#switch-fw");
    if (sw) sw.onclick = () => { S.fw = sw.dataset.fw; render(); };
    const ch = list.querySelector("#t-chains");
    if (ch) ch.onclick = () => { S.chains = !S.chains; writeHash(); drawControls(); };
    const tall = list.querySelector("#t-all");
    if (tall) tall.onclick = () => {
      if (keys.some((k) => OPEN.has(k))) keys.forEach((k) => OPEN.delete(k)); else keys.forEach((k) => OPEN.add(k));
      drawControls();
    };
    list.onclick = (e) => {
      const rowHead = e.target.closest("[data-row]");
      if (rowHead) {
        const k = rowHead.dataset.row;
        if (OPEN.has(k)) OPEN.delete(k); else OPEN.add(k);
        const el = rowHead.closest(".ctl-row");
        if (el && rowRender[k]) {
          el.outerHTML = rowRender[k]();
          const again = list.querySelector(`[data-row="${CSS.escape(k)}"]`);
          if (again) again.focus();
        }
        const btn = list.querySelector("#t-all");
        if (btn) btn.textContent = t(keys.some((x) => OPEN.has(x)) ? "collapseAll" : "expandAll");
        return;
      }
      const go = e.target.closest("[data-goto]");
      if (go) {
        e.preventDefault();
        S.by = "control"; OPEN.add("c:" + go.dataset.goto); S.anchor = "ctl-" + go.dataset.goto;
        render();
        return;
      }
      const j = e.target.closest("[data-jump-to]");
      if (j) {
        e.preventDefault();
        let target = document.getElementById(j.dataset.jumpTo);
        if (!target && j.dataset.jumpTo in grpStart) {
          // a group past the batch shown: widen the window to its first controls
          winReveal(winKey, anchorIdx(j.dataset.jumpTo));
          drawControls();
          target = document.getElementById(j.dataset.jumpTo);
        }
        if (target) { if (target.tagName === "DETAILS") target.open = true; target.scrollIntoView({ behavior: "smooth", block: "start" }); }
      }
    };
    if (S.anchor) {
      const id = S.anchor; S.anchor = "";
      setTimeout(() => { const x = document.getElementById(id); if (x) { if (x.tagName === "DETAILS") x.open = true; x.scrollIntoView({ block: "start" }); } }, 0);
    }
  }

  // provisions checked against the whole framework with no counterpart (empty control_id)
  function gapRows() {
    const exp = ctlExp();
    const q = S.q.trim().toLowerCase();
    return D.mappings.filter((m) => {
      if (m.framework_id !== S.fw || m.control_id || m.relationship !== "no_relationship") return false;
      if (!S.drafts && isDraft(m)) return false;
      const p = D.provById[m.provision_id];
      if (!p || p.provision_type === "definitional" || !provisionVisible(p, exp)) return false;
      if (!S.rec && D.sourceById[p.source_id].binding !== "mandatory") return false;
      if (q && ![sourceRef(D.sourceById[p.source_id]), L(p, "ref"), L(p, "summary"), policyText(m)].join(" ").toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => a.provision_id.localeCompare(b.provision_id, undefined, { numeric: true }));
  }
  function gapsHtml(gaps, fw) {
    if (!gaps.length) return "";
    const items = gaps.map((m) => {
      const p = D.provById[m.provision_id]; const src = D.sourceById[p.source_id];
      const badge = statusBadge(m);
      return `<li><span class="driver-ref">${esc(sourceRef(src))}, ${esc(L(p, "ref"))}</span> ${badge}
        <p${isFallback(p, "summary") ? ' lang="uk"' : ""}>${esc(L(p, "summary"))}</p>${L(m, "parameter") ? `<p><b>${esc(t("colParam"))}:</b> <span${isFallback(m, "parameter") ? ' lang="uk"' : ""}>${esc(L(m, "parameter"))}</span></p>` : ""}${policyText(m) ? `<p class="muted"><b>${esc(t("driverPolicy"))}:</b> ${policyLinks(idsOfList(m.policies))}</p>` : ""}
        <p class="prov-links">${src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(t("openText"))} ↗</a>` : ""}${copyBtn(p)}${reportLink(m, "")}</p></li>`;
    }).join("");
    return `<details class="gaps" id="gaps"><summary><h2>${esc(fmt(t("gapsTitle"), fwLabel(fw), gaps.length))}</h2></summary>
      <p class="hint">${esc(t("gapsIntro"))}</p><ul class="gap-list">${items}</ul></details>`;
  }

  function otherFwHint() {
    const other = D.orgFrameworks.find((f) => f.id !== S.fw);
    if (!other) return "";
    const n = Object.keys(driversFor(other.id, ctlExp(), S.drafts)).length;
    return n ? `<p><button type="button" class="btn" id="switch-fw" data-fw="${esc(other.id)}">${esc(fmt(t("switchFw"), fwLabel(other), n))}</button></p>` : "";
  }

  function topGroup(c) {
    const ctrls = D.controlById[S.fw];
    let cur = ctrls[c.parent];
    while (cur && cur.parent && ctrls[cur.parent] && S.fw === "iso27001-2022") cur = ctrls[cur.parent];
    return cur || null;
  }

  // One control: id, name, the acts behind it and their fit. Opening it shows the provisions, grouped by act.
  function controlRow(c, ds) {
    const key = "c:" + c.id;
    const open = ds.length && OPEN.has(key);
    const acts = uniq(ds.map((m) => D.provById[m.provision_id].source_id));
    const fits = uniq(ds.map((m) => m.relationship)).filter((r) => GLYPH[r]);
    return `<div class="ctl-row${open ? " open" : ""}" id="ctl-${esc(c.id)}">
      <button type="button" class="ctl-head" data-row="${esc(key)}" aria-expanded="${String(!!open)}"${ds.length ? "" : " disabled"}>
        <span class="ctl-id">${esc(c.id)}</span>
        <span class="ctl-name">${esc(controlName(S.fw, c))}</span>
        ${ds.length ? actsInline(acts) : `<span class="ctl-acts">${esc(t("noDrivers"))}</span>`}
        <span class="ctl-fit">${fits.map((r) => glyph(r)).join("")}</span>
        <span class="chev" aria-hidden="true"></span></button>
      ${open ? `<div class="ctl-body">${driversBody(c.id, ds)}</div>` : ""}</div>`;
  }

  // Later acts in force that amend this one: they change the requirement itself, so they always show
  function amendedBy(id) {
    return (D.relsIn[id] || []).filter((r) => r.relation === "amends" && D.sourceById[r.source_id] && IN_EFFECT(D.sourceById[r.source_id].status)).map((r) => D.sourceById[r.source_id]);
  }
  function actHead(src, extra) {
    const am = amendedBy(src.id);
    return `<p class="act-head"><a class="act-name" href="${actHref(src)}">${esc(sourceRef(src))}</a>${extra || ""}${am.length ? ` <span class="act-amended">${esc(t("relIn_amends"))} ${esc(am.map((x) => shortRef(x, true)).join("; "))}</span>` : ""}</p>`;
  }
  // The legal-basis hierarchy of the register (the same relations the chains view draws)
  const HIER_REL = new Set(["based_on", "transposes", "applies", "ensures_implementation_of"]);
  const basisOf = (id) => uniq((D.relsOut[id] || []).filter((r) => HIER_REL.has(r.relation) && D.sourceById[r.related_id]).map((r) => r.related_id));
  function driversBody(ctlId, ds) {
    const cis = S.fw === "csf-2.0" && D.cisBySub[ctlId]
      ? `<p class="muted cis-base"><b>${esc(t("cisBase"))}:</b> ${policyLinks(D.cisBySub[ctlId])}</p>` : "";
    return cis + driversActs(ctlId, ds) + scenariosFor(ctlId);
  }
  // threat scenarios whose control objectives point to this ISO/IEC 27001 control (work in progress; loaded at start)
  function scenariosFor(ctlId) {
    if (S.fw !== "iso27001-2022" || !scData) return "";
    const hits = scData.scenarios.flatMap((s) => s.objectives.filter((o) => o.iso.includes(ctlId)).map((o) => ({ s, o })));
    if (!hits.length) return "";
    return `<div class="act-block ctl-scen"><p class="ctl-scen-head"><b>${esc(fmt(t("ctlScenH"), uniq(hits.map((h) => h.s.id)).length))}</b> <span class="badge sc-wip-badge">${esc(t("scWip"))}</span></p>
      <ul>${hits.map(({ s, o }) => `<li><a href="${scHref({ id: s.id })}">${esc(s.id)}</a> ${esc(s["title_" + S.lang])}<br><span class="hint">${esc(o.id)}: ${esc(o[S.lang])}</span></li>`).join("")}</ul></div>`;
  }
  function driversActs(ctlId, ds) {
    const bySrc = new Map();
    ds.forEach((m) => { const sid = D.provById[m.provision_id].source_id; if (!bySrc.has(sid)) bySrc.set(sid, []); bySrc.get(sid).push(m); });
    const block = (sid, ms, extra) => `<div class="act-block">${actHead(D.sourceById[sid], extra)}${ms.map((m) => provLine(m, ctlId)).join("")}</div>`;
    if (!S.chains) return [...bySrc].map(([sid, ms]) => block(sid, ms)).join("");
    // Full chains: each act goes under the law it shares with most other acts of this control (ties: a law in the
    // reader's profile); its other bases are named beside it. Laws outside the profile are marked.
    const exp = ctlExp();
    const inProfile = (id) => !exp || sourceApplies(D.sourceById[id], exp);
    const freq = {};
    bySrc.forEach((_, sid) => basisOf(sid).forEach((pid) => { freq[pid] = (freq[pid] || 0) + 1; }));
    const score = (pid) => freq[pid] * 10 + (inProfile(pid) ? 1 : 0);
    const groups = new Map();
    bySrc.forEach((ms, sid) => {
      const ps = basisOf(sid);
      const home = ps.slice().sort((a, b) => score(b) - score(a))[0] || "";
      if (!groups.has(home)) groups.set(home, []);
      groups.get(home).push([sid, ms, ps.filter((x) => x !== home)]);
    });
    const order = [...groups.keys()].sort((a, b) => (a === "" ? 1 : 0) - (b === "" ? 1 : 0) || (inProfile(b) ? 1 : 0) - (inProfile(a) ? 1 : 0));
    return order.map((pid) => {
      const kids = groups.get(pid).map(([sid, ms, also]) => block(sid, ms, also.length ? ` <span class="act-also">${esc(t("alsoUnder"))} ${esc(also.map((x) => shortRef(D.sourceById[x])).join(", "))}</span>` : "")).join("");
      if (!pid) return `<div class="law-group"><p class="law-head muted">${esc(t("noBasis"))}</p><div class="law-kids">${kids}</div></div>`;
      const law = D.sourceById[pid];
      const own = inProfile(pid);
      return `<div class="law-group${own ? "" : " law-pale"}"><p class="law-head"><b>${esc(sourceRef(law))}</b> <span class="muted">· ${esc(sourceTitle(law))}</span>${own ? "" : ` <span class="badge">${esc(t("notOnList"))}</span>`}</p><div class="law-kids">${kids}</div></div>`;
    }).join("");
  }

  // A link that opens the "mapping error" issue form with the provision, framework and control filled in
  function reportLink(m, ctlId) {
    const repo = (CFG.repoUrl || "").replace(/\/$/, "");
    if (!repo) return "";
    const ctl = ctlId || m.control_id || "";
    const q = new URLSearchParams({ template: "mapping-error.yml", provision: m.provision_id, framework: m.framework_id === "csf-2.0" ? "NIST CSF 2.0" : "ISO/IEC 27001:2022" });
    if (ctl) q.set("control", ctl);
    q.set("title", `${m.provision_id}${ctl ? " → " + ctl : ""}`);
    return `<a href="${esc(repo)}/issues/new?${esc(q.toString())}" target="_blank" rel="noopener">${esc(t("reportMapping"))}</a>`;
  }

  // One provision: fit, reference and links on a line; its text (marked when it is the Ukrainian original), the
  // author's note, and the rest of the mapping's details behind "More"
  function provLine(m, ctlId) {
    const p = D.provById[m.provision_id];
    const src = D.sourceById[p.source_id];
    const orig = isFallback(p, "summary");
    const more = [
      L(m, "parameter") ? `<p><b>${esc(t("colParam"))}:</b> <span${isFallback(m, "parameter") ? ' lang="uk"' : ""}>${esc(L(m, "parameter"))}</span></p>` : "",
      whyLine(src, p),
      L(src, "act_condition") ? `<p><b>${esc(t("actCondition"))}:</b> ${esc(L(src, "act_condition"))}</p>` : "",
      L(src, "mapping_scope") ? `<p><b>${esc(t("mappingScope"))}:</b> <span${isFallback(src, "mapping_scope") ? ' lang="uk"' : ""}>${esc(L(src, "mapping_scope"))}</span></p>` : "",
      groundsOf(m) ? `<p><b>${esc(t("colGrounds"))}:</b> ${esc(groundsLabel(groundsOf(m)))}. ${esc(t("groundsHint"))}</p>${decisionsHtml(decisionsOf(m))}` : "",
      policyText(m) ? `<p><b>${esc(t("driverPolicy"))}:</b> ${policyLinks(idsOfList(m.policies))} <span class="muted">(${esc(t("policyBase"))})</span></p>` : "",
      p.notes ? `<p><b>${esc(t("driverCaveat"))}:</b> <span${S.lang === "en" ? ' lang="uk"' : ""}>${esc(p.notes)}</span></p>` : "",
      `<p class="muted">${esc(t("driverMeta"))}: ${esc(relWords(m.relationship))}, ${esc(m.rationale)}; ${esc(reviewLabel(m.review_status))}; ${esc(m.mapped_by)}${m.reviewed_by ? `, ${esc(m.reviewed_by)}` : ""}; ${esc(m.date)}</p>`,
    ].join("");
    return `<div class="prov">
      <div class="prov-line"><span class="prov-fit">${glyph(m.relationship)} ${esc(covLabel(m.coverage))}</span>
        <span class="prov-ref">${esc(L(p, "ref"))}${statusBadge(m)}${p.provision_type === "recommendation" ? ` <span class="badge">${esc(t("bRecommended"))}</span>` : ""}${groundsBadge(groundsOf(m))}${confBadge(src)}</span>
        <span class="prov-links"><a href="${mappingHref(m)}">${esc(t("rvDetails"))}</a>${src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(t("openText"))} ↗</a>` : ""}${copyBtn(p)}${reportLink(m, ctlId)}</span></div>
      ${L(p, "summary") ? `<p class="prov-text"${orig ? ' lang="uk"' : ""}>${esc(L(p, "summary"))}${orig ? ` <span class="prov-orig" lang="${esc(S.lang)}">${esc(t("originalUk"))}</span>` : ""}</p>` : ""}
      ${addrLine(p)}
      ${L(m, "notes") ? `<p class="prov-note"><b>${esc(t("driverNote"))}:</b> <span${isFallback(m, "notes") ? ' lang="uk"' : ""}>${esc(L(m, "notes"))}</span></p>` : ""}
      <details class="prov-more"><summary>${esc(t("provMore"))}</summary>${more}</details></div>`;
  }

  // "By act": each act with its provisions and the controls they map to, one HTML string per act (the list is drawn in batches)
  function actRowsHtml(rows) {
    const bySrc = new Map();
    rows.forEach(({ c, ds }) => ds.forEach((m) => {
      const p = D.provById[m.provision_id];
      if (!bySrc.has(p.source_id)) bySrc.set(p.source_id, new Map());
      const pm = bySrc.get(p.source_id);
      if (!pm.has(p.id)) pm.set(p.id, []);
      pm.get(p.id).push([c, m]);
    }));
    const rank = (id) => D.typeOrder.indexOf(D.sourceById[id].type);
    return [...bySrc.keys()]
      .sort((a, b) => rank(a) - rank(b) || (D.sourceById[b].adopted || "").localeCompare(D.sourceById[a].adopted || ""))
      .map((sid) => { const key = "a:" + sid; rowRender[key] = () => actRow(sid, bySrc.get(sid)); return actRow(sid, bySrc.get(sid)); });
  }
  function actRow(sid, provMap) {
    const key = "a:" + sid;
    const open = OPEN.has(key);
    const src = D.sourceById[sid];
    const nCtl = new Set([...provMap.values()].flat().map(([c]) => c.id)).size;
    const am = amendedBy(sid);
    const body = open ? `<div class="ctl-body act-body">${am.length ? `<p class="act-head"><span class="act-amended">${esc(t("relIn_amends"))} ${esc(am.map((x) => shortRef(x, true)).join("; "))}</span></p>` : ""}${[...provMap].map(([pid, list]) => {
      const p = D.provById[pid];
      const orig = isFallback(p, "summary");
      return `<div class="prov">
        <div class="prov-line prov-line-act"><span class="prov-ref">${esc(L(p, "ref"))}</span>
          <span class="prov-links">${src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(t("openText"))} ↗</a>` : ""}${copyBtn(p)}${reportLink(list[0][1], "")}</span></div>
        ${L(p, "summary") ? `<p class="prov-text"${orig ? ' lang="uk"' : ""}>${esc(L(p, "summary"))}${orig ? ` <span class="prov-orig" lang="${esc(S.lang)}">${esc(t("originalUk"))}</span>` : ""}</p>` : ""}
        ${addrLine(p)}
        <ul class="prov-ctls">${list.map(([c, m]) => `<li>${glyph(m.relationship)} <a href="#ctl-${esc(c.id)}" data-goto="${esc(c.id)}"><b>${esc(c.id)}</b> ${esc(controlName(S.fw, c))}</a></li>`).join("")}</ul></div>`;
    }).join("")}</div>` : "";
    return `<div class="ctl-row act-row${open ? " open" : ""}" id="act-${esc(sid)}">
      <button type="button" class="ctl-head" data-row="${esc(key)}" aria-expanded="${String(open)}">
        <span class="ctl-name act-title">${esc(sourceRef(src))}<span class="muted act-sub">${esc(sourceTitle(src))}</span></span>
        <span class="ctl-acts">${esc(fmt(t("actCounts"), provMap.size, nCtl))}</span>
        <span class="chev" aria-hidden="true"></span></button>
      ${body}</div>`;
  }

  // ------------------------------------------------------------------ reviews, attributed to the pull request author
  // reviews/*.csv, built into data/reviews.csv: one reviewer's verdict on one link (provision, framework, control).
  // A link's status and its history come from them; a review is attributed to the GitHub account that adds the file (not a cryptographic signature).
  const NONE_CTL = "—";
  const linkKey = (pid, fw, ctl) => `${pid}|${fw}|${ctl || NONE_CTL}`;
  const mKey = (m) => linkKey(m.provision_id, m.framework_id, m.control_id);
  const verDate = (v) => { const x = /^data-(\d{4})\.(\d{2})\.(\d{2})$/.exec(v || ""); return x ? `${x[1]}-${x[2]}-${x[3]}` : ""; };
  const LOGIN_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
  const REVIEW_HEAD = ["provision_id", "framework", "control", "verdict", "proposed_control", "comment", "reviewer", "credit", "data_version", "outcome", "note"];
  function indexReviews(rows) {
    // a review file written by this site keeps a text that starts like a formula behind a ' (csvCell): show the text
    rows.forEach((r) => ["comment", "credit", "note"].forEach((f) => { if (r[f]) r[f] = KrSafe.csvPlain(r[f]); }));
    D.reviews = rows;
    actReviewIdx = null;
    D.revByLink = {};
    D.mapByKey = {};
    D.mappings.forEach((m) => { D.mapByKey[mKey(m)] = m; });
    // the latest verdict of each reviewer on each link: the newest data version, then the newest file
    rows.slice().sort((a, b) => verDate(a.data_version).localeCompare(verDate(b.data_version)) || (a.file || "").localeCompare(b.file || ""))
      .forEach((r) => {
        const k = linkKey(r.provision_id, r.framework, r.control);
        (D.revByLink[k] = D.revByLink[k] || {})[(r.reviewer || "").toLowerCase()] = r;
      });
  }
  // The workbook's «перевірено» wins. Otherwise two confirmations make a link reviewed and one makes it checked once;
  // an open «wrong» or «unsure» puts it under discussion. A verdict given before the row last changed does not count,
  // nor does one the maintainer rejected or replaced by a decision.
  const infoCache = new Map();
  function reviewInfo(m) {
    const k = mKey(m);
    if (infoCache.has(k)) return infoCache.get(k);
    const all = Object.values((D.revByLink || {})[k] || {});
    const live = all.filter((r) => !/^(rejected|superseded)/.test(r.outcome || "") && !(!r.outcome && (m.date || "") > verDate(r.data_version)));
    const yes = live.filter((r) => r.verdict === "correct").length;
    const against = live.filter((r) => !r.outcome && r.verdict !== "correct").length;
    const state = m.review_status === "reviewed" ? "reviewed" : against ? "disputed" : yes >= 2 ? "reviewed" : yes ? "checked" : "";
    const out = { state, all, yes };
    infoCache.set(k, out);
    return out;
  }
  const isReviewed = (m) => reviewInfo(m).state === "reviewed";
  const isChecked = (m) => ["reviewed", "checked"].includes(reviewInfo(m).state);
  const statusBadge = (m) => { const st = reviewInfo(m).state; return st ? ` <span class="badge rs-${st}">${esc(t("rs_" + st))}</span>` : ""; };
  // How much of an act a person has checked, by the same rule as the badge (scripts/review_priority.py counts the same
  // for the pages without JavaScript and data/review_priority.csv): { n: mappings, done: reviewed, once, disputed }
  let actReviewIdx = null;
  function actReview(sid) {
    if (!actReviewIdx) {
      actReviewIdx = {};
      D.mappings.forEach((m) => {
        const p = D.provById[m.provision_id];
        if (!p) return;
        const a = (actReviewIdx[p.source_id] = actReviewIdx[p.source_id] || { n: 0, done: 0, once: 0, disputed: 0 });
        const st = reviewInfo(m).state;
        a.n++;
        if (st === "reviewed") a.done++; else if (st === "checked") a.once++; else if (st === "disputed") a.disputed++;
      });
    }
    return actReviewIdx[sid] || { n: 0, done: 0, once: 0, disputed: 0 };
  }
  // «вичитано 3 з 84 зіставлень» (and how many more are checked once or disputed)
  function actReviewLine(sid) {
    const a = actReview(sid);
    if (!a.n) return "";
    return fmt(t("actReviewed"), a.done, a.n) + (a.once ? fmt(t("actCheckedOnce"), a.once) : "") + (a.disputed ? fmt(t("actDisputed"), a.disputed) : "");
  }
  // the act's own Atom feed (scripts/act_feeds.py): what changed in its provisions and mappings, one entry a day
  const actFeedUrl = (sid) => `${siteBase()}feeds/acts/${S.lang === "en" ? "en" : "uk"}/${encodeURIComponent(sid)}.xml`;
  const mappingHref = (m) => `#/mapping?lang=${S.lang}&id=${encodeURIComponent(m.provision_id)}&fw=${encodeURIComponent(m.framework_id)}&c=${encodeURIComponent(m.control_id || NONE_CTL)}`;
  const actHref = (src) => `#/sources?lang=${S.lang}&act=${encodeURIComponent(src.id)}`;
  // The permanent address of a provision: its act's page without JavaScript (laws/<act>/, built by scripts/static_pages.py)
  // with the provision's code (its id after the first ":") as the anchor. It does not change when the mappings change.
  const provCode = (pid) => (pid.includes(":") ? pid.slice(pid.indexOf(":") + 1) : pid);
  const staticActUrl = (sid) => `${siteBase()}${S.lang === "en" ? "en/" : ""}laws/${encodeURIComponent(sid)}/`;
  const provUrl = (p) => `${staticActUrl(p.source_id)}#${provCode(p.id).replace(/[^A-Za-z0-9._:~-]/g, (c) => encodeURIComponent(c))}`;
  const copyBtn = (p) => `<button type="button" class="link-btn perma-copy" data-perma="${esc(provUrl(p))}" title="${esc(provUrl(p))}">${esc(t("copyLink"))}</button>`;
  const permaLine = (p) => `<p class="perma-line hint"><b>${esc(t("permaLink"))}:</b> <a href="${esc(provUrl(p))}" title="${esc(t("permaHint"))}">${esc(provUrl(p))}</a> ${copyBtn(p)}</p>`;
  const ghProfile = (login) => `https://github.com/${encodeURIComponent(login)}`;

  // The reviewer's work in progress lives in this browser only: the batch, the verdicts and the reviewer's details
  const RV = (() => { try { return JSON.parse(store.get("grc-review") || "{}") || {}; } catch (e) { return {}; } })();
  RV.fw = ORG_FWS.includes(RV.fw) ? RV.fw : "iso27001-2022";
  RV.n = [10, 25].includes(+RV.n) ? +RV.n : 10;
  RV.v = RV.v || {};
  RV.keys = RV.keys || [];
  if (RV.consent === undefined) RV.consent = true;
  const saveRV = () => store.set("grc-review", JSON.stringify(RV));
  const markedKeys = () => RV.keys.filter((k) => RV.v[k] && RV.v[k].v);
  const missingKeys = () => RV.keys.filter((k) => RV.v[k] && ((RV.v[k].mc || "").trim() || (RV.v[k].m || "").trim()));

  // What this reviewer has already judged, so a new batch skips it and the pages say so: the verdicts published under
  // their GitHub login (data/reviews.csv, on any device) and the files sent from this browser (RV.sent, kept here only).
  // A verdict that is published wins over the same one only sent.
  RV.sent = Array.isArray(RV.sent) ? RV.sent : [];
  function myVerdicts() {
    const out = {}, me = (RV.login || "").toLowerCase();
    if (me) Object.entries(D.revByLink || {}).forEach(([k, by]) => { if (by[me]) out[k] = { v: by[me].verdict, d: verDate(by[me].data_version), pub: true }; });
    RV.sent.forEach((s) => Object.entries(s.keys || {}).forEach(([k, v]) => { if (!(out[k] && out[k].pub)) out[k] = { v, d: s.d, pub: false }; }));
    return out;
  }
  const isPublishedFile = (f) => (D.reviews || []).some((r) => r.file === f);
  // called when the reviewer opens the pull request or downloads the file: one entry per file, the latest 50 kept
  function recordSent() {
    const ks = markedKeys();
    if (!ks.length) return;
    const keys = {};
    ks.forEach((k) => { keys[k] = RV.v[k].v; });
    const f = reviewFileName(), act = batchScope().act || "";
    RV.sent = RV.sent.filter((s) => s.f !== f).concat([{ f, d: new Date().toISOString().slice(0, 10), act, keys }]).slice(-50);
    saveRV();
  }
  let rvMine = {}; // myVerdicts() for the page being drawn (renderReview)

  // Acts of each area (the roadmap's milestones) with mappings in a framework, and the batch to review: links no person
  // has reviewed yet, those with the fewest verdicts first, without the ones this reviewer already judged
  function reviewActs(area, fw) {
    const ms = milestoneStats().find((x) => x.id === area);
    if (!ms) return [];
    const mine = myVerdicts();
    return ms.xs.map((src) => {
      const links = D.mappings.filter((m) => m.framework_id === fw && m.control_id && D.provById[m.provision_id] && D.provById[m.provision_id].source_id === src.id);
      return { src, links, done: links.filter(isReviewed).length, checked: links.filter(isChecked).length, mine: links.filter((m) => mine[mKey(m)]).length };
    }).filter((x) => x.links.length);
  }
  function batchFor(act, fw, n) {
    const mine = myVerdicts();
    const seen = (m) => Object.keys((D.revByLink || {})[mKey(m)] || {});
    return D.mappings
      .filter((m) => m.framework_id === fw && m.control_id && D.provById[m.provision_id] && D.provById[m.provision_id].source_id === act && !isReviewed(m))
      .map((m, i) => ({ m, i, n: seen(m).length, mine: !!mine[mKey(m)] }))
      .filter((x) => !x.mine)
      .sort((a, b) => a.n - b.n || a.i - b.i)
      .slice(0, n)
      .map((x) => mKey(x.m));
  }

  // The random sample: the only batch that says how many mappings are wrong overall. Rows no one has checked come
  // first, in the frozen order; when none are left, those with one verdict get a second opinion. A verdict counts even
  // if the row was corrected later (the list is frozen), unless the maintainer rejected it.
  const SAMPLE_GOAL = 50;
  const verdictsOn = (k) => Object.values((D.revByLink || {})[k] || {});
  function sampleBatch(n) {
    if (RV.ind) return industryLinks(RV.ind).map((k) => [Math.random(), k]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
    const mine = myVerdicts();
    return D.sample.map((k, i) => ({ k, i, seen: verdictsOn(k).length }))
      .filter((x) => D.mapByKey[x.k] && !mine[x.k] && x.seen < 2)
      .sort((a, b) => a.seen - b.seen || a.i - b.i)
      .slice(0, n).map((x) => x.k);
  }
  // Unchecked links of the acts written for an industry: a row of the act names it (or a narrower code), not everyone.
  // Same acts as in the sample: in force, with the text on the site. These verdicts do not make an error rate.
  const industries = () => D.sectors.filter((x) => x.selectable === "yes" && (x.group === "industry" || (["status", "critical"].includes(x.group) && !D.parents[x.id].length)));
  function industryLinks(id) {
    const ids = [id]; ids.forEach((x) => (D.children[x] || []).forEach((c) => { if (!ids.includes(c)) ids.push(c); }));
    const exps = ids.map((x) => E.expandedSectors([x]));
    const own = new Set(D.sources.filter((src) => src.status === "in_force" && corpusTexts(src.id).length
      && (D.applBySource[src.id] || []).some((a) => (a.sector_id !== "general" || a.requires) && exps.some((exp) => E.rowApplies(a, exp)))).map((src) => src.id));
    const mine = myVerdicts(), orgFw = new Set(D.orgFrameworks.map((f) => f.id));
    return D.mappings.filter((m) => orgFw.has(m.framework_id) && D.provById[m.provision_id] && own.has(D.provById[m.provision_id].source_id) && !isReviewed(m))
      .map(mKey).filter((k) => !mine[k] && !verdictsOn(k).length);
  }
  // The rate is read off whole blocks of SAMPLE_GOAL rows from the top of the list: rows further down that someone
  // checked in another batch would over-represent the acts people like to check.
  function sampleStats() {
    const verdicts = (k) => new Set(verdictsOn(k).filter((r) => !/^(rejected|superseded)/.test(r.outcome || "")).map((r) => r.verdict));
    // rows that left the data before anyone judged them cannot be checked: the next ones take their place
    const rows = D.sample.filter((k) => D.mapByKey[k] || verdictsOn(k).length).map(verdicts);
    let done = 0;
    while (done + SAMPLE_GOAL <= rows.length && rows.slice(done, done + SAMPLE_GOAL).every((vs) => vs.size)) done += SAMPLE_GOAL;
    const goal = Math.min(done + SAMPLE_GOAL, rows.length);
    const out = { done, goal, n: rows.slice(0, goal).filter((vs) => vs.size).length, correct: 0, wrong: 0, open: 0 };
    rows.slice(0, done).forEach((vs) => {
      if (vs.size > 1 || vs.has("unsure") || vs.has("missing")) out.open++; else if (vs.has("wrong")) out.wrong++; else out.correct++;
    });
    return out;
  }
  // Wilson score interval, 95%: [low, high] in percent
  function wilson(x, n) {
    const z = 1.96, p = x / n, d = 1 + z * z / n, c = p + z * z / (2 * n), w = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
    return [Math.max(0, (c - w) / d), Math.min(1, (c + w) / d)].map((v) => Math.round(v * 100));
  }
  function sampleHtml() {
    if (!D.sample.length) return "";
    const inds = industries().map((x) => ({ x, n: industryLinks(x.id).length })).filter((o) => o.n || o.x.id === RV.ind);
    if (!inds.some((o) => o.x.id === RV.ind)) RV.ind = "";
    const s = sampleStats(), judged = s.correct + s.wrong;
    const result = judged ? `<p><b>${esc(fmt(t("rvSampleResult"), Math.round(100 * s.wrong / judged), ...wilson(s.wrong, judged), s.wrong, judged))}</b>${s.open ? ` ${esc(fmt(t("rvSampleOpen"), s.open))}` : ""}</p>` : "";
    return `<section class="rv-box rv-sample"><h2>${esc(t("rvSampleH"))}</h2><p>${esc(t("rvSampleLead"))}</p>
      <div class="rv-field"><label for="rv-ind">${esc(t("rvSampleInd"))}</label>
        <select id="rv-ind"><option value="">${esc(t("rvSampleAll"))}</option>${inds.map((o) => `<option value="${esc(o.x.id)}"${o.x.id === RV.ind ? " selected" : ""}>${esc(fmt(t("rvSampleIndOpt"), L(o.x, "label"), o.n))}</option>`).join("")}</select></div>
      ${RV.ind ? `<p class="hint">${esc(t("rvSampleIndHint"))}</p>` : `${meterHtml(t("rvSampleMeter"), s.n, s.goal, "teal")}${result}`}
      ${sampleBatch(1).length ? `<p class="rv-actions"><button type="button" class="btn btn-primary" id="rv-sample">${esc(t("rvSampleStart"))}</button>
        <button type="button" class="btn" id="rv-sample-xlsx">${esc(t("rvXlsx"))}</button></p>` : `<p class="notice">${esc(t("rvSampleDone"))}</p>`}</section>`;
  }
  // What a batch is about: its act and its framework, or null for either when the rows are mixed (the random sample)
  function batchScope() {
    const ms = RV.keys.map((k) => D.mapByKey[k]).filter((m) => m && D.provById[m.provision_id]);
    const one = (f) => { const x = new Set(ms.map(f)); return x.size === 1 ? [...x][0] : null; };
    return { act: one((m) => D.provById[m.provision_id].source_id), fw: one((m) => m.framework_id) };
  }
  const batchName = () => (RV.keys.length ? (batchScope().act || "sample").replace(/^ua-/, "") : "review");

  function renderReview() {
    setTitle(t("rvTitle"));
    if (S.ract && D.sourceById[S.ract]) { // a link to one act: "Review this act"
      RV.act = S.ract;
      const ms = milestoneStats().find((x) => x.xs.some((src) => src.id === S.ract));
      if (ms) RV.area = ms.id;
      saveRV();
    }
    S.ract = "";
    if (S.rarea && milestoneStats().some((x) => x.id === S.rarea)) { RV.area = S.rarea; RV.act = ""; saveRV(); }
    S.rarea = "";
    rvMine = myVerdicts();
    const step = S.rstep || "pick";
    app.innerHTML = `<article class="page review">${step === "run" ? reviewRunHtml() : step === "sign" ? reviewSignHtml() : reviewPickHtml()}</article>`;
    if (step === "run") bindReviewRun(); else if (step === "sign") bindReviewSign(); else bindReviewPick();
    focusHeading();
  }
  const reviewCrumbs = (here) => `<p class="crumbs"><a href="#/contribute?lang=${S.lang}">${esc(t("navContribute"))}</a> › ${here ? `<a href="#/review?lang=${S.lang}&step=pick">${esc(t("rvTitle"))}</a> › ${esc(here)}` : esc(t("rvTitle"))}</p>`;
  const reviewStep = (step) => `#/review?lang=${S.lang}&step=${step}`;

  function reviewPickHtml() {
    const areas = milestoneStats().filter((x) => x.ms.length);
    if (!areas.some((x) => x.id === RV.area)) RV.area = areas.length ? areas[0].id : "";
    const acts = reviewActs(RV.area, RV.fw);
    // none chosen yet: the act with the smallest share of reviewed links, so a first review helps most
    const leastReviewed = () => acts.slice().sort((a, b) => a.checked / a.links.length - b.checked / b.links.length || b.links.length - a.links.length)[0];
    if (!acts.some((x) => x.src.id === RV.act)) RV.act = acts.length ? leastReviewed().src.id : "";
    const cur = acts.find((x) => x.src.id === RV.act);
    const batch = RV.act ? batchFor(RV.act, RV.fw, RV.n) : [];
    const sentKeys = new Set(RV.sent.flatMap((s) => Object.keys(s.keys || {})));
    const inProgress = markedKeys().filter((k) => !sentKeys.has(k)).length; // verdicts not sent yet
    const area = areas.find((x) => x.id === RV.area);
    return `${reviewCrumbs("")}
      <h1>${esc(fmt(t("rvH1"), RV.n))}</h1>
      <p class="lead">${esc(t("rvLead"))}</p>
      ${inProgress ? `<p class="notice rv-resume">${esc(fmt(t("rvResume"), inProgress, RV.keys.length))} <a href="${reviewStep("run")}">${esc(t("rvContinue"))}</a></p>` : ""}
      ${sampleHtml()}
      ${D.sample.length ? `<h2>${esc(t("rvByActH"))}</h2>` : ""}
      <div class="rv-layout">
        <section class="rv-box">
          <fieldset class="rv-field"><legend>${esc(t("rvArea"))}</legend><div class="rv-pills">${areas.map((x) =>
            `<button type="button" class="rv-pill" data-area="${esc(x.id)}" aria-pressed="${x.id === RV.area}">${esc(t("ms_" + x.id))}</button>`).join("")}</div></fieldset>
          <div class="rv-field"><label for="rv-act">${esc(t("rvAct"))}</label>
            <select id="rv-act">${acts.map((x) => `<option value="${esc(x.src.id)}"${x.src.id === RV.act ? " selected" : ""}>${esc(fmt(t("rvActOpt"), sourceRef(x.src), x.links.length, x.done) + (x.mine ? fmt(t("rvActMine"), x.mine) : ""))}</option>`).join("")}</select></div>
          <div class="rv-row">
            <fieldset class="rv-field"><legend>${esc(t("rvFw"))}</legend>${D.orgFrameworks.map((f) =>
              `<label class="rv-radio"><input type="radio" name="rvfw" value="${esc(f.id)}"${f.id === RV.fw ? " checked" : ""}> ${esc(fwLabel(f))}</label>`).join("")}</fieldset>
            <fieldset class="rv-field"><legend>${esc(t("rvSize"))}</legend>${[10, 25].map((n) =>
              `<label class="rv-radio"><input type="radio" name="rvn" value="${n}"${n === RV.n ? " checked" : ""}> ${esc(fmt(t("rvSizeOpt"), n, n * 2))}</label>`).join("")}</fieldset>
          </div>
          ${batch.length ? `<p class="rv-actions"><button type="button" class="btn btn-primary" id="rv-start">${esc(t("rvStart"))}</button>
            <button type="button" class="btn" id="rv-xlsx">${esc(t("rvXlsx"))}</button></p>` : `<p class="notice">${esc(t("rvNoneLeft"))}</p>`}
          <p><a href="${reviewStep("sign")}">${esc(t("rvHaveFile"))}</a></p>
          ${area ? meterHtml(fmt(t("rvAreaMeter"), t("ms_" + area.id)), area.ms.filter(isChecked).length, area.ms.length, "teal") : ""}
          ${cur ? `<p class="hint">${esc(fmt(t("rvActChecked"), cur.checked, cur.links.length))}</p>` : ""}
          ${cur && cur.mine ? `<p class="hint rv-mine-act">${esc(fmt(t("rvActMineLine"), cur.mine, cur.links.length))}</p>` : ""}
          ${reviewMineHtml()}
        </section>
        <aside class="rv-aside">
          <h2>${esc(t("rvBefore"))}</h2>
          <h3>${esc(t("rvAccountH"))}</h3><p>${esc(t("rvAccount"))}</p>
          <p><a href="https://github.com/signup" target="_blank" rel="noopener">${esc(t("rvAccountLink"))}</a></p>
          <h3>${esc(t("rvCheckH"))}</h3><ul>${(t("rvCheck") || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          <h3>${esc(t("rvNoAccountH"))}</h3><p>${esc(t("rvNoAccount"))}</p>
          <p class="hint"><a href="#/inbox?lang=${S.lang}">${esc(t("ibForMaintainer"))}</a></p>
        </aside>
      </div>`;
  }
  // «Ваші рецензії»: how much this reviewer has checked, the files sent from this browser and whether each is published
  function reviewMineHtml() {
    const ks = Object.keys(rvMine);
    const acts = new Set(ks.map((k) => { const m = D.mapByKey[k], p = m && D.provById[m.provision_id]; return p ? p.source_id : ""; }).filter(Boolean));
    const files = RV.sent.slice(-5).reverse();
    return `<div class="rv-mine"><h2>${esc(t("rvMineH"))}</h2>
      <p>${ks.length ? esc(fmt(t("rvMineSum"), ks.length, acts.size)) : esc(t("rvMineNone"))}</p>
      ${files.length ? `<ul class="rv-mine-files">${files.map((s) => {
        const pub = isPublishedFile(s.f), src = D.sourceById[s.act];
        return `<li><code>${esc(s.f)}</code> · ${esc(s.d)} · ${src ? esc(sourceRef(src)) + " · " : ""}${esc(fmt(t("rvMineFile"), Object.keys(s.keys || {}).length))} <span class="badge ${pub ? "rs-reviewed" : "rs-checked"}">${esc(t(pub ? "rvMinePub" : "rvMineWait"))}</span></li>`;
      }).join("")}</ul>` : ""}
      <div class="rv-field"><label for="rv-me">${esc(t("rvLogin"))}</label><input id="rv-me" type="text" autocomplete="username" spellcheck="false" value="${esc(RV.login || "")}" aria-describedby="rv-me-hint"><span class="hint" id="rv-me-hint">${esc(t("rvMeHint"))}</span></div></div>`;
  }
  function bindReviewPick() {
    const rerender = () => { saveRV(); renderReview(); };
    const me = app.querySelector("#rv-me");
    if (me) {
      me.oninput = () => { const v = me.value.trim(); if (!v || LOGIN_RE.test(v)) { RV.login = v; saveRV(); } };
      me.onchange = () => { const y = window.scrollY; rerender(); window.scrollTo(0, y); const f = app.querySelector("#rv-me"); if (f) f.focus({ preventScroll: true }); };
    }
    app.querySelectorAll("[data-area]").forEach((b) => { b.onclick = () => { RV.area = b.dataset.area; RV.act = ""; rerender(); }; });
    const ind = app.querySelector("#rv-ind");
    if (ind) ind.onchange = () => { RV.ind = ind.value; const y = window.scrollY; rerender(); window.scrollTo(0, y); const f = app.querySelector("#rv-ind"); if (f) f.focus({ preventScroll: true }); };
    const sel = app.querySelector("#rv-act");
    if (sel) sel.onchange = () => { RV.act = sel.value; rerender(); };
    app.querySelectorAll('input[name="rvfw"]').forEach((x) => { x.onchange = () => { RV.fw = x.value; rerender(); }; });
    app.querySelectorAll('input[name="rvn"]').forEach((x) => { x.onchange = () => { RV.n = +x.value; rerender(); }; });
    const bind = (id, batch) => {
      const take = () => { RV.keys = batch(); RV.ver = D.meta ? D.meta.version : ""; saveRV(); };
      const start = app.querySelector(id === "sample" ? "#rv-sample" : "#rv-start"), xlsx = app.querySelector(id === "sample" ? "#rv-sample-xlsx" : "#rv-xlsx");
      if (start) start.onclick = () => { take(); location.hash = reviewStep("run"); };
      if (xlsx) xlsx.onclick = () => { take(); reviewWorkbook(); };
    };
    bind("act", () => batchFor(RV.act, RV.fw, RV.n));
    bind("sample", () => sampleBatch(10));
  }

  // One link as two sides: the ISMS requirement (the control) and the external requirement (the act and its paragraph)
  function linkSides(m, extra) {
    const p = D.provById[m.provision_id], src = D.sourceById[p.source_id];
    const c = (D.controlById[m.framework_id] || {})[m.control_id];
    const orig = isFallback(p, "summary");
    return `<div class="rv-sides">
      <div class="rv-side"><span class="rv-label">${esc(t("rvIsms"))} · ${esc(fwLabel(fwRow(m.framework_id)))}</span>
        <p class="rv-ctl"><b>${esc(m.control_id || NONE_CTL)}</b> ${c ? esc(controlName(m.framework_id, c)) : ""}</p>
        <p class="rv-rel">${glyph(m.relationship)} ${esc(relWords(m.relationship))}</p>
        ${L(m, "parameter") ? `<p class="hint"><b>${esc(t("colParam"))}:</b> <span${isFallback(m, "parameter") ? ' lang="uk"' : ""}>${esc(L(m, "parameter"))}</span></p>` : ""}
        ${extra && extra.isms || ""}</div>
      <div class="rv-side rv-ext"><span class="rv-label rv-label-ext">${esc(t("rvExternal"))}</span>
        <p class="rv-act"><a href="${actHref(src)}">${esc(sourceRef(src))}</a>, <b>${esc(L(p, "ref"))}</b>${src.url ? ` · <a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(t("openText"))} ↗</a>` : ""}</p>
        ${L(p, "summary") ? `<p class="rv-text"${orig ? ' lang="uk"' : ""}>${esc(L(p, "summary"))}${orig ? ` <span class="prov-orig" lang="${esc(S.lang)}">${esc(t("originalUk"))}</span>` : ""}</p>` : ""}
        ${addrLine(p, "hint rv-addr")}
        ${permaLine(p)}
        ${paraPanel(src, p)}
        ${extra && extra.ext || ""}</div></div>`;
  }
  function reviewCard(k) {
    const m = D.mapByKey[k];
    if (!m || !D.provById[m.provision_id]) return `<article class="rv-card rv-gone" data-card="${esc(k)}"><p>${esc(t("rvGone"))} <code>${esc(k)}</code></p></article>`;
    const v = RV.v[k] || {};
    const btn = (val) => `<button type="button" class="rv-v rv-v-${val}" data-k="${esc(k)}" data-v="${val}" aria-pressed="${v.v === val}">${esc(t("rv_" + val))}</button>`;
    const fields = v.v === "wrong" || v.v === "unsure" ? `<div class="rv-fields">
        ${v.v === "wrong" ? `<label>${esc(t("rvProposed"))}<input type="text" list="rv-ctls" data-k="${esc(k)}" data-f="p" value="${esc(v.p || "")}" autocomplete="off"></label>` : ""}
        <label>${esc(t("rvWhy"))}<textarea rows="2" data-k="${esc(k)}" data-f="c">${esc(v.c || "")}</textarea></label></div>` : "";
    const prev = rvMine[k];
    return `<article class="rv-card${v.v ? " rv-is-" + v.v : ""}" data-card="${esc(k)}">
      ${prev ? `<p class="notice rv-prev">${esc(fmt(t(prev.pub ? "rvPrevPub" : "rvPrevSent"), t("rv_" + prev.v), prev.d))}</p>` : ""}
      ${linkSides(m, { ext: `<p class="hint">${esc(m.provision_id)} · <a href="${mappingHref(m)}">${esc(t("rvDetails"))}</a>${statusBadge(m)}</p>` })}
      <div class="rv-verdicts" role="group" aria-label="${esc(t("rvVerdicts"))}">${btn("correct")}${btn("wrong")}${btn("unsure")}</div>
      ${fields}
      <details class="rv-missing"${v.mc || v.m ? " open" : ""}><summary>${esc(t("rvMissingQ"))}</summary>
        <div class="rv-fields"><label>${esc(t("rvMissingCtl"))}<input type="text" list="rv-ctls" data-k="${esc(k)}" data-f="m" value="${esc(v.m || "")}" autocomplete="off"></label>
        <label>${esc(t("rvMissingWhat"))}<textarea rows="2" data-k="${esc(k)}" data-f="mc">${esc(v.mc || "")}</textarea></label></div></details></article>`;
  }
  function reviewRunHtml() {
    if (!RV.keys.length) return `${reviewCrumbs(t("rvRunCrumb"))}<h1>${esc(t("rvTitle"))}</h1><p class="notice">${esc(t("rvEmpty"))} <a href="${reviewStep("pick")}">${esc(t("rvBack"))}</a></p>`;
    const scope = batchScope(), src = scope.act ? D.sourceById[scope.act] : null;
    const fws = scope.fw ? [scope.fw] : D.orgFrameworks.map((f) => f.id);
    const ctls = fws.flatMap((fw) => (D.controls[fw] || []).filter((c) => fw !== "csf-2.0" || c.level === "subcategory")
      .filter((c) => fw !== "iso27001-2022" || /^(A\.|\d+\.\d)/.test(c.id)).map((c) => ({ id: c.id, name: controlName(fw, c) })));
    return `${reviewCrumbs(t("rvRunCrumb"))}
      <h1>${esc(src && scope.fw ? fmt(t("rvRunH"), sourceRef(src), fwLabel(fwRow(scope.fw))) : t(src ? "rvTitle" : "rvSampleRunH"))}</h1>
      <p class="lead">${esc(t("rvRunHint"))}</p>
      ${src ? `<section class="rv-box rv-read"><h2>${esc(t("rvReadH"))}</h2><p>${esc(t("rvReadLead"))}</p>
        <p class="rv-links">${corpusTexts(src.id).length ? `<a href="${textHref(src.id)}" target="_blank" rel="noopener">${esc(t("corpusOpen"))}</a>` : ""}${src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(t("openText"))} ↗</a>` : ""}</p>
        <ul>${(t("rvReadList") || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>` : ""}
      ${src && CFG.discussions ? `<p class="hint">${discussLinks(src)}</p>` : ""}
      <div class="rv-bar" id="rv-bar">${rvProgress()}</div>
      <datalist id="rv-ctls">${ctls.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</datalist>
      <div class="rv-cards">${RV.keys.map(reviewCard).join("")}</div>
      <p class="rv-actions"><a class="btn btn-primary" href="${reviewStep("sign")}">${esc(t("rvFinish"))}</a> <a class="btn" href="${reviewStep("pick")}">${esc(t("rvBack"))}</a></p>
      <p class="hint">${esc(t("rvNoAccount"))}</p>`;
  }
  const rvProgress = () => `${meterHtml(fmt(t("rvProgress"), markedKeys().length, RV.keys.length), markedKeys().length, RV.keys.length, "teal")}<a class="btn btn-primary" href="${reviewStep("sign")}">${esc(t("rvFinish"))}</a>`;
  function bindReviewRun() {
    const bindCard = (card) => {
      card.querySelectorAll("button[data-v]").forEach((b) => {
        b.onclick = () => {
          const k = b.dataset.k, cur = RV.v[k] || {};
          RV.v[k] = { ...cur, v: cur.v === b.dataset.v ? "" : b.dataset.v };
          saveRV();
          const fresh = document.createElement("div");
          fresh.innerHTML = reviewCard(k);
          const next = fresh.firstElementChild;
          card.replaceWith(next);
          bindCard(next);
          const sel = next.querySelector(`button[data-v="${b.dataset.v}"]`);
          if (sel) sel.focus();
          const bar = app.querySelector("#rv-bar");
          if (bar) bar.innerHTML = rvProgress();
        };
      });
      card.querySelectorAll("[data-f]").forEach((x) => {
        x.oninput = () => { const k = x.dataset.k; RV.v[k] = { ...(RV.v[k] || {}), [x.dataset.f]: x.value }; saveRV(); };
      });
    };
    app.querySelectorAll(".rv-card").forEach(bindCard);
  }

  // Compare and send: an uploaded workbook or review file is read in the browser and merged into the batch; the
  // review then becomes a CSV that GitHub's "new file" page receives ready to commit (a fork and a pull request
  // for anyone without write access)
  function reviewProblems() {
    const out = [];
    if (!LOGIN_RE.test((RV.login || "").trim())) out.push(t("rvNeedLogin"));
    const ms = markedKeys();
    if (!ms.length && !missingKeys().length) out.push(t("rvNeedVerdict"));
    const noWhy = missingKeys().filter((k) => !(RV.v[k].mc || "").trim()).length;
    if (noWhy) out.push(fmt(t("rvNeedMissingWhy"), noWhy));
    const bad = ms.filter((k) => { const v = RV.v[k]; return (v.v === "wrong" && !(v.p || "").trim() && !(v.c || "").trim()) || (v.v === "unsure" && !(v.c || "").trim()); });
    if (bad.length) out.push(fmt(t("rvNeedWhy"), bad.length));
    return out;
  }
  function reviewCsv() {
    const ver = RV.ver || (D.meta && D.meta.version) || "";
    const credit = RV.consent ? (RV.credit || "").trim() : "";
    const rows = markedKeys().map((k) => {
      const [pid, fw, ctl] = k.split("|"), v = RV.v[k];
      return [pid, fw, ctl, v.v, v.v === "wrong" ? (v.p || "").trim() : "", (v.c || "").replace(/\s+/g, " ").trim(), (RV.login || "").trim(), credit, ver, "", ""];
    });
    // what a reviewer found missing: one row per provision and proposed control («—» when it is a condition, not a control)
    const seenMissing = new Set();
    missingKeys().forEach((k) => {
      const [pid, fw] = k.split("|"), v = RV.v[k], ctl = (v.m || "").trim() || "—";
      if (seenMissing.has(`${pid}|${fw}|${ctl}`)) return;
      seenMissing.add(`${pid}|${fw}|${ctl}`);
      rows.push([pid, fw, ctl, "missing", ctl === "—" ? "" : ctl, (v.mc || "").replace(/\s+/g, " ").trim(), (RV.login || "").trim(), credit, ver, "", ""]);
    });
    return [REVIEW_HEAD, ...rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
  }
  function reviewFileName() {
    return `${new Date().toISOString().slice(0, 10)}_${batchName()}_${(RV.login || "reviewer").trim()}.csv`;
  }
  function reviewSignHtml() {
    const ver = RV.ver || (D.meta && D.meta.version) || "";
    const since = verDate(ver);
    const ms = markedKeys();
    const count = (v) => ms.filter((k) => RV.v[k].v === v).length;
    const changed = RV.keys.filter((k) => D.mapByKey[k] && since && (D.mapByKey[k].date || "") > since);
    const missing = RV.keys.length - ms.length;
    const attention = RV.keys.filter((k) => RV.v[k] && (RV.v[k].v === "wrong" || RV.v[k].v === "unsure") || changed.includes(k));
    const tile = (n, label, cls) => `<div class="rv-tile rv-tile-${cls}"><b>${n}</b><span>${esc(label)}</span></div>`;
    const problems = reviewProblems();
    const repo = (CFG.repoUrl || "").replace(/\/$/, "");
    const branch = CFG.branch || "main";
    const csv = reviewCsv();
    const url = repo ? `${repo}/new/${branch}/reviews?filename=${encodeURIComponent(reviewFileName())}&value=${encodeURIComponent(csv)}` : "";
    const tooLong = url.length > 7500;
    const row = (k) => {
      const m = D.mapByKey[k], v = RV.v[k] || {};
      if (!m) return "";
      const p = D.provById[m.provision_id];
      const what = changed.includes(k) && !(v.v === "wrong" || v.v === "unsure") ? t("rvChangedNote")
        : [v.v === "wrong" && v.p ? `→ ${v.p}` : "", v.c || ""].filter(Boolean).join(" · ");
      return `<tr><td><b>${esc(m.control_id || NONE_CTL)}</b></td><td>${esc(sourceRef(D.sourceById[p.source_id]))}, ${esc(L(p, "ref"))}</td>
        <td>${v.v ? `<span class="badge rv-b-${esc(v.v)}">${esc(t("rv_" + v.v))}</span>` : ""}${changed.includes(k) ? ` <span class="badge rv-b-changed">${esc(t("rvChanged"))}</span>` : ""}</td><td>${esc(what)}</td></tr>`;
    };
    return `${reviewCrumbs(t("rvSignCrumb"))}
      <h1>${esc(t("rvSignH"))}</h1>
      <label class="rv-drop" id="rv-drop"><input type="file" id="rv-file" accept=".xlsx,.csv"><b>${esc(t("rvDrop"))}</b><span class="hint">${esc(t("rvDropNote"))}</span></label>
      <p class="hint" id="rv-file-msg" role="status">${RV.fileMsg ? esc(RV.fileMsg) : ""}</p>
      ${RV.keys.length ? `<div class="rv-tiles">${tile(count("correct"), t("rvSumCorrect"), "ok")}${tile(count("wrong"), t("rvSumWrong"), "bad")}${tile(count("unsure"), t("rvSumUnsure"), "warn")}${tile(changed.length, t("rvSumChanged"), "violet")}${missingKeys().length ? tile(missingKeys().length, t("rvSumLacking"), "bad") : ""}${missing ? tile(missing, t("rvSumMissing"), "muted") : ""}</div>` : ""}
      ${RV.unknown && RV.unknown.length ? `<p class="notice">${esc(fmt(t("rvSumUnknown"), RV.unknown.length))} <code>${esc(RV.unknown.slice(0, 5).join(", "))}</code></p>` : ""}
      ${attention.length ? `<h2>${esc(t("rvAttention"))}</h2><div class="table-wrap"><table class="rv-table"><tbody>${attention.map(row).join("")}</tbody></table></div>` : ""}
      ${RV.keys.length ? `<p><a href="${reviewStep("run")}">${esc(t("rvEdit"))}</a></p>` : ""}
      <div class="rv-layout">
        <section class="rv-box">
          <h2>${esc(t("rvSignWith"))}</h2>
          <div class="rv-field"><label for="rv-login">${esc(t("rvLogin"))}</label><input id="rv-login" type="text" autocomplete="username" spellcheck="false" value="${esc(RV.login || "")}" aria-describedby="rv-login-hint"><span class="hint" id="rv-login-hint">${esc(t("rvLoginHint"))}</span></div>
          <div class="rv-field"><label for="rv-credit">${esc(t("rvCredit"))}</label><input id="rv-credit" type="text" autocomplete="name" value="${esc(RV.credit || "")}"></div>
          <label class="rv-check"><input type="checkbox" id="rv-consent"${RV.consent ? " checked" : ""}> ${esc(t("rvConsent"))}</label>
          ${problems.length ? `<p class="notice" id="rv-problems">${esc(t("rvNeedIntro"))} ${esc(problems.join("; "))}.</p>` : ""}
          <p class="rv-actions">${!problems.length && url && !tooLong ? `<a class="btn btn-primary" id="rv-pr" href="${esc(url)}" target="_blank" rel="noopener">${esc(t("rvOpenPr"))}</a>` : `<button type="button" class="btn btn-primary" disabled>${esc(t("rvOpenPr"))}</button>`}
            <button type="button" class="btn" id="rv-csv"${problems.length ? " disabled" : ""}>${esc(t("rvCsv"))}</button></p>
          ${tooLong && !problems.length ? `<p class="notice">${esc(t("rvTooLong"))} <a href="${esc(repo)}/upload/${esc(branch)}/reviews" target="_blank" rel="noopener">${esc(t("rvUpload"))}</a></p>` : `<p class="hint">${esc(t("rvPrNote"))}</p>`}
        </section>
        <section class="rv-box rv-file">
          <h2>${esc(t("rvPreview"))}</h2>
          <p class="hint"><code>reviews/${esc(reviewFileName())}</code></p>
          <pre class="rv-pre">${esc(csv)}</pre>
          <p><button type="button" class="link-btn" id="rv-reset">${esc(t("rvStartOver"))}</button></p>
        </section>
      </div>`;
  }
  function bindReviewSign() {
    // redraw after the event has finished (a change fires on blur), keeping the scroll position and the focused field
    let queued = false;
    const rerender = () => {
      saveRV();
      if (queued) return;
      queued = true;
      setTimeout(() => {
        queued = false;
        const y = window.scrollY, focus = document.activeElement && document.activeElement.id;
        renderReview();
        window.scrollTo(0, y);
        const f = focus && document.getElementById(focus);
        if (f) f.focus({ preventScroll: true });
      }, 0);
    };
    const login = app.querySelector("#rv-login"), credit = app.querySelector("#rv-credit"), consent = app.querySelector("#rv-consent");
    login.oninput = () => { RV.login = login.value.trim(); saveRV(); };
    credit.oninput = () => { RV.credit = credit.value.trim(); saveRV(); };
    login.onchange = credit.onchange = rerender;
    consent.onchange = () => { RV.consent = consent.checked; rerender(); };
    const csvBtn = app.querySelector("#rv-csv");
    if (csvBtn) csvBtn.onclick = () => { download(reviewFileName(), reviewCsv(), "text/csv;charset=utf-8"); recordSent(); };
    const prBtn = app.querySelector("#rv-pr");
    if (prBtn) prBtn.addEventListener("click", recordSent); // the link still opens GitHub in a new tab
    app.querySelector("#rv-reset").onclick = () => {
      Object.assign(RV, { keys: [], v: {}, unknown: [], fileMsg: "", ver: "" });
      saveRV();
      location.hash = reviewStep("pick");
    };
    const file = app.querySelector("#rv-file"), drop = app.querySelector("#rv-drop");
    const take = async (f) => {
      if (!f) return;
      try { await readReviewFile(f); } catch (e) { RV.fileMsg = fmt(t("rvFileErr"), e.message || e); }
      rerender();
    };
    file.onchange = () => take(file.files[0]);
    drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("rv-over"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("rv-over"));
    drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("rv-over"); take(e.dataTransfer.files[0]); });
  }
  // The verdict as a reviewer may type it in the workbook, in either language
  const VERDICT_WORDS = { correct: "correct", "правильно": "correct", "вірно": "correct", wrong: "wrong", "неправильно": "wrong", "хибно": "wrong", unsure: "unsure", "не впевнений": "unsure", "не впевнена": "unsure", "сумнів": "unsure" };
  async function readReviewFile(f) {
    let rows = [];
    const meta = {};
    if (/\.csv$/i.test(f.name)) {
      rows = Papa.parse((await f.text()).replace(/^﻿/, ""), { header: true, skipEmptyLines: true }).data;
    } else {
      await loadXlsx();
      const wb = XLSX.read(new Uint8Array(await f.arrayBuffer()), { type: "array" });
      const sh = wb.Sheets.Review || wb.Sheets[wb.SheetNames[0]];
      rows = XLSX.utils.sheet_to_json(sh, { defval: "" });
      const rm = wb.Sheets["Read me"];
      if (rm) XLSX.utils.sheet_to_json(rm, { header: 1, defval: "" }).forEach((r) => { if (r[0]) meta[String(r[0]).trim()] = String(r[1] == null ? "" : r[1]).trim(); });
    }
    let read = 0;
    const unknown = [];
    rows.forEach((r) => {
      const pid = String(r.provision_id || "").trim();
      if (!pid) return;
      const k = linkKey(pid, String(r.framework || "").trim(), String(r.control || "").trim());
      const v = VERDICT_WORDS[String(r.verdict || "").trim().toLowerCase()] || "";
      if (!D.mapByKey[k]) { if (v) unknown.push(k.split("|").slice(0, 3).join(" ")); return; }
      if (!RV.keys.includes(k)) RV.keys.push(k);
      if (v) { RV.v[k] = { v, p: String(r.proposed_control || "").trim(), c: KrSafe.csvPlain(String(r.comment || "").trim()) }; read++; }
      if (!meta.github_login && r.reviewer) meta.github_login = String(r.reviewer).trim();
      if (!meta.credit_name && r.credit) meta.credit_name = KrSafe.csvPlain(String(r.credit).trim());
      if (!meta.data_version && r.data_version) meta.data_version = String(r.data_version).trim();
    });
    if (meta.github_login) RV.login = meta.github_login;
    if (meta.credit_name) RV.credit = meta.credit_name;
    if (meta.publish_name) RV.consent = /^(yes|так|y|1|true)$/i.test(meta.publish_name);
    if (meta.data_version) RV.ver = meta.data_version;
    RV.unknown = unknown;
    RV.fileMsg = fmt(t("rvFileRead"), f.name, read, RV.ver || (D.meta && D.meta.version) || "");
  }
  // The offline route: the batch in a workbook, keyed by the link, with a drop-down for the verdict
  function reviewWorkbook() {
    const ver = D.meta ? D.meta.version : "";
    const head = ["provision_id", "framework", "control", "act", "paragraph", "requirement", "control_name", "relationship", "legal_value", "verdict", "proposed_control", "comment"];
    const rows = RV.keys.map((k) => {
      const m = D.mapByKey[k], p = D.provById[m.provision_id], src = D.sourceById[p.source_id];
      const c = (D.controlById[m.framework_id] || {})[m.control_id];
      const v = RV.v[k] || {};
      return [m.provision_id, m.framework_id, m.control_id || NONE_CTL, rawRef(src), L(p, "ref"), L(p, "summary"), c ? controlName(m.framework_id, c) : "", relWords(m.relationship), L(m, "parameter"), v.v || "", v.p || "", v.c || ""];
    });
    const readme = [
      ["github_login", RV.login || "", t("rvWbLogin")],
      ["credit_name", RV.credit || "", t("rvWbCredit")],
      ["publish_name", RV.consent ? "yes" : "no", t("rvWbPublish")],
      ["data_version", ver, t("rvWbVersion")],
      ["", "", ""],
      ...(t("rvWbHow") || []).map((x, i) => [i ? "" : "how", "", x]),
    ];
    return downloadWorkbook(`kreslenyk-review_${batchName()}_${batchScope().fw || "iso-csf"}_${new Date().toISOString().slice(0, 10)}.xlsx`, [
      { name: "Review", header: head, rows, widths: [26, 14, 10, 30, 22, 60, 36, 22, 30, 12, 16, 50], freeze: [3, 1], lists: [{ col: 9, values: ["correct", "wrong", "unsure"] }] },
      { name: "Read me", header: ["field", "value", "help"], rows: readme, widths: [16, 30, 90], noFilter: true, freeze: [0, 0], lists: [{ ref: "B4", values: ["yes", "no"] }] },
    ], { noAbout: true });
  }

  // One mapping: the two sides, its status and its review history
  function renderMapping() {
    const m = D.mapByKey[linkKey(S.mid.id, S.mid.fw, S.mid.c)];
    setTitle(t("mpTitle"));
    if (!m || !D.provById[m.provision_id]) {
      app.innerHTML = `<article class="page review"><h1>${esc(t("mpTitle"))}</h1><p class="notice">${esc(t("mpNotFound"))}</p></article>`;
      return;
    }
    const p = D.provById[m.provision_id], src = D.sourceById[p.source_id];
    const info = reviewInfo(m);
    const nActs = uniq(D.mappings.filter((x) => x.framework_id === m.framework_id && x.control_id === m.control_id && D.provById[x.provision_id])
      .map((x) => D.provById[x.provision_id].source_id)).length;
    const ctlLink = `#/controls?lang=${S.lang}&fw=${encodeURIComponent(m.framework_id)}&only=0&all=1#ctl-${encodeURIComponent(m.control_id)}`;
    const hist = info.all.slice().sort((a, b) => (b.file || "").localeCompare(a.file || ""));
    const outcome = (o) => (o ? ` <span class="hint">(${esc(t("mpOutcome_" + o.split(":")[0]) || o)}${o.includes(":") ? " " + esc(o.split(":")[1]) : ""})</span>` : "");
    const repo = (CFG.repoUrl || "").replace(/\/$/, "");
    app.innerHTML = `<article class="page review mapping">
      <p class="crumbs"><a href="${ctlLink}">${esc(t("navControls"))}</a> › ${esc(m.control_id)} › ${esc(sourceRef(src))}, ${esc(L(p, "ref"))}</p>
      <h1>${esc(t("mpTitle"))} <span class="mp-id">${esc(m.provision_id)} → ${esc(m.control_id || NONE_CTL)}</span>${statusBadge(m)}</h1>
      <section class="rv-card mp-card">${linkSides(m, {
        isms: `<p class="hint">${esc(fmt(t("mpReqBy"), nActs))}${policyText(m) ? ` ${esc(t("driverPolicy"))}: ${policyLinks(idsOfList(m.policies))}.` : ""}</p><p class="rv-links"><a href="${ctlLink}">${esc(t("mpOpenCtl"))}</a></p>`,
        ext: `<p class="hint">${esc(statusLabel(src.status))}${src.checked_edition ? ` · <span lang="uk">${esc(src.checked_edition)}</span>` : ""}</p><p class="rv-links"><a href="${actHref(src)}">${esc(t("mpOpenAct"))}</a></p>`,
      })}
      <p class="mp-next">${esc(info.state === "reviewed" ? t("mpDone") : info.state === "disputed" ? t("mpDisputed") : t("mpNext"))} <a href="#/review?lang=${S.lang}&step=pick&act=${encodeURIComponent(src.id)}&fw=${encodeURIComponent(m.framework_id)}">${esc(t("mpReviewIt"))}</a>${repo ? ` · ${reportLink(m, "")}` : ""}${info.state === "disputed" ? ` · <a href="#/inbox?lang=${S.lang}">${esc(t("ibOpenIn"))}</a>` : ""}${discussLinks(src, "<br>")}</p></section>
      <h2>${esc(t("mpHistory"))}</h2>
      ${hist.length ? `<div class="table-wrap"><table class="rv-table"><thead><tr><th>${esc(t("mpColWho"))}</th><th>${esc(t("mpColVerdict"))}</th><th>${esc(t("mpColNote"))}</th><th>${esc(t("mpColData"))}</th></tr></thead><tbody>${hist.map((r) =>
        `<tr><td><a href="${esc(ghProfile(r.reviewer))}" target="_blank" rel="noopener">${esc(r.credit || r.reviewer)}</a></td>
          <td><span class="badge rv-b-${esc(r.verdict)}">${esc(t("rv_" + r.verdict) || r.verdict)}</span>${outcome(r.outcome)}</td>
          <td>${r.proposed_control ? `→ ${esc(r.proposed_control)} ` : ""}${esc(r.comment)}</td>
          <td>${esc(r.data_version)}${(m.date || "") > verDate(r.data_version) && !r.outcome ? ` <span class="badge rv-b-changed">${esc(t("rvChanged"))}</span>` : ""}</td></tr>`).join("")}</tbody></table></div>` : ""}
      <p class="hint">${esc(fmt(t("mpDraft"), reviewLabel(m.review_status), m.mapped_by, m.date))}</p>
      </article>`;
    focusHeading();
  }

  // ------------------------------------------------------------------ texts of the acts (corpus/)
  // The copy each mapping was checked against: where it came from, its edition, and the paragraph a provision cites.
  const corpusRows = (id) => (D.corpus && D.corpus[id]) || [];
  const corpusTexts = (id) => corpusRows(id).filter((r) => r.text === "published" && r.file);
  const textLang = (r) => (/^(eu|intl)\//.test(r.file || "") ? "en" : "uk");
  const hostOf = (u) => { try { return new URL(u).host.replace(/^www\./, ""); } catch (e) { return u || ""; } };
  const textHref = (id, part, ref) => `#/text?lang=${S.lang}&id=${encodeURIComponent(id)}${part ? `&part=${encodeURIComponent(part)}` : ""}${ref ? `&ref=${encodeURIComponent(ref)}` : ""}`;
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
  function corpusLine(s) {
    const rows = corpusRows(s.id);
    if (!rows.length) return "";
    const pub = corpusTexts(s.id);
    return `<p class="muted corpus-line"><b>${esc(t("corpusText"))}:</b> ${provenance(pub[0] || rows[0])}${rows.length > 1 ? ` ${esc(fmt(t("corpusParts"), rows.length))}` : ""}
      · ${pub.length ? `<a href="${textHref(s.id)}">${esc(t("corpusOpen"))}</a>` : esc(t("corpusNoCopy"))}</p>`;
  }
  // the panel beside a mapping: filled from the act's text when it comes into view (see fillParas)
  function paraPanel(src, p) {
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
  function renderText() {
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

  // ------------------------------------------------------------------ translations: Ukrainian editions of a framework
  // Each framework in TR_STDS has its editions in translation_editions.csv (one original, then the Ukrainian ones) and
  // its rows in its own CSV, loaded on first visit. The reader picks two Ukrainian editions; a word diff marks what
  // differs, and a summary counts identical, nearly identical and changed rows per group.
  //   csf-2.0   the English text of controls_csf-2.0.csv beside translations_csf-2.0.csv; functions → categories →
  //             subcategories, compared by the text of each subcategory.
  //   sp800-53  control and enhancement names only (translations_sp800-53.csv, the original edition included), grouped
  //             by family and compared by name; withdrawn controls are shown but not counted.
  const TR_FNS = ["GV", "ID", "PR", "DE", "RS", "RC"];
  const TR_FAMS = ["AC", "AT", "AU", "CA", "CM", "CP", "IA", "IR", "MA", "MP", "PE", "PL", "PM", "PS", "PT", "RA", "SA", "SC", "SI", "SR"];
  // the hub lists every framework; only those in TR_STDS have a comparison so far, the rest are marked «готується»
  const TR_STDS = ["csf-2.0", "sp800-53"];
  const TR_HUB = ["csf-2.0", "sp800-53", "iso27001", "terms"];
  const TR_CFG = {
    "csf-2.0": { fw: "csf-2.0", file: "translations_csf-2.0.csv", groups: TR_FNS, pair: ["ua-ssscip-75-2026", "std-04-002-2026-v"] },
    "sp800-53": { fw: "sp800-53r5", file: "translations_sp800-53.csv", groups: TR_FAMS, pair: ["ua-ndtzi-3.6-006-24", "ai-mt-sp800-53-2026-12"] },
  };
  const TR_PAIR = TR_CFG["csf-2.0"].pair;
  const trCfg = (std) => TR_CFG[std] || TR_CFG["csf-2.0"];
  // an i18n key with a per-framework variant: trTitle → trTitle_sp800-53 where one exists
  const trT = (k) => { const v = `${k}_${S.tr.std}`; return t(v) !== v ? t(v) : t(k); };
  const TR = {}; // std → { p, eds, byEd, ids }
  function loadTranslations(std) {
    const c = trCfg(std), tr = (TR[std] = TR[std] || { p: null, eds: [], byEd: {}, ids: [] });
    if (!tr.p) tr.p = Promise.all([loadCsv("translation_editions.csv"), loadCsv(c.file)]).then(([eds, rows]) => {
      tr.eds = eds.filter((e) => e.framework === c.fw).sort((x, y) => +x.sort - +y.sort);
      const orig = (tr.eds.find((e) => e.kind === "original") || {}).edition;
      rows.forEach((r) => {
        (tr.byEd[r.edition] = tr.byEd[r.edition] || {})[r.id] = r;
        if (r.edition === orig) tr.ids.push(r.id);
      });
    });
    return tr.p;
  }
  // words compared without case and punctuation; the spaces and punctuation stay with the word before them
  const trWords = (s) => (String(s || "").match(/\S+\s*/g) || []).map((raw) => ({ raw, key: raw.toLowerCase().replace(/[’ʼ']/g, "'").replace(/[^\p{L}\p{N}'-]/gu, "") }));
  function trDiff(a, b) {
    const A = trWords(a), B = trWords(b), n = A.length, m = B.length;
    const T = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
      T[i][j] = A[i].key && A[i].key === B[j].key ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
    const keepA = new Array(n).fill(false), keepB = new Array(m).fill(false);
    for (let i = 0, j = 0; i < n && j < m;) {
      if (A[i].key && A[i].key === B[j].key) { keepA[i++] = true; keepB[j++] = true; }
      else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++;
    }
    A.forEach((w, i) => { if (!w.key) keepA[i] = true; }); // a lone dash or bracket is not a change
    B.forEach((w, j) => { if (!w.key) keepB[j] = true; });
    const words = A.filter((w) => w.key).length + B.filter((w) => w.key).length;
    const same = 2 * T[0][0];
    const mark = (ws, keep, tag) => ws.map((w, i) => (keep[i] ? esc(w.raw) : `<${tag}>${esc(w.raw.trimEnd())}</${tag}>${esc(w.raw.slice(w.raw.trimEnd().length))}`)).join("");
    return { a: mark(A, keepA, "del"), b: mark(B, keepB, "ins"), sim: words ? same / words : 1 };
  }
  const trClass = (sim) => (sim >= 0.999 ? "same" : sim >= 0.9 ? "minor" : "changed");
  function renderTranslations() {
    S.tr = S.tr || { std: "", fn: "", a: TR_PAIR[0], b: TR_PAIR[1], only: false };
    if (!S.tr.std) return renderTranslationsHub();
    const std = S.tr.std;
    setTitle(trT("trTitle"));
    app.innerHTML = `<article class="page tr-page"><p class="crumbs"><a href="#/translations?lang=${S.lang}">${esc(t("trHubTitle"))}</a></p><h1>${esc(trT("trTitle"))}</h1><p class="lede">${esc(trT("trLede"))}</p>
      <div id="tr-body"><p class="hint">${esc(t("paraLoading"))}</p></div></article>`;
    focusHeading();
    loadTranslations(std).then(() => { if (S.tr && S.tr.std === std) drawTranslations(); })
      .catch(() => { const box = document.getElementById("tr-body"); if (box) box.innerHTML = `<p class="hint">${esc(t("trError"))}</p>`; });
  }
  function renderTranslationsHub() {
    setTitle(t("trHubTitle"));
    const card = (k) => {
      const live = TR_STDS.includes(k);
      const body = `<h3>${esc(t("trHub_" + k))}</h3><p>${esc(t("trHub_" + k + "D"))}</p>${live ? "" : `<p class="tr-soon">${esc(t("trSoon"))}</p>`}`;
      return live ? `<a class="card" href="#/translations?lang=${S.lang}&std=${k}">${body}</a>` : `<div class="card tr-off" aria-disabled="true">${body}</div>`;
    };
    app.innerHTML = `<article class="page"><h1>${esc(t("trHubTitle"))}</h1><p class="lede">${esc(t("trHubLede"))}</p>
      <div class="cards tr-hub">${TR_HUB.map(card).join("")}</div></article>`;
    focusHeading();
  }
  // The rows of one framework, in a common shape: id, level (a CSS class), counted (in the summary and the «only
  // differing» filter), the English original's cell, and what to compare in each edition (name and/or text).
  function trModel(std, tr, fn) {
    const text = (ed, id) => (tr.byEd[ed] && tr.byEd[ed][id]) || null;
    if (std === "sp800-53") {
      const orig = tr.eds.find((e) => e.kind === "original").edition;
      return tr.ids.filter((id) => !fn || id.startsWith(fn + "-")).map((id) => {
        const o = text(orig, id), wd = o.withdrawn === "yes";
        return { id, level: id.includes("(") ? "enhancement" : "control", wd, counted: !wd, group: id.slice(0, 2), en: esc(o.name), name: true, text: false };
      });
    }
    return (D.controls["csf-2.0"] || []).filter((c) => !fn || c.id === fn || c.id.startsWith(fn + ".")).map((c) => {
      const sub = c.level === "subcategory";
      return { id: c.id, level: c.level, counted: sub, group: c.id.slice(0, 2), en: `${sub ? "" : `<b>${esc(c.name_en)}</b>. `}${esc(c.text_en)}`, name: !sub, text: true };
    });
  }
  function drawTranslations() {
    const box = document.getElementById("tr-body");
    if (S.view !== "translations" || !box || !S.tr || !TR[S.tr.std]) return;
    const q = S.tr, std = q.std, cfg = trCfg(std), tr = TR[std], uk = tr.eds.filter((e) => e.kind !== "original");
    if (!uk.some((e) => e.edition === q.a)) q.a = cfg.pair[0];
    if (!uk.some((e) => e.edition === q.b) || q.b === q.a) q.b = uk.find((e) => e.edition !== q.a).edition;
    const edTitle = (e) => L(e, "title");
    const edLink = (e) => {
      const src = e.source_id && D.sourceById[e.source_id];
      return src ? `<a href="${actHref(src)}">${esc(t("trInRegister"))}</a>` : e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(t("openText"))} ↗</a>` : "";
    };
    const text = (ed, id) => (tr.byEd[ed] && tr.byEd[ed][id]) || null;
    // the share of common words decides the row's class: the text where there is one, else the name
    const diffOf = (m) => {
      const x = text(q.a, m.id), y = text(q.b, m.id);
      if (!x || !y) return null;
      const d = { name: m.name ? trDiff(x.name, y.name) : null, text: m.text ? trDiff(x.text, y.text) : null };
      d.sim = (m.text ? d.text : d.name).sim;
      return d;
    };
    const rows = trModel(std, tr, q.fn);
    const diffs = {};
    rows.forEach((m) => { const d = diffOf(m); if (d) diffs[m.id] = d; });
    // the summary always covers the whole framework, whatever the filter
    const all = q.fn ? trModel(std, tr, "") : rows;
    const tally = cfg.groups.map((g) => {
      const n = { same: 0, minor: 0, changed: 0 };
      all.forEach((m) => { if (m.counted && m.group === g) { const d = diffs[m.id] || diffOf(m); if (d) n[trClass(d.sim)]++; } });
      return [g, n];
    });
    const tot = tally.reduce((s, [, n]) => ({ same: s.same + n.same, minor: s.minor + n.minor, changed: s.changed + n.changed }), { same: 0, minor: 0, changed: 0 });
    const opt = (sel) => uk.map((e) => `<option value="${esc(e.edition)}"${e.edition === sel ? " selected" : ""}>${esc(edTitle(e))}</option>`).join("");
    const fnBtn = (f) => `<button type="button" data-fn="${f}" aria-pressed="${q.fn === f}">${f ? esc(f) : esc(t("trAll"))}</button>`;
    const cols = tr.eds;
    const wdTag = `<span class="tr-wd-tag">${esc(t("trWithdrawn"))}</span>`;
    const cell = (e, m, d) => {
      if (e.kind === "original") return `<td lang="en">${m.en}${m.wd ? ` ${wdTag}` : ""}</td>`;
      const r = text(e.edition, m.id);
      if (!r) return `<td class="tr-none">—</td>`;
      const side = e.edition === q.a ? "a" : e.edition === q.b ? "b" : "";
      const wd = r.withdrawn === "yes" && e.kind !== "machine" ? ` ${wdTag}` : ""; // the machine translation repeats the original's mark
      if (!m.text) return `<td lang="uk"${side ? ` class="tr-${side}"` : ""}>${side && d ? d.name[side] : esc(r.name)}${wd}</td>`;
      const name = m.name ? `<b>${side && d && d.name ? d.name[side] : esc(r.name)}</b>. ` : "";
      return `<td lang="uk"${side ? ` class="tr-${side}"` : ""}>${name}${side && d ? d.text[side] : esc(r.text)}</td>`;
    };
    const body = rows.map((m) => {
      const d = diffs[m.id], cls = d ? trClass(d.sim) : "";
      if (q.only && m.counted && cls === "same") return "";
      if (q.only && std === "sp800-53" && !m.counted) return ""; // withdrawn: not compared
      return `<tr class="tr-${m.level}${m.wd ? " tr-wd" : ""}${cls ? ` tr-${cls}` : ""}"><th scope="row"><code>${esc(m.id)}</code>${d ? `<span class="tr-sim" title="${esc(t("trSimTip"))}">${Math.round(d.sim * 100)}%</span>` : ""}</th>${cols.map((e) => cell(e, m, d)).join("")}</tr>`;
    }).join("");
    box.innerHTML = `<section class="tr-eds"><h2>${esc(t("trEditions"))}</h2><dl>${cols.map((e) => `<dt>${esc(edTitle(e))}</dt>
        <dd>${esc(L(e, "status"))} <span class="hint">${esc(L(e, "rights"))}</span> ${edLink(e)}</dd>`).join("")}</dl></section>
      <section class="tr-controls" aria-label="${esc(t("trCompare"))}">
        <p><label>${esc(t("trCompare"))} <select id="tr-a">${opt(q.a)}</select></label> <label>${esc(t("trWith"))} <select id="tr-b">${opt(q.b)}</select></label>
          <button type="button" class="link-btn" id="tr-swap">${esc(t("trSwap"))}</button></p>
        <p class="tr-fns"><span class="seg" role="group" aria-label="${esc(trT("trFn"))}">${["", ...cfg.groups].map(fnBtn).join("")}</span></p>
        <p><label><input type="checkbox" id="tr-only"${q.only ? " checked" : ""}> ${esc(trT("trOnly"))}</label></p>
        <p class="hint">${esc(t("trLegend"))} <del>${esc(t("trLegendDel"))}</del> <ins>${esc(t("trLegendIns"))}</ins></p></section>
      <section class="tr-sum-wrap"><h2>${esc(t("trSummary"))}</h2><div class="table-wrap"><table class="tr-sum"><thead><tr><th>${esc(trT("trFn"))}</th><th>${esc(t("trSame"))}</th><th>${esc(t("trMinor"))}</th><th>${esc(t("trChanged"))}</th></tr></thead>
        <tbody>${tally.map(([f, n]) => `<tr><th scope="row">${f}</th><td>${n.same}</td><td>${n.minor}</td><td>${n.changed}</td></tr>`).join("")}
        <tr class="tr-total"><th scope="row">${esc(t("trTotal"))}</th><td>${tot.same}</td><td>${tot.minor}</td><td>${tot.changed}</td></tr></tbody></table></div>
        <p class="hint">${esc(trT("trSumNote"))}</p></section>
      <div class="table-wrap"><table class="tr-table"><thead><tr><th>ID</th>${cols.map((e) => `<th>${esc(edTitle(e))}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>`;
    const redraw = () => { writeHash(); drawTranslations(); };
    box.querySelectorAll("[data-fn]").forEach((b) => (b.onclick = () => { q.fn = b.dataset.fn; redraw(); }));
    document.getElementById("tr-a").onchange = (e) => { q.a = e.target.value; if (q.a === q.b) q.b = uk.find((x) => x.edition !== q.a).edition; redraw(); };
    document.getElementById("tr-b").onchange = (e) => { q.b = e.target.value; if (q.a === q.b) q.a = uk.find((x) => x.edition !== q.b).edition; redraw(); };
    document.getElementById("tr-swap").onclick = () => { [q.a, q.b] = [q.b, q.a]; redraw(); };
    document.getElementById("tr-only").onchange = (e) => { q.only = e.target.checked; redraw(); };
  }

  // ------------------------------------------------------------------ review inbox (the maintainer's)
  // Open verdicts from reviews/, grouped for a ruling, as scripts/reviews.py inbox does. The maintainer records an
  // outcome per verdict; it stays in this browser until downloaded as outcomes.csv for scripts/reviews.py apply.
  const INBOX_STATES = ["conflict", "agreed_fix", "needs_ruling", "stale", "orphaned", "ready", "checked_once"];
  const IB = (() => { try { return JSON.parse(store.get("grc-inbox") || "{}") || {}; } catch (e) { return {}; } })();
  IB.o = IB.o || {};
  IB.by = IB.by === "control" ? "control" : "act";
  IB.state = INBOX_STATES.includes(IB.state) ? IB.state : "";
  const saveIB = () => store.set("grc-inbox", JSON.stringify(IB));
  const verdictId = (r) => [r.file, r.provision_id, r.framework, r.control, (r.reviewer || "").toLowerCase()].join("|");
  function inboxState(vs, m) {
    if (vs.some((v) => v.verdict === "missing")) return "needs_ruling"; // a proposal to add: its link may not exist yet
    if (!m) return "orphaned";
    const cur = vs.filter((v) => !v.stale);
    if (!cur.length) return "stale";
    const n = (x) => cur.filter((v) => v.verdict === x).length;
    const fixes = uniq(cur.filter((v) => v.verdict === "wrong" && v.proposed_control).map((v) => v.proposed_control));
    if ((n("correct") && n("wrong")) || fixes.length > 1) return "conflict";
    if (n("wrong") >= 2 && !n("correct") && !n("unsure") && fixes.length === 1) return "agreed_fix";
    if (n("wrong") || n("unsure")) return "needs_ruling";
    return n("correct") >= 2 ? "ready" : "checked_once";
  }
  function inboxData() {
    const items = [];
    let closed = 0;
    const reviewers = new Set();
    Object.entries(D.revByLink || {}).forEach(([k, per]) => {
      if (k.split("|")[1] === SC_FW) return; // risk scenario verdicts are shown on the scenario pages
      const all = Object.values(per);
      all.forEach((r) => reviewers.add((r.reviewer || "").toLowerCase()));
      closed += all.filter((r) => r.outcome).length;
      const open = all.filter((r) => !r.outcome);
      if (!open.length) return;
      const m = D.mapByKey[k];
      const [pid, fw, ctl] = k.split("|");
      const p = D.provById[pid];
      const src = p ? D.sourceById[p.source_id] : D.sourceById[pid.split(":")[0]];
      const vs = open.map((r) => ({ ...r, stale: !!(m && (m.date || "") > verDate(r.data_version)) }))
        .sort((a, b) => a.reviewer.localeCompare(b.reviewer));
      items.push({ k, m, p, src, pid, fw, ctl, vs, state: inboxState(vs, m) });
    });
    // the same re-mapping proposed on several links of one act: one decision may settle them all
    const pat = new Map();
    items.forEach((it) => it.vs.forEach((v) => {
      if (v.verdict !== "wrong" || !v.proposed_control || v.stale || !it.src) return;
      const key = [it.src.id, it.fw, it.ctl, v.proposed_control].join("|");
      const x = pat.get(key) || { src: it.src, fw: it.fw, from: it.ctl, to: v.proposed_control, items: new Set(), who: new Set() };
      x.items.add(it); x.who.add(v.reviewer);
      pat.set(key, x);
    }));
    const candidates = [...pat.values()].filter((x) => x.items.size >= 2).sort((a, b) => b.items.size - a.items.size);
    const multi = items.filter((it) => it.vs.filter((v) => !v.stale).length >= 2);
    const agree = multi.filter((it) => uniq(it.vs.filter((v) => !v.stale).map((v) => v.verdict)).length === 1).length;
    return { items, candidates, closed, reviewers: reviewers.size, multi: multi.length, agree };
  }

  // the two queues of the inbox: verdicts from the reviews, and the questions the AI reviews left to the owner
  const inboxTabs = () => `<p class="ib-tabs">${[["reviews", "ibTabReviews", ""], ["owner", "ibTabOwner", "&tab=owner"]].map(([k, label, q]) =>
    S.ibTab === k ? `<b aria-current="page">${esc(t(label))}</b>` : `<a href="#/inbox?lang=${S.lang}${q}">${esc(t(label))}</a>`).join("")}</p>`;
  function renderInbox() {
    if (S.ibTab === "owner") { renderOwner(); return; }
    setTitle(t("ibTitle"));
    const d = inboxData();
    const count = (st) => d.items.filter((it) => it.state === st).length;
    const ruling = count("conflict") + count("agreed_fix") + count("needs_ruling");
    const openVerdicts = d.items.reduce((n, it) => n + it.vs.length, 0);
    const recorded = Object.keys(IB.o).length;
    const tile = (n, label, cls) => `<div class="rv-tile rv-tile-${cls}"><b>${n}</b><span>${esc(label)}</span></div>`;
    const shown = d.items.filter((it) => !IB.state || it.state === IB.state);
    const sections = INBOX_STATES.filter((st) => (!IB.state || IB.state === st) && count(st)).map((st) => {
      const group = shown.filter((it) => it.state === st);
      const body = inboxGroups(group);
      const calm = st === "ready" || st === "checked_once";
      return `<section class="ib-state ib-${st}"><h2>${esc(t("ib_" + st))} <span class="muted">${group.length}</span></h2><p class="hint">${esc(t("ibHint_" + st))}</p>
        ${calm && !IB.state ? `<details><summary>${esc(fmt(t("ibShow"), group.length))}</summary>${body}</details>` : body}</section>`;
    }).join("");
    app.innerHTML = `<article class="page review inbox">
      <p class="crumbs"><a href="#/contribute?lang=${S.lang}">${esc(t("navContribute"))}</a> › ${esc(t("ibTitle"))}</p>
      <h1>${esc(t("ibTitle"))} <span class="mp-id">${esc(D.meta ? D.meta.version : "")}</span></h1>
      ${inboxTabs()}
      <p class="lead">${esc(t("ibLead"))}</p>
      <div class="rv-tiles">${tile(openVerdicts, fmt(t("ibTileOpen"), d.reviewers), "muted")}${tile(d.items.length, fmt(t("ibTileLinks"), D.mappings.length.toLocaleString(S.lang === "uk" ? "uk-UA" : "en-GB")), "muted")}${tile(ruling, t("ibTileRuling"), "bad")}${tile(d.multi ? Math.round((d.agree / d.multi) * 100) + "%" : "—", fmt(t("ibTileAgree"), d.multi), "ok")}</div>
      ${d.closed ? `<p class="hint">${esc(fmt(t("ibClosed"), d.closed))}</p>` : ""}
      <div class="rv-layout ib-layout">
        <nav class="rv-aside ib-nav" aria-label="${esc(t("ibFilter"))}">
          <div class="ib-by" role="group" aria-label="${esc(t("ibGroupBy"))}">${["act", "control"].map((b) =>
            `<button type="button" class="rv-pill" data-by="${b}" aria-pressed="${IB.by === b}">${esc(t("ibBy_" + b))}</button>`).join("")}</div>
          <ul class="ib-states"><li><button type="button" class="link-btn${IB.state ? "" : " is-on"}" data-st="">${esc(t("ibAll"))} <span>${d.items.length}</span></button></li>
          ${INBOX_STATES.map((st) => `<li><button type="button" class="link-btn${IB.state === st ? " is-on" : ""}" data-st="${st}"${count(st) ? "" : " disabled"}>${esc(t("ib_" + st))} <span>${count(st)}</span></button></li>`).join("")}</ul>
        </nav>
        <div class="ib-main">
          ${d.candidates.map(candidateHtml).join("")}
          ${sections || `<p class="empty">${esc(t("ibEmpty"))}</p>`}
        </div>
      </div>
      <section class="rv-box ib-round" aria-live="polite">${roundHtml(d)}</section>
      </article>`;
    bindInbox(d);
    focusHeading();
  }
  // ------------------------------------------------------------------ owner's decisions (data/owner_questions.csv)
  // What a review could not settle without the owner: a register code, the scope of the set, a rule for all acts, a
  // text to add, or a reading of the law. The owner records a decision here; it stays in this browser until the
  // file is downloaded and committed (tools/review/owner_questions.py keeps recorded decisions when it adds questions).
  const OQ_KINDS = ["реєстр", "обсяг", "правило", "джерело", "тлумачення"];
  const OQ = (() => { try { return JSON.parse(store.get("grc-owner") || "{}") || {}; } catch (e) { return {}; } })();
  OQ.d = OQ.d || {};
  OQ.kind = OQ_KINDS.includes(OQ.kind) ? OQ.kind : "";
  OQ.status = ["open", "decided", "dropped", "all"].includes(OQ.status) ? OQ.status : "open";
  const saveOQ = () => store.set("grc-owner", JSON.stringify(OQ));
  let oqRows = null;
  const oqState = (r) => Object.assign({ status: r.status, decision_uk: r.decision_uk, decided: r.decided }, OQ.d[r.id] || {});
  function renderOwner() {
    setTitle(t("oqTitle"));
    if (!oqRows) {
      app.innerHTML = `<article class="page review inbox"><h1>${esc(t("ibTitle"))}</h1>${inboxTabs()}<p class="hint">${esc(t("paraLoading"))}</p></article>`;
      loadCsv("owner_questions.csv").then((rows) => { oqRows = rows; }).catch(() => { oqRows = []; })
        .then(() => { if (S.view === "inbox" && S.ibTab === "owner") renderOwner(); });
      return;
    }
    const rows = oqRows.map((r) => ({ r, st: oqState(r) }));
    const byStatus = (x) => OQ.status === "all" || x.st.status === OQ.status;
    const shown = rows.filter((x) => byStatus(x) && (!OQ.kind || x.r.kind === OQ.kind));
    const kindN = (k) => rows.filter((x) => byStatus(x) && x.r.kind === k).length;
    const changed = Object.keys(OQ.d).filter((id) => rows.some((x) => x.r.id === id)).length;
    const actLinks = (ids) => ids.split(/[;,]\s*/).filter(Boolean).map((id) => (D.sourceById[id] ? `<a href="${actHref(D.sourceById[id])}">${esc(sourceRef(D.sourceById[id]))}</a>` : esc(id))).join(", ");
    const groups = new Map();
    shown.forEach((x) => { const k = x.r.act || "—"; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
    const card = ({ r, st }) => `<article class="rv-card oq-card oq-${esc(st.status)}" id="oq-${esc(r.id)}">
      <p class="ib-card-head"><code>${esc(r.id)}</code> <span class="badge oq-kind">${esc(t("oqKind_" + r.kind))}</span>${r.review ? ` <span class="hint">${esc(fmt(t("oqReview"), r.review))}</span>` : ""}</p>
      ${r.provisions ? `<p class="hint">${esc(t("oqWhere"))}: <span lang="uk">${esc(r.provisions)}</span></p>` : ""}
      <p class="oq-q" lang="uk">${esc(r.question_uk)}</p>
      <details><summary>${esc(t("oqBasis"))}</summary><p lang="uk">${esc(r.basis_uk)}</p>${r.refs ? `<p class="hint">${esc(t("oqRefs"))}: ${esc(r.refs.split(";").join(", "))}</p>` : ""}</details>
      <div class="oq-decide">
        <label>${esc(t("oqStatus"))} <select data-oq="${esc(r.id)}" data-f="status">${["open", "decided", "dropped"].map((v) => `<option value="${v}"${st.status === v ? " selected" : ""}>${esc(t("oqSt_" + v))}</option>`).join("")}</select></label>
        <label class="oq-dec">${esc(t("oqDecision"))}<textarea rows="2" data-oq="${esc(r.id)}" data-f="decision_uk" lang="uk">${esc(st.decision_uk || "")}</textarea></label>
        ${st.decided ? `<span class="hint">${esc(st.decided)}</span>` : ""}</div></article>`;
    app.innerHTML = `<article class="page review inbox owner">
      <p class="crumbs"><a href="#/contribute?lang=${S.lang}">${esc(t("navContribute"))}</a> › ${esc(t("ibTitle"))}</p>
      <h1>${esc(t("ibTitle"))} <span class="mp-id">${esc(D.meta ? D.meta.version : "")}</span></h1>
      ${inboxTabs()}
      <p class="lead">${esc(t("oqLead"))}</p>
      <div class="rv-tiles">${OQ_KINDS.map((k) => `<div class="rv-tile rv-tile-muted"><b>${kindN(k)}</b><span>${esc(t("oqKind_" + k))}</span></div>`).join("")}</div>
      <div class="rv-layout ib-layout">
        <nav class="rv-aside ib-nav" aria-label="${esc(t("ibFilter"))}">
          <label class="field"><span>${esc(t("oqStatus"))}</span><select id="oq-status">${["open", "decided", "dropped", "all"].map((v) => `<option value="${v}"${OQ.status === v ? " selected" : ""}>${esc(t("oqSt_" + v))} (${v === "all" ? rows.length : rows.filter((x) => x.st.status === v).length})</option>`).join("")}</select></label>
          <ul class="ib-states"><li><button type="button" class="link-btn${OQ.kind ? "" : " is-on"}" data-kind="">${esc(t("ibAll"))} <span>${OQ_KINDS.reduce((n, k) => n + kindN(k), 0)}</span></button></li>
          ${OQ_KINDS.map((k) => `<li><button type="button" class="link-btn${OQ.kind === k ? " is-on" : ""}" data-kind="${k}" title="${esc(t("oqKindHint_" + k))}">${esc(t("oqKind_" + k))} <span>${kindN(k)}</span></button></li>`).join("")}</ul>
          ${OQ.kind ? `<p class="hint">${esc(t("oqKindHint_" + OQ.kind))}</p>` : ""}
        </nav>
        <div class="ib-main">${[...groups.entries()].map(([act, xs]) => `<div class="ib-group"><h3>${actLinks(act)} <span class="muted">${xs.length}</span></h3>${xs.map(card).join("")}</div>`).join("") || `<p class="empty">${esc(t("oqEmpty"))}</p>`}</div>
      </div>
      <section class="rv-box ib-round"><p>${esc(fmt(t("oqChanged"), changed))}</p>
        <p><button type="button" class="btn btn-primary" id="oq-dl"${changed ? "" : " disabled"}>${esc(t("oqDownload"))}</button>
        <button type="button" class="btn btn-quiet" id="oq-clear"${changed ? "" : " hidden"}>${esc(t("oqClear"))}</button></p><p class="hint">${esc(t("oqHow"))}</p></section>
      </article>`;
    app.querySelector("#oq-status").onchange = (e) => { OQ.status = e.target.value; saveOQ(); renderOwner(); };
    app.querySelectorAll("button[data-kind]").forEach((b) => { b.onclick = () => { OQ.kind = b.dataset.kind; saveOQ(); renderOwner(); }; });
    app.querySelectorAll("[data-oq]").forEach((el) => {
      el.onchange = () => {
        const r = oqRows.find((x) => x.id === el.dataset.oq);
        const cur = Object.assign(oqState(r), { [el.dataset.f]: el.value });
        if (cur.status !== "open" && !cur.decided) cur.decided = new Date().toISOString().slice(0, 10);
        if (cur.status === "open") cur.decided = "";
        const same = cur.status === r.status && cur.decision_uk === r.decision_uk && cur.decided === r.decided;
        if (same) delete OQ.d[r.id]; else OQ.d[r.id] = cur;
        saveOQ();
        // the card stays where it is (a filter on «open» would hide it before the decision is typed); the counts follow
        const card = el.closest(".oq-card");
        card.className = `rv-card oq-card oq-${cur.status}`;
        const n = app.querySelector(".ib-round p"); if (n) n.textContent = fmt(t("oqChanged"), Object.keys(OQ.d).length);
        app.querySelector("#oq-dl").disabled = !Object.keys(OQ.d).length;
        app.querySelector("#oq-clear").hidden = !Object.keys(OQ.d).length;
      };
    });
    const dl = app.querySelector("#oq-dl");
    if (dl) dl.onclick = () => {
      const fields = Object.keys(oqRows[0] || {}).filter((k) => !k.startsWith("_"));
      // no BOM: this file goes back into data/, which scripts/validate.py checks
      const text = Papa.unparse(oqRows.map((r) => { const o = {}; fields.forEach((f) => (o[f] = r[f])); return Object.assign(o, OQ.d[r.id] || {}); }), { columns: fields, newline: "\n" }) + "\n";
      download("owner_questions.csv", text, "text/csv;charset=utf-8");
    };
    const clr = app.querySelector("#oq-clear");
    if (clr) clr.onclick = () => { OQ.d = {}; saveOQ(); renderOwner(); };
    focusHeading();
  }
  // by act: act, then control; by control: control across acts, then act
  function inboxGroups(group) {
    const outer = new Map();
    group.forEach((it) => {
      const ctlKey = `${it.fw}|${it.ctl}`;
      const actKey = it.src ? it.src.id : it.pid.split(":")[0];
      const [a, b] = IB.by === "control" ? [ctlKey, actKey] : [actKey, ctlKey];
      if (!outer.has(a)) outer.set(a, new Map());
      const inner = outer.get(a);
      if (!inner.has(b)) inner.set(b, []);
      inner.get(b).push(it);
    });
    const ctlHead = (key) => { const [fw, ctl] = key.split("|"); const c = (D.controlById[fw] || {})[ctl];
      return `<b class="ib-ctl">${esc(ctl)}</b> ${c ? esc(controlName(fw, c)) : ""} <span class="muted">· ${esc(fwLabel(fwRow(fw)))}</span>`; };
    const actHead = (id) => { const src = D.sourceById[id]; return src ? `<a href="${actHref(src)}">${esc(sourceRef(src))}</a>` : esc(id); };
    return [...outer.entries()].sort((x, y) => x[0].localeCompare(y[0])).map(([a, inner]) =>
      `<div class="ib-group"><h3>${IB.by === "control" ? ctlHead(a) : actHead(a)}</h3>${[...inner.entries()].map(([b, its]) =>
        `<p class="ib-sub">${IB.by === "control" ? actHead(b) : ctlHead(b)}</p>${its.map(inboxCard).join("")}`).join("")}</div>`).join("");
  }
  function inboxCard(it) {
    const head = it.p
      ? `<span>${esc(L(it.p, "ref"))}</span> <code>${esc(it.pid)}</code>${it.m ? ` · <a href="${mappingHref(it.m)}">${esc(t("rvDetails"))}</a>` : ""}${it.src ? discussLinks(it.src, " · ") : ""}`
      : `<code>${esc(it.pid)}</code> · ${esc(t("ibGone"))}`;
    const rows = it.vs.map((v) => {
      const id = verdictId(v), o = IB.o[id] || {};
      const kind = (o.o || "").split(":")[0];
      return `<tr><td><a href="${esc(ghProfile(v.reviewer))}" target="_blank" rel="noopener">${esc(v.reviewer)}</a>${v.credit ? `<br><span class="hint">${esc(v.credit)}</span>` : ""}</td>
        <td><span class="badge rv-b-${esc(v.verdict)}">${esc(t("rv_" + v.verdict))}</span>${v.stale ? ` <span class="badge rv-b-changed">${esc(t("rvChanged"))}</span>` : ""}</td>
        <td>${v.proposed_control ? `→ <b>${esc(v.proposed_control)}</b> ` : ""}${esc(v.comment)}<br><span class="hint">${esc(v.data_version)} · ${esc(v.file)}</span></td>
        <td class="ib-outcome"><label class="sr-only" for="o-${esc(id)}">${esc(t("ibOutcome"))}</label>
          <select id="o-${esc(id)}" data-oid="${esc(id)}">${["", "accepted", "rejected", "superseded"].map((x) =>
            `<option value="${x}"${kind === x ? " selected" : ""}>${esc(x ? t("mpOutcome_" + x) : t("ibOpen"))}</option>`).join("")}</select>
          ${kind === "superseded" ? `<input type="text" data-dec="${esc(id)}" value="${esc((o.o || "").split(":")[1] || "")}" placeholder="${esc(t("ibDecisionId"))}" aria-label="${esc(t("ibDecisionId"))}" list="ib-decisions">` : ""}
          ${kind ? `<input type="text" data-note="${esc(id)}" value="${esc(o.note || "")}" placeholder="${esc(t("ibNote"))}" aria-label="${esc(t("ibNote"))}">` : ""}</td></tr>`;
    }).join("");
    return `<article class="rv-card ib-card ib-card-${it.state}"><p class="ib-card-head">${head}</p>
      <div class="table-wrap"><table class="rv-table"><tbody>${rows}</tbody></table></div>
      <p class="rv-actions"><button type="button" class="btn" data-all="${esc(it.k)}" data-o="accepted">${esc(t(it.state === "agreed_fix" ? "ibAcceptFix" : "ibAcceptAll"))}</button>
        <button type="button" class="btn" data-all="${esc(it.k)}" data-o="rejected">${esc(t("ibRejectAll"))}</button></p></article>`;
  }
  function candidateHtml(c) {
    const its = [...c.items];
    return `<section class="ib-cand"><div><b>${esc(fmt(t("ibCandH"), its.length))}</b>
      <p>${esc(sourceRef(c.src))}: ${esc(c.from)} → ${esc(c.to)} · ${esc(its.map((it) => L(it.p, "ref")).join("; "))} · ${esc([...c.who].join(", "))}</p></div>
      <details><summary class="btn">${esc(t("ibDraft"))}</summary><p class="hint">${esc(t("ibDraftHint"))}</p><textarea readonly rows="3" class="rv-pre">${esc(decisionDraft(c))}</textarea></details></section>`;
  }
  // a row for data/decisions.csv the maintainer completes and adds; its id then closes the verdicts as superseded
  function decisionDraft(c) {
    const its = [...c.items];
    const n = Object.values(D.decById).filter((x) => /^REV-R\d+$/.test(x.id)).length + 1;
    const refs = (lang) => its.map((it) => it.p[`ref_${lang}`] || it.p.ref_uk).join("; ");
    const why = uniq(its.flatMap((it) => it.vs.filter((v) => v.verdict === "wrong" && v.proposed_control === c.to).map((v) => v.comment)).filter(Boolean)).join(" / ");
    const uk = `${c.src.short_ref_uk || c.src.id}, ${refs("uk")}: зіставлення з ${c.from} замінити на ${c.to}. [Обґрунтування] (рецензії: ${why})`;
    const en = `${c.src.short_ref_en || c.src.short_ref_uk || c.src.id}, ${refs("en")}: map to ${c.to} instead of ${c.from}. [Reasoning] (reviews: ${why})`;
    return [["id", "kind", "status", "date", "statement_uk", "statement_en"], [`REV-R${n}`, "assumption", "proposed", new Date().toISOString().slice(0, 10), uk, en]]
      .map((r) => r.map(csvCell).join(",")).join("\n");
  }
  function roundRows() {
    const byId = new Map();
    (D.reviews || []).forEach((r) => byId.set(verdictId(r), r));
    return Object.entries(IB.o).map(([id, o]) => ({ r: byId.get(id), o })).filter((x) => x.r && x.o.o && !/:$/.test(x.o.o));
  }
  function roundHtml() {
    const rows = roundRows();
    const fixes = uniq(rows.filter((x) => x.o.o === "accepted" && x.r.verdict === "wrong" && x.r.proposed_control)
      .map((x) => `${x.r.provision_id} · ${x.r.control} → ${x.r.proposed_control}`));
    return `<h2>${esc(t("ibRoundH"))}</h2>
      <p>${esc(fmt(t("ibRoundCount"), rows.length))}</p>
      ${fixes.length ? `<p><b>${esc(t("ibRoundFixes"))}</b></p><ul class="ib-fixes">${fixes.map((f) => `<li><code>${esc(f)}</code></li>`).join("")}</ul>` : ""}
      <p class="rv-actions"><button type="button" class="btn btn-primary" id="ib-dl"${rows.length ? "" : " disabled"}>${esc(t("ibRoundDl"))}</button>
        <button type="button" class="link-btn" id="ib-clear"${Object.keys(IB.o).length ? "" : " disabled"}>${esc(t("ibRoundClear"))}</button></p>
      <p class="hint">${esc(t("ibRoundHow"))}</p><pre class="rv-pre">python3 scripts/reviews.py apply outcomes.csv --dry-run
python3 scripts/reviews.py apply outcomes.csv
python3 scripts/reviews.py ops --out ops.jsonl
REVIEW_BY="human review" python3 tools/review/apply_ops.py . ops.jsonl</pre>`;
  }
  function bindInbox() {
    // redraw after the event has finished (a change fires on blur), keeping the scroll position
    let queued = false;
    const again = () => {
      saveIB();
      if (queued) return;
      queued = true;
      setTimeout(() => { queued = false; const y = window.scrollY; renderInbox(); window.scrollTo(0, y); }, 0);
    };
    app.querySelectorAll("[data-by]").forEach((b) => { b.onclick = () => { IB.by = b.dataset.by; again(); }; });
    app.querySelectorAll("[data-st]").forEach((b) => { b.onclick = () => { IB.state = b.dataset.st; again(); }; });
    app.querySelectorAll("[data-oid]").forEach((s) => {
      s.onchange = () => {
        const id = s.dataset.oid;
        if (!s.value) delete IB.o[id];
        else IB.o[id] = { ...(IB.o[id] || {}), o: s.value === "superseded" ? "superseded:" : s.value };
        again();
      };
    });
    app.querySelectorAll("[data-dec]").forEach((x) => { x.onchange = () => { IB.o[x.dataset.dec].o = `superseded:${x.value.trim()}`; again(); }; });
    app.querySelectorAll("[data-note]").forEach((x) => { x.oninput = () => { IB.o[x.dataset.note].note = x.value; saveIB(); }; });
    app.querySelectorAll("[data-all]").forEach((b) => {
      b.onclick = () => {
        Object.values((D.revByLink || {})[b.dataset.all] || {}).filter((r) => !r.outcome).forEach((r) => {
          const id = verdictId(r);
          IB.o[id] = { ...(IB.o[id] || {}), o: b.dataset.o };
        });
        again();
      };
    });
    const dl = app.querySelector("#ib-dl");
    if (dl) dl.onclick = () => {
      const head = ["file", "provision_id", "framework", "control", "reviewer", "outcome", "note"];
      const rows = roundRows().map(({ r, o }) => [r.file, r.provision_id, r.framework, r.control, r.reviewer, o.o, (o.note || "").trim()]);
      download("outcomes.csv", [head, ...rows].map((x) => x.map(csvCell).join(",")).join("\n") + "\n", "text/csv;charset=utf-8");
    };
    const clear = app.querySelector("#ib-clear");
    if (clear) clear.onclick = () => { IB.o = {}; again(); };
    if (!document.getElementById("ib-decisions")) {
      const dlist = document.createElement("datalist");
      dlist.id = "ib-decisions";
      dlist.innerHTML = Object.values(D.decById).map((x) => `<option value="${esc(x.id)}"></option>`).join("");
      document.body.appendChild(dlist);
    }
  }

  // One GitHub Discussion per act, found by the act's id in its title. Off until Discussions is enabled and
  // config.js names the category (discussions: "<category slug>").
  function discussLinks(src, lead) {
    const repo = (CFG.repoUrl || "").replace(/\/$/, "");
    if (!repo || !CFG.discussions || !src) return "";
    const find = `${repo}/discussions?discussions_q=${encodeURIComponent(`${src.id} in:title`)}`;
    const page = `${location.origin}${location.pathname}${actHref(src)}`;
    const start = `${repo}/discussions/new?category=${encodeURIComponent(CFG.discussions)}&title=${encodeURIComponent(`${src.id}: ${rawRef(src)}`)}&body=${encodeURIComponent(fmt(t("discussBody"), sourceRef(src), page))}`;
    return `${lead || ""}<span class="discuss">${esc(t("discussAct"))}: <a href="${esc(find)}" target="_blank" rel="noopener">${esc(t("discussFind"))}</a> · <a href="${esc(start)}" target="_blank" rel="noopener">${esc(t("discussStart"))}</a></span>`;
  }

  // ------------------------------------------------------------------ exports
  // a cell that starts like a formula (=, +, -, @) is written as text: assets/js/safe.js, SECURITY.md
  function csvCell(v) { return KrSafe.csvCell(v); }
  function download(name, content, type) {
    const blob = content instanceof Blob ? content : new Blob([content], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function downloadCsv(name, header, rows) {
    const text = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
    download(name, "﻿" + text, "text/csv;charset=utf-8"); // BOM so Excel reads Cyrillic
  }
  let xlsxLoading = null;
  function loadXlsx() {
    if (window.XLSX) return Promise.resolve();
    if (!xlsxLoading) xlsxLoading = new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = "assets/vendor/xlsx.mini.min.js";
      s.onload = ok; s.onerror = () => fail(new Error("xlsx"));
      document.head.appendChild(s);
    });
    return xlsxLoading;
  }
  function downloadXlsx(name, sheet, header, rows, widths) {
    return downloadWorkbook(name, [{ name: sheet, header, rows, widths }]);
  }
  // Several sheets, each with filters on and its header (and first column) frozen. SheetJS CE does not write frozen
  // panes, so the sheet XML is patched in the finished file. Without opts.noAbout an "about" sheet is added.
  const XLSX_CELL_MAX = 32767;
  async function downloadWorkbook(name, sheets, opts = {}) {
    const fw = S.fw, sectors = S.sectors.join(", ") || "all"; // read before the await
    await loadXlsx();
    const wb = XLSX.utils.book_new();
    const all = sheets.map((sh) => ({ freeze: [1, 1], ...sh }));
    all.forEach(({ name: sheet, header, rows, widths, noFilter, links }) => {
      if (!rows.length) rows = [header.map(() => "")];
      // Excel refuses a cell longer than 32,767 characters (SheetJS throws, so the whole download failed for large
      // profiles): such a cell is cut, with a note that the CSV has the full text
      rows = rows.map((row) => row.map((v, c) => {
        if (typeof v !== "string" || v.length <= XLSX_CELL_MAX) return v;
        console.warn(`xlsx: cut ${sheet} / ${header[c]}: ${v.length} characters`);
        const note = t("xlsxCellCut");
        return v.slice(0, XLSX_CELL_MAX - note.length - 2).replace(/\s+\S*$/, "") + "… " + note;
      }));
      const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
      // columns whose https values become clickable links
      (links || []).forEach((c) => rows.forEach((row, y) => {
        const v = row[c], cell = ws[XLSX.utils.encode_cell({ r: y + 1, c })];
        if (cell && typeof v === "string" && v.startsWith("https://")) cell.l = { Target: v };
      }));
      ws["!cols"] = (widths || header.map(() => 24)).map((w) => ({ wch: w }));
      if (!noFilter) ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: header.length - 1 } }) };
      XLSX.utils.book_append_sheet(wb, ws, sheet.slice(0, 31));
    });
    if (!opts.noAbout) {
      const ai = D.mappings.filter((m) => m.framework_id === fw && m.review_status === "ai_draft").length;
      const meta = [["note", ai ? t("aiFileNote") : ""], ["version", D.meta ? D.meta.version : ""], ["date", new Date().toISOString().slice(0, 10)], ["framework", fw], ["sectors", sectors], ["url", location.href]];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(meta), "about");
      all.push({ freeze: [0, 0] });
    }
    let out = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    try {
      const zip = XLSX.CFB.read(new Uint8Array(out), { type: "array" });
      all.forEach(({ freeze: [x, y], lists, rows }, i) => {
        if (!x && !y && !(lists && lists.length)) return;
        const e = XLSX.CFB.find(zip, `/xl/worksheets/sheet${i + 1}.xml`);
        if (!e) return;
        let xml = new TextDecoder().decode(new Uint8Array(e.content));
        if (x || y) {
          const cell = XLSX.utils.encode_cell({ r: y, c: x });
          const pane = x && y ? "bottomRight" : y ? "bottomLeft" : "topRight";
          xml = xml.replace(/<sheetView([^>]*)\/>/,
            `<sheetView$1><pane${x ? ` xSplit="${x}"` : ""}${y ? ` ySplit="${y}"` : ""} topLeftCell="${cell}" activePane="${pane}" state="frozen"/><selection pane="${pane}" activeCell="${cell}" sqref="${cell}"/></sheetView>`);
        }
        // drop-down lists (SheetJS CE does not write data validation): a whole data column, or one cell by ref
        if (lists && lists.length) {
          const dv = lists.map((l) => {
            const col = XLSX.utils.encode_col(l.col || 0);
            const ref = l.ref || `${col}2:${col}${Math.max(2, (rows || []).length + 1)}`;
            return `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${ref}"><formula1>"${l.values.join(",")}"</formula1></dataValidation>`;
          }).join("");
          const block = `<dataValidations count="${lists.length}">${dv}</dataValidations>`;
          const at = xml.search(/<(hyperlinks|printOptions|pageMargins|pageSetup|headerFooter|rowBreaks|colBreaks|customProperties|cellWatches|ignoredErrors|smartTags|drawing|legacyDrawing|picture|oleObjects|controls|webPublishItems|tableParts|extLst)[ >\/]/); // schema order: before all of these
          xml = at >= 0 ? xml.slice(0, at) + block + xml.slice(at) : xml.replace("</worksheet>", block + "</worksheet>");
        }
        e.content = new TextEncoder().encode(xml);
        e.size = e.content.length;
      });
      out = XLSX.CFB.write(zip, { fileType: "zip", type: "array" });
    } catch (err) { /* the file still opens, only without frozen panes */ }
    const bytes = out instanceof ArrayBuffer || ArrayBuffer.isView(out) ? new Uint8Array(out.buffer || out) : new Uint8Array(out);
    if (opts.bytes) return bytes; // for a file that goes inside a zip
    download(name, new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  }
  const stamp = () => `${S.fw}${S.sectors.length ? "_" + S.sectors.join("-") : ""}_${new Date().toISOString().slice(0, 10)}`;

  // ------------------------------------------------------------------ risk scenarios (work in progress)
  // data/risk-scenarios.json (built from data/risk-scenarios.yaml): who exploits which weakness, in which kind of
  // system, to gain what, and the control objectives that would have prevented or detected it. Likelihood, impact and
  // applicability stay with the reader. Loaded on the first visit to #/scenarios only.
  const SC_FW = "scenario"; // reviews/*.csv: provision_id scenario:S1, framework scenario, control statement or CO1...
  const SC = (() => { try { return JSON.parse(store.get("grc-scenarios") || "{}") || {}; } catch (e) { return {}; } })();
  SC.v = SC.v || {}; SC.pick = SC.pick || null; SC.p = SC.p || {};
  const saveSC = () => store.set("grc-scenarios", JSON.stringify(SC));
  let scData = null, scLoading = null;
  function loadScenarios() {
    if (!scLoading) scLoading = fetch("data/risk-scenarios.json", { cache: "no-cache" })
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((d) => { scData = d; d.byId = Object.fromEntries(d.scenarios.map((s) => [s.id, s])); return d; })
      .catch((e) => { scLoading = null; throw e; });
    return scLoading;
  }
  const scHref = (o = {}) => {
    const p = new URLSearchParams({ lang: S.lang });
    Object.entries(o).forEach(([k, v]) => { if (v) p.set(k, v); });
    return `#/scenarios?${p}`;
  };
  const scList = (name, key) => (scData.lists[name][key] || {})[S.lang] || key;
  const siteBase = () => location.origin + location.pathname.replace(/[^/]*$/, "");
  // the version a reviewer saw: the scenario's own date (the data version of the acts says nothing about it)
  const scVersion = (s) => `data-${s.changed.replace(/-/g, ".")}`;
  // review state of one part of a scenario, as for mappings: two confirmations make it reviewed, an open
  // «wrong» or «unsure» puts it under discussion; a verdict given before the scenario last changed does not count
  function scState(s, part) {
    const all = Object.values((D.revByLink || {})[linkKey(`${SC_FW}:${s.id}`, SC_FW, part)] || {});
    const live = all.filter((r) => !/^(rejected|superseded)/.test(r.outcome || "") && !(!r.outcome && s.changed > verDate(r.data_version)));
    const yes = live.filter((r) => r.verdict === "correct").length;
    const against = live.filter((r) => !r.outcome && r.verdict !== "correct").length;
    return { state: against ? "disputed" : yes >= 2 ? "reviewed" : yes ? "checked" : "", all };
  }
  const scBadge = (st) => `<span class="badge ${st ? "rs-" + st : "sc-ai"}">${esc(st ? t("rs_" + st) : t("scAiDraft"))}</span>`;
  function scWip() {
    return `<p class="sc-wip" role="note"><span class="badge sc-wip-badge">${esc(t("scWip"))}</span> ${esc(scData ? scData.meta["note_" + S.lang] || scData.meta.note_uk : t("scWipNote"))}</p>`;
  }
  // The library of scenarios (Explore), one scenario with its review form, and the proposal form (Contribute)
  function renderScenarios() {
    const head = S.sid ? t("scLibTitle") : t(S.stab === "propose" ? "scTab_propose" : "scLibTitle");
    if (!scData) {
      app.innerHTML = `<article class="page review scenarios"><h1>${esc(head)}</h1><p class="muted">${esc(t("loading"))}</p></article>`;
      loadScenarios().then(() => { if (S.view === "scenarios") renderScenarios(); })
        .catch((e) => { app.innerHTML = `<article class="page"><h1>${esc(head)}</h1><p class="notice">${esc(t("scLoadErr"))} ${esc(e.message)}</p></article>`; });
      return;
    }
    const s = S.sid && scData.byId[S.sid];
    const crumbs = S.stab === "propose" && !S.sid
      ? `<p class="crumbs"><a href="#/contribute?lang=${S.lang}">${esc(t("navContribute"))}</a> › ${esc(t("scTab_propose"))}</p>`
      : s ? "" : `<p class="crumbs">${esc(t("navExplore"))} › ${esc(t("scLibTitle"))}</p>`;
    const body = s ? scenarioHtml(s) : S.sid ? `<p class="notice">${esc(fmt(t("scUnknown"), S.sid))}</p>`
      : S.stab === "propose" ? scProposeHtml() : scLibraryHtml();
    app.innerHTML = `<article class="page review scenarios">${crumbs}${s ? "" : `<h1>${esc(head)}</h1>`}
      ${s ? "" : rkStatus(true)}${body}</article>`;
    if (s) { setTitle(`${s.id} ${s["title_" + S.lang]}`); bindScenarioReview(s); }
    else {
      setTitle(head);
      if (S.stab === "propose") bindScPropose(); else bindScLibrary();
    }
    focusHeading();
  }

  function scFiltered() {
    const q = (S.scq || "").toLowerCase().trim();
    return scData.scenarios.filter((s) => (!S.scClass || s.system_classes.includes(S.scClass)) && (!S.scGain || s.gain === S.scGain)
      && (!q || [s.id, s.title_en, s.title_uk, s.statement_en, s.statement_uk, s.event_en, s.event_uk].join(" ").toLowerCase().includes(q)));
  }
  function scClassOptions(sel, withCount) {
    const groups = {};
    Object.entries(scData.lists.system_classes).forEach(([k, v]) => (groups[v.group] = groups[v.group] || []).push([k, v]));
    return Object.entries(groups).map(([g, items]) => `<optgroup label="${esc(t("scGroup_" + g))}">${items.map(([k, v]) => {
      const n = scData.scenarios.filter((s) => s.system_classes.includes(k)).length;
      return `<option value="${esc(k)}"${sel === k ? " selected" : ""}>${esc(v[S.lang])}${withCount ? ` (${n})` : ""}</option>`;
    }).join("")}</optgroup>`).join("");
  }
  function scCard(s) {
    const st = scState(s, "statement").state;
    return `<li class="sc-card"><h2><a href="${scHref({ id: s.id })}"><span class="mp-id">${esc(s.id)}</span> ${esc(s["title_" + S.lang])}</a></h2>
      <p class="sc-stmt">${esc(s["statement_" + S.lang])}</p>
      <p class="sc-meta"><span class="sc-gain sc-gain-${esc(s.gain)}">${esc(scList("gains", s.gain))}</span>
        ${s.system_classes.map((c) => `<a class="sc-chip" href="${scHref({ cls: c })}">${esc(scList("system_classes", c))}</a>`).join("")}
        <span class="muted">${esc(fmt(t("scObjCount"), s.objectives.length))} · v${s.version} · ${esc(s.changed)}</span> ${scBadge(st)}</p></li>`;
  }
  function scLibraryHtml() {
    const list = scFiltered();
    const gains = Object.keys(scData.lists.gains);
    const paths = (scData.paths || []).map((p) => `<li><b>${esc(p.profile)}</b> → ${esc(scList("gains", p.objective))}: ${scLinkIds(p["steps_" + S.lang])}<br><span class="hint">${esc(p["note_" + S.lang])}</span></li>`).join("");
    return `<p class="lead">${esc(t("scLead"))}</p>
      <p class="sc-formula">${esc(t("scFormula"))}</p>
      <div class="sc-filters">
        <label class="field"><span>${esc(t("scClass"))}</span><select id="sc-class"><option value="">${esc(fmt(t("scAllClasses"), scData.scenarios.length))}</option>${scClassOptions(S.scClass, true)}</select></label>
        <div class="field"><span>${esc(t("scGain"))}</span><div class="sc-pills" role="group">${["", ...gains].map((g) =>
          `<button type="button" class="rv-pill" data-gain="${esc(g)}" aria-pressed="${(S.scGain || "") === g}">${esc(g ? scList("gains", g) : t("scAny"))}</button>`).join("")}</div></div>
        <label class="field"><span>${esc(t("search"))}</span><input id="sc-q" type="search" value="${esc(S.scq || "")}"></label>
      </div>
      <p class="hint" role="status">${esc(fmt(t("scShown"), list.length, scData.scenarios.length))}</p>
      <ul class="sc-list">${list.map(scCard).join("") || `<li class="empty">${esc(t("scNone"))}</li>`}</ul>
      ${paths ? `<h2>${esc(t("scPathsH"))}</h2><p class="hint">${esc(t("scPathsHint"))}</p><ul class="sc-paths">${paths}</ul>` : ""}
      <p class="hint">${esc(t("scLibToWizard"))} <a href="${craftHref("landscape")}">${esc(t("ps_threats"))}</a> · <a href="${scHref({ tab: "propose" })}">${esc(t("scTab_propose"))}</a></p>`;
  }
  const scLinkIds = (text) => esc(text).replace(/\bS(\d+)\b/g, (m) => (scData.byId[m] ? `<a href="${scHref({ id: m })}">${m}</a>` : m));
  function bindScLibrary() {
    const cls = app.querySelector("#sc-class"), q = app.querySelector("#sc-q");
    cls.onchange = () => { S.scClass = cls.value; render(); };
    app.querySelectorAll("button[data-gain]").forEach((b) => { b.onclick = () => { S.scGain = b.dataset.gain; render(); }; });
    let timer;
    q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { S.scq = q.value; const pos = q.selectionStart; render(); const n = app.querySelector("#sc-q"); n.focus(); n.setSelectionRange(pos, pos); }, 250); };
  }

  // one scenario: the statement taken apart, how it unfolded, the weaknesses, the objectives with their crosswalks,
  // where it was seen, sources and history, and a review form attributed to a GitHub login
  function scenarioHtml(s) {
    const lang = S.lang, iso = D.controlById ? D.controlById["iso27001-2022"] || {} : {};
    const parts = [["scWho", scList("actors", s.actor)], ["scExploits", s["exploits_" + lang]], ["scWhere", s["in_" + lang]],
      ["scToGain", `${s["gain_" + lang]} (${scList("gains", s.gain)})`], ["scAffects", s.affects.map((a) => scList("affects", a)).join(", ")]];
    const isoCell = (ids) => ids.map((c) => `<span class="sc-iso" title="${esc(iso[c] ? L(iso[c], "name") : "")}"><a href="#/controls?lang=${lang}&fw=iso27001-2022&q=${encodeURIComponent(c)}">${esc(c)}</a>${iso[c] ? ` <span class="muted">${esc(L(iso[c], "name"))}</span>` : ""}</span>`).join("<br>");
    const objRows = s.objectives.map((o) => `<tr><th scope="row">${esc(o.id)}</th><td><b>${esc(o[lang])}</b><br><span class="hint">${esc(t("scGapPrefix"))} ${esc(o["gap_" + lang])}</span></td>
      <td>${isoCell(o.iso)}</td><td>${esc((o.nist || []).join(", ") || "—")}</td><td>${esc((o.cis || []).join(", ") || "—")}</td>
      <td>${esc(t("scCsf_" + o.csf))}</td><td>${scBadge(scState(s, o.id).state)}</td></tr>`).join("");
    const attack = (s.attack || []).map((x) => `<a href="https://attack.mitre.org/techniques/${esc(x.replace(".", "/"))}/" target="_blank" rel="noopener">${esc(x)}</a>`).join(", ");
    const profiles = (scData.profiles || []).filter((p) => (p.scenarios || []).includes(s.id));
    const paths = (scData.paths || []).filter((p) => new RegExp(`\\b${s.id}\\b`).test(p.steps_en));
    const ids = scData.scenarios.map((x) => x.id), i = ids.indexOf(s.id);
    const nav = (j, k) => (ids[j] ? `<a href="${scHref({ id: ids[j] })}">${esc(t(k))} ${ids[j]}</a>` : "<span></span>");
    return `<p class="crumbs">${esc(t("navExplore"))} › <a href="${scHref()}">${esc(t("scLibTitle"))}</a> › ${esc(s.id)}</p>
      <h1><span class="mp-id sc-id">${esc(s.id)}</span> ${esc(s["title_" + lang])} <span class="badge">v${s.version}</span> ${scBadge(scState(s, "statement").state)}</h1>
      <section class="sc-statement" aria-labelledby="sc-st-h"><h2 id="sc-st-h">${esc(t("scStatementH"))}</h2>
        <p class="sc-sentence">${esc(s["statement_" + lang])}</p>
        <dl class="sc-parts">${parts.map(([k, v]) => `<div><dt>${esc(t(k))}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
        <p class="sc-meta">${s.system_classes.map((c) => `<a class="sc-chip" href="${scHref({ cls: c })}">${esc(scList("system_classes", c))}</a>`).join("")}
          <span class="sc-chip sc-chip-plain">${esc(scList("threat_actions", s.threat_action))}</span>
          ${(s.sectors || []).length ? `<span class="muted">${esc(t("scSectors"))} ${esc(s.sectors.join(", "))}</span>` : ""}</p></section>
      <h2>${esc(t("scEventH"))}</h2><p>${esc(s["event_" + lang])}</p>
      <h2>${esc(t("scVulnH"))}</h2><ul>${s.vulnerabilities.map((v) => `<li>${esc(v[lang])}</li>`).join("")}</ul>
      <h2>${esc(t("scObjH"))}</h2><p class="hint">${esc(t("scObjHint"))}</p>
      <div class="table-wrap"><table class="sc-obj"><thead><tr><th>#</th><th>${esc(t("scObjCol"))}</th><th>ISO/IEC 27001:2022</th><th>NIST SP 800-53</th><th>CIS v8.1</th><th>${esc(t("scCsfCol"))}</th><th>${esc(t("scStatusCol"))}</th></tr></thead><tbody>${objRows}</tbody></table></div>
      ${attack ? `<p class="hint">MITRE ATT&amp;CK: ${attack}</p>` : ""}
      ${scExplainHtml(s)}
      <section class="sc-left"><h2>${esc(t("scLeftH"))}</h2><p>${esc(t("scLeft"))}</p></section>
      ${profiles.length ? `<h2>${esc(t("scSeenH"))}</h2><ul>${profiles.map((p) => `<li><b>${esc(p.id)}</b>: ${esc(p["confidence_" + lang])}. ${esc(t("scAlso"))} ${scLinkIds(p.scenarios.filter((x) => x !== s.id).join(", ") || "—")}</li>`).join("")}</ul>` : ""}
      ${paths.length ? `<ul class="sc-paths">${paths.map((p) => `<li>${esc(t("scPath"))} ${esc(scList("gains", p.objective))}: ${scLinkIds(p["steps_" + lang])}<br><span class="hint">${esc(p["note_" + lang])}</span></li>`).join("")}</ul>` : ""}
      <h2>${esc(t("scSourcesH"))}</h2><ul>${s.sources.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.ref)}</a> <span class="muted">(${esc(x.date)}, ${esc(t("scVia"))} ${esc(x.via)})</span></li>`).join("")}</ul>
      <h2>${esc(t("scHistoryH"))}</h2><ul>${s.history.slice().reverse().map((h) => `<li>v${h.version}, ${esc(h.date)}: ${esc(h[lang])}</li>`).join("")}</ul>
      ${scReviewHtml(s)}
      <p class="sc-prevnext">${nav(i - 1, "scPrev")}${nav(i + 1, "scNext")}</p>`;
  }

  // "Explanation" (issue 129), folded: how the attack unfolds, why these objectives (each with what stays open without
  // it), questions for likelihood and impact, an example register entry, and the source; an AI draft like the scenario
  function scExplainHtml(s) {
    const ex = s.explain, lang = S.lang;
    if (!ex) return "";
    const li = (xs) => (xs || []).map((x) => `<li>${scLinkIds(x)}</li>`).join("");
    return `<details class="sc-explain"><summary>${esc(t("scExplainH"))} <span class="badge">${esc(t("scExplainAi"))}</span></summary>
      <p class="hint">${esc(t("scExplainHint"))} <a href="#/guide?c=scenario">${esc(t("ch_scenario"))}</a></p>
      <h3>${esc(t("scExSteps"))}</h3><ol>${li(ex["steps_" + lang])}</ol>
      <h3>${esc(t("scExWhy"))}</h3><p>${scLinkIds(ex["why_" + lang])}</p>
      <ul>${s.objectives.map((o) => `<li><b>${esc(o.id)}</b> ${esc(o[lang])}. <span class="hint">${esc(t("scExWithout"))} ${esc(o["gap_" + lang])}.</span></li>`).join("")}</ul>
      <h3>${esc(t("scExApply"))}</h3><p>${esc(t("scExLikelihood"))}</p><ul>${li(ex["likelihood_" + lang])}</ul>
      <p>${esc(t("scExImpact"))}</p><ul>${li(ex["impact_" + lang])}</ul>
      <p>${esc(t("scExRegister"))}</p><blockquote class="sc-ex-reg">${scLinkIds(ex["register_" + lang])}</blockquote>
      <h3>${esc(t("scExSource"))}</h3><ul>${s.sources.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.ref)}</a> <span class="muted">(${esc(x.date)}, ${esc(t("scVia"))} ${esc(x.via)})</span></li>`).join("")}</ul>
    </details>`;
  }

  // the review form: a verdict on the statement and on each objective, attributed to a GitHub login, sent as a CSV to
  // reviews/ through GitHub's "new file" page; the same log as mapping reviews, so the same CI check applies
  const scParts = (s) => [["statement", t("scStatementH")], ...s.objectives.map((o) => [o.id, `${o.id}: ${o[S.lang]}`])];
  const scKey = (s, part) => `${s.id}|${part}`;
  function scMarked(s) { return scParts(s).map(([p]) => p).filter((p) => (SC.v[scKey(s, p)] || {}).v); }
  function scProblems(s) {
    const out = [];
    if (!LOGIN_RE.test((RV.login || "").trim())) out.push(t("rvNeedLogin"));
    const ms = scMarked(s);
    if (!ms.length) out.push(t("rvNeedVerdict"));
    if (ms.some((p) => { const v = SC.v[scKey(s, p)]; return v.v !== "correct" && !(v.c || "").trim(); })) out.push(t("scNeedWhy"));
    return out;
  }
  function scCsv(s) {
    const credit = RV.consent ? (RV.credit || "").trim() : "";
    const rows = scMarked(s).map((p) => { const v = SC.v[scKey(s, p)];
      return [`${SC_FW}:${s.id}`, SC_FW, p, v.v, "", (v.c || "").replace(/\s+/g, " ").trim(), (RV.login || "").trim(), credit, scVersion(s), "", ""]; });
    return [REVIEW_HEAD, ...rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
  }
  const scFileName = (s) => `${new Date().toISOString().slice(0, 10)}_scenario-${s.id}_${(RV.login || "reviewer").trim()}.csv`;
  function scReviewHtml(s) {
    const lang = S.lang;
    const others = (part) => scState(s, part).all.map((r) => `<li><a href="${esc(ghProfile(r.reviewer))}" target="_blank" rel="noopener">${esc(r.reviewer)}</a>: <span class="badge rv-b-${esc(r.verdict)}">${esc(t("rv_" + r.verdict))}</span>${r.comment ? ` ${esc(r.comment)}` : ""}${s.changed > verDate(r.data_version) && !r.outcome ? ` <span class="badge rv-b-changed">${esc(t("rvChanged"))}</span>` : ""}${r.outcome ? ` <span class="muted">(${esc(r.outcome)})</span>` : ""}</li>`).join("");
    const rows = scParts(s).map(([p, label]) => {
      const v = SC.v[scKey(s, p)] || {};
      const radio = (x) => `<label class="sc-v"><input type="radio" name="scv-${esc(p)}" value="${x}"${v.v === x ? " checked" : ""}> ${esc(t("rv_" + x))}</label>`;
      const prev = others(p);
      return `<fieldset class="sc-rv-row"><legend>${esc(label)}</legend>${["correct", "wrong", "unsure"].map(radio).join("")}
        <label class="sc-rv-c"><span class="sr-only">${esc(t("scComment"))}</span><textarea data-part="${esc(p)}" rows="2" placeholder="${esc(t(p === "statement" ? "scCommentStmt" : "scCommentObj"))}">${esc(v.c || "")}</textarea></label>
        ${prev ? `<ul class="sc-prev">${prev}</ul>` : ""}</fieldset>`;
    }).join("");
    const problems = scProblems(s), csv = scCsv(s);
    const repo = (CFG.repoUrl || "").replace(/\/$/, ""), branch = CFG.branch || "main";
    const url = repo ? `${repo}/new/${branch}/reviews?filename=${encodeURIComponent(scFileName(s))}&value=${encodeURIComponent(csv)}` : "";
    return `<details class="sc-review" id="sc-review"${SC.open ? " open" : ""}><summary><h2>${esc(t("scReviewH"))}</h2></summary>
      <p class="hint">${esc(t("scReviewHint"))}</p>
      ${rows}
      <div class="rv-layout"><section class="rv-box"><h3>${esc(t("rvSignWith"))}</h3>
        <div class="rv-field"><label for="rv-login">${esc(t("rvLogin"))}</label><input id="rv-login" type="text" autocomplete="username" spellcheck="false" value="${esc(RV.login || "")}"><span class="hint">${esc(t("rvLoginHint"))}</span></div>
        <div class="rv-field"><label for="rv-credit">${esc(t("rvCredit"))}</label><input id="rv-credit" type="text" autocomplete="name" value="${esc(RV.credit || "")}"></div>
        <label class="rv-check"><input type="checkbox" id="rv-consent"${RV.consent ? " checked" : ""}> ${esc(t("rvConsent"))}</label>
        ${problems.length ? `<p class="notice">${esc(t("rvNeedIntro"))} ${esc(problems.join("; "))}.</p>` : ""}
        <p class="rv-actions">${!problems.length && url ? `<a class="btn btn-primary" href="${esc(url)}" target="_blank" rel="noopener">${esc(t("rvOpenPr"))}</a>` : `<button type="button" class="btn btn-primary" disabled>${esc(t("rvOpenPr"))}</button>`}
          <button type="button" class="btn" id="sc-csv"${problems.length ? " disabled" : ""}>${esc(t("rvCsv"))}</button></p>
        <p class="hint">${esc(t("rvPrNote"))}</p></section>
        <section class="rv-box rv-file"><h3>${esc(t("rvPreview"))}</h3><p class="hint"><code>reviews/${esc(scFileName(s))}</code></p><pre class="rv-pre">${esc(csv)}</pre></section></div>
    </details>`;
  }
  function bindScenarioReview(s) {
    let queued = false;
    const rerender = () => {
      saveSC(); saveRV();
      if (queued) return;
      queued = true;
      setTimeout(() => { // after the event finishes (a change fires on blur), keeping scroll and focus
        queued = false;
        const y = window.scrollY, focus = document.activeElement;
        const key = focus && (focus.id || (focus.dataset && focus.dataset.part ? "part:" + focus.dataset.part : ""));
        renderScenarios();
        window.scrollTo(0, y);
        const f = key && (key.startsWith("part:") ? app.querySelector(`textarea[data-part="${key.slice(5)}"]`) : document.getElementById(key));
        if (f) f.focus({ preventScroll: true });
      }, 0);
    };
    const det = app.querySelector("#sc-review");
    det.addEventListener("toggle", () => { SC.open = det.open; saveSC(); });
    app.querySelectorAll('.sc-rv-row input[type="radio"]').forEach((r) => { r.onchange = () => {
      const p = r.name.slice(4), k = scKey(s, p);
      SC.v[k] = { ...(SC.v[k] || {}), v: r.value }; rerender(); }; });
    app.querySelectorAll(".sc-rv-row textarea").forEach((ta) => {
      ta.oninput = () => { const k = scKey(s, ta.dataset.part); SC.v[k] = { ...(SC.v[k] || {}), c: ta.value }; saveSC(); };
      ta.onchange = rerender;
    });
    const login = app.querySelector("#rv-login"), credit = app.querySelector("#rv-credit"), consent = app.querySelector("#rv-consent");
    login.oninput = () => { RV.login = login.value.trim(); saveRV(); };
    credit.oninput = () => { RV.credit = credit.value.trim(); saveRV(); };
    login.onchange = credit.onchange = rerender;
    consent.onchange = () => { RV.consent = consent.checked; rerender(); };
    const csvBtn = app.querySelector("#sc-csv");
    if (csvBtn) csvBtn.onclick = () => download(scFileName(s), scCsv(s), "text/csv;charset=utf-8");
  }

  // ------------------------------------------------------------------ explore your cyber risks: landscape and register
  // Where a scenario was seen, against the reader's profile from the questionnaire: their sectors with the broader and
  // narrower ones. "sector": the advisory named one of them; "any": it named none, or a role every organisation has;
  // "other": it named sectors outside the profile.
  function scProfileSet() {
    if (!S.sectors.length) return null;
    const out = new Set([...expandedSectors(), ...selectedDown()]);
    out.delete("general");
    return out;
  }
  function scWhere(s, prof) {
    const seen = s.seen_against || [];
    if (prof && seen.some((x) => prof.has(x))) return "sector";
    return seen.includes("any") ? "any" : "other";
  }
  const SC_WHERE = ["sector", "any", "other"];
  function scProfileChips() {
    // no profile yet: pick an industry right here (one click), or answer the four questions
    if (!S.sectors.length) {
      const items = D.sectors.filter((x) => x.selectable === "yes" && x.group === "industry");
      return `<div class="notice rk-pick"><p>${esc(t("noOrgTypeUpd"))} ${esc(t("rkPickHere"))}</p>
        <div class="pills">${items.map((x) => `<a class="pill" href="#/${S.view}?lang=${S.lang}&s=${encodeURIComponent(x.id)}">${esc(L(x, "label"))}</a>`).join("")}</div>
        <p class="hint"><a href="#/craft?step=1">${esc(t("rkAnswer"))}</a></p></div>`;
    }
    return `<p class="rk-profile"><span class="muted">${esc(t("rkFromAnswers"))}</span> ${S.sectors.map((id) => `<span class="rk-chip">${esc(secLabel(id))}</span>`).join("")}
      <span class="rk-chip rk-chip-plain">${esc(t("rkUkraine"))}</span> <a href="${craftHref(2)}">${esc(t("rkChange"))}</a></p>`;
  }
  // one line under the title: the weakness and where, in the same order as the statement
  function scBrief(s) {
    if (S.lang === "en") return `Exploits ${s.exploits_en} ${s.in_en}.`;
    return `Використовує ${s.exploits_uk}${s.exploits_uk.includes(",") ? "," : ""} ${s.in_uk}.`;
  }
  const scYear = (src) => String(src.date || "").slice(0, 4);
  const scSourceLine = (s) => `${esc(t("rkSeenAgainst"))} ${esc(s["seen_" + S.lang] || s.seen_uk)} · ${s.sources.map((x) =>
    `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.ref.split(" (")[0])}</a>${x.ref.split(" (")[0].includes(scYear(x)) ? "" : `, ${esc(scYear(x))}`}`).join("; ")}`;

  // ------------------------------------------------------------------ part 3 of the path: who is attacking you
  // The landscape and the scenarios are steps of the craft wizard; they need the scenarios, which load on their own
  function scWait(box) {
    if (scData) return false;
    box.innerHTML = `<p class="muted">${esc(t("loading"))}</p>`;
    loadScenarios().then(() => { if (S.view === "craft" && ["landscape", "scenarios"].includes(CRAFT_STEPS[S.step - 1])) render(); })
      .catch((e) => { box.innerHTML = `<p class="notice">${esc(t("scLoadErr"))} ${esc(e.message)}</p>`; });
    return true;
  }
  // the scenarios' state in one line, as the acts' on the SoA steps: how many a person has checked, and that it may change
  function rkStatus(noLink) {
    const all = scData.scenarios, rev = all.filter((s) => scState(s, "statement").state === "reviewed").length;
    return `<p class="data-status">${esc(fmt(t("rkStatus"), rev, all.length))} · ${esc(t("rkStatusWip"))}${noLink ? "" : ` · <a href="#/scenarios?lang=${S.lang}">${esc(t("rkLibLink"))}</a>`}</p>`;
  }
  // Who attacks organisations like yours: the groups behind the scenarios, by where they were seen, with what they were after
  function rkLandscape(box) {
    if (scWait(box)) return;
    const prof = scProfileSet();
    const groups = { sector: [], any: [], other: [] };
    (scData.profiles || []).forEach((p) => {
      const scs = (p.scenarios || []).map((id) => scData.byId[id]).filter(Boolean);
      const wh = scs.map((s) => scWhere(s, prof));
      const where = SC_WHERE.find((w) => wh.includes(w));
      if (!where) return;
      const latest = scs.flatMap((s) => s.sources).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
      groups[where].push({ p, scs, latest, gains: uniq(scs.map((s) => s.gain)) });
    });
    Object.values(groups).forEach((g) => g.sort((a, b) => String(b.latest.date).localeCompare(String(a.latest.date))));
    const aims = Object.keys(scData.lists.gains).map((g) => {
      const mine = groups.sector.filter((x) => x.gains.includes(g)), any = groups.any.filter((x) => x.gains.includes(g));
      const elsewhere = groups.other.filter((x) => x.gains.includes(g));
      if (!mine.length && !any.length && !elsewhere.length) return "";
      const line = mine.length || any.length
        ? [mine.length ? fmt(t("rkAimMine"), mine.length) : "", any.length ? fmt(t("rkAimAny"), any.length) : ""].filter(Boolean).join(" · ")
        : t("rkAimNone");
      return `<div class="rk-aim sc-gain-edge-${esc(g)}${mine.length || any.length ? "" : " rk-aim-off"}"><span class="rk-aim-name">${esc(scList("gains", g))}</span>
        <span>${esc(line)}</span><span class="muted">${esc([...mine, ...any].map((x) => x.p.id).join(", ") || elsewhere.map((x) => x.p.id).join(", "))}</span></div>`;
    }).join("");
    const card = ({ p, scs, latest, gains }) => `<article class="rk-group">
      <div class="rk-group-id"><b>${esc(p.id)}</b><span class="muted">${esc(p["confidence_" + S.lang] || p.confidence_uk)}</span>
        <span>${gains.map((g) => `<span class="sc-gain sc-gain-${esc(g)}">${esc(scList("gains", g))}</span>`).join(" ")}</span></div>
      <ul class="rk-group-sc">${scs.map((s) => `<li><a href="${scHref({ id: s.id })}">${esc(s.id)}</a> ${esc(s["title_" + S.lang])}<br><span class="hint">${esc(t("rkSeenAgainst"))} ${esc(s["seen_" + S.lang])}</span></li>`).join("")}</ul>
      <div class="rk-group-src">${esc(t("rkLatest"))}<br><a href="${esc(latest.url)}" target="_blank" rel="noopener">${esc(latest.ref.split(" (")[0])}</a>${latest.ref.split(" (")[0].includes(scYear(latest)) ? "" : `, ${esc(latest.date)}`}</div></article>`;
    const section = (key, list) => list.length ? `<h3>${esc(t("rkGroups_" + key))}</h3>${key === "any" ? `<p class="hint">${esc(t("rkGroupsAnyHint"))}</p>` : ""}${list.map(card).join("")}` : "";
    box.innerHTML = `<div class="craft-card craft-strip"><div id="strip-profile"></div>${rkStatus()}</div>
      <h2>${esc(t("rkAimsH"))}</h2><div class="rk-aims">${aims}</div>
      <h2>${esc(t("rkGroupsH"))}</h2>
      ${prof && !groups.sector.length ? `<p class="hint">${esc(t("rkNoneInSector"))}</p>` : ""}
      ${section("sector", groups.sector)}${section("any", groups.any)}
      ${groups.other.length ? `<details class="rk-other"><summary>${esc(fmt(t("rkGroups_other"), groups.other.length))}</summary>${groups.other.map(card).join("")}</details>` : ""}
      <p class="hint">${esc(fmt(t("rkBuiltFrom"), uniq(scData.scenarios.flatMap((s) => s.sources.map((x) => x.ref))).length))} <a href="#/subscribe">${esc(t("rkNextSub"))}</a></p>`;
  }

  // Your cyber risk register: the scenarios to take into a risk assessment. The columns follow CISO Assistant's risk
  // assessment, cut down to what public sources can fill; assets, ratings, appetite and treatment are the reader's work
  const scRegKey = () => S.sectors.slice().sort().join(",");
  function scRegPicked() {
    if (!SC.reg || SC.reg.key !== scRegKey()) {
      // nothing is selected until the reader chooses: the library is still small (one click selects the recommended ones)
      SC.reg = { key: scRegKey(), ids: [] };
      saveSC();
    }
    return new Set(SC.reg.ids);
  }
  // acts in the reader's profile that set duties when an incident happens, or for personal data: for weighing consequences
  function scLegalActs() {
    const exp = expandedSectors();
    if (!exp) return [];
    const out = new Map();
    D.mappings.forEach((m) => {
      if (m.framework_id !== "iso27001-2022" || !["A.5.24", "A.5.26", "A.5.34"].includes(m.control_id)) return;
      const pr = D.provById[m.provision_id], src = pr && D.sourceById[pr.source_id];
      if (src && sourceVisible(src, exp, false)) out.set(src.id, src);
    });
    return [...out.values()].slice(0, 4);
  }
  // The ISO/IEC 27001 controls of the reader's SoA as step 6 would pick them now (what the law requires, the recommended
  // ones not unticked, the ones ticked). Null when the reader's SoA is in NIST CSF 2.0: the scenarios name ISO controls.
  function rkSoaSet() {
    const fw = W.fw || recFw()[0];
    if (fw !== "iso27001-2022") return null;
    return withS({ fw }, () => new Set(craftRows().filter(isPicked).map((r) => r.c.id)));
  }
  const rkIso = (s) => uniq(s.objectives.flatMap((o) => o.iso));
  const RK_FILTERS = ["all", "on", "off", "gap"];
  let rkFilter = "all";
  const rkOpen = new Set(["sector", "any"]); // groups open, kept across redraws; the other sectors start folded
  // 3. The register: the scenarios to take into a risk assessment, in the layout of the SoA on step 6. The columns of the
  // download follow CISO Assistant's risk assessment, cut down to what public sources can fill
  function rkScenarios(box) {
    if (scWait(box)) return;
    const prof = scProfileSet(), soa = rkSoaSet();
    scRegPicked();
    const iso = D.controlById["iso27001-2022"] || {};
    const all = scData.scenarios;
    const isOn = (s) => SC.reg.ids.includes(s.id);
    const gaps = (s) => (soa ? rkIso(s).filter((c) => !soa.has(c)) : []);
    const count = () => fmt(t("levelPicked"), SC.reg.ids.length, all.length);
    const rec = all.filter((s) => scWhere(s, prof) !== "other").map((s) => s.id);
    box.innerHTML = `<div class="craft-card craft-strip"><div id="strip-profile"></div>${rkStatus()}
        ${soa ? "" : `<p class="hint">${esc(t("rkSoaCsf"))}</p>`}</div>
      <div class="rk-rec" id="rk-rec"></div>
      <section class="craft-card level-pane level-org" aria-labelledby="rk-title">
        <h3 class="level-title" id="rk-title"><span class="level-tag">${esc(t("rkRegTag"))}</span><span class="level-name">${esc(t("rkRegName"))}</span><span class="level-count" id="rk-count">${esc(count())}</span></h3>
        <div class="soa-legend">${soa ? `<span><span class="ctl-id rk-in">A.8.5</span> ${esc(t("rkCtlIn"))}</span><span><span class="ctl-id rk-out">A.8.5</span> ${esc(t("rkCtlOut"))}</span>` : ""}
          <span class="soa-bulk"><button type="button" class="link-btn" id="rk-all">${esc(t("soaPickAll"))}</button><button type="button" class="link-btn" id="rk-none">${esc(t("rkClear"))}</button></span></div>
        <div class="soa-tools"><span class="soa-filter" role="group" aria-label="${esc(t("soaShow"))}"><span class="muted">${esc(t("soaShow"))}:</span>${RK_FILTERS.filter((f) => f !== "gap" || soa).map((f) =>
          `<button type="button" class="rv-pill" data-rf="${f}" aria-pressed="${rkFilter === f}">${esc(t("rkF_" + f))} <span class="soa-fn" data-rn="${f}"></span></button>`).join("")}</span>
          <span class="soa-fold"><button type="button" class="link-btn" id="rk-open">${esc(t("soaOpenAll"))}</button><button type="button" class="link-btn" id="rk-close">${esc(t("soaCloseAll"))}</button></span></div>
        <div class="soa-list ctl-list" id="rk-list"></div>
        <p class="hint">${esc(t("rkToStart"))} ${esc(t("rkLeftOut"))}</p></section>`;
    // the recommended scenarios: those seen against the reader's industry or against any organisation, one click away
    const recBox = () => {
      const missing = rec.filter((id) => !SC.reg.ids.includes(id)).length;
      box.querySelector("#rk-rec").innerHTML = !rec.length ? "" : missing
        ? `<p>${esc(fmt(t("rkRecText"), rec.length))}</p><button type="button" class="btn btn-primary" id="rk-rec-go">${esc(fmt(t("rkRecBtn"), missing))}</button>`
        : `<p>${esc(fmt(t("rkRecDone"), rec.length))}</p>`;
      const go = box.querySelector("#rk-rec-go");
      if (go) go.onclick = () => { SC.reg.ids = all.map((s) => s.id).filter((id) => SC.reg.ids.includes(id) || rec.includes(id)); saveSC(); draw(); };
    };
    if (soa === null && rkFilter === "gap") rkFilter = "all";
    const inFilter = (s) => rkFilter === "all" || (rkFilter === "on" ? isOn(s) : rkFilter === "off" ? !isOn(s) : gaps(s).length > 0);
    const ctlId = (c) => `<span class="ctl-id${soa ? (soa.has(c) ? " rk-in" : " rk-out") : ""}" title="${esc(`${c}${iso[c] ? " " + L(iso[c], "name") : ""}${soa ? " · " + t(soa.has(c) ? "rkCtlIn" : "rkCtlOut") : ""}`)}">${esc(c)}</span>`;
    const row = (s) => {
      const miss = gaps(s).length;
      const mark = miss ? `<span class="badge rk-gap">${esc(fmt(t("rkGapN"), miss))}</span>` : ""; // only the gaps are marked
      return `<div class="soa-row${isOn(s) ? "" : " soa-off"}"><div class="soa-sel"><input type="checkbox" data-reg="${esc(s.id)}"${isOn(s) ? " checked" : ""} aria-label="${esc(fmt(t("rkApplies"), s.id))}"></div>
        <details class="soa-detail"><summary class="ctl-head"><span class="ctl-id">R-${esc(s.id)}</span><span class="ctl-name">${esc(s["title_" + S.lang])}</span>
          <span class="ctl-acts">${esc(scData.lists.actors[s.actor]["label_" + S.lang])} · ${esc(fmt(t("rkAfter"), scList("gains", s.gain).toLowerCase()))}</span><span class="soa-mark">${mark}</span><span class="chev" aria-hidden="true"></span></summary>
          <div class="ctl-body rk-body"><p>${esc(scBrief(s))}</p><p class="hint">${scSourceLine(s)}</p>
            <p class="craft-answer-label">${esc(t("rkColControls"))}</p>
            <ul class="rk-ctl">${s.objectives.map((o) => `<li>${o.iso.map(ctlId).join(" ")} ${esc(o[S.lang])}</li>`).join("")}</ul>
            <p><a href="#/scenarios?lang=${S.lang}&id=${esc(s.id)}">${esc(t("rkOpen"))}</a></p></div></details></div>`;
    };
    const groupSum = (xs) => fmt(t("levelPicked"), xs.filter(isOn).length, xs.length);
    const draw = () => {
      const html = SC_WHERE.map((w) => {
        const xs = all.filter((s) => scWhere(s, prof) === w);
        const shown = xs.filter(inFilter);
        if (!shown.length) return "";
        const open = rkFilter !== "all" || rkOpen.has(w);
        return `<details class="soa-group" data-g="${w}"${open ? " open" : ""}><summary class="ctl-group"><span>${esc(t("rkGrp_" + w))}</span>
          <span class="soa-group-sum" data-gs="${w}">${esc(groupSum(xs))}</span></summary>${shown.map(row).join("")}</details>`;
      }).join("");
      box.querySelector("#rk-list").innerHTML = html || `<p class="empty">${esc(t("soaFilterNone"))}</p>`;
      box.querySelectorAll("[data-rf]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.rf === rkFilter)));
      sums();
    };
    const sums = () => {
      RK_FILTERS.forEach((f) => {
        const el = box.querySelector(`[data-rn="${f}"]`);
        if (el) el.textContent = all.filter((s) => (f === "all" ? true : f === "on" ? isOn(s) : f === "off" ? !isOn(s) : gaps(s).length > 0)).length;
      });
      box.querySelectorAll("[data-gs]").forEach((el) => { el.textContent = groupSum(all.filter((s) => scWhere(s, prof) === el.dataset.gs)); });
      box.querySelector("#rk-count").textContent = count();
      recBox();
    };
    box.querySelector("#rk-list").addEventListener("toggle", (e) => {
      const d = e.target;
      if (!d.matches || !d.matches("details.soa-group") || rkFilter !== "all") return;
      if (d.open) rkOpen.add(d.dataset.g); else rkOpen.delete(d.dataset.g);
    }, true);
    box.querySelector("#rk-list").addEventListener("change", (e) => {
      const c = e.target.closest("input[data-reg]");
      if (!c) return;
      const ids = new Set(SC.reg.ids);
      if (c.checked) ids.add(c.dataset.reg); else ids.delete(c.dataset.reg);
      SC.reg.ids = all.map((s) => s.id).filter((id) => ids.has(id));
      saveSC();
      c.closest(".soa-row").classList.toggle("soa-off", !c.checked);
      sums();
    });
    box.querySelectorAll("[data-rf]").forEach((b) => { b.onclick = () => { rkFilter = b.dataset.rf; draw(); }; });
    const bulk = (on) => { SC.reg.ids = on ? all.map((s) => s.id) : []; saveSC(); draw(); };
    box.querySelector("#rk-all").onclick = () => bulk(true);
    box.querySelector("#rk-none").onclick = () => bulk(false);
    const fold = (on) => { box.querySelectorAll("details.soa-group").forEach((d) => { d.open = on; }); if (rkFilter === "all") SC_WHERE.forEach((w) => (on ? rkOpen.add(w) : rkOpen.delete(w))); };
    box.querySelector("#rk-open").onclick = () => fold(true);
    box.querySelector("#rk-close").onclick = () => fold(false);
    draw();
  }
  function scRegRows(ids) {
    return scData.scenarios.filter((s) => ids.has(s.id));
  }
  const scDescription = (s) => `${scBrief(s)} ${scData.lists.actors[s.actor]["label_" + S.lang]}, ${fmt(t("rkAfter"), scList("gains", s.gain).toLowerCase())}. ${t("rkSeenAgainst")} ${s["seen_" + S.lang]}. ${s.sources.map((x) => `${x.ref.split(" (")[0]}${x.ref.split(" (")[0].includes(scYear(x)) ? "" : `, ${scYear(x)}`}: ${x.url}`).join("; ")}`;
  // The register as a sheet of the SoA workbook (step «Where to start»): the column «not in your SoA» only when the SoA is in
  // ISO/IEC 27001, as the scenarios are; the blank columns are the reader's assessment
  function rkSheet(soa) {
    const keys = ["rxId", "rxName", "rxDesc", "rxThreat", "rxGain", "rxSeen", "rxSource", "rxLink", "rxControls", ...(soa ? ["rxNotInSoa"] : []), "rxAssets", "rxExisting", "rxProb", "rxSev", "rxLevel", "rxAppetite", "rxTreat", "rxOwner"];
    const rows = scRegRows(new Set(SC.reg.ids)).map((s) => [`R-${s.id}`, s["title_" + S.lang], scBrief(s), scData.lists.actors[s.actor]["label_" + S.lang],
      scList("gains", s.gain), s["seen_" + S.lang], s.sources.map((x) => x.ref.split(" (")[0]).join("; "), s.sources[0].url,
      s.objectives.map((o) => `${o.iso.join(", ")} ${o[S.lang]}`).join("\n"), ...(soa ? [rkIso(s).filter((c) => !soa.has(c)).join(", ")] : []), "", "", "", "", "", "", "", ""]);
    return { name: t("xSheetRisks"), header: keys.map((k) => t(k)), rows, links: [7], widths: [8, 36, 50, 26, 12, 24, 24, 30, 60, ...(soa ? [18] : []), 24, 24, 12, 12, 12, 14, 14, 16], freeze: [2, 1] };
  }
  // One zip for CISO Assistant with the risks: the libraries of the mappings (as always), then the scenario library (load it
  // first: the import links threats, it does not create them) and the risk assessment of the selected scenarios
  async function rkCaZip(btn) {
    btn.disabled = true;
    try {
      const date = new Date().toISOString().slice(0, 10);
      const sel = scRegRows(new Set(SC.reg.ids));
      const header = ["ref_id", "name", "description", "inherent_impact", "inherent_proba", "existing_controls", "current_impact", "current_proba",
        "additional_controls", "residual_impact", "residual_proba", "treatment", "assets", "threats", "justification"];
      const rows = sel.map((s) => [`R-${s.id}`, s["title_" + S.lang], scDescription(s), "", "", "", "", "", "", "", "", "open", "", s.id, ""]);
      const ra = await downloadWorkbook("", [{ name: "risk_assessment", header, rows, widths: [8, 40, 80, 12, 12, 24, 12, 12, 24, 12, 12, 12, 24, 10, 24], freeze: [0, 1] }], { noAbout: true, bytes: true });
      const get = async (url) => { const r = await fetch(url, { cache: "no-cache" }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return new Uint8Array(await r.arrayBuffer()); };
      const [lib, libs] = await Promise.all([get("data/ciso-assistant/risk-scenarios.yaml"), get("data/ciso-assistant-libraries.zip")]);
      const z = XLSX.CFB.utils.cfb_new();
      XLSX.CFB.utils.cfb_add(z, "ciso-assistant-libraries.zip", libs);
      XLSX.CFB.utils.cfb_add(z, "1-library-risk-scenarios.yaml", lib);
      XLSX.CFB.utils.cfb_add(z, "2-risk-assessment.xlsx", ra);
      XLSX.CFB.utils.cfb_add(z, "README.txt", new TextEncoder().encode(`${t("rkZipLibs")}\n\n${t("rkZipReadme").replace(/\\n/g, "\n")}\n`));
      try { XLSX.CFB.utils.cfb_del(z, "\u0001Sh33tJ5"); } catch (e) { /* not there */ }
      const out = XLSX.CFB.write(z, { fileType: "zip", type: "array" });
      download(`ciso-assistant_soa-and-risks_${date}.zip`, new Blob([new Uint8Array(out)], { type: "application/zip" }));
    } catch (e) { alertBox(fmt(t("rkZipErr"), e.message)); }
    finally { btn.disabled = false; }
  }
  function alertBox(msg) {
    const bar = app.querySelector(".soa-bar");
    if (!bar) return;
    let p = app.querySelector("#rk-err");
    if (!p) { p = document.createElement("p"); p.id = "rk-err"; p.className = "notice"; p.setAttribute("role", "alert"); bar.after(p); }
    p.textContent = msg;
  }

  // ------------------------------------------------------------------ subscribe: laws and regulations, threat scenarios
  // Atom feeds per questionnaire sector, built with the site: feeds/laws/<lang>/<sector>.xml (scripts/updates.py) and
  // feeds/scenarios/<lang>/<sector>.xml (scripts/scenarios.py). The reader picks one stream or both; the page lists one
  // feed per answer and makes an OPML file of them. Nothing about the reader is sent anywhere.
  const SUB = (() => { try { return JSON.parse(store.get("grc-subscribe") || "{}") || {}; } catch (e) { return {}; } })();
  if (SUB.laws === undefined) SUB.laws = true;
  if (SUB.scen === undefined) SUB.scen = true;
  const saveSUB = () => store.set("grc-subscribe", JSON.stringify(SUB));
  let updData = null, updLoading = null;
  function loadUpdates() {
    if (!updLoading) updLoading = fetch("data/updates.json", { cache: "no-cache" })
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((d) => (updData = d))
      .catch((e) => { updLoading = null; throw e; });
    return updLoading;
  }
  function subFeeds() {
    const sectors = S.sectors.length ? S.sectors : ["all"];
    const out = [];
    [["laws", SUB.laws], ["scenarios", SUB.scen]].forEach(([stream, on]) => {
      if (!on) return;
      sectors.forEach((id) => out.push({ stream, id, label: `${t("subStream_" + stream)} · ${id === "all" ? t("subAllOrgs") : secLabel(id)}`,
        url: `${siteBase()}feeds/${stream}/${S.lang}/${id}.xml` }));
    });
    return out;
  }
  // «Що нового»: the updates of the reader's profile by the day they were published (scripts/digest.py), the latest days first
  const SUB_DAYS = 5, SUB_DAY_ITEMS = 6;
  const kyivToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const dayLabel = (day) => new Intl.DateTimeFormat(S.lang === "uk" ? "uk-UA" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${day}T00:00:00Z`)).replace(/\s*р\.$/, "");
  function subRecent() {
    const exp = expandedSectors(), prof = scProfileSet();
    const scById = scData ? Object.fromEntries(scData.scenarios.map((s) => [s.id, s])) : {};
    const items = [];
    (updData || []).forEach((e) => {
      const day = e.published || e.date;
      if (e.kind === "scenario" || e.kind === "scenario_v") {
        const s = scById[e.scenario_id];
        if (!SUB.scen || !s || (prof && scWhere(s, prof) === "other")) return;
        items.push({ day, k: e.kind, key: s.id, kind: t(e.kind === "scenario" ? "upd_scenario" : "upd_scenario_v"), cls: "scen",
          html: `<a href="${scHref({ id: s.id })}">${esc(s.id)} ${esc(s["title_" + S.lang])}</a>${e.kind === "scenario_v" ? ` <span class="muted">v${esc(e.version)}</span>` : ""}` });
        return;
      }
      const src = D.sourceById[e.source_id];
      if (!SUB.laws || !src || (exp && !sourceApplies(src, exp))) return;
      const extra = e.kind === "mapped" ? fmt(t("subMappedN"), e.count) : e.kind === "edition" ? e.note || "" : e.kind === "reviewed" ? e.reviewer || "" : "";
      items.push({ day, k: e.kind, key: src.id, kind: t("upd_" + e.kind), cls: "laws", html: `<a href="#/sources?act=${esc(src.id)}">${esc(shortRef(src))}</a>${extra ? ` <span class="muted">${esc(extra)}</span>` : ""}` });
    });
    const days = {};
    items.forEach((it) => (days[it.day] = days[it.day] || []).push(it));
    return Object.keys(days).sort().reverse().slice(0, SUB_DAYS).map((day) => {
      const order = ["added", "edition", "repealed", "mapped", "reviewed", "scenario", "scenario_v"];
      const its = days[day].sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k)), per = {};
      its.forEach((it) => (per[it.k] = per[it.k] || new Set()).add(it.key));
      const sum = order.filter((k) => per[k]).map((k) => `${t("updCount_" + k)}: ${per[k].size}`).join(", ");
      return { day, items: its, sum: sum.charAt(0).toUpperCase() + sum.slice(1) };
    });
  }
  function subRecentHtml() {
    const days = subRecent(), today = kyivToday();
    const li = (r) => `<li class="sub-${r.cls}"><span class="sub-kind">${esc(r.kind)}</span><span>${r.html}</span></li>`;
    return `<h2>${esc(t("subRecentH"))}</h2><p class="hint">${esc(t("subDigestHint"))}</p>${days.length ? `<div class="sub-days">${days.map((d) => `
      <section class="sub-day"><h3><time datetime="${esc(d.day)}">${esc(dayLabel(d.day))}</time>${d.day === today ? ` <span class="badge">${esc(t("subToday"))}</span>` : ""}</h3>
        <p class="sub-day-sum">${esc(d.sum)}</p>
        <ol class="sub-recent">${d.items.slice(0, SUB_DAY_ITEMS).map(li).join("")}</ol>
        ${d.items.length > SUB_DAY_ITEMS ? `<details class="sub-more"><summary>${esc(fmt(t("subMoreN"), d.items.length - SUB_DAY_ITEMS))}</summary><ol class="sub-recent">${d.items.slice(SUB_DAY_ITEMS).map(li).join("")}</ol></details>` : ""}
      </section>`).join("")}</div>` : `<p class="hint">${esc(t("subRecentNone"))}</p>`}`;
  }
  function renderSubscribe() {
    setTitle(t("subTitle"));
    if (!updData || !scData) {
      app.innerHTML = `<article class="page"><h1>${esc(t("subTitle"))}</h1><p class="muted">${esc(t("loading"))}</p></article>`;
      Promise.allSettled([loadUpdates(), loadScenarios()]).then(() => { if (S.view === "subscribe") { if (!updData) updData = []; renderSubscribeNow(); } });
      return;
    }
    renderSubscribeNow();
  }
  function renderSubscribeNow() {
    const feeds = subFeeds(), recentHtml = subRecentHtml();
    const pick = (key, stream, extra) => `<label class="sub-pick${SUB[key] ? " on" : ""}"><input type="checkbox" data-sub="${key}"${SUB[key] ? " checked" : ""}>
      <span><b>${esc(t("subStream_" + stream))}</b>${extra}<span>${esc(t("subWhat_" + stream))}</span><span class="muted">${esc(t("subEvents_" + stream))}</span></span></label>`;
    const others = (stream) => `<li><a href="${esc(siteBase())}feeds/${stream}/${S.lang}/all.xml">${esc(t("subAllOrgs"))}</a></li>` + D.sectors.filter((x) => x.id !== "general").map((x) =>
      `<li><a href="${esc(siteBase())}feeds/${stream}/${S.lang}/${esc(x.id)}.xml">${esc(L(x, "label"))}</a></li>`).join("");
    const repo = (CFG.repoUrl || "").replace(/\/$/, "");
    app.innerHTML = `<article class="page subscribe"><h1>${esc(t("subTitle"))}</h1>
      <p class="lead">${esc(t("subLead"))}</p>
      ${S.sectors.length ? `<p class="hint">${esc(t("cs_profile"))}: ${esc(S.sectors.filter((id) => D.sectorById[id]).map(secLabel).join(" · "))} · <a href="${craftHref("profile")}">${esc(t("craftAdjust"))}</a></p>` : scProfileChips()}
      ${recentHtml}
      <h2>${esc(t("subSubH"))}</h2>
      <fieldset class="sub-picks"><legend>${esc(t("subPickLegend"))}</legend>
        ${pick("laws", "laws", "")}${pick("scen", "scenarios", "")}</fieldset>
      ${feeds.length ? `<section class="craft-card sub-feeds"><h2>${esc(fmt(t("subYourFeeds"), feeds.length))}</h2>
        <ul>${feeds.map((f) => `<li><span class="sub-feed-label">${esc(f.label)}</span><code class="sc-url">${esc(f.url)}</code>
          <button type="button" class="link-btn" data-copy="${esc(f.url)}">${esc(t("scCopy"))}</button></li>`).join("")}</ul>
        <p><button type="button" class="btn btn-primary" id="sub-opml">${esc(fmt(t("subOpml"), feeds.length))}</button> <span class="hint">${esc(t("subOpmlHint"))}</span></p>
        <p class="hint">${esc(t("scSubReaders"))}</p></section>` : `<p class="notice">${esc(t("subPickOne"))}</p>`}
      <section class="sub-ca"><h2>${esc(t("subCaH"))}</h2><p>${esc(t("subCaText"))}</p>
        <p>${repo ? `<a class="btn" href="${esc(`${repo}/blob/${CFG.branch || "main"}/docs/${S.lang === "uk" ? "CISO_ASSISTANT_SYNC.uk.md" : "CISO_ASSISTANT_SYNC.md"}`)}" target="_blank" rel="noopener">${esc(t("subCaGuide"))}</a> ` : ""}<a class="btn" href="data/ciso-assistant/ciso_assistant_sync.py" download>${esc(t("subCaScript"))}</a></p></section>
      <h2>${esc(t("subOtherH"))}</h2>
      <details class="sub-all"><summary>${esc(t("subAllFeeds"))}</summary><div class="sub-all-cols">
        <div><h3>${esc(t("subStream_laws"))}</h3><ul>${others("laws")}</ul></div><div><h3>${esc(t("subStream_scenarios"))}</h3><ul>${others("scenarios")}</ul></div></div></details>
      <p class="hint">${esc(t("subActFeeds"))} <a href="#/sources?lang=${S.lang}">${esc(t("navSources"))} →</a></p>
      ${repo ? `<p>${esc(t("scSubGh"))} <a href="${esc(repo)}/pulls" target="_blank" rel="noopener">${esc(t("scSubGhLink"))}</a></p>` : ""}</article>`;
    app.querySelectorAll("input[data-sub]").forEach((c) => { c.onchange = () => { SUB[c.dataset.sub] = c.checked; saveSUB(); renderSubscribeNow(); }; });
    const opml = app.querySelector("#sub-opml");
    if (opml) opml.onclick = () => {
      const xml = `<?xml version="1.0" encoding="utf-8"?>\n<opml version="2.0"><head><title>${esc(t("siteName"))}</title></head><body>\n${feeds.map((f) =>
        `<outline type="rss" text="${esc(f.label)}" title="${esc(f.label)}" xmlUrl="${esc(f.url)}" htmlUrl="${esc(siteBase())}"/>`).join("\n")}\n</body></opml>\n`;
      download(`kreslenyk-feeds_${S.lang}.opml`, xml, "text/x-opml;charset=utf-8");
    };
    focusHeading();
  }

  // propose: a structured form that composes the statement as you type and sends a JSON file to
  // scenarios/proposals/ through GitHub's "new file" page; the pull request is the discussion
  function scProposal() {
    const p = SC.p, lines = (x) => (x || "").split("\n").map((l) => l.trim()).filter(Boolean);
    return {
      format: "grc-foundation-ua/risk-scenario-proposal@1", language: S.lang, proposed_by: (RV.login || "").trim(), date: new Date().toISOString().slice(0, 10),
      title: (p.title || "").trim(), actor: p.actor || "", exploits: (p.exploits || "").trim(), in: (p.in || "").trim(),
      system_classes: p.classes || [], gain: p.gain || "", gain_text: (p.gain_text || "").trim(), affects: p.affects || [],
      threat_action: p.action || "", event: (p.event || "").trim(), vulnerabilities: lines(p.vulns),
      objectives: lines(p.objectives).map((l) => { const [text, iso] = l.split("|"); return { text: text.trim(), iso: (iso || "").split(/[,;\s]+/).filter(Boolean) }; }),
      sources: (p.source_url || "").trim() ? [{ url: p.source_url.trim(), ref: (p.source_ref || "").trim() }] : [],
    };
  }
  function scProposalProblems(x) {
    const out = [];
    if (!LOGIN_RE.test(x.proposed_by)) out.push(t("rvNeedLogin"));
    if (!x.title || !x.exploits || !x.in || !x.gain_text || !x.actor || !x.gain) out.push(t("scPrNeedStmt"));
    if (!x.system_classes.length) out.push(t("scPrNeedClass"));
    if (!x.affects.length) out.push(t("scPrNeedAffects"));
    if (!x.event) out.push(t("scPrNeedEvent"));
    if (!x.objectives.length) out.push(t("scPrNeedObj"));
    if (x.objectives.length > 8) out.push(t("scPrTooMany"));
    if (!x.sources.length || !/^https:\/\//.test(x.sources[0].url)) out.push(t("scPrNeedSource"));
    return out;
  }
  function scProposeHtml() {
    const p = SC.p, x = scProposal(), lists = scData.lists, lang = S.lang;
    const opts = (name, sel) => Object.entries(lists[name]).map(([k, v]) => `<option value="${esc(k)}"${sel === k ? " selected" : ""}>${esc(v["label_" + lang] || v[lang])}</option>`).join("");
    const stmt = x.actor && x.exploits && x.in && x.gain_text
      ? (lang === "en" ? `${lists.actors[x.actor].en} exploits ${x.exploits} ${x.in} to gain ${x.gain_text}${x.affects.length ? ", affecting " + x.affects.map((a) => lists.affects[a].en).join(" and ") : ""}.`
        : `${lists.actors[x.actor].uk} використовує ${x.exploits}${x.exploits.includes(",") ? "," : ""} ${x.in}, щоб здобути ${x.gain_text}.${x.affects.length ? " Під загрозою " + x.affects.map((a) => lists.affects[a].uk).join(" і ") + "." : ""}`)
      : t("scPrStmtEmpty");
    const problems = scProposalProblems(x);
    const json = JSON.stringify(x, null, 1) + "\n";
    const slug = (x.title || "scenario").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "scenario";
    const name = `${x.date}_${slug}_${x.proposed_by || "you"}.json`;
    const repo = (CFG.repoUrl || "").replace(/\/$/, ""), branch = CFG.branch || "main";
    const url = repo ? `${repo}/new/${branch}/scenarios/proposals?filename=${encodeURIComponent(name)}&value=${encodeURIComponent(json)}` : "";
    const field = (id, label, input, hint) => `<div class="rv-field"><label for="scp-${id}">${esc(label)}</label>${input}${hint ? `<span class="hint">${esc(hint)}</span>` : ""}</div>`;
    const text = (id, ph) => `<input id="scp-${id}" data-p="${id}" type="text" value="${esc(p[id] || "")}" placeholder="${esc(ph || "")}">`;
    const area = (id, ph, rows = 3) => `<textarea id="scp-${id}" data-p="${id}" rows="${rows}" placeholder="${esc(ph || "")}">${esc(p[id] || "")}</textarea>`;
    const repoUrl = (CFG.repoUrl || "").replace(/\/$/, "");
    return `<p class="lead">${esc(t("scPrLead"))}</p>
      ${repoUrl ? `<p class="notice">${esc(t("scPrQuick"))} <a href="${esc(repoUrl)}/issues/new?template=scenario-source.yml" target="_blank" rel="noopener">${esc(t("scPrQuickLink"))}</a></p>` : ""}
      <div class="sc-preview" aria-live="polite"><span class="muted">${esc(t("scPrPreview"))}</span><p class="sc-sentence">${esc(stmt)}</p></div>
      <div class="rv-layout"><section class="rv-box sc-form">
        <h2>${esc(t("scPrStmtH"))}</h2>
        ${field("title", t("scPrTitle"), text("title", t("scPrTitlePh")))}
        ${field("actor", t("scWho"), `<select id="scp-actor" data-p="actor"><option value=""></option>${opts("actors", p.actor)}</select>`)}
        ${field("exploits", t("scExploits"), text("exploits", t("scPrExploitsPh")), t("scPrExploitsHint"))}
        ${field("in", t("scWhere"), text("in", t("scPrInPh")), t("scPrInHint"))}
        <fieldset class="sc-checks"><legend>${esc(t("scClass"))}</legend>${Object.entries(lists.system_classes).map(([k, v]) => `<label><input type="checkbox" data-list="classes" value="${esc(k)}"${(p.classes || []).includes(k) ? " checked" : ""}> ${esc(v[lang])}</label>`).join("")}</fieldset>
        ${field("gain", t("scGain"), `<select id="scp-gain" data-p="gain"><option value=""></option>${opts("gains", p.gain)}</select>`)}
        ${field("gain_text", t("scToGain"), text("gain_text", t("scPrGainPh")))}
        <fieldset class="sc-checks"><legend>${esc(t("scAffects"))}</legend>${Object.entries(lists.affects).map(([k, v]) => `<label><input type="checkbox" data-list="affects" value="${esc(k)}"${(p.affects || []).includes(k) ? " checked" : ""}> ${esc(v[lang])}</label>`).join("")}</fieldset>
        ${field("action", t("scPrAction"), `<select id="scp-action" data-p="action"><option value=""></option>${opts("threat_actions", p.action)}</select>`)}
        <h2>${esc(t("scPrDetailsH"))}</h2>
        ${field("event", t("scEventH"), area("event", t("scPrEventPh"), 4), t("scPrEventHint"))}
        ${field("vulns", t("scVulnH"), area("vulns", t("scPrVulnsPh")), t("scPrOnePerLine"))}
        ${field("objectives", t("scObjH"), area("objectives", t("scPrObjPh"), 4), t("scPrObjHint"))}
        ${field("source_url", t("scPrSource"), text("source_url", "https://"))}
        ${field("source_ref", t("scPrSourceRef"), text("source_ref", "CERT-UA#…"))}
      </section>
      <section class="rv-box"><h2>${esc(t("rvSignWith"))}</h2>
        <div class="rv-field"><label for="rv-login">${esc(t("rvLogin"))}</label><input id="rv-login" type="text" autocomplete="username" spellcheck="false" value="${esc(RV.login || "")}"><span class="hint">${esc(t("rvLoginHint"))}</span></div>
        ${problems.length ? `<p class="notice">${esc(t("rvNeedIntro"))} ${esc(problems.join("; "))}.</p>` : ""}
        <p class="rv-actions">${!problems.length && url ? `<a class="btn btn-primary" href="${esc(url)}" target="_blank" rel="noopener">${esc(t("rvOpenPr"))}</a>` : `<button type="button" class="btn btn-primary" disabled>${esc(t("rvOpenPr"))}</button>`}
          <button type="button" class="link-btn" id="scp-reset">${esc(t("rvStartOver"))}</button></p>
        <p class="hint">${esc(t("scPrNote"))}</p>
        <p class="hint"><code>scenarios/proposals/${esc(name)}</code></p><pre class="rv-pre">${esc(json)}</pre></section></div>`;
  }
  function bindScPropose() {
    let queued = false;
    const rerender = () => {
      saveSC(); saveRV();
      if (queued) return;
      queued = true;
      setTimeout(() => {
        queued = false;
        const y = window.scrollY, focus = document.activeElement && document.activeElement.id;
        renderScenarios();
        window.scrollTo(0, y);
        const f = focus && document.getElementById(focus);
        if (f) f.focus({ preventScroll: true });
      }, 0);
    };
    app.querySelectorAll("[data-p]").forEach((el) => {
      el.oninput = () => { SC.p[el.dataset.p] = el.value; saveSC(); };
      el.onchange = () => { SC.p[el.dataset.p] = el.value; rerender(); };
    });
    app.querySelectorAll("input[data-list]").forEach((el) => { el.onchange = () => {
      SC.p[el.dataset.list] = [...app.querySelectorAll(`input[data-list="${el.dataset.list}"]:checked`)].map((x) => x.value); rerender(); }; });
    const login = app.querySelector("#rv-login");
    login.oninput = () => { RV.login = login.value.trim(); saveRV(); };
    login.onchange = rerender;
    app.querySelector("#scp-reset").onclick = () => { SC.p = {}; rerender(); };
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

  // ------------------------------------------------------------------ sources
  function renderSources() {
    const act = S.act && (D.sourceByEli[S.act] || D.sourceById[S.act]);
    S.act = "";
    if (act) Object.assign(S, { scope: act.scope, mode: "list", repealed: true, context: true, pending: true, records: true, rec: true, type: "", sectors: [], q: act.eli });
    const typeOpts = D.typeOrder.filter((id) => D.sources.some((s) => s.type === id && s.scope === S.scope))
      .map((id) => `<option value="${esc(id)}" ${S.type === id ? "selected" : ""}>${esc(typeLabel(id))}</option>`).join("");
    const opts = [toggle("pending", t(S.scope === "core" ? "optPending" : "optProposals")), toggle("context", t("optContext")),
      toggle("rec", t("optRecommended")), toggle("repealed", t("optRepealed"))];
    if (S.scope === "core") opts.push(toggle("records", t("optRecords")));
    const panel = `${sectorChips()}
      <label class="field"><span>${esc(t("srcType"))}</span><select id="type"><option value="">${esc(t("srcAllTypes"))}</option>${typeOpts}</select></label>
      <fieldset><legend>${esc(t("options"))}</legend>${opts.join("")}</fieldset>
`;
    const main = workspace(panel, "sources-main");
    bindPanel(app, (soft) => (soft ? (writeHash(), drawSources(main)) : render()));
    drawSources(main);
    if (act) { writeHash(); const row = document.getElementById(`src-${act.id}`); if (row) { row.scrollIntoView({ block: "center" }); row.classList.add("flash"); setTimeout(() => row.classList.remove("flash"), 1600); } }
  }

  function sourceRows() {
    const exp = expandedSectors();
    const q = S.q.trim().toLowerCase();
    const order = (s) => D.typeOrder.indexOf(s.type);
    return D.sources.filter((s) => {
      if (!sourceVisible(s, exp, true)) return false;
      if (S.type && s.type !== S.type) return false;
      if (q && D.sourceByEli[S.q.trim()]) return s.eli === S.q.trim();
      if (q && ![s.id, s.eli, s.register_no, s.short_ref_uk, s.short_ref_en, s.title_uk, s.title_en, s.description_uk, s.description_en,
        s.concerns_uk, s.concerns_en, s.comment_uk, s.number].join(" ").toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => order(a) - order(b) || (b.adopted || "").localeCompare(a.adopted || ""));
  }

  // ELI ontology 1.5 properties (eli:...) and ELI-DL (eli-dl:adopts); see docs/BLUEPRINT.md, 4.1
  const relOut = (r) => { const l = t("rel_" + r.relation) || r.relation; return D.sourceById[r.source_id].status === "draft" && r.relation !== "adopts" ? fmt(t("relProposed"), l) : l; };
  const relIn = (r) => { const l = t("relIn_" + r.relation) || r.relation; return D.sourceById[r.source_id].status === "draft" && r.relation !== "adopts" ? fmt(t("relProposed"), l) : l; };
  const eliAbs = (eli) => (eli ? new URL(eli, location.href.split("#")[0]).href : "");
  const eliOfficial = (eli) => /^https?:\/\/data\.europa\.eu\/eli\//.test(eli || "");
  function eliLine(s) {
    if (!s.eli) return "";
    const abs = eliAbs(s.eli);
    return eliOfficial(s.eli)
      ? `<span class="src-eli"><abbr title="European Legislation Identifier">ELI</abbr> <a href="${esc(abs)}" target="_blank" rel="noopener">${esc(abs.replace(/^https?:\/\//, ""))}</a></span>`
      : `<span class="src-eli" title="${esc(t("eliUnofficial"))}"><abbr title="European Legislation Identifier">ELI</abbr>* <code>${esc(s.eli)}</code></span>`;
  }
  const pendingMark = (id) => { const x = D.sourceById[id]; return x && !IN_EFFECT(x.status) ? ` (${statusLabel(x.status)})` : ""; };

  function relLinks(src) {
    const out = (D.relsOut[src.id] || []).map((r) => ({ label: relOut(r), id: r.related_id, rel: r }));
    const inn = (D.relsIn[src.id] || []).map((r) => ({ label: relIn(r), id: r.source_id, rel: r }));
    const groups = new Map();
    [...out, ...inn].forEach((r) => { if (!groups.has(r.label)) groups.set(r.label, []); groups.get(r.label).push(r); });
    if (!groups.size) return "";
    const link = (r) => {
      const tip = [r.rel.basis_uk, r.rel.confidence === "medium" ? t("confMedium") : ""].filter(Boolean).join(". ");
      return `<a href="#src-${esc(r.id)}" data-jump="${esc(r.id)}" title="${esc([sourceRef(D.sourceById[r.id]), tip].filter(Boolean).join(". "))}">${esc(shortRef(D.sourceById[r.id]) || r.id)}</a>${esc(pendingMark(r.id))}${r.rel.confidence === "medium" ? `<sup class="conf" title="${esc(t("confMedium"))}">?</sup>` : ""}`;
    };
    return `<ul class="chain">${[...groups].map(([label, rs]) => `<li><span class="muted" title="${esc({ adopts: "eli-dl:", replaces: "dct:" }[rs[0].rel.relation] || "eli:")}${esc(rs[0].rel.relation)}">${esc(label)}:</span> ${rs.map(link).join("; ")}</li>`).join("")}</ul>`;
  }

  // Ukraine's approximation of an EU act: the status, then the assessment behind it and its date
  function approxLine(a) {
    if (!a) return "";
    const st = a.status ? `${esc(t("uaApproxBadge")[a.status] || a.status)}. ` : "";
    return `<p><b>${esc(t("uaApprox"))}:</b> ${st}${esc(L(a, "assessment"))}</p>`;
  }

  function sourceBadges(s) {
    return [
      `<span class="badge st-${esc(s.status)}">${esc(statusLabel(s.status))}</span>`,
      s.binding === "recommended" ? `<span class="badge">${esc(t("bRecommended"))}</span>` : "",
      s.role !== "requirements" ? `<span class="badge">${esc(roleLabel(s.role))}</span>` : "",
      s.text_access === "restricted" ? `<span class="badge">${esc(t("restricted"))}</span>` : "",
      s.domain === "records" ? `<span class="badge">${esc(t("domainRecords"))}</span>` : "",
      s.scope === "reference" && E.euDirect(s, expandedSectors()) ? `<span class="badge badge-eu-direct">${esc(t("badgeEuDirect"))}</span>` : "",
      (D.approxById[s.id] || {}).status ? `<span class="badge badge-ua-approx">${esc(t("uaApproxBadge")[D.approxById[s.id].status] || D.approxById[s.id].status)}</span>` : "",
    ].join("");
  }

  function sourceTabs() {
    // the count beside a tab is every act of the tab in the register; the tooltip says so, with how many set requirements in force
    const tab = (k, label, n) => `<a href="#" data-scope="${k}" class="tab"${S.scope === k ? ' aria-current="page"' : ""} title="${esc(fmt(t("tabCountHint"), n, D.sources.filter((x) => x.scope === k && hasReqs(x)).length))}">${esc(label)} <span class="muted">${n}</span></a>`;
    const count = (sc) => D.sources.filter((x) => x.scope === sc).length;
    return `<div class="tabs"><nav class="tabset" aria-label="${esc(t("navSources"))}">${tab("core", t("tabCore"), count("core"))}${tab("reference", t("tabReference"), count("reference"))}</nav></div>`;
  }

  // One page: the register chart, the tabs, the key chains folded into one line (a link to #chain-<id> or #key-chains
  // opens them), then every act as a list. The downloads are the list only: acts with their status, description and tags.
  function drawSources(main) {
    const rows = sourceRows();
    const total = D.sources.filter((x) => x.scope === S.scope).length;
    const chains = S.scope === "core" ? keyChainsHtml() : "";
    // the list in batches; an address with #src-<id> widens it to that act
    const sig = winSig(S.scope, S.sectors, S.q.trim(), S.type, S.rec, S.repealed, S.context, S.pending, S.records);
    const n = winTake("sources", sig, rows.length, /^src-/.test(S.anchor || "") ? rows.findIndex((s) => `src-${s.id}` === S.anchor) : -1);
    const head = `
      <div class="results-head">
        <h1>${esc(t(S.scope === "core" ? "navSources" : "tabReference"))}</h1>
        ${actsChartHtml(true)}
        ${sourceTabs()}
        ${S.scope === "reference" ? `<p class="notice">${esc(t("refNote"))}</p>` : ""}
      </div>`;
    const list = `<section class="acts-list" id="acts-list" aria-labelledby="acts-list-h">
        <h2 class="sr-only" id="acts-list-h">${esc(t("actsAll"))}</h2>
        <p class="summary">${esc(fmt(t(rows.length < total && !S.q.trim() ? "srcSummaryHidden" : "srcSummary"), rows.length, total))}</p>
        ${D.unverifiedAppl ? `<p class="data-status">${esc(t("srcUnverified"))}</p>` : ""}
        <div class="exports"><button type="button" class="btn btn-primary" id="s-csv">${esc(t("srcDownload"))}</button><button type="button" class="btn" id="s-xlsx">${esc(t("srcDownloadX"))}</button></div>
        ${sourcesTable(rows.slice(0, n))}${moreHtml("sources", n, rows.length)}</section>`;
    main.innerHTML = head + chains + list;
    bindMore(main, "sources", () => drawSources(main), "table.sources tbody tr");
    main.querySelectorAll("[data-chains-all]").forEach((b) => b.addEventListener("click", () => { chainsShowAll = true; drawSources(main); }));
    const fold = main.querySelector("#key-chains");
    if (fold) fold.addEventListener("toggle", () => { chainsOpen = fold.open; });
    bindSourceTabs(main);
    const csvBtn = main.querySelector("#s-csv");
    if (csvBtn) {
      csvBtn.onclick = () => exportSources(rows, "csv");
      main.querySelector("#s-xlsx").onclick = () => exportSources(rows, "xlsx");
    }
    // after the hashchange handler has scrolled to the top
    if (S.anchor) { const id = S.anchor; S.anchor = ""; setTimeout(() => { const target = document.getElementById(id); if (target && /^src-/.test(id)) flashTo(target); else if (target) target.scrollIntoView({ block: "start" }); }, 0); }
    main.querySelectorAll("a[data-jump]").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      const id = a.dataset.jump;
      const target = document.getElementById(`src-${id}`);
      const idx = rows.findIndex((s) => s.id === id);
      if (target) { target.scrollIntoView({ behavior: "smooth", block: "center" }); target.classList.add("flash"); setTimeout(() => target.classList.remove("flash"), 1600); }
      else if (idx >= 0) {
        // in the list, past the batch shown: widen the window to it
        winReveal("sources", idx);
        drawSources(main);
        const row = document.getElementById(`src-${id}`);
        if (row) flashTo(row);
      } else {
        const x = D.sourceById[id];
        Object.assign(S, { scope: x ? x.scope : S.scope, repealed: true, context: true, pending: true, records: true, type: "", q: x ? x.eli : id });
        render();
      }
    }));
  }

  function bindSourceTabs(main) {
    main.querySelectorAll("a[data-scope]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); S.scope = a.dataset.scope; S.type = ""; render(); }));
  }

  // ------------------------------------------------------------------ map of the national cybersecurity system
  // Bands of bodies (actors.csv) above the organisation and its information systems. Every count and link is
  // computed from the register, so the map follows the data. Relations (actor_relations.csv) are drawn only for
  // the selected body, to keep the picture readable.
  const MAP_BANDS = ["coord", "main", "other"];
  // acts in force in the core register that put requirements on organisations
  // (the same acts the list shows by default: no drafts, repealed, context or records management)
  function actsIssuedBy(id) {
    const types = D.typesByActor[id] || [];
    return D.sources.filter((s) => s.scope === "core" && IN_EFFECT(s.status) && types.includes(s.type));
  }
  function forYou(list) {
    const exp = expandedSectors();
    return exp ? list.filter((s) => s.role === "requirements" && s.domain !== "records" && sourceApplies(s, exp)) : [];
  }
  const actorName = (a, short) => (short ? L(a, "short") || L(a, "label") : L(a, "label"));
  function actorCard(a) {
    const issued = actsIssuedBy(a.id);
    const mine = forYou(issued);
    const addressed = (D.actorActs[a.id] || []).filter((r) => r.relation === "addressed").length;
    const kids = D.actors.filter((x) => x.parent === a.id);
    const facts = [
      issued.length ? fmt(t("mapIssues"), issued.length) : "",
      S.sectors.length && issued.length ? fmt(t("mapForYou"), mine.length) : "",
      addressed ? fmt(t("mapAddressed"), addressed) : "",
    ].filter(Boolean);
    return `<div class="actor${S.actor === a.id ? " is-sel" : ""}${S.sectors.length && issued.length && !mine.length ? " is-quiet" : ""}" data-actor-box="${esc(a.id)}">
      <button type="button" class="actor-btn" data-actor="${esc(a.id)}" aria-expanded="${S.actor === a.id}">
        <span class="actor-name">${esc(actorName(a))}</span>
        ${facts.length ? `<span class="actor-facts">${facts.map((x) => `<span>${esc(x)}</span>`).join("")}</span>` : ""}
      </button>
      ${kids.map((k) => `<button type="button" class="actor-kid${S.actor === k.id ? " is-sel" : ""}" data-actor="${esc(k.id)}" data-actor-box="${esc(k.id)}" aria-expanded="${S.actor === k.id}">${esc(actorName(k))}</button>`).join("")}
    </div>`;
  }
  function actorPanel(id) {
    const a = D.actorById[id];
    if (!a) return "";
    const actLink = (sid) => { const s = D.sourceById[sid]; return s ? `<a href="#/sources?act=${encodeURIComponent(s.id)}">${esc(sourceRef(s))}</a>` : esc(sid); };
    const relWord = (r, out) => t((out ? "mapRel_" : "mapRelIn_") + r.relation) || r.relation;
    const rels = D.actorRels.filter((r) => r.from === id || r.to === id).map((r) => {
      const out = r.from === id;
      const other = D.actorById[out ? r.to : r.from];
      const basis = r.source_id ? ` <span class="muted">(${actLink(r.source_id)}${L(r, "ref") ? ", " + esc(L(r, "ref")) : ""})</span>`
        : r.basis_url ? ` <span class="muted">(<a href="${esc(r.basis_url)}" target="_blank" rel="noopener">${esc(t("mapBasisDoc"))}</a>)</span>` : "";
      return `<li>${esc(relWord(r, out))} <button type="button" class="linklike" data-actor="${esc(other.id)}">${esc(actorName(other))}</button>${basis}</li>`;
    });
    const links = (rel) => (D.actorActs[id] || []).filter((r) => r.relation === rel).map((r) => `<li>${actLink(r.source_id)}${L(r, "ref") ? `, ${esc(L(r, "ref"))}` : ""} <span class="muted">${esc(sourceTitle(D.sourceById[r.source_id]) || "")}</span></li>`);
    const issued = actsIssuedBy(id);
    const types = (D.typesByActor[id] || []).filter((ty) => issued.some((s) => s.type === ty));
    const issuedLine = types.map((ty) => `<a href="#/sources?scope=core&type=${encodeURIComponent(ty)}">${esc(typeLabel(ty))}: ${issued.filter((s) => s.type === ty).length}</a>`).join(" · ");
    const mine = forYou(issued);
    const sec = (title, items) => (items.length ? `<h4>${esc(title)}</h4><ul>${items.join("")}</ul>` : "");
    return `<div class="actor-panel" id="actor-panel" role="region" aria-label="${esc(actorName(a))}">
      <div class="actor-panel-head"><h3>${esc(actorName(a))}</h3><button type="button" class="btn btn-quiet" data-actor-close>${esc(t("mapClose"))}</button></div>
      <p>${esc(L(a, "role"))}</p>
      ${L(a, "basis") ? `<p class="muted small"><b>${esc(t("mapBasis"))}:</b> ${esc(L(a, "basis"))}${a.url ? ` · <a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(t("mapBasisDoc"))}</a>` : ""}</p>` : ""}
      ${sec(t("mapRelations"), rels)}
      ${issuedLine ? `<h4>${esc(t("mapIssuesH"))}</h4><p>${issuedLine}${S.sectors.length ? ` <span class="muted">· ${esc(fmt(t("mapForYou"), mine.length))}</span>` : ""}</p>` : ""}
      ${sec(t("mapEstablishes"), links("establishes"))}
      ${sec(t("mapAddressedH"), links("addressed"))}
    </div>`;
  }
  function sysBand() {
    const want = { open: ["state-ir", "public-sir", "public-sector", "state-bodies"], dsk: ["public-restricted", "state-ir"], nato: ["nato-info"] };
    const rows = D.profiles.filter((p) => p.kind === "baseline").sort((a, b) => +a.sort - +b.sort).map((p) => {
      const n = D.b53.filter((c) => c[p.id] === "yes").length;
      const src = D.sourceById[p.source_id];
      const hit = S.sectors.some((s) => (want[p.id] || []).includes(s));
      return `<li class="sys-row${hit ? " is-on" : ""}"><span class="sys-info">${esc(L(p, "label"))}</span><span class="sys-arrow" aria-hidden="true">→</span>
        <span class="sys-prof">${src ? `<a href="#/sources?act=${encodeURIComponent(src.id)}">${esc(sourceRef(src))}</a>` : ""}</span><span class="sys-arrow" aria-hidden="true">→</span>
        <a class="sys-ctl" href="#/controls?fw=${SYSTEM_FW}&b=${encodeURIComponent(p.id)}">${esc(fmt(t("mapSysControls"), n))}</a></li>`;
    }).join("");
    return `<section class="band band-sys" aria-labelledby="band-sys"><h3 class="kc-sub" id="band-sys">${esc(t("mapBandSys"))}</h3>
      <p class="muted small">${esc(t("mapSysLead"))}</p><ul class="sys-rows">${rows}
      <li class="sys-row sys-none"><span class="sys-info">${esc(t("mapSysSecrets"))}</span><span class="sys-arrow" aria-hidden="true">→</span><span class="sys-prof muted">${esc(t("mapSysSecretsNote"))}</span></li></ul></section>`;
  }
  function mapHtml() {
    const band = (b) => {
      const top = D.actors.filter((a) => a.band === b && !a.parent);
      const sel = D.actorById[S.actor];
      const selTop = sel && (sel.parent ? D.actorById[sel.parent] : sel);
      return `<section class="band band-${b}" aria-labelledby="band-${b}"><h3 class="band-title" id="band-${b}">${esc(t("mapBand_" + b))}${I18N.uk["mapBandNote_" + b] ? ` <span class="band-note">${esc(t("mapBandNote_" + b))}</span>` : ""}</h3>
        <div class="actors">${top.map(actorCard).join("")}</div>${selTop && selTop.band === b ? actorPanel(S.actor) : ""}</section>`;
    };
    const link = (k) => `<p class="band-link"><span aria-hidden="true">↓</span> ${esc(t(k))}</p>`;
    const draft = D.actors.some((a) => a.verified !== "yes") ? `<p class="notice small">${esc(t("mapDraft"))}</p>` : "";
    return `${draft}<p class="hint">${esc(t("mapPick"))}</p><div class="ncs-map" id="ncs-map">
      ${band("coord")}${link("mapLinkCoord")}${band("main")}${band("other")}${link("mapLinkReg")}
      <p class="band band-you"><b>${esc(t("mapBandOrg"))}</b> <a href="#/sources?scope=core">${esc(t("mapOrgList"))} →</a></p></div>`;
  }
  function bindMap(main, redraw) {
    // the selected body's links: related bodies get a tag with the relation, the rest step back
    const tags = {};
    D.actorRels.filter((r) => r.from === S.actor || r.to === S.actor).forEach((r) => {
      const out = r.from === S.actor, other = out ? r.to : r.from;
      (tags[other] = tags[other] || []).push(t((out ? "mapTag_" : "mapTagIn_") + r.relation));
    });
    if (S.actor) main.querySelectorAll("[data-actor-box]").forEach((e) => {
      const id = e.dataset.actorBox;
      if (id === S.actor) return;
      const parentSel = D.actorById[id] && D.actorById[id].parent === S.actor;
      const kidSel = D.actorById[S.actor] && D.actorById[S.actor].parent === id;
      if (tags[id]) {
        e.classList.add("is-rel");
        const tag = `<span class="rel-tag">${esc([...new Set(tags[id])].join(" · "))}</span>`;
        (e.querySelector(".actor-btn") || e).insertAdjacentHTML("beforeend", tag);
      } else if (!parentSel && !kidSel) e.classList.add("is-dim");
    });
    main.querySelectorAll("[data-actor]").forEach((b) => b.addEventListener("click", () => {
      S.actor = S.actor === b.dataset.actor ? "" : b.dataset.actor;
      writeHash(); redraw();
      const p = main.querySelector("#actor-panel");
      if (p) p.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }));
    main.querySelectorAll("[data-actor-close]").forEach((b) => b.addEventListener("click", () => { S.actor = ""; writeHash(); redraw(); }));
  }

  function sourcesTable(rows) {
    if (!rows.length) return `<p class="empty">${esc(t("srcNone"))}</p>`;
    const body = rows.map((s) => {
      const n = (D.provsBySource[s.id] || []).length;
      const hits = new Set(whyAct(s));
      const sectors = (D.applBySource[s.id] || []).map((a) => {
        const ds = idsOf(a).filter((id) => D.decById[id]);
        if (hits.has(a)) return `<span class="tag tag-hit" title="${esc(t("whyHit"))}${ds.length ? esc("\n" + ds.map(decisionText).join("\n")) : ""}">${esc(applLabel(a))}${ds.length ? '<sup class="conf" aria-hidden="true">*</sup>' : ""}</span>`;
        // the decision's id stays in the tooltip: the tag reads as a sector, with a mark that it rests on an interpretation
        return `<span class="tag"${ds.length ? ` title="${esc(ds.map(decisionText).join("\n"))}"` : ""}>${esc(applLabel(a))}${ds.length ? '<sup class="conf" aria-hidden="true">*</sup>' : ""}</span>`;
      }).join("");
      const title = sourceTitle(s);
      const concerns = L(s, "concerns");
      const comment = s.comment_uk && s.comment_uk !== L(s, "description")
        ? `<p><b>${esc(t("comment"))}:</b> <span lang="uk">${esc(s.comment_uk)}</span></p>` : "";
      // the row shows what the act is and whom it concerns at a glance; conditions, edition, ELI and comments open on demand
      const more = [
        concerns ? `<p><b>${esc(t("concerns"))}</b> ${esc(concerns)}</p>` : "",
        L(s, "act_condition") ? `<p><b>${esc(t("actCondition"))}:</b> ${esc(L(s, "act_condition"))}</p>` : "",
        L(s, "mapping_scope") ? `<p><b>${esc(t("mappingScope"))}:</b> <span${isFallback(s, "mapping_scope") ? ' lang="uk"' : ""}>${esc(L(s, "mapping_scope"))}</span></p>` : "",
        approxLine(D.approxById[s.id]),
        s.checked_edition ? `<p class="muted">${esc(t("checkedEdition"))}: <span lang="uk">${esc(s.checked_edition)}</span></p>` : "",
        corpusLine(s),
        comment, s.eli ? `<p>${eliLine(s)}</p>` : "",
        `<p><a href="${esc(staticActUrl(s.id))}">${esc(t("staticAct"))}</a></p>`,
        `<p><a href="${esc(actFeedUrl(s.id))}" type="application/atom+xml">${esc(t("actFeed"))}</a> <span class="muted small">${esc(t("actFeedHint"))}</span></p>`,
      ].join("");
      return `<tr id="src-${esc(s.id)}">
        <th scope="row" class="src"><span class="src-type">${esc(typeLabel(s.type))}</span>
          <span class="src-ref">${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(sourceRef(s))}</a>` : esc(sourceRef(s))}</span>
          ${title !== sourceRef(s) ? `<span class="src-title"${isFallback(s, "title") ? ' lang="uk"' : ""}>${esc(title)}</span>` : ""}</th>
        <td data-label="${esc(t("srcColStatus"))}">${sourceBadges(s)}${n ? `<p class="muted small">${esc(fmt(t("provisionsCount"), n))}</p>
          ${actReview(s.id).n ? `<p class="small src-share">${esc(actReviewLine(s.id))}</p>` : ""}
          <p class="small src-review"><a href="#/review?lang=${S.lang}&step=pick&act=${encodeURIComponent(s.id)}">${esc(t("mpReviewIt"))}</a>${discussLinks(s, "<br>")}<br><a href="${esc(actFeedUrl(s.id))}" type="application/atom+xml">${esc(t("actFeedShort"))}</a></p>` : ""}</td>
        <td data-label="${esc(t("srcColDesc"))}"><p${isFallback(s, "description") ? ' lang="uk"' : ""}>${esc(L(s, "description"))}</p>
          ${sectors ? `<p class="tags">${sectors}</p>` : ""}
          ${more ? `<details class="more"><summary>${esc(t("provMore"))}</summary>${more}</details>` : ""}</td>
        <td data-label="${esc(t("srcColChain"))}">${relLinks(s)}</td></tr>`;
    }).join("");
    return `<div class="table-wrap"><table class="sources">
        <thead><tr><th scope="col">${esc(t("srcColRef"))}</th><th scope="col">${esc(t("srcColStatus"))}</th><th scope="col">${esc(t("srcColDesc"))}</th><th scope="col">${esc(t("srcColChain"))}</th></tr></thead>
        <tbody>${body}</tbody></table></div>`;
  }

  // Chains: hierarchy from eli:based_on and the implementation properties; amendments, repeals and the rest shown alongside.
  // Where the requirements of an act live: mapped provisions, a baseline profile, or a framework act
  function chainWeight(x) {
    // «рекомендація» rows never lock a control (REV-D1), so they are counted apart from the requirements
    const ids = D.mappedProvs[x.id] ? [...D.mappedProvs[x.id]] : [];
    const r = ids.filter((id) => (D.provById[id] || {}).provision_type === "recommendation").length, n = ids.length - r;
    if (ids.length) return `<span class="badge weight-req" title="${esc(t("weightReqHint"))}">${esc(fmt(t("weightReq"), n) + (r ? fmt(t("weightRecs"), r) : ""))}</span>`;
    if (D.profileSources.has(x.id)) return `<span class="badge weight-req">${esc(t("weightProfile"))}</span>`;
    if (x.role === "context") return `<span class="badge">${esc(t("weightFrame"))}</span>`;
    return "";
  }
  // Key chains: a narrated path through the register, step by step (chains.csv + chain_steps.csv)
  // The first sentence of a text, and the rest (split after a full stop followed by a capital letter)
  function splitLead(text) {
    const m = (text || "").match(/^(.+?[.!?])\s+(?=[A-ZА-ЯІЇЄҐ«])/u);
    return m ? [m[1], text.slice(m[0].length)] : [text || "", ""];
  }
  // A long official title cut at a word boundary, for one-line lists; the full title goes in the tooltip
  const shortTitle = (s, n = 90) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n)).replace(/[,;:\s]+$/, "") + "…");
  // Key chains on the register page: with a profile, those with a step that concerns the reader come first and the
  // rest wait behind a button; without a profile, all. Each chain folds to its title and first sentence; a link to
  // #chain-<id> opens it. The chain «Захист інформаційних систем» carries the baseline profiles by kind of information.
  let chainsShowAll = false, chainsOpen = false;
  function keyChainsHtml() {
    if (!D.chains.length) return "";
    const exp = expandedSectors();
    const concerns = (c) => !exp || (D.chainSteps[c.id] || []).some((st) => { const x = D.sourceById[st.source_id]; return x && sourceApplies(x, exp); });
    const mine = D.chains.filter(concerns);
    const open = /^chain-/.test(S.anchor || "") ? S.anchor.replace(/^chain-/, "") : "";
    if (open || S.anchor === "key-chains") chainsOpen = true;
    const shown = chainsShowAll || !exp || (open && !mine.some((c) => c.id === open)) ? D.chains : mine;
    const items = shown.map((c) => {
      const steps = (D.chainSteps[c.id] || []).map((st) => {
        const x = D.sourceById[st.source_id];
        if (!x) return "";
        const yours = exp && sourceApplies(x, exp) ? ` <span class="badge cov-full">${esc(t("chainYours"))}</span>` : "";
        return `<li><span class="kc-act"><a href="#src-${esc(x.id)}" data-jump="${esc(x.id)}">${esc(sourceRef(x))}</a>${L(st, "ref") ? `, ${esc(L(st, "ref"))}` : ""}</span>
          <span class="kc-title" title="${esc(sourceTitle(x))}">${esc(sourceTitle(x))}</span>
          <span class="kc-role">${esc(L(st, "role"))}</span>
          <span class="kc-badges">${chainWeight(x)}${!IN_EFFECT(x.status) ? ` <span class="badge st-${esc(x.status)}">${esc(statusLabel(x.status))}</span>` : ""}${yours}</span></li>`;
      }).join("");
      const [lead, rest] = splitLead(L(c, "summary"));
      const n = (D.chainSteps[c.id] || []).length;
      return `<details class="key-chain" id="chain-${esc(c.id)}"${open === c.id ? " open" : ""}><summary><span class="kc-head"><span class="kc-name">${esc(L(c, "title"))}</span>
          <span class="kc-count">${esc(fmt(t("chainSteps"), n))}</span></span><span class="kc-lead">${esc(lead)}</span></summary>
        ${rest ? `<p class="kc-rest">${esc(rest)}</p>` : ""}<ol class="kc-steps">${steps}</ol>${c.id === "system-baseline" ? sysBand() : ""}</details>`;
    }).join("");
    const more = shown.length < D.chains.length
      ? `<button type="button" class="btn btn-quiet" data-chains-all>${esc(fmt(t("chainsMore"), D.chains.length - mine.length))}</button>` : "";
    const lead = exp ? fmt(t("chainsMine"), mine.length, D.chains.length) : t("chainsLead");
    return `<details class="key-chains chains-fold" id="key-chains"${chainsOpen ? " open" : ""}><summary><span class="cf-name">${esc(t("chainsKey"))}:</span> ${esc(t("chainsFold"))} <span class="muted">(${D.chains.length})</span></summary>
      <p class="lead-sm">${esc(lead)} <a href="#/method#${methodAnchor("chains")}">${esc(t("navMethod"))} →</a></p>${items}${more}</details>`;
  }



  function exportSources(rows, kind) {
    const header = ["id", "ELI", "No.", t("xType"), t("xNumber"), t("xAdopted"), t("srcColRef"), t("xTitle"), t("xDescription"), t("concerns"), t("xStatusSrc"),
      t("xBinding"), t("xRole"), t("xSectors"), t("xVerified"), t("checkedEdition"), t("actCondition"), t("xUrl")];
    const data = rows.map((s) => [s.id, eliAbs(s.eli), s.register_no, typeLabel(s.type), s.number, s.adopted, sourceRef(s), sourceTitle(s), L(s, "description"), L(s, "concerns"), statusLabel(s.status),
      s.binding === "mandatory" ? t("bMandatory") : t("bRecommended"), roleLabel(s.role) || "", (D.applBySource[s.id] || []).map(applLabel).join("; "),
      s.last_verified, s.checked_edition || "", L(s, "act_condition") || "", s.url]);
    const name = `${S.scope === "core" ? "legal-sources" : "eu-reference"}${S.sectors.length ? "_" + S.sectors.join("-") : ""}_${new Date().toISOString().slice(0, 10)}`;
    if (kind === "xlsx") downloadXlsx(`${name}.xlsx`, "Sources", header, data, [22, 40, 6, 18, 12, 12, 34, 60, 60, 50, 14, 14, 14, 40, 12, 30, 50, 40]);
    else downloadCsv(`${name}.csv`, header, data);
  }

  // ------------------------------------------------------------------ articles (part of the guide's menu)
  async function renderArticles() {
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
  function buildToc(box, el, inGuide) {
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
  function renderMarkdown(el, md) {
    // parsed in an inert <template>, cleaned of scripts, on*= handlers and javascript: links (assets/js/safe.js), then shown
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

  // ------------------------------------------------------------------ system level (preview)
  // Where each SP 800-53 control comes from (data/sp800-53/profiles.csv):
  //   baseline / sector profiles  - a column of baselines_ua.csv named by the profile id (+ <id>_params_uk);
  //   plan                        - the CSF subcategories that the plan act's provisions require;
  //   CSF and legislation         - the CSF subcategories that all other acts require.
  // CSF subcategories expand to SP 800-53 through the NIST mapping (map_csf-2.0_sp800-53r5.csv).
  const profilesOf = (kind) => D.profiles.filter((p) => p.kind === kind).sort((a, b) => +a.sort - +b.sort);
  function renderSystem() {
    const radios = (name, list, value) => [{ id: "none", label_uk: t("sysNone0"), label_en: t("sysNone0") }, ...list]
      .map((p) => `<label class="radio"><input type="radio" name="${name}" value="${esc(p.id)}" ${value === p.id ? "checked" : ""}><span>${esc(L(p, "label"))}${p.source_id ? `<span class="muted small block">${esc(sourceRef(D.sourceById[p.source_id]))}</span>` : ""}</span></label>`).join("");
    const bases = profilesOf("baseline"), sectors = profilesOf("sector");
    if (!bases.some((p) => p.id === S.baseline)) S.baseline = "none";
    if (!sectors.some((p) => p.id === S.sprofile)) S.sprofile = "none";
    const panel = `${fwPicker()}
      <fieldset><legend>${esc(t("sysBaseline"))}</legend>${radios("baseline", bases, S.baseline)}</fieldset>
      <fieldset><legend>${esc(t("sysSector"))}</legend>${sectors.length ? radios("sprofile", sectors, S.sprofile) : `<p class="hint">${esc(t("sysSectorNone"))}</p>`}</fieldset>
      ${sectorChips()}
      <fieldset><legend>${esc(t("sysShow"))}</legend>${toggle("sb", t("sysFromBaseline"))}${toggle("sp", t("sysFromPlan"))}${toggle("sl", t("sysFromLaw"))}${toggle("drafts", t("optDrafts"))}</fieldset>
`;
    const main = workspace(panel, "system-main");
    bindPanel(app, (soft) => (soft ? (writeHash(), drawSystem(main)) : render()));
    app.querySelectorAll('input[name="sprofile"]').forEach((el) => el.addEventListener("change", () => { S.sprofile = el.value; writeHash(); drawSystem(main); }));
    drawSystem(main);
  }
  // craft = true on craft step 6: the reader's step-5 choice, as craftRows (the mandatory drivers and those of the
  // recommended acts accepted there); the #/controls system view keeps its own «recommended documents» toggle
  function systemRows(craft) {
    const exp = expandedSectors();
    const planSrc = new Set(profilesOf("plan").map((p) => p.source_id));
    const plan = {}, law = {}; // CSF id -> mappings
    let byCsf = driversFor("csf-2.0", exp, S.drafts);
    if (craft) {
      const req = withS({ rec: false }, () => driversFor("csf-2.0", exp, S.drafts));
      byCsf = {};
      Object.entries(withS({ rec: true }, () => driversFor("csf-2.0", exp, S.drafts))).forEach(([csf, ms]) => {
        const keep = ms.filter((m) => (req[csf] || []).includes(m) || CR.recActs.has(D.provById[m.provision_id].source_id));
        if (keep.length) byCsf[csf] = keep;
      });
    }
    Object.entries(byCsf).forEach(([csf, ms]) => ms.forEach((m) => {
      const bucket = planSrc.has(D.provById[m.provision_id].source_id) ? plan : law;
      (bucket[csf] = bucket[csf] || []).push(m);
    }));
    const expand = (byCsf) => {
      const out = {}; // SP 800-53 id or whole family ("PT") -> CSF ids
      Object.keys(byCsf).forEach((csf) => (D.csfTo53[csf] || []).forEach((id) => (out[id] = out[id] || new Set()).add(csf)));
      return out;
    };
    const p53 = expand(plan), l53 = expand(law);
    const forCtl = (map, c) => [...new Set([...(map[c.id] || []), ...(map[c.family] || [])])].sort();
    const q = S.q.trim().toLowerCase();
    return D.b53.filter((c) => {
      c._base = S.baseline !== "none" && c[S.baseline] === "yes";
      c._sector = S.sprofile !== "none" && c[S.sprofile] === "yes";
      // withdrawn in Rev. 5: hidden, unless the chosen profile still requires it (Order 843 and SA-12)
      if (c.withdrawn === "yes" && !c._base && !c._sector) return false;
      c._plan = forCtl(p53, c);
      c._law = forCtl(l53, c);
      const lawMaps = c._law.flatMap((csf) => law[csf]);
      c._acts = [...new Set(lawMaps.map((m) => D.provById[m.provision_id].source_id))];
      c._ai = lawMaps.some((m) => m.review_status === "ai_draft") || c._plan.some((csf) => plan[csf].some((m) => m.review_status === "ai_draft"));
      if (!((S.sb && (c._base || c._sector)) || (S.sp && c._plan.length) || (S.sl && c._law.length))) return false;
      if (q && ![c.id, c.name_en, c.name_uk_machine, c[`${S.baseline}_params_uk`], ...c._plan, ...c._law].join(" ").toLowerCase().includes(q)) return false;
      return true;
    });
  }
  // a withdrawn control that a profile still requires: say so, and how the project reads it (PD-843-3 for SA-12)
  const wdNote = (c) => (c.withdrawn !== "yes" ? "" : [t("sysWithdrawn"), ...Object.values(D.decById)
    .filter((d) => (d.statement_en.match(/\b[A-Z]{2}-\d+(\(\d+\))?/g) || []).includes(c.id)).map((d) => decisionText(d.id))].join(" "));
  function drawSystem(main) {
    const rows = systemRows();
    const prof = (id) => D.profiles.find((p) => p.id === id);
    const base = prof(S.baseline), sector = prof(S.sprofile);
    const pcol = `${S.baseline}_params_uk`, scol = `${S.sprofile}_params_uk`;
    const n = (f) => rows.filter(f).length;
    const outside = base ? n((c) => !c._base && (c._plan.length || c._law.length)) : 0;
    const csfTitle = (id) => { const c = D.controlById["csf-2.0"][id]; return c ? controlName("csf-2.0", c) : ""; };
    const csfList = (ids) => (ids.length ? ids.map((id) => `<code title="${esc(csfTitle(id))}">${esc(id)}</code>`).join(" ") : `<span class="muted">—</span>`);
    const src = (k, title, text) => `<div class="sys-src"><dt>${esc(title)}</dt><dd>${esc(text)}</dd></div>`;
    const cols = [base && t("sysColBaseline"), sector && t("sysColSector"), t("sysColPlan"), t("sysColLaw")].filter(Boolean);
    const cell = (c) => [
      base && `<td data-label="${esc(t("sysColBaseline"))}">${c._base ? `<span class="mark">✓</span> ${esc(c[pcol] || "")}` : `<span class="muted">—</span>`}</td>`,
      sector && `<td data-label="${esc(t("sysColSector"))}">${c._sector ? `<span class="mark">✓</span> ${esc(c[scol] || "")}` : `<span class="muted">—</span>`}</td>`,
      `<td data-label="${esc(t("sysColPlan"))}">${csfList(c._plan)}</td>`,
      `<td data-label="${esc(t("sysColLaw"))}">${csfList(c._law)}${c._acts.length ? `<span class="muted small block">${esc(c._acts.map((id) => sourceRef(D.sourceById[id])).join("; "))}</span>` : ""}${c._ai ? ` <span class="badge rv-ai_draft">${esc(t("aiDraft"))}</span>` : ""}</td>`,
    ].filter(Boolean).join("");
    main.innerHTML = `<div class="results-head kpi-head">
        <h1>NIST SP 800-53 Rev. 5</h1>
        <div class="kpis">
          ${kpi(t("kpiSys"), String(rows.length), fmt(t("kpiSysSub"), n((c) => c._base || c._sector), n((c) => c._plan.length), n((c) => c._law.length)) + (outside ? " " + fmt(t("sysOutside"), outside) : ""))}
          ${kpiUpdated()}
          ${kpiAi(n((c) => c._ai), rows.length)}
        </div>
        <p class="lead-sm">${esc(t("sysIntro"))}</p>
        <dl class="sys-sources">${src("b", t("sysSrcBaselineT"), t("sysSrcBaseline"))}${src("p", t("sysSrcPlanT"), t("sysSrcPlan"))}${src("l", t("sysSrcLawT"), t("sysSrcLaw"))}${src("s", t("sysSrcSectorT"), profilesOf("sector").length ? t("sysSrcSector") : t("sysSrcSector") + " " + t("sysSectorNone"))}</dl>
        <p class="notice">${esc(t("sysPreview"))}</p>
        <p class="hint">${esc(t("sysIsoNote"))} ${S.lang === "uk" ? esc(t("sysMachine")) : ""}</p>
        <div class="exports"><button type="button" class="btn btn-primary" id="y-csv">${esc(t("sysDownload"))}</button></div>
      </div>
      ${rows.length ? `<div class="table-wrap"><table class="system">
        <thead><tr><th scope="col">${esc(t("sysColId"))}</th>${cols.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead>
        <tbody>${rows.map((c) => `<tr><th scope="row"><span class="ctl-id">${esc(c.id)}</span><span class="ctl-name">${esc(c.name_en)}</span>${S.lang === "uk" ? `<span class="muted small block">${esc(c.name_uk_machine)}</span>` : ""}${c.withdrawn === "yes" ? `<span class="muted small block">${esc(wdNote(c))}</span>` : ""}</th>${cell(c)}</tr>`).join("")}</tbody>
      </table></div>` : `<p class="empty">${esc(t("sysNone"))}</p>`}`;
    main.querySelector("#y-csv").onclick = () => {
      const header = [t("sysColId"), "name_en", "name_uk_machine", t("sysColBaseline"), t("sysColParams"), t("sysColSector"), t("sysColPlan"), t("sysColLaw"), t("sys53Acts"),
        t("xApplicable"), t("xOrgValue"), t("xPolicy"), t("xStatus"), t("xEvidence"), t("sysColNote")];
      const yes = S.lang === "uk" ? "так" : "Y";
      downloadCsv(`sp800-53_${S.baseline}_${new Date().toISOString().slice(0, 10)}.csv`, header,
        rows.map((c) => [c.id, c.name_en, c.name_uk_machine, c._base ? yes : "", c._base ? c[pcol] : "", c._sector ? yes : "", c._plan.join(", "), c._law.join(", "),
          c._acts.map((id) => sourceRef(D.sourceById[id])).join("; "), "", "", "", "", "", wdNote(c)]));
    };
  }

  // ------------------------------------------------------------------ legal parameters (#/parameters)
  // data/parameters.csv (tools/parameters/extract.py): deadlines, frequencies and minimums read out of «Параметр за
  // законом». Two views: the three SSSCIP baseline profiles side by side per SP 800-53 measure, and every value in a
  // table with filters. The free text of the parameter stays the source; every row links to its mapping.
  const PRM_PROFILES = [["ua-ssscip-409-2025", "open"], ["ua-ssscip-419-2025", "dsk"], ["ua-ssscip-843-2025", "nato"]];
  const PRM_IDS = new Set(PRM_PROFILES.map((p) => p[0]));
  const PRM_MIN = { minute: 1, hour: 60, day: 1440, working_day: 1440, week: 10080, month: 43200, year: 525600 };
  const PRM_KINDS = ["deadline", "frequency", "retention", "minimum", "maximum"];
  const PS = { only: true, act: "incidents", kind: "", q: "" };
  const prmAct = (r) => r.provision_id.split(":")[0];
  const prmVal = (r) => `${{ "<=": "≤ ", ">=": "≥ " }[r.operator] || ""}${r.value} ${t("prmU_" + r.unit)}`;
  const prmSize = (r) => +r.value * (PRM_MIN[r.unit] || 1);
  function prmProfiles(rows) {
    const b53 = Object.fromEntries(D.b53.map((c) => [c.id, c]));
    const by = new Map();
    rows.filter((r) => PRM_IDS.has(prmAct(r)) && r.measure).forEach((r) => {
      const k = `${r.measure}|${r.kind}`;
      if (!by.has(k)) by.set(k, { measure: r.measure, kind: r.kind, subject: r.subject, cells: {} });
      const col = PRM_PROFILES.find((p) => p[0] === prmAct(r))[1];
      (by.get(k).cells[col] = by.get(k).cells[col] || []).push(r);
    });
    return [...by.values()].map((x) => {
      const ctl = b53[x.measure.split(" ")[0]] || {};
      const sig = PRM_PROFILES.map(([, col]) => (x.cells[col] ? x.cells[col].map((r) => `${r.operator}${r.value}${r.unit}`).sort().join(";") : ctl[col] === "yes" ? "org" : "none"));
      // values differ: among the profiles that have the control, not all set the same number (or one sets none)
      const valueDiffer = new Set(sig.filter((x) => x !== "none")).size > 1;
      return { ...x, ctl, sig, differ: new Set(sig).size > 1, valueDiffer };
    }).sort((a, b) => (b.valueDiffer - a.valueDiffer) || (b.differ - a.differ) || a.measure.localeCompare(b.measure, "en", { numeric: true }));
  }
  function renderParameters() {
    setTitle(t("prmTitle"));
    const rows = D.params || [];
    const repo = (CFG.repoUrl || "").replace(/\/$/, "");
    const doc = repo ? `${repo}/blob/${CFG.branch || "main"}/docs/parameters-conflicts.md` : "";
    app.innerHTML = `<article class="page prm-page"><h1>${esc(t("prmTitle"))}</h1>
      <p class="lead">${esc(t("prmLede"))}</p>
      <p class="notice">${esc(t("prmAi"))}${S.lang === "en" ? " " + esc(t("prmUkOnly")) : ""}</p>
      <p class="exports"><a class="btn btn-primary" href="data/parameters.csv" download>${esc(t("prmDownload"))}</a>${doc ? ` <a class="btn btn-quiet" href="${esc(doc)}" target="_blank" rel="noopener">${esc(t("prmConflicts"))}</a>` : ""}</p>
      ${rows.length ? `<section id="prm-prof"></section><section id="prm-all"></section>` : `<p class="empty">${esc(t("prmNone"))}</p>`}</article>`;
    focusHeading();
    if (!rows.length) return;
    drawPrmProfiles(rows);
    drawPrmTable(rows);
  }
  function drawPrmProfiles(rows) {
    const box = document.getElementById("prm-prof");
    const all = prmProfiles(rows);
    const list = PS.only ? all.filter((x) => x.differ) : all;
    const cell = (x, col) => {
      const rs = x.cells[col];
      if (!rs) return `<span class="muted">${esc(t(x.ctl[col] === "yes" ? "prmOrg" : "prmNotIn"))}</span>`;
      return rs.slice().sort((a, b) => prmSize(a) - prmSize(b)).map((r) => `<b>${esc(prmVal(r))}</b>${rs.length > 1 && r.condition_uk ? ` <span class="muted small">(${esc(r.condition_uk)})</span>` : ""}`).join("<br>");
    };
    // on a phone the side-by-side table starts folded under its heading: the list of every value below is the page's body
    const open = PS.profOpen === undefined ? !isNarrow() : PS.profOpen;
    box.innerHTML = `<details class="prm-fold" id="prm-prof-fold"${open ? " open" : ""}><summary><h2>${esc(t("prmProfilesH"))}</h2> <span class="muted">(${list.length})</span></summary><p class="hint">${esc(t("prmProfilesHint"))}</p>
      <p><label class="toggle"><input type="checkbox" id="prm-only"${PS.only ? " checked" : ""}> ${esc(fmt(t("prmOnlyDiff"), all.filter((x) => x.differ).length, all.length))}</label></p>
      <div class="table-wrap"><table class="system prm-prof">
        <thead><tr><th scope="col">${esc(t("prmColMeasure"))}</th>${PRM_PROFILES.map(([, col]) => `<th scope="col">${esc(t("prmCol_" + col))}</th>`).join("")}</tr></thead>
        <tbody>${list.map((x) => `<tr${x.valueDiffer ? ' class="prm-diff"' : ""}><th scope="row"><span class="ctl-id">${esc(x.measure)}</span><span class="ctl-name">${esc(x.subject)}</span><span class="muted small block">${esc(t("prmKind_" + x.kind))}</span></th>
          ${PRM_PROFILES.map(([, col]) => `<td data-label="${esc(t("prmCol_" + col))}">${cell(x, col)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`;
    box.querySelector("#prm-only").onchange = (e) => { PS.only = e.target.checked; drawPrmProfiles(rows); };
    const fold = box.querySelector("#prm-prof-fold");
    fold.addEventListener("toggle", () => { PS.profOpen = fold.open; });
  }
  function drawPrmTable(rows) {
    const box = document.getElementById("prm-all");
    const acts = [...new Set(rows.map(prmAct))].sort((a, b) => rows.filter((r) => prmAct(r) === b).length - rows.filter((r) => prmAct(r) === a).length);
    const q = normQ(PS.q);
    const list = rows.filter((r) => (PS.act === "incidents" ? !PRM_IDS.has(prmAct(r)) : PS.act === "profiles" ? PRM_IDS.has(prmAct(r)) : !PS.act || prmAct(r) === PS.act)
      && (!PS.kind || r.kind === PS.kind)
      && (!q || normQ([r.subject, r.measure, r.condition_uk, r.source_fragment_uk, r.provision_id].join(" ")).includes(q)))
      .sort((a, b) => a.subject.localeCompare(b.subject, "uk") || prmSize(a) - prmSize(b));
    const src = (r) => D.sourceById[prmAct(r)];
    const pref = (r) => { const p = D.provById[r.provision_id]; return p ? L(p, "ref") : r.provision_id; };
    const opt = (v, label, cur) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(label)}</option>`;
    const n = winTake("params", winSig(PS.act, PS.kind, PS.q.trim()), list.length);
    box.innerHTML = `<h2>${esc(t("prmTableH"))}</h2><p class="hint">${esc(t("prmTableHint"))}</p>
      <div class="sc-filters">
        <label class="field"><span>${esc(t("prmColAct"))}</span><select id="prm-act">${opt("incidents", t("prmGroupInc"), PS.act)}${opt("profiles", t("prmGroupProf"), PS.act)}${opt("", t("prmAllActs"), PS.act)}
          ${acts.map((a) => opt(a, src({ provision_id: a }) ? sourceRef(src({ provision_id: a })) : a, PS.act)).join("")}</select></label>
        <label class="field"><span>${esc(t("prmColKind"))}</span><select id="prm-kind">${opt("", t("prmAllKinds"), PS.kind)}${PRM_KINDS.map((k) => opt(k, t("prmKind_" + k), PS.kind)).join("")}</select></label>
        <label class="field"><span>${esc(t("search"))}</span><input id="prm-q" type="search" value="${esc(PS.q)}"></label>
      </div>
      <p class="hint" role="status">${esc(fmt(t("prmShown"), list.length, rows.length))}</p>
      ${list.length ? `<div class="table-wrap"><table class="system prm-table">
        <thead><tr><th scope="col">${esc(t("prmColSubject"))}</th><th scope="col">${esc(t("prmColValue"))}</th><th scope="col">${esc(t("prmColAct"))}</th><th scope="col">${esc(t("prmColCond"))}</th></tr></thead>
        <tbody>${list.slice(0, n).map((r) => `<tr><th scope="row"><span class="ctl-name">${esc(r.subject)}</span><span class="muted small block">${esc(t("prmKind_" + r.kind))}${r.measure ? ` · <code>${esc(r.measure)}</code>` : ""}</span></th>
          <td data-label="${esc(t("prmColValue"))}"><b class="prm-val">${esc(prmVal(r))}</b></td>
          <td data-label="${esc(t("prmColAct"))}"><a href="#/mapping?lang=${S.lang}&id=${encodeURIComponent(r.provision_id)}&fw=${encodeURIComponent(r.framework_id)}&c=${encodeURIComponent(r.control_id)}">${esc(src(r) ? sourceRef(src(r)) : prmAct(r))}, ${esc(pref(r))}</a></td>
          <td data-label="${esc(t("prmColCond"))}">${esc(r.condition_uk)}<span class="muted small block" title="${esc(t("prmColFrag"))}">«${esc(r.source_fragment_uk)}»</span></td></tr>`).join("")}</tbody></table></div>${moreHtml("params", n, list.length)}` : `<p class="empty">${esc(t("prmNone"))}</p>`}`;
    bindMore(box, "params", () => drawPrmTable(rows), ".prm-table tbody tr");
    box.querySelector("#prm-act").onchange = (e) => { PS.act = e.target.value; drawPrmTable(rows); };
    box.querySelector("#prm-kind").onchange = (e) => { PS.kind = e.target.value; drawPrmTable(rows); };
    const qi = box.querySelector("#prm-q");
    qi.oninput = () => { PS.q = qi.value; clearTimeout(drawPrmTable.tm); drawPrmTable.tm = setTimeout(() => { drawPrmTable(rows); const n = document.getElementById("prm-q"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200); };
  }

  // ------------------------------------------------------------------ what a document must contain (#/checklist, #98)
  // data/documents.csv and data/doc_checklists.csv: every element of a key document traced to the provisions that ask
  // for it, filtered by the reader's profile with the engine's addressee logic (the same as the SoA), with the legal
  // values of data/parameters.csv. Exports to Excel and Markdown, a keyword check of a draft that runs in this browser
  // only, and a brief for AI with placeholders the reader fills in here (nothing is sent or stored).
  const CK = { all: false, doc: "", text: "", result: null, source: "", ph: {}, open: {} };
  const CK_PH = { common: ["ORG_NAME", "SECTOR", "CISO", "APPROVER", "SYSTEMS"], "ir-plan": ["CSIRT_CONTACT"], "cyber-plan": ["LOCATIONS"], "bc-plan": ["CRITICAL_PROCESSES"] };
  const ckDocs = () => (D.ckDocs || []).slice().sort((a, b) => +a.sort - +b.sort);
  const ckItems = (doc) => (D.ckItems || []).filter((x) => x.doc_id === doc).sort((a, b) => +a.sort - +b.sort);
  const ckPh = (doc) => CK_PH.common.concat(CK_PH[doc] || []);
  // the first term of an applies_to expression that fits the reader ("" when none or no profile): the test of whyTerm()
  function termHit(applies) {
    if (!applies || !S.sectors.length) return "";
    const exp = expandedSectors(), down = selectedDown();
    return applies.split(";").filter(Boolean).find((term) => term.split("+").filter(Boolean)
      .every((x) => (x.startsWith("!") ? !exp.has(x.slice(1)) : down.has(x)))) || "";
  }
  // Whether an element reaches the reader, through which provisions, and whether one of them binds the reader (a
  // substantive provision of a mandatory act) or they only recommend it. No profile: every provision, no filter.
  function ckState(it) {
    const provs = idsOfList(it.provision_ids).map((id) => D.provById[id]).filter(Boolean);
    const exp = S.sectors.length ? expandedSectors() : null;
    const st = { ...engineState(), rec: true };
    const vis = exp ? provs.filter((p) => E.provisionVisible(p, exp, st)) : provs;
    const applies = !!vis.length && (!exp || !it.applies_to || !!termHit(it.applies_to));
    const binds = vis.some((p) => p.provision_type === "substantive" && (D.sourceById[p.source_id] || {}).binding === "mandatory" && confOf(D.sourceById[p.source_id]) !== "potential");
    return { provs, vis, other: provs.filter((p) => !vis.includes(p)), applies, status: binds ? "required" : "recommended" };
  }
  // the legal values of an element that fit the reader (all of them without a profile)
  const ckParams = (it) => idsOfList(it.parameter_ids).map((id) => D.paramById[id])
    .filter((r) => r && (!S.sectors.length || !r.addressee || termHit(r.addressee)));
  const ckSrcLabel = (p) => `${shortRef(D.sourceById[p.source_id])}, ${L(p, "ref")}`;
  const ckPrmText = (r) => `${prmVal(r)}: ${r.subject}${r.condition_uk ? ` (${r.condition_uk})` : ""}; ${shortRef(D.sourceById[prmAct(r)])}`;
  function ckRows(doc) {
    const rows = ckItems(doc.id).map((it) => ({ it, s: ckState(it) }));
    return { rows, shown: S.sectors.length && !CK.all ? rows.filter((x) => x.s.applies) : rows };
  }
  const ckProfileText = () => S.sectors.filter((id) => D.sectorById[id]).map(secLabel).join(" · ");

  function renderChecklist() {
    const docs = ckDocs();
    if (!docs.length) {
      app.innerHTML = `<article class="page ck-page"><h1>${esc(t("ckTitle"))}</h1><p class="empty">${esc(t("ckNoData"))}</p></article>`;
      return;
    }
    const doc = docs.find((d) => d.id === S.doc) || docs[0];
    if (S.doc !== doc.id) { S.doc = doc.id; writeHash(); }
    if (CK.doc !== doc.id) { CK.doc = doc.id; CK.result = null; }
    setTitle(`${L(doc, "name")} · ${t("ckTitle")}`);
    const sq = S.sectors.length ? `&s=${sParam()}` : "";
    // the first screen is short, so the first element shows on a phone too: one line of intro, the AI warning as a badge
    // that opens, the documents as pills (a list on a phone), and what the document rests on folded
    app.innerHTML = `<article class="page ck-page"><h1>${esc(t("ckTitle"))}</h1>
      <p class="lead-sm ck-lede">${esc(t("ckLede"))}</p>
      <details class="ai-flag"><summary><span class="badge ai-flag-badge">${esc(t("ckAiBadge"))}</span></summary><p class="notice">${esc(t("ckAi"))}</p></details>
      <nav class="ck-docs" aria-label="${esc(t("ckDocsLabel"))}">${docs.map((d) => `<a class="rv-pill" href="#/checklist?doc=${esc(d.id)}${sq}"${d.id === doc.id ? ' aria-current="page" aria-pressed="true"' : ' aria-pressed="false"'}>${esc(L(d, "name"))}</a>`).join("")}</nav>
      <label class="field ck-doc-pick"><span>${esc(t("ckDocsLabel"))}</span><select id="ck-doc">${docs.map((d) => `<option value="${esc(d.id)}"${d.id === doc.id ? " selected" : ""}>${esc(L(d, "name"))}</option>`).join("")}</select></label>
      <details class="ck-about"><summary>${esc(t("ckAbout"))}</summary><p class="ck-desc">${esc(L(doc, "description"))}</p></details>
      <div class="craft-card ck-profile" id="ck-profile"></div>
      <div id="ck-list" aria-live="polite"></div>
      <section class="craft-card ck-check" id="ck-check" aria-labelledby="ck-check-h"></section>
      <section class="craft-card ck-brief" id="ck-brief" aria-labelledby="ck-brief-h"></section></article>`;
    app.querySelector("#ck-doc").onchange = (e) => { location.hash = `#/checklist?doc=${encodeURIComponent(e.target.value)}${sq}`; };
    drawCkList(doc);
    drawCkCheck(doc);
    drawCkBrief(doc);
    focusHeading();
    setTimeout(scrollToAnchor, 0); // after the hashchange handler has scrolled to the top
  }
  function drawCkList(doc) {
    const { rows, shown } = ckRows(doc);
    const prof = document.getElementById("ck-profile");
    const off = rows.filter((x) => !x.s.applies).length;
    prof.innerHTML = S.sectors.length
      ? `<p class="hint">${esc(t("cs_profile"))}: ${esc(ckProfileText())} · <a href="${craftHref("profile")}">${esc(t("craftAdjust"))}</a></p>
        ${off ? `<label class="toggle"><input type="checkbox" id="ck-all"${CK.all ? " checked" : ""}><span>${esc(fmt(t("ckAll"), off))}</span></label>` : ""}`
      : `<p>${esc(t("noOrgType"))} <a href="#/craft?step=about">${esc(t("noOrgTypeLink"))}</a></p>`;
    const all = prof.querySelector("#ck-all");
    if (all) all.onchange = () => { CK.all = all.checked; drawCkList(doc); drawCkCheck(doc); };
    const req = shown.filter((x) => x.s.status === "required").length;
    const sections = [];
    shown.forEach((x) => {
      const key = L(x.it, "section");
      if (!sections.length || sections[sections.length - 1].key !== key) sections.push({ key, xs: [] });
      sections[sections.length - 1].xs.push(x);
    });
    // on a phone the sections fold under their headings, the first one open; a link to an element opens its section,
    // and the reader's own opening and closing stays while the list is drawn again (after a check)
    const narrow = isNarrow();
    const target = /^ck-/.test(S.anchor || "") ? shown.find((x) => `ck-${x.it.id}` === S.anchor) : null;
    const secKey = (sec) => `${doc.id}|${sec.key}`;
    const secOpen = (sec, i) => (target && sec.xs.includes(target)) || (CK.open[secKey(sec)] !== undefined ? CK.open[secKey(sec)] : i === 0);
    const secHtml = (sec, i) => (narrow
      ? `<details class="ck-fold" data-sec="${esc(secKey(sec))}"${secOpen(sec, i) ? " open" : ""}><summary><h2 class="ck-sec">${esc(sec.key)}</h2> <span class="muted">(${sec.xs.length})</span></summary><ol class="ck-items">${sec.xs.map(ckItemHtml).join("")}</ol></details>`
      : `<h2 class="ck-sec">${esc(sec.key)}</h2><ol class="ck-items">${sec.xs.map(ckItemHtml).join("")}</ol>`);
    const allOpen = sections.every(secOpen);
    const list = document.getElementById("ck-list");
    list.innerHTML = `<p class="craft-figure">${esc(fmt(t("ckCount"), shown.length, req, shown.length - req))}</p>
      ${S.sectors.length && !shown.length ? `<p class="craft-notice">${esc(t("ckNoneForProfile"))}</p>` : ""}
      <p class="exports"><button type="button" class="btn btn-primary" id="ck-xlsx">${esc(t("ckExcel"))}</button><button type="button" class="btn" id="ck-md">${esc(t("ckMd"))}</button>
        <a class="btn btn-quiet" href="data/doc_checklists.csv" download>CSV</a><span class="hint">${esc(t("ckExportHint"))}</span></p>
      ${narrow && sections.length > 1 ? `<p class="ck-fold-all"><button type="button" class="link-btn" id="ck-fold-all">${esc(t(allOpen ? "collapseAll" : "expandAll"))}</button></p>` : ""}
      ${sections.map(secHtml).join("")}`;
    list.querySelectorAll("details.ck-fold").forEach((d) => d.addEventListener("toggle", () => { CK.open[d.dataset.sec] = d.open; }));
    const foldAll = list.querySelector("#ck-fold-all");
    if (foldAll) foldAll.onclick = () => { sections.forEach((sec) => { CK.open[secKey(sec)] = !allOpen; }); drawCkList(doc); document.getElementById("ck-fold-all").focus(); };
    document.getElementById("ck-xlsx").onclick = () => ckXlsx(doc);
    document.getElementById("ck-md").onclick = () => download(`${ckFile(doc)}.md`, ckMd(doc), "text/markdown;charset=utf-8");
  }
  function ckItemHtml({ it, s }) {
    const res = CK.result && CK.result[it.id];
    const uk = S.lang === "en" ? ' lang="uk"' : "";
    const src = (p) => `<li><a href="${esc(provUrl(p))}" title="${esc(L(p, "summary"))}">${esc(ckSrcLabel(p))}</a>${p.provision_type === "recommendation" ? ` <span class="muted">(${esc(t("bRecommended"))})</span>` : ""}</li>`;
    const ps = ckParams(it);
    const resBadge = res ? ` <span class="badge ck-res ck-res-${res.state}"${res.hits.length ? ` title="${esc(t("ckResHits"))}: ${esc(res.hits.join(", "))}"` : ""}>${esc(t("ckRes_" + res.state))}</span>` : "";
    return `<li class="ck-item${s.applies ? "" : " ck-off"}" id="ck-${esc(it.id)}">
      <p class="ck-head"><span class="ctl-id">${esc(it.id)}</span> <span class="ck-el">${esc(L(it, "element"))}</span>
        <span class="badge ck-st ck-st-${s.status}">${esc(t("ckSt_" + s.status))}</span>${s.applies ? "" : ` <span class="badge">${esc(t("ckNotYou"))}</span>`}${resBadge}</p>
      ${addrLine(it, "prov-addr ck-addr")}
      <div class="ck-src"><b>${esc(t("ckSources"))}:</b><ul>${(s.vis.length ? s.vis : s.provs).map(src).join("")}</ul>
        ${s.vis.length && s.other.length ? `<details class="ck-other"><summary>${esc(fmt(t("ckOtherSources"), s.other.length))}</summary><ul>${s.other.map(src).join("")}</ul></details>` : ""}</div>
      ${it.other_refs_uk ? `<p class="hint">${esc(t("ckAlsoAt"))}: <span${uk}>${esc(it.other_refs_uk)}</span></p>` : ""}
      ${ps.length ? `<div class="ck-prm"><b>${esc(t("colParam"))}:</b><ul>${ps.map((r) => `<li><b class="prm-val">${esc(prmVal(r))}</b> <span${uk}>${esc(r.subject)}${r.condition_uk ? ` <span class="muted">(${esc(r.condition_uk)})</span>` : ""}</span> <span class="muted small">${esc(shortRef(D.sourceById[prmAct(r)]))}</span></li>`).join("")}</ul></div>` : ""}
      ${L(it, "note") ? `<p class="ck-note"><b>${esc(t("ckNote"))}:</b> ${esc(L(it, "note"))}</p>` : ""}</li>`;
  }
  const ckFile = (doc) => `${doc.id}${S.sectors.length ? "_" + S.sectors.join("-") : ""}_${new Date().toISOString().slice(0, 10)}`;
  const ckDataLine = () => (D.meta ? fmt(t("dataVersion"), D.meta.version, D.meta.date) : "");
  const ckHref = (doc) => `${siteBase()}#/checklist?doc=${doc.id}&lang=${S.lang}${S.sectors.length ? `&s=${sParam()}` : ""}`;

  // Excel: README, then the elements with their status for this profile, sources, legal values and blank columns for
  // the organisation's own work. The result of the local check, if any, goes in its own column.
  function ckXlsx(doc) {
    const { shown } = ckRows(doc);
    const header = [t("ckXId"), t("ckXSection"), t("ckXElement"), t("ckXStatus"), t("appliesOnly"), t("ckSources"), t("ckXLinks"), t("ckAlsoAt"),
      t("colParam"), t("ckNote"), t("ckXCheck"), t("ckXWhere"), t("xOwner"), t("xStatus")];
    const rows = shown.map(({ it, s }) => {
      const res = CK.result && CK.result[it.id];
      const list = s.vis.length ? s.vis : s.provs;
      return [it.id, L(it, "section"), L(it, "element"), t("ckSt_" + s.status) + (s.applies ? "" : ` (${t("ckNotYou")})`), it.applies_to ? appliesText(it.applies_to) : "",
        list.map(ckSrcLabel).join("\n"), list.map(provUrl).join("\n"), it.other_refs_uk, ckParams(it).map(ckPrmText).join("\n"), L(it, "note"),
        res ? t("ckRes_" + res.state) + (res.hits.length ? `: ${res.hits.join(", ")}` : "") : "", "", "", ""];
    });
    const readme = [
      [t("ckXRmTitle"), L(doc, "name")],
      [t("xRmProfile"), ckProfileText() || t("ckProfileAll")],
      [t("xRmData"), ckDataLine()],
      [t("xRmMade"), new Date().toISOString().slice(0, 10)],
      [t("xRmLink"), ckHref(doc)],
      [t("xRmAi"), t("ckAi")],
      ["", ""],
      [t("ckXStatus"), t("ckXRmStatus")],
      [t("appliesOnly"), t("ckXRmApplies")],
      [t("ckSources"), t("ckXRmSources")],
      [t("colParam"), t("ckXRmParams")],
      [t("ckXCheck"), t("ckXRmCheck")],
      [`${t("ckXWhere")}, ${t("xOwner")}, ${t("xStatus")}`, t("xRmBlank")],
    ];
    downloadWorkbook(`${ckFile(doc)}.xlsx`, [
      { name: "README", header: [t("xRmItem"), t("xRmWhat")], rows: readme, widths: [34, 110], freeze: [0, 1], noFilter: true },
      { name: t("ckXSheet"), header, rows, widths: [8, 26, 60, 18, 30, 50, 50, 30, 50, 40, 22, 30, 20, 16], freeze: [3, 1] },
    ], { noAbout: true });
  }
  // Markdown: a checklist to keep beside the draft, one box per element
  function ckMd(doc) {
    const { shown } = ckRows(doc);
    const out = [`# ${L(doc, "name")}: ${t("ckMdTitle")}`, "",
      `${t("xRmProfile")}: ${ckProfileText() || t("ckProfileAll")}  `, `${ckDataLine()}  `, `${t("xRmMade")}: ${new Date().toISOString().slice(0, 10)}  `, `${t("xRmLink")}: ${ckHref(doc)}`, "",
      `> ${t("ckAi")}`, ""];
    let sec = "";
    shown.forEach(({ it, s }) => {
      if (L(it, "section") !== sec) { sec = L(it, "section"); out.push(`## ${sec}`, ""); }
      const res = CK.result && CK.result[it.id];
      out.push(`- [${res && res.state === "found" ? "x" : " "}] **${it.id}** ${L(it, "element")} (${t("ckSt_" + s.status)}${s.applies ? "" : `, ${t("ckNotYou")}`})`);
      if (it.applies_to) out.push(`  - ${t("appliesOnly")}: ${appliesText(it.applies_to)}`);
      out.push(`  - ${t("ckSources")}: ${(s.vis.length ? s.vis : s.provs).map((p) => `[${ckSrcLabel(p)}](${provUrl(p)})`).join("; ")}`);
      if (it.other_refs_uk) out.push(`  - ${t("ckAlsoAt")}: ${it.other_refs_uk}`);
      ckParams(it).forEach((r) => out.push(`  - ${t("colParam")}: ${ckPrmText(r)}`));
      if (L(it, "note")) out.push(`  - ${t("ckNote")}: ${L(it, "note")}`);
      if (res) out.push(`  - ${t("ckXCheck")}: ${t("ckRes_" + res.state)}${res.hits.length ? ` (${res.hits.join(", ")})` : ""}`);
    });
    return out.join("\n") + "\n";
  }

  // The local check: the text of a draft (pasted, or read from a .txt, .md or .docx file in this browser) against the
  // keywords of each element. Every group of an element should match (inside a group any of its stems, at the start of a
  // word); the Ukrainian and the English keywords are tried and the better result counts. A hint where to look, not an
  // assessment: a word can be there without the duty being met, and a duty can be met in other words.
  const ckNorm = (x) => String(x || "").toLowerCase().replace(/[’ʼ`ʹ‘]/g, "'").replace(/\s+/g, " ");
  const ckReCache = new Map();
  const ckRe = (stem) => {
    if (!ckReCache.has(stem)) ckReCache.set(stem, new RegExp(`(?<![\\p{L}\\p{N}])${ckNorm(stem).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")}`, "u"));
    return ckReCache.get(stem);
  };
  function ckMatch(kw, text) {
    const groups = (kw || "").split(";").map((g) => g.split("|").map((a) => a.trim()).filter(Boolean)).filter((g) => g.length);
    const hits = groups.map((g) => g.find((a) => ckRe(a).test(text)) || "");
    return { n: hits.filter(Boolean).length, of: groups.length, hits: hits.filter(Boolean) };
  }
  function ckRun(doc) {
    const text = ckNorm(CK.text);
    CK.result = {};
    ckItems(doc.id).forEach((it) => {
      const a = ckMatch(it.keywords_uk, text), b = ckMatch(it.keywords_en, text);
      const best = b.of && b.n / b.of > (a.of ? a.n / a.of : 0) ? b : a;
      CK.result[it.id] = { state: !best.of || !best.n ? "missing" : best.n === best.of ? "found" : "partial", hits: best.hits };
    });
  }
  // .docx is a zip: the workbook library already on the site reads it (its CFB reader handles zip), and the text is
  // the paragraphs of word/document.xml
  async function ckReadFile(f) {
    if (/\.docx$/i.test(f.name)) {
      await loadXlsx();
      const zip = XLSX.CFB.read(new Uint8Array(await f.arrayBuffer()), { type: "array" });
      const e = XLSX.CFB.find(zip, "/word/document.xml");
      if (!e) throw new Error("word/document.xml");
      const xml = new TextDecoder().decode(new Uint8Array(e.content));
      const tmp = document.createElement("textarea");
      tmp.innerHTML = xml.replace(/<w:tab\/>/g, " ").replace(/<\/w:p>/g, "\n").replace(/<[^>]+>/g, "");
      return tmp.value;
    }
    if (/\.(txt|md|markdown)$/i.test(f.name) || /^text\//.test(f.type)) return f.text();
    throw new Error(t("ckFileType"));
  }
  function drawCkCheck(doc) {
    const box = document.getElementById("ck-check");
    const { shown } = ckRows(doc);
    const n = (st) => shown.filter((x) => CK.result && CK.result[x.it.id] && CK.result[x.it.id].state === st).length;
    box.innerHTML = `<h2 id="ck-check-h">${esc(t("ckCheckH"))}</h2>
      <p>${esc(t("ckCheckLede"))}</p>
      <p class="notice">${esc(t("ckPrivate"))}</p>
      <div class="ck-check-in"><label class="field"><span>${esc(t("ckFile"))}</span><input type="file" id="ck-file" accept=".txt,.md,.markdown,.docx,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document"></label>
        <label class="field"><span>${esc(t("ckPaste"))}</span><textarea id="ck-text" rows="6" spellcheck="false">${esc(CK.text)}</textarea></label></div>
      <p class="exports"><button type="button" class="btn btn-primary" id="ck-run">${esc(t("ckRun"))}</button><button type="button" class="btn btn-quiet" id="ck-clear">${esc(t("ckClear"))}</button></p>
      <p class="hint" role="status" id="ck-status">${CK.result ? esc(fmt(t("ckResSummary"), n("found"), n("partial"), n("missing"), shown.length)) + (CK.source ? ` ${esc(fmt(t("ckResSource"), CK.source))}` : "") : ""}</p>`;
    const status = box.querySelector("#ck-status"), area = box.querySelector("#ck-text");
    const run = () => { CK.text = area.value; if (!CK.text.trim()) { status.textContent = t("ckEmpty"); return; } ckRun(doc); drawCkList(doc); drawCkCheck(doc); };
    box.querySelector("#ck-run").onclick = () => { CK.source = ""; run(); };
    box.querySelector("#ck-clear").onclick = () => { CK.text = ""; CK.result = null; CK.source = ""; drawCkList(doc); drawCkCheck(doc); };
    box.querySelector("#ck-file").onchange = async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      status.textContent = t("ckReading");
      try { area.value = await ckReadFile(f); CK.source = f.name; CK.text = area.value; ckRun(doc); drawCkList(doc); drawCkCheck(doc); }
      catch (err) { status.textContent = fmt(t("ckFileError"), err.message); }
    };
  }

  // Which ways of working with an AI model the law in the reference allows for this profile (content/guide/ai.*.md
  // explains them): 1 a local model, 2 a corporate cloud model under contract, 3 a public chat. Each verdict names
  // the provisions it rests on; what the reference does not settle stays an owner question there.
  function aiModeKey() {
    const exp = S.sectors.length ? expandedSectors() : null;
    if (!exp) return "";
    if (exp.has("state-secrets") || exp.has("nato-info")) return "secret";
    if (exp.has("public-restricted") || exp.has("state-ir") || exp.has("public-sector")) return "official";
    if (exp.has("finance")) return "finance";
    if (exp.has("personal-data")) return "pd";
    return "general";
  }
  function aiProfileHtml() {
    const k = aiModeKey();
    if (!k) return `<div class="craft-card ai-profile"><p>${esc(t("aiProfileNone"))} <a href="#/craft?step=about">${esc(t("noOrgTypeLink"))}</a></p></div>`;
    const rows = [1, 2, 3].map((m) => `<tr><th scope="row">${esc(t("aiMode" + m))}</th><td><span class="badge ai-v ai-v-${esc(t(`aiV_${k}_${m}`))}">${esc(t("aiVerdict_" + t(`aiV_${k}_${m}`)))}</span> ${esc(t(`aiW_${k}_${m}`))}</td></tr>`).join("");
    return `<div class="craft-card ai-profile"><p class="hint">${esc(t("cs_profile"))}: ${esc(ckProfileText())} · <a href="${craftHref("profile")}">${esc(t("craftAdjust"))}</a></p>
      <div class="table-wrap"><table class="system ai-modes"><thead><tr><th scope="col">${esc(t("aiColMode"))}</th><th scope="col">${esc(t("aiColYou"))}</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="hint">${esc(t("aiProfileNote"))}</p></div>`;
  }
  // The brief for AI: the checklist as a prompt, with {{PLACEHOLDERS}} for the organisation's data. The reader may fill
  // them in the form; the substitution happens here and the values are kept in memory only, never stored or sent.
  function ckBrief(doc, values) {
    const { shown } = ckRows(doc);
    const fill = (s) => (values ? s.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (values[k] && values[k].trim() ? values[k].trim() : m)) : s);
    const name = L(doc, "name");
    const line = (x) => {
      const ps = ckParams(x.it);
      return [`- **${x.it.id}** ${L(x.it, "element")}`,
        `  - ${t("ckSources")}: ${(x.s.vis.length ? x.s.vis : x.s.provs).map(ckSrcLabel).join("; ")}`,
        ...(x.it.applies_to ? [`  - ${t("appliesOnly")}: ${appliesText(x.it.applies_to)}`] : []),
        ...ps.map((r) => `  - ${t("colParam")}: ${ckPrmText(r)}`),
        ...(L(x.it, "note") ? [`  - ${t("ckNote")}: ${L(x.it, "note")}`] : [])].join("\n");
    };
    const group = (st) => {
      const xs = shown.filter((x) => x.s.status === st);
      let sec = "";
      return xs.map((x) => { const head = L(x.it, "section") !== sec ? `\n### ${(sec = L(x.it, "section"))}\n\n` : ""; return head + line(x); }).join("\n");
    };
    const ph = ckPh(doc.id).map((k) => `- ${t("ckPh_" + k)}: {{${k}}}`).join("\n");
    const md = [`# ${fmt(t("brTitle"), name)}`, "",
      `> ${t("brWarn")}`, "",
      `${t("xRmProfile")}: ${ckProfileText() || t("ckProfileAll")}  `, `${ckDataLine()}  `, `${t("xRmLink")}: ${ckHref(doc)}`, "",
      `## ${t("brHowH")}`, "", t("brHow"), "",
      `## ${t("brPromptH")}`, "", fmt(t("brPrompt"), name), "",
      `### ${t("brDataH")}`, "", ph, "",
      `### ${t("brRulesH")}`, "", t("brRules"), "",
      `## ${t("brReqH")}`, group("required") || t("brNone"), "",
      `## ${t("brRecH")}`, group("recommended") || t("brNone"), "",
      `## ${t("brAfterH")}`, "", fmt(t("brAfter"), ckHref(doc)), ""].join("\n");
    return fill(md);
  }
  function drawCkBrief(doc) {
    const box = document.getElementById("ck-brief");
    const k = aiModeKey();
    box.innerHTML = `<h2 id="ck-brief-h">${esc(t("ckBriefH"))}</h2>
      <p>${esc(t("ckBriefLede"))}</p>
      <p class="${k === "secret" || k === "official" ? "craft-notice" : "hint"}">${esc(k ? t("ckBriefMode_" + k) : t("aiProfileNone"))} <a href="#/guide?c=ai">${esc(t("ckBriefGuide"))}</a></p>
      <div class="ck-fields">${ckPh(doc.id).map((p) => `<label class="field"><span>${esc(t("ckPh_" + p))} <code>{{${p}}}</code></span>
        <input type="text" data-ph="${p}" autocomplete="off" value="${esc(CK.ph[p] || "")}"${p === "SECTOR" && S.sectors.length ? ` placeholder="${esc(ckProfileText())}"` : ""}></label>`).join("")}</div>
      <p class="hint">${esc(t("ckBriefLocal"))}</p>
      <p class="exports"><button type="button" class="btn btn-primary" id="ck-brief-ph">${esc(t("ckBriefPh"))}</button><button type="button" class="btn" id="ck-brief-fill">${esc(t("ckBriefFilled"))}</button></p>`;
    box.querySelectorAll("input[data-ph]").forEach((i) => { i.oninput = () => { CK.ph[i.dataset.ph] = i.value; }; });
    box.querySelector("#ck-brief-ph").onclick = () => download(`${ckFile(doc)}_ai-brief.md`, ckBrief(doc, null), "text/markdown;charset=utf-8");
    box.querySelector("#ck-brief-fill").onclick = () => download(`${ckFile(doc)}_ai-brief-filled.md`, ckBrief(doc, CK.ph), "text/markdown;charset=utf-8");
  }

  // ------------------------------------------------------------------ about
  // The text is content/about.<lang>.md; the version, links, data files and plans are filled in here.
  // Acknowledgements: content/contributors.csv (name, contribution in both languages, optional link). While it is empty,
  // the page invites the reader to be the first.
  async function thanksHtml() {
    const text = await loadMd("content/contributors.csv");
    const rows = text ? Papa.parse(text, { header: true, skipEmptyLines: true }).data.filter((r) => (r.name || "").trim()) : [];
    // reviewers who agreed to be credited (reviews/*.csv, «credit»): one line each, with how many verdicts they gave
    const byLogin = new Map();
    (D.reviews || []).forEach((r) => {
      if (!r.credit || /^(rejected)/.test(r.outcome || "")) return;
      const k = r.reviewer.toLowerCase();
      const cur = byLogin.get(k) || { name: r.credit, url: ghProfile(r.reviewer), n: 0 };
      cur.name = r.credit; cur.n++;
      byLogin.set(k, cur);
    });
    byLogin.forEach((x) => rows.push({ name: x.name, url: x.url, contribution_uk: fmt(I18N.uk.thanksReviewed, x.n), contribution_en: fmt(I18N.en.thanksReviewed, x.n) }));
    if (!rows.length) return `<div class="thanks-empty"><p><b>${esc(t("thanksEmpty"))}</b> ${esc(t("thanksEmptyText"))}</p><p><a href="#ways">${esc(t("thanksHow"))}</a></p></div>`;
    return `<table class="thanks"><thead><tr><th>${esc(t("thanksName"))}</th><th>${esc(t("thanksWhat"))}</th></tr></thead><tbody>${rows.map((r) => {
      const name = r.url && /^https?:\/\//.test(r.url) ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.name)}</a>` : esc(r.name);
      return `<tr><td>${name}</td><td>${esc(L(r, "contribution"))}</td></tr>`;
    }).join("")}</tbody></table>`;
  }
  // Where reviewers should start (issue #97): the acts whose errors spread furthest (data/review_priority.csv, built by
  // scripts/review_priority.py; the formula is on the methodology page), with how much of each a person has checked
  async function priorityHtml(n = 10) {
    let rows;
    try { rows = await loadCsv("review_priority.csv"); } catch (e) { return ""; }
    const top = rows.filter((r) => D.sourceById[r.source_id] && actReview(r.source_id).done < actReview(r.source_id).n).slice(0, n);
    if (!top.length) return "";
    const items = top.map((r) => {
      const s = D.sourceById[r.source_id], a = actReview(s.id);
      const why = [["prioRows", r.cited_rows], ["prioDecisions", r.cited_decisions], ["prioChains", r.chain_steps], ["prioActs", r.relations_in],
        ["prioLocks", r.locked_controls]].filter(([, v]) => +v).map(([k, v]) => fmt(t(k), v)).join(" · ");
      return `<li class="prio-item"><p class="prio-head"><a href="${esc(actHref(s))}">${esc(sourceRef(s))}</a> <span class="muted small">${esc(shortTitle(sourceTitle(s) || "", 80))}</span></p>
        ${meterHtml(t("prioShare"), a.done, a.n, "teal")}
        <p class="small muted">${esc(why)}</p>
        <p class="small prio-links"><a href="#/review?lang=${S.lang}&step=pick&act=${encodeURIComponent(s.id)}">${esc(t("mpReviewIt"))}</a> · <a href="${esc(staticActUrl(s.id))}">${esc(t("prioPage"))}</a> · <a href="${esc(actFeedUrl(s.id))}" type="application/atom+xml">${esc(t("actFeedShort"))}</a></p></li>`;
    }).join("");
    return `<h3 class="area-title" id="review-order">${esc(t("prioTitle"))}</h3>
      <p>${esc(t("prioLead"))} <a href="#/method#${methodAnchor("review")}">${esc(t("prioHow"))}</a></p>
      <ol class="prio-list">${items}</ol>
      <p class="small"><a href="data/review_priority.csv" download>${esc(t("prioAll"))}</a></p>`;
  }
  // How to contribute: where help is needed (the review meter), the ways to help, contacts
  async function renderContribute() {
    const el = docLayout(t("tocTitle"));
    if (!(await mdInto(el, "contribute"))) return;
    const box = el.querySelector("#contrib-review");
    if (box) box.outerHTML = homeReview() + reviewByArea();
    const prio = el.querySelector("#contrib-priority");
    if (prio) prio.outerHTML = await priorityHtml();
    const thanks = el.querySelector("#contrib-thanks");
    if (thanks) thanks.outerHTML = await thanksHtml();
    el.querySelectorAll(".help-list a[data-ic]").forEach((a) => { if (HELP_IC[a.dataset.ic]) a.insertAdjacentHTML("afterbegin", `<i class="hl-ic">${svgIcon(HELP_IC[a.dataset.ic])}</i>`); });
    el.querySelectorAll('a[href="#ways"]').forEach((x) => x.addEventListener("click", (e) => { e.preventDefault(); const w = el.querySelector("#ways"); if (w) w.scrollIntoView({ behavior: "smooth", block: "start" }); }));
    buildToc(document.getElementById("toc"), el, false);
    scrollToAnchor();
  }
  async function renderAbout() {
    const el = docLayout(t("tocTitle"));
    if (!(await mdInto(el, "about"))) return;
    const road = el.querySelector("#about-roadmap");
    if (road) road.outerHTML = roadmapHtml();
    const ql = el.querySelector("#about-quality");
    if (ql) {
      ql.innerHTML = `<p class="hint">${esc(t("loading"))}</p>`;
      fetch("data/quality.json", { cache: "no-cache" }).then((r) => r.json()).then((q) => { ql.outerHTML = qualityHtml(q); })
        .catch(() => { ql.innerHTML = `<p class="hint">${esc(t("qlNone"))}</p>`; });
    }
    const ncs = el.querySelector("#about-ncs");
    if (ncs) { const draw = () => { ncs.innerHTML = mapHtml(); bindMap(ncs, draw); }; draw(); }
    const plans = el.querySelector("#about-plans");
    if (plans) plans.outerHTML = `<p>${esc(t("plansIntro"))}</p><ul class="plans">${(t("plans") || []).map(([h, d]) => `<li><b>${esc(h)}</b> ${esc(d)}</li>`).join("")}</ul>`;
    buildToc(document.getElementById("toc"), el, false);
    scrollToAnchor();
  }
  // «Стан даних»: scripts/quality.py's figures for this release, with the previous release beside them
  function qualityHtml(q) {
    const c = q.coverage, r = q.review, sc = q.scenarios;
    const prev = (q.history || []).filter((h) => h.version !== q.version).slice(-1)[0];
    const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : "—");
    const interp = Object.entries(q.grounds).filter(([k]) => k !== "text").reduce((n, [, v]) => n + v, 0);
    const row = (label, value, of, hint, prevVal) => `<tr><th scope="row">${esc(label)}${hint ? `<span class="hint">${esc(hint)}</span>` : ""}</th>
      <td class="ql-v"><span class="ql-bar" aria-hidden="true"><i data-width="${of ? Math.round((100 * value) / of) : 0}"></i></span><b>${esc(value)}</b> / ${esc(of)} <span class="muted">${of ? pct(value, of) : ""}</span></td>
      ${prev ? `<td class="ql-prev" data-label="${esc(prev.version)}">${prevVal !== undefined && prevVal !== "" ? esc(prevVal) : "—"}</td>` : ""}</tr>`;
    const gapsList = sc.items.filter((i) => i.gaps.length).map((i) => `${i.id}: ${i.gaps.map((g) => t("qlGap_" + g)).join(", ")}`);
    return `<div class="table-wrap"><table class="ql-table"><thead><tr><th scope="col">${esc(t("qlMetric"))}</th><th scope="col">${esc(fmt(t("qlNow"), q.version))}</th>${prev ? `<th scope="col">${esc(fmt(t("qlPrev"), prev.version))}</th>` : ""}</tr></thead><tbody>
      ${r.beta_scope ? row(t("qlConverged"), r.beta_done, r.beta_scope, fmt(t("qlConvergedHint"), (r.acts_pending_confirmation || []).length, r.beta_todo), prev && prev.beta_done) : ""}
      ${row(t("qlConvergedAll"), r.acts_converged, c.acts_in_force, t("qlConvergedAllHint"), prev && prev.acts_converged)}
      ${row(t("qlMapped"), c.acts_done, c.acts_open, fmt(t("qlMappedHint"), c.acts_mapped, c.acts_processed, c.acts_restricted), prev && prev.acts_done)}
      ${row(t("qlText"), c.acts_with_text, c.acts_in_scope, t("qlTextHint"), prev && prev.acts_with_text)}
      ${row(t("qlAiReview"), r.acts_ai_reviewed, r.acts_ai_reviewable, fmt(t("qlAiReviewHint"), r.ai_reviews.join(", ")), prev && prev.acts_ai_reviewed)}
      ${row(t("qlHuman"), r.mappings_human, c.mappings, "", prev && prev.mappings_human)}
      ${row(t("qlInterp"), interp, c.mappings, t("qlInterpHint"), prev && prev.rows_interpretation)}
      ${row(t("qlFresh"), q.freshness.same, c.acts_mapped, fmt(t("qlFreshHint"), q.freshness.differs, q.freshness.unknown), prev && prev.acts_edition_current)}
      ${row(t("qlOwner"), q.owner.decided + q.owner.dropped, q.owner.open + q.owner.decided + q.owner.dropped, t("qlOwnerHint"), prev && prev.owner_open)}
      ${row(t("qlScen"), sc.complete, sc.total, fmt(t("qlScenHint"), sc.cert_ua, sc.y2026, sc.human_reviewed), prev && prev.scenarios_complete)}
      </tbody></table></div>
      ${gapsList.length ? `<p class="hint">${esc(t("qlScenGaps"))} ${esc(gapsList.join("; "))}</p>` : ""}
      <p class="hint">${esc(fmt(t("qlComputed"), q.computed))}</p>`;
  }
  // Mapping roadmap: laws first, then regulations sector by sector. Each act in force that sets requirements goes to
  // the first milestone it belongs to; progress is counted from the data (acts with mapped provisions, reviewed mappings).
  const MILESTONES = [
    ["laws", (x) => x.type === "law"],
    ["banks", (x, sec) => x.type === "nbu_resolution" || sec.has("finance")],
    ["ci", (x, sec) => ["ki", "kii", "cii-1-2", "cii-3-4", "ics"].some((id) => sec.has(id))],
    ["gov", (x, sec) => ["public-sector", "ncs-bodies", "state-ir", "public-sir", "public-restricted"].some((id) => sec.has(id))],
    ["mil", (x, sec) => x.type === "nato_policy" || ["defence", "defence-industry", "nato-info", "state-secrets"].some((id) => sec.has(id))],
    ["other", () => true],
  ];
  // Per milestone: its acts, how many of those with a text available are done (mapped or processed, reqStats), its
  // mappings and how many of them a person has reviewed
  function milestoneStats() {
    const acts = reqActs();
    const buckets = MILESTONES.map(() => []);
    acts.forEach((x) => {
      const sec = new Set((D.applBySource[x.id] || []).map((a) => a.sector_id));
      buckets[MILESTONES.findIndex(([, test]) => test(x, sec))].push(x);
    });
    return MILESTONES.map(([id], i) => {
      const xs = buckets[i];
      const ids = new Set(xs.map((x) => x.id));
      const ms = D.mappings.filter((m) => m.control_id && D.provById[m.provision_id] && ids.has(D.provById[m.provision_id].source_id));
      const st = reqStats(xs);
      return { id, xs, done: st.done.length, open: st.open, ms, rev: ms.filter(isReviewed).length };
    });
  }
  // How to contribute: mappings checked by a person, by area (the roadmap's milestones)
  function reviewByArea() {
    const rows = milestoneStats().map(({ id, ms, rev }) => ms.length
      ? `<a class="area-link" href="#/review?lang=${S.lang}&step=pick&area=${encodeURIComponent(id)}" title="${esc(fmt(t("areaReviewIt"), t("ms_" + id)))}">${meterHtml(t("ms_" + id), rev, ms.length, "teal")}<span class="area-go" aria-hidden="true">→</span></a>`
      : `<div class="dmeter"><span class="dmeter-label">${esc(t("ms_" + id))}</span><span class="dmeter-none">${esc(t("areaNotMapped"))}</span></div>`).join("");
    return `<h3 class="area-title">${esc(t("areaTitle"))}</h3><div class="area-meters">${rows}</div>`;
  }
  function roadmapHtml() {
    let current = -1;
    const items = milestoneStats().map(({ id, xs, done, open, ms, rev }, i) => {
      const complete = xs.length && done === open && rev === ms.length;
      if (!complete && current < 0) current = i;
      const state = complete ? "done" : i === current ? "now" : "next";
      return `<li class="ms ms-${state}"><div class="ms-head"><span class="ms-num">${i + 1}</span><b>${esc(t("ms_" + id))}</b><span class="badge">${esc(t("msState_" + state))}</span></div>
        <p class="ms-text">${esc(t("msText_" + id))}</p>
        ${meterHtml(t("msActsLabel"), done, open, "blue")}${meterHtml(t("msRevLabel"), rev, ms.length, "teal")}</li>`;
    }).join("");
    return `<p>${esc(t("msIntro"))}</p><p class="dmeter-legend">${esc(t("meterLegend"))}</p><ol class="milestones">${items}</ol>`;
  }
  // Methodology placeholders: the data version, the maintainer links and the open data files
  function fillMethod(el) {
    const repo = (CFG.repoUrl || "").replace(/\/$/, "");
    const blob = (p) => `${repo}/blob/${CFG.branch || "main"}/${p}`;
    const fill = (id, html) => { const x = el.querySelector(`#${id}`); if (x) x.outerHTML = html; };
    fill("method-version", D.meta ? `<p class="summary">${esc(fmt(t("dataVersion"), D.meta.version, D.meta.date))} ${esc(S.lang === "uk" ? D.meta.note_uk : D.meta.note_en)}</p>` : "");
    fill("method-links", `<p class="about-links"><a href="${esc(blob(S.lang === "uk" ? "docs/BLUEPRINT.uk.md" : "docs/BLUEPRINT.md"))}" target="_blank" rel="noopener">${esc(t("dataBlueprint"))}</a>
        <a href="${esc(repo)}" target="_blank" rel="noopener">${esc(t("aboutRepo"))}</a>
        <a href="${esc(blob("CHANGELOG.md"))}" target="_blank" rel="noopener">${esc(t("aboutChangelog"))}</a></p>`);
    const res = ((D.pkg && D.pkg.resources) || FILES.map((f) => ({ path: f }))).filter((r) => r.name !== "readable");
    const rowsOf = (r) => (D.rowCounts[r.path] != null ? String(D.rowCounts[r.path]) : "—");
    const files = `<div class="table-wrap"><table class="files-table">
        <thead><tr><th scope="col">${esc(t("dataColFile"))}</th><th scope="col" class="num">${esc(t("dataColRows"))}</th><th scope="col">${esc(t("dataColDesc"))}</th></tr></thead>
        <tbody>${res.map((r) => `<tr><th scope="row"><a href="data/${esc(r.path)}" download>${esc(r.path)}</a></th><td class="num">${esc(rowsOf(r))}</td><td>${esc(r.description || "")}</td></tr>`).join("")}</tbody></table></div>`;
    fill("method-data", `<p>${esc(t("dataIntro"))}</p>
      <section class="readable"><h3>${esc(t("dataReadableTitle"))}</h3><p>${esc(t("dataReadable"))}</p>
        <p><a class="btn btn-primary" href="data/grc-foundation-ua.xlsx" download>${esc(t("dataReadableBtn"))}</a></p></section>
      <section class="readable"><h3>${esc(t("caTitle"))}</h3><p>${esc(t("caHint"))} ${esc(t("caHow"))}</p>
        <p><a class="btn btn-primary" href="data/ciso-assistant-libraries.zip" download>${esc(t("caBtn"))}</a>
          <a href="${esc(blob(S.lang === "uk" ? "docs/CISO_ASSISTANT_SYNC.uk.md" : "docs/CISO_ASSISTANT_SYNC.md"))}" target="_blank" rel="noopener">${esc(t("caSync"))}</a></p></section>
      <h3>${esc(t("dataMachineTitle"))}</h3><p>${esc(t("dataMachine"))}</p>${files}`);
  }

  // ------------------------------------------------------------------ boot
  async function boot() {
    readHash();
    if (!S.lang) S.lang = store.get("grc-lang") || ((navigator.language || "").toLowerCase().startsWith("uk") ? "uk" : CFG.defaultLang || "uk");
    if (!I18N[S.lang]) S.lang = "uk";
    app.innerHTML = `<p class="loading">${esc(t("loading"))}</p>`;
    if (needsTexts()) fetchTexts().catch(() => {}); // the page will need them: download alongside the rest
    try {
      await loadAll();
    } catch (e) {
      app.innerHTML = `<p class="notice">${esc(fmt(t("loadError"), e.message))}</p>`;
      return;
    }
    loadScenarios().catch(() => {}); // control details list the scenarios that point to them
    ensureTexts().catch(() => {}); // in the background: most pages do not need them, the rest wait in render()
    // a remembered profile (the reader ticked «remember») fills in when the address carries none
    const rp = rememberedProfile();
    if (rp && !S.sectors.length && !/[?&]s=/.test(location.hash)) {
      S.sectors = rp.sectors.filter((id) => D.sectorById[id]);
      W.sectors = S.sectors.slice();
      if (rp.fw && ORG_FWS.includes(rp.fw)) { W.fw = rp.fw; CR.fwChosen = true; }
    }
    window.addEventListener("hashchange", () => { if (readHash()) { focusNext = true; render(); window.scrollTo(0, 0); } else revealAnchor(location.hash.slice(1)); });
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
})();
