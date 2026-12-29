// The address: state from /view#params and back. Addresses from before, #/view?params#anchor, still open the same place.
import { ARTICLES, CFG, CHAPTERS, CHAPTER_MOVED, I18N, ORG_FWS, S, SCEN, SCEN_WIP, SYSTEM_FW, VIEWS, ownLang, siteBase, viewOf } from "./core.js";
import { CR, CRAFT_FROM, CRAFT_STEPS, W, oldStep, stepNo } from "./profile.js";
import { RV } from "./reviews.js";
import { TOPIC_FILTERS } from "./topics.js";
import { trFromHash, trToHash } from "./translations.js";

// ------------------------------------------------------------------ state <-> URL
let started = false; // the first address has been read
export function readHash() {
  const f = location.hash.slice(1), old = f.startsWith("/"), here = viewOf(location.pathname);
  if (started && f && !old && !f.includes("=") && here === S.view) return false; // in-page anchor
  started = true;
  const [route, was] = old ? f.slice(1).split("#") : [`${here}?${f.includes("=") ? f : ""}`, f.includes("=") ? "" : f];
  const [view, query] = route.split("?");
  const anchor = was || new URLSearchParams(query || "").get("at") || "";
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
  S.way = ["outside", "contract", "establishment", "carried"].includes(p.get("way")) ? p.get("way") : "";
  if (p.has("b")) S.baseline = p.get("b");
  if (p.has("gp")) S.sprofile = p.get("gp");
  if (p.has("scope")) S.scope = p.get("scope") === "reference" ? "reference" : "core";
  // the register was three views (list, chains, map); it is one page now, and the map of bodies lives on About
  if (S.view === "sources" && p.get("mode") === "map") { S.view = "about"; S.anchor = S.anchor || "about-ncs"; }
  S.actor = p.get("ac") || "";
  S.article = ARTICLES.includes(p.get("a")) ? p.get("a") : "";
  const ch = CHAPTER_MOVED[p.get("c")] || p.get("c");
  S.chapter = CHAPTERS.some((c) => c.id === ch) ? ch : CHAPTERS[0].id;
  let moved = S.view === "guide" && CRAFT_FROM[ch] ? CRAFT_FROM[ch] : ""; // chapters that became steps
  // the tabs and steps the cyber risks had before; the library and a scenario's page are #/scenarios
  const rtab = p.get("tab"), step = p.get("step") || "";
  if (S.view === "translations") S.tr = trFromHash(p);
  if (S.view === "risks" && rtab === "subscribe") S.view = "subscribe";
  if (S.view === "risks" && (p.get("id") || rtab === "library")) S.view = "scenarios";
  if (S.view === "scenarios" && ["landscape", "register", "ciso"].includes(rtab)) S.view = "risks";
  if (rtab === "propose") { S.view = "contribute"; S.anchor = SCEN ? "way-scenario" : "ways"; } // a scenario is proposed by a link in an issue now
  S.topic = p.get("topic") || "";
  S.topicNew = !!S.topic; // open it and go to it once, when the address is followed
  if (S.view === "risks") {
    if (step === "1") moved = "profile";
    else S.rkStep = ["register", "ciso"].includes(rtab) || step === "3" || step === "scenarios" ? "scenarios" : "landscape";
  } else if (S.view === "craft" && step && !CRAFT_STEPS.includes(step)) moved = step;
  if (moved) {
    const o = oldStep(moved);
    S.view = o.step === "risks" ? "risks" : "craft";
    if (o.step === "risks") S.rkStep = o.name; else S.step = stepNo(o.step === "isms" && moved === "profile" && !p.has("s") && !(W.sectors && W.sectors.length) ? "who" : o.step);
    if (o.topic && !S.topic) { S.topic = o.topic; S.topicNew = true; }
  } else if (S.view === "craft" && step) S.step = stepNo(step);
  if (S.view === "craft") {
    if (S.anchor === "isms-sys") { S.step = stepNo("systems"); S.anchor = ""; } // the systems were a part of the ISMS step
    // the ISMS is skipped by a link or a button and comes back once its step is opened
    if (S.step === stepNo("isms")) CR.noIsms = false; else if (p.get("isms") === "0") CR.noIsms = true;
    if (p.get("sys") === "1") CR.sysOwn = true;
    if (p.has("b")) CR.baseline = p.get("b");
    if (["both", "all"].includes(p.get("carry"))) CR.carry = p.get("carry");
  }
  if (SCEN_WIP && S.view === "risks" && !p.has("s")) S.view = "scenarios"; // the page that shows the example; an old link with a profile leads to that reader's ISMS
  if (!SCEN && (S.view === "risks" || (S.view === "scenarios" && !SCEN_WIP))) { S.view = "craft"; S.step = stepNo(p.has("s") || (W.sectors && W.sectors.length) ? "isms" : "who"); }
  if (S.view === "craft" || S.view === "risks") { // the threats belong to the path: the same profile and framework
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
  if (S.view === "text") S.text = { id: p.get("id") || "", part: p.get("part") || "", ref: p.get("ref") || "" };
  if (S.view === "checklist") S.doc = p.get("doc") || "";
  if (S.view === "mapping") S.mid = { id: p.get("id") || "", fw: p.get("fw") || "", c: p.get("c") || "" };
  // a mapping address without its key (a cut link, or typed by hand) opens the list of controls, where every mapping is
  if (S.view === "mapping" && !S.mid.id) { S.view = "controls"; S.mid = null; history.replaceState(null, "", siteBase() + "controls" + (p.has("fw") ? `#fw=${encodeURIComponent(p.get("fw"))}` : "")); }
  if (S.view === "scenarios") {
    S.sid = SCEN ? p.get("id") || "" : "";
    S.scClass = p.get("cls") || "";
    S.scGain = p.get("gain") || "";
  }
  if (S.view === "craft" && TOPIC_FILTERS.includes(p.get("sf"))) CR.soaFilter = p.get("sf");
  return true;
}
export function writeHash() {
  const p = new URLSearchParams();
  if (S.lang !== CFG.defaultLang || S.lang !== ownLang()) p.set("lang", S.lang); // the usual language needs no word in the address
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
    if (S.way && S.scope === "reference") p.set("way", S.way);
  }
  if (S.view === "about" && S.actor) p.set("ac", S.actor);
  if (S.view === "articles" && S.article) p.set("a", S.article);
  if (S.view === "guide") p.set("c", S.chapter);
  if (S.view === "craft") { p.set("step", CRAFT_STEPS[S.step - 1]); if (S.step > 1) { p.set("fw", S.fw); if (CR.fwChosen) p.set("fwc", "1"); } if (S.topic && CRAFT_STEPS[S.step - 1] === "isms") p.set("topic", S.topic);
    if (CR.noIsms) p.set("isms", "0");
    if (CR.sysOwn) p.set("sys", "1");
    if (CR.baseline) p.set("b", CR.baseline);
    if (CR.carry) p.set("carry", CR.carry); }
  if (S.view === "controls" && S.fw === SYSTEM_FW) { p.set("fw", S.fw); p.set("b", S.baseline); if (S.sprofile !== "none") p.set("gp", S.sprofile); ["sb", "sp", "sl", "drafts"].forEach((k) => p.set(k, S[k] ? "1" : "0")); }
  if (S.q && (S.view === "controls" || S.view === "sources")) p.set("q", S.q);
  if (S.view === "review") { p.set("step", S.rstep || "pick"); p.delete("s"); }
  if (S.view === "inbox") { p.delete("s"); }
  if (S.view === "translations" && S.tr) { p.delete("s"); trToHash(p); }
  if (S.view === "risks") { p.set("step", S.rkStep || "landscape"); if (CR.fwChosen) { p.set("fw", S.fw); p.set("fwc", "1"); } }
  if (S.view === "scenarios") {
    p.delete("s");
    if (S.sid) p.set("id", S.sid);
    else {
      if (S.scClass) p.set("cls", S.scClass);
      if (S.scGain) p.set("gain", S.scGain);
    }
  }
  if (S.view === "checklist" && S.doc) p.set("doc", S.doc);
  if (S.view === "text" && S.text) { p.delete("s"); p.set("id", S.text.id); if (S.text.part) p.set("part", S.text.part); if (S.text.ref) p.set("ref", S.text.ref); }
  if (S.view === "mapping" && S.mid) { p.delete("s"); p.set("id", S.mid.id); p.set("fw", S.mid.fw); p.set("c", S.mid.c); }
  const q = p.toString().replace(/%2C/g, ","); // plain commas: s=finance,personal-data
  const next = `${siteBase()}${S.view === "home" ? "" : S.view}${q ? `#${q}` : ""}`;
  if (location.href !== next) history.replaceState(null, "", next);
}
