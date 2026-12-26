// The address: state from #/view?params and back.
import { ARTICLES, CHAPTERS, CHAPTER_MOVED, I18N, ORG_FWS, S, SYSTEM_FW, VIEWS } from "./core.js";
import { CR, CRAFT_FROM, CRAFT_OLD, CRAFT_STEPS, W, stepNo } from "./profile.js";
import { RV } from "./reviews.js";
import { SOA_FILTERS } from "./soa.js";
import { TR_STDS, trCfg } from "./translations.js";

// ------------------------------------------------------------------ state <-> URL
export function readHash() {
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
  if (S.view === "craft" && SOA_FILTERS.includes(p.get("sf"))) CR.soaFilter = p.get("sf");
  return true;
}
export function writeHash() {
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
