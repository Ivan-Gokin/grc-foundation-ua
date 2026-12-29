// The middle step: the reader's ISMS as topics. A topic opens with what to do; under it the values the law sets, the
// controls with a lock on what is mandatory, and the sources folded at the end. Every control has one topic
// (control_topics.csv); a requirement no control covers stands in the first topic about obligations.
import { drawApplicable } from "./chains.js";
import { D, ICON_LOCK, L, ORG_FWS, S, SCEN, SCEN_WIP, esc, fmt, t, uniq, wipBadge } from "./core.js";
import { driversBody, gapRows, gapsHtml } from "./controls.js";
import { ensureTexts } from "./data.js";
import { actHref, craftHref, mappingHref } from "./links.js";
import {
  E, MANDATORY, WITH_REC, confBadge, confBadgeOf, confOf, controlName, driversFor, euPlan, expandedSectors, fwLabel, fwRow,
  groundsBadge, groundsOf, hasReq, issuerOf, listedActs, planWhen, provisionVisible, sParam, shortRef, sourceRef, termHit,
  withS,
} from "./model.js";
import { prmAct, prmSize, prmVal } from "./parameters.js";
import { bindTextFolds, drawProfile, textFold } from "./path.js";
import { CR, CRAFT_STEPS, W, lawCount, markDirty, recFw } from "./profile.js";
import { render } from "./render.js";
import { dataStatus } from "./reviews.js";
import { SC, loadScenarios, rkIso, scData, scLegalActs, scRegPicked } from "./scenarios.js";
import { craftRows, isLocked, isPicked, rkChosen, setPicked, withSystems } from "./soa.js";
import { levelTitle } from "./ui.js";

const TOPIC_ACTS = "obligations", TOPIC_RISK = "risk"; // the topics that hold the acts and the threats
export const TOPIC_FILTERS = ["all", "required", "recommended", "off", "risks"];
const OPEN_T = new Set(); // topics the reader opened, kept while the page is used
const topicOf = (fw, id) => D.topicOf[`${fw}|${id}`];

export function drawTopics(box) {
  const redraw = () => { if (S.view === "craft" && CRAFT_STEPS[S.step - 1] === "isms") redrawHere(); };
  if (!scData) loadScenarios().then(redraw).catch(() => {});
  if (!D.texts) ensureTexts().then(() => { if (list.isConnected && list.querySelector("details.topic[open]")) redraw(); }).catch(() => {}); // what is open is drawn again with its texts
  const rows = craftRows(), risks = riskMap(), fw = fwRow(S.fw);
  if (S.topicNew) { OPEN_T.add(S.topic); S.anchor = S.anchor || `topic-${S.topic}`; S.topicNew = false; CR.soaFilter = "all"; } // a link to one topic; no filter may hide it
  if (CR.soaFilter === "risks" && !(risks && risks.size)) CR.soaFilter = "all";
  const ds = rows.flatMap((r) => r.ds);
  const byLaw = rows.filter((r) => r.kind === "required").length;
  const otherFw = ORG_FWS.find((x) => x !== S.fw), otherN = byLaw ? 0 : lawCount(otherFw);
  const gaps = withS(MANDATORY, () => gapRows());
  box.innerHTML = `<div class="craft-card"><div id="isms-profile"></div><div id="isms-fw"></div></div>
      ${ds.length ? dataStatus(ds) : ""}
      ${byLaw ? "" : `<p class="craft-notice">${esc(fmt(t("soaNoLaw"), fwLabel(fw)))}${otherN ? ` <button type="button" class="link-btn" id="soa-switch">${esc(fmt(t("soaSwitch"), fwLabel(fwRow(otherFw)), otherN))}</button>` : ""}</p>`}
      <div class="craft-card level-pane level-org">${levelTitle(t("levelOrg"), fwLabel(fw), t(S.fw === "csf-2.0" ? "levelProfile" : "levelSoa"), "")}
      <div class="soa-tools"><span class="soa-filter" role="group" aria-label="${esc(t("soaShow"))}"><span class="muted">${esc(t("soaShow"))}:</span>${TOPIC_FILTERS.filter((f) => f !== "risks" || (risks && risks.size)).map((f) =>
    `<button type="button" class="rv-pill" data-sf="${f}">${esc(t("soaF_" + f))} <span class="soa-fn" data-fn="${f}"></span></button>`).join("")}</span>
        <span class="soa-fold"><button type="button" class="link-btn" id="tp-open"></button><button type="button" class="link-btn" id="pick-all">${esc(t("soaPickAll"))}</button><button type="button" class="link-btn" id="pick-none">${esc(t("soaPickNone"))}</button></span></div>
      ${risks && risks.size ? `<div class="soa-risk" id="soa-risk-line"></div>` : ""}
      <div class="topics" id="topics"></div></div>
      <div class="soa-bar" role="region" aria-label="${esc(t(withSystems() ? "ps_systems" : "ps_take"))}"><span class="soa-bar-count"><span class="level-count" id="bar-count"></span></span>
        <a class="btn btn-primary" id="to-next" href="${craftHref(withSystems() ? "systems" : "take")}">${esc(t(withSystems() ? "tpToSystems" : "tpToTake"))}</a></div>`;
  drawProfile(box.querySelector("#isms-profile"));
  drawFramework(box.querySelector("#isms-fw"));
  const sw = box.querySelector("#soa-switch");
  if (sw) sw.onclick = () => { S.fw = otherFw; CR.fwChosen = true; markDirty(); render(); };

  const inFilter = (r) => { const f = CR.soaFilter; return f === "all" || (f === "off" ? !isPicked(r) : f === "risks" ? risks.has(r.c.id) : r.kind === f); };
  const values = topicValues();
  const topics = D.topics.map((x) => ({ x, rows: rows.filter((r) => topicOf(S.fw, r.c.id) === x.id) })).filter((o) => o.rows.length);
  const extra = { [TOPIC_ACTS]: (o) => actsHtml(gaps, fw), [TOPIC_RISK]: () => (SCEN ? threatsHtml() : SCEN_WIP ? `<div class="tp-threats wip"><p>${wipBadge()} ${esc(t("scPvTopic"))} <a href="scenarios">${esc(t("scPvSee"))}</a></p></div>` : "") };
  const sum = (o) => {
    const law = o.rows.filter((r) => r.kind === "required").length, std = o.rows.filter((r) => r.kind === "standard").length;
    return `${law ? `<span class="tp-must">${ICON_LOCK} ${esc(fmt(t("tpMust"), law))}</span>` : std ? `<span class="tp-std">${esc(fmt(t("tpStd"), std))}</span>` : ""}
      <span class="muted">${esc(fmt(t("levelPicked"), o.rows.filter(isPicked).length, o.rows.length))}</span>`;
  };
  // «Required by law» shows all the law asks for: the acts, the values and what no control covers, not only the controls
  const whole = () => ["all", "required"].includes(CR.soaFilter);
  const inTopic = (o) => o.rows.some(inFilter) || (CR.soaFilter === "required" && ((values.get(o.x.id) || []).length || (o.x.id === TOPIC_ACTS && gaps.length)));
  const body = (o) => {
    const shown = o.rows.filter(inFilter), all = whole(), vs = values.get(o.x.id) || [];
    const acts = uniq(o.rows.flatMap((r) => r.ds.map((m) => D.provById[m.provision_id].source_id)).concat(vs.map(prmAct)));
    return `${all && extra[o.x.id] ? extra[o.x.id](o) : ""}
      ${all && vs.length ? `<h3 class="craft-sub">${esc(t("tpValues"))}</h3>${valuesHtml(vs)}` : ""}
      <h3 class="craft-sub">${esc(t("tpControls"))}</h3><div class="soa-list ctl-list">${shown.map((r) => rowHtml(r, risks)).join("")}</div>
      ${all ? docsHtml(o.x.id) : ""}
      ${all && acts.length ? `<details class="tp-src"><summary>${esc(fmt(t("tpSources"), acts.length))}</summary><ul>${acts.map((id) => D.sourceById[id]).map((src) => `<li><a href="${actHref(src)}">${esc(sourceRef(src))}</a>${confBadge(src)}</li>`).join("")}</ul></details>` : ""}`;
  };
  const list = box.querySelector("#topics");
  const fill = (d) => {
    const o = topics.find((y) => y.x.id === d.dataset.topic), b = d.querySelector(".topic-body");
    if (b.innerHTML) return;
    b.innerHTML = body(o);
    if (whole() && o.x.id === TOPIC_ACTS) bindActs(b);
    bindTextFolds(b);
    b.querySelectorAll("details.soa-detail[open]").forEach(fillControl);
  };
  const fillControl = (d) => {
    d.dataset.drawn = "1";
    const r = rows.find((x) => x.c.id === d.dataset.ctl);
    if (r) d.querySelector(".ctl-body").innerHTML = driversBody(r.c.id, r.ds);
  };
  const draw = () => {
    const f = CR.soaFilter;
    const shown = f === "all" ? topics : topics.filter(inTopic);
    list.innerHTML = (whole() ? "" : `<p class="hint">${esc(t("tpOnlyControls"))} <button type="button" class="link-btn" data-show-all>${esc(t("tpShowAll"))}</button></p>`) + shown.map((o) => `<details class="topic" id="topic-${esc(o.x.id)}" data-topic="${esc(o.x.id)}"${f !== "all" || OPEN_T.has(o.x.id) ? " open" : ""}><summary><h2 class="topic-name">${esc(L(o.x, "name"))}</h2>
        <span class="topic-do">${esc(L(o.x, "do"))}</span><span class="topic-sum" data-ts="${esc(o.x.id)}">${sum(o)}</span></summary><div class="topic-body"></div></details>`).join("") || `<p class="empty">${esc(t("soaFilterNone"))}</p>`;
    list.querySelectorAll("details.topic[open]").forEach(fill);
    const back = list.querySelector("[data-show-all]");
    if (back) back.onclick = () => { CR.soaFilter = "all"; draw(); };
    sums();
  };
  const sums = () => {
    TOPIC_FILTERS.forEach((f) => {
      const el = box.querySelector(`[data-fn="${f}"]`), was = CR.soaFilter;
      if (!el) return;
      CR.soaFilter = f; const n = rows.filter(inFilter).length; CR.soaFilter = was;
      el.textContent = n;
      el.closest("[data-sf]").hidden = !n && f !== was; // a filter with nothing in it is not offered
    });
    box.querySelectorAll("[data-sf]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sf === CR.soaFilter)));
    list.querySelectorAll("[data-ts]").forEach((el) => { el.innerHTML = sum(topics.find((o) => o.x.id === el.dataset.ts)); });
    box.querySelector("#bar-count").textContent = fmt(t("tpBar"), rows.filter(isPicked).length, rows.length, byLaw);
    riskLine();
  };
  // what the chosen scenarios ask for: the controls they name, how many are not picked, and one click to add them
  const riskLine = () => {
    const el = box.querySelector("#soa-risk-line");
    if (!el) return;
    const xs = rows.filter((r) => risks.has(r.c.id)), off = xs.filter((r) => !isPicked(r));
    el.innerHTML = `<p>${esc(off.length ? fmt(t("soaRiskLine"), xs.length, off.length) : fmt(t("soaRiskLineAll"), xs.length))}</p>
        ${off.length ? `<button type="button" class="btn" id="soa-risk-add">${esc(fmt(t("soaRiskAdd"), off.length))}</button>` : ""}
        <button type="button" class="link-btn" id="soa-risk-show">${esc(t("soaRiskShow"))}</button>`;
    el.querySelector("#soa-risk-show").onclick = () => { CR.soaFilter = "risks"; draw(); };
    const add = el.querySelector("#soa-risk-add");
    if (add) add.onclick = () => { off.forEach((r) => setPicked(r, true)); draw(); };
  };
  list.addEventListener("toggle", (e) => {
    const d = e.target;
    if (d.matches("details.topic")) {
      if (d.open) fill(d);
      if (CR.soaFilter === "all") { if (d.open) OPEN_T.add(d.dataset.topic); else OPEN_T.delete(d.dataset.topic); }
    } else if (d.matches("details.soa-detail") && d.open && !d.dataset.drawn) fillControl(d);
  }, true);
  list.addEventListener("change", (e) => {
    const c = e.target.closest("input[data-pick]");
    const r = c && rows.find((x) => x.c.id === c.dataset.pick);
    if (r) { setPicked(r, c.checked); c.closest(".soa-row").classList.toggle("soa-off", !c.checked); sums(); }
  });
  box.querySelectorAll("[data-sf]").forEach((b) => { b.onclick = () => { CR.soaFilter = b.dataset.sf; draw(); }; });
  const foldAll = (on) => { if (CR.soaFilter === "all") topics.forEach((o) => (on ? OPEN_T.add(o.x.id) : OPEN_T.delete(o.x.id))); list.querySelectorAll("details.topic").forEach((d) => { d.open = on; if (on) fill(d); }); };
  // one button for both: it offers to close once any topic is open
  const foldBtn = box.querySelector("#tp-open"), anyOpen = () => !!list.querySelector("details.topic[open]");
  const nameFold = () => { foldBtn.textContent = t(anyOpen() ? "tpCloseAll" : "tpOpenAll"); };
  foldBtn.onclick = () => foldAll(!anyOpen());
  list.addEventListener("toggle", nameFold, true);
  const bulk = (on) => { rows.filter((r) => !isLocked(r)).forEach((r) => setPicked(r, on)); draw(); };
  box.querySelector("#pick-all").onclick = () => bulk(true);
  box.querySelector("#pick-none").onclick = () => bulk(false);
  draw();
  nameFold();
}

// one control: the lock or the box, its name, marks; the provisions behind it open in place
function rowHtml(r, risks) {
  const on = isPicked(r), why = r.kind === "standard" ? "soaStandard" : "soaRequired";
  const sel = isLocked(r) ? `<span class="soa-req" title="${esc(t(why))}">${ICON_LOCK}<span class="sr-only">${esc(t(why))}</span></span>`
    : `<input type="checkbox" data-pick="${esc(r.c.id)}"${on ? " checked" : ""} aria-label="${esc(fmt(t("soaPickLabel"), r.c.id))}">`;
  const acts = uniq(r.ds.map((m) => D.provById[m.provision_id].source_id)), risk = risks && risks.get(r.c.id);
  const mark = (r.kind === "recommended" ? `<span class="badge">${esc(t("soaRecommended"))}</span>` : "")
    + (risk ? `<span class="badge rk-risk" title="${esc(fmt(t("soaRiskTitle"), risk.join(", ")))}">${esc(t("soaRiskBadge"))}</span>` : "")
    + uniq(r.ds.map(groundsOf).filter(Boolean)).map(groundsBadge).join("")
    // every act behind the control is of low confidence: the lock rests on them alone
    + (r.ds.length && acts.every((id) => confOf(D.sourceById[id])) ? confBadgeOf(acts.some((id) => confOf(D.sourceById[id]) === "low") ? "low" : "potential") : "");
  const note = r.kind === "standard" ? `<span class="ctl-acts soa-std">${esc(t("soaStandard"))}</span>` : "";
  const head = `<span class="ctl-id">${esc(r.c.id)}</span><span class="ctl-name">${esc(controlName(S.fw, r.c))}</span><span class="soa-mark">${note}${mark}</span>`;
  const main = r.ds.length
    ? `<details class="soa-detail" data-ctl="${esc(r.c.id)}"${OPEN_C.has(r.c.id) ? " open" : ""}><summary class="ctl-head">${head}<span class="chev" aria-hidden="true"></span></summary><div class="ctl-body"></div></details>`
    : `<div class="ctl-head soa-flat">${head}<span></span></div>`;
  return `<div class="soa-row soa-${r.kind}${on ? "" : " soa-off"}"><div class="soa-sel">${sel}</div>${main}</div>`;
}
// The controls the chosen scenarios name, control -> scenario ids. The scenarios name ISO/IEC 27001 controls, so only an
// ISO SoA gets them; null until the scenarios have loaded.
function riskMap() {
  if (!scData || S.fw !== "iso27001-2022" || !S.sectors.length) return null;
  const ids = scRegPicked(), m = new Map();
  scData.scenarios.filter((x) => ids.has(x.id)).forEach((x) => rkIso(x).forEach((c) => { if (!m.has(c)) m.set(c, []); m.get(c).push(x.id); }));
  return m;
}

// ------------------------------------------------------------------ the values the law sets, by topic
// data/parameters.csv: a value belongs to the topic of the control its mapping points to, in either framework. It reaches
// the reader when its provision does and its addressee, if it has one, is the reader.
function topicValues() {
  const exp = expandedSectors(), out = new Map();
  const mine = withS(MANDATORY, () => (D.params || []).filter((r) => {
    const p = D.provById[r.provision_id];
    return p && provisionVisible(p, exp) && (!r.addressee || !exp || termHit(r.addressee));
  }));
  mine.forEach((r) => { const id = topicOf(r.framework_id, r.control_id); if (!id) return; if (!out.has(id)) out.set(id, []); out.get(id).push(r); });
  return out;
}
const VALUES_SHOWN = 8;
function valuesHtml(rows) {
  const by = new Map();
  rows.forEach((r) => { const k = `${r.measure}|${r.subject}|${r.kind}`; if (!by.has(k)) by.set(k, []); by.get(k).push(r); });
  const uk = S.lang === "en" ? ' lang="uk"' : ""; // the subjects and conditions are read from the acts' own texts
  // of one kind, the shortest first: a first notice stands before a final report
  const least = (rs) => Math.min(...rs.map(prmSize));
  const items = [...by.values()].sort((a, b) => a[0].kind.localeCompare(b[0].kind) || least(a) - least(b)).map((rs) => {
    // the same value from several rows of one act is one line
    const lines = [...new Map(rs.map((r) => [`${prmVal(r)}|${prmAct(r)}|${r.condition_uk}`, r])).values()].sort((a, b) => prmSize(a) - prmSize(b));
    const differ = new Set(lines.map(prmVal)).size > 1;
    return `<li><span class="tpv-s"${uk}>${esc(rs[0].subject)}</span>${rs[0].measure ? ` <code>${esc(rs[0].measure)}</code>` : ""}
      ${lines.map((r) => `<span class="tpv-l"><b>${esc(prmVal(r))}</b> <a href="${mappingHref({ provision_id: r.provision_id, framework_id: r.framework_id, control_id: r.control_id })}">${esc(shortRef(D.sourceById[prmAct(r)]))}, ${esc(L(D.provById[r.provision_id], "ref"))}</a>${r.condition_uk ? ` <span class="muted"${uk}>${esc(r.condition_uk)}</span>` : ""}</span>`).join("")}
      ${differ ? `<span class="tpv-d">${esc(t("tpDiffer"))}</span>` : ""}</li>`;
  });
  const ul = (xs) => `<ul class="tp-values">${xs.join("")}</ul>`;
  return ul(items.slice(0, VALUES_SHOWN)) + (items.length > VALUES_SHOWN ? `<details class="tp-more"><summary>${esc(fmt(t("tpMoreValues"), items.length - VALUES_SHOWN))}</summary>${ul(items.slice(VALUES_SHOWN))}</details>` : "")
    + `<p class="hint">${esc(t("tpValuesAi"))} <a href="parameters">${esc(t("tpAllValues"))}</a></p>`;
}
// the documents this topic asks for that have a checklist (documents.csv, «topic_id»)
function docsHtml(topic) {
  const docs = (D.ckDocs || []).filter((d) => d.topic_id === topic);
  return docs.length ? `<h3 class="craft-sub">${esc(t("tkDocs"))}</h3><ul class="tp-docs">${docs.map((d) => `<li><a href="checklist#doc=${esc(d.id)}&s=${sParam()}">${esc(L(d, "name"))}</a></li>`).join("")}</ul>` : "";
}

// ------------------------------------------------------------------ the topic of obligations: the acts, who issues them, what no control covers
function actsHtml(gaps, fw) {
  const mandatory = withS(MANDATORY, () => listedActs("core"));
  const rec = withS(WITH_REC, () => listedActs("core")).filter((x) => x.binding !== "mandatory" || confOf(x) === "potential");
  // EU acts that bind the reader directly (a link to the EU market) are among the mandatory ones; the rest are to follow
  const direct = new Set(mandatory.filter((x) => x.scope === "reference").map((x) => x.id));
  const eu = withS(WITH_REC, () => listedActs("reference")).filter((x) => !direct.has(x.id));
  // of those, the acts the country has undertaken to implement: recommended to this reader for the future, the nearest deadline first
  const planned = eu.filter(euPlan).sort((a, b) => (euPlan(a).plan_by || "9999").localeCompare(euPlan(b).plan_by || "9999"));
  const euRest = eu.filter((x) => !euPlan(x));
  const euOwn = [...direct].map((id) => D.sourceById[id]).filter((x) => !hasReq(x.id));
  const fold = (id, title, html) => `<details class="tp-acts" data-fold="${id}"${OPEN_F.has(id) ? " open" : ""}><summary>${esc(title)}</summary>${html}</details>`;
  const euItem = (x) => `<li><a href="sources#scope=reference&act=${esc(x.id)}">${esc(sourceRef(x))}</a> <span class="badge badge-eu-direct">${esc(t("badgeEuDirect"))}</span>
      ${L(x, "act_condition") ? `<span class="aa-desc block">${esc(L(x, "act_condition"))}</span>` : ""}</li>`;
  // how the EU's requirements reach this reader: acts that bind them outside the EU, by contract or through an establishment,
  // and the country's own acts that carried EU requirements over, which the reader follows instead of the EU act
  const wayOf = (w) => mandatory.filter((x) => x.scope === "reference" && E.euWays(x, expandedSectors()).includes(w))
    .map((x) => `<li><a href="sources#scope=reference&act=${esc(x.id)}">${esc(sourceRef(x))}</a>${confBadge(x)}</li>`);
  const carried = mandatory.filter((x) => x.scope === "core").map((x) => [x, (D.relsOut[x.id] || []).filter((r) => ["transposes", "applies"].includes(r.relation) && (D.sourceById[r.related_id] || {}).scope === "reference")])
    .filter(([, rs]) => rs.length).map(([x, rs]) => `<li><a href="sources#act=${esc(x.id)}">${esc(sourceRef(x))}</a>: ${rs.map((r) => `${esc(t("rel_" + r.relation))} <a href="sources#scope=reference&act=${esc(r.related_id)}">${esc(sourceRef(D.sourceById[r.related_id]))}</a>`).join("; ")}</li>`);
  const waysOn = [["outside", wayOf("outside")], ["contract", wayOf("contract")], ["establishment", wayOf("establishment")], ["carried", carried]].filter(([, xs]) => xs.length);
  const waysOut = waysOn.map(([w, xs]) => `<h4 class="aa-way">${esc(t("euWay")[w])}</h4><p class="hint">${esc(t("euWayText")[w])}</p><ul class="aa-list">${xs.join("")}</ul>`).join("");
  const check = (set, x) => `<li><label class="craft-check"><input type="checkbox" data-set="${set}" value="${esc(x.id)}"${(set === "rec" ? CR.recActs : CR.euActs).has(x.id) ? " checked" : ""}>
      <span><a href="sources#act=${esc(x.id)}">${esc(sourceRef(x))}</a>${set === "rec" ? confBadge(x) : ""}${set === "eu" && euPlan(x) ? ` <span class="badge badge-approx">${esc(planWhen(euPlan(x)) || t("euPlanNoDate"))}</span><span class="aa-desc block">${esc(L(euPlan(x), "plan"))}</span>` : L(x, "description") ? `<span class="aa-desc block">${esc(L(x, "description"))}</span>` : ""}</span></label></li>`;
  // who issued them; an operator of critical infrastructure also answers to a sectoral body whose acts are not in the register
  const by = new Map();
  mandatory.forEach((x) => { const who = issuerOf(x); if (!by.has(who)) by.set(who, []); by.get(who).push(x); });
  const bodies = [...by].sort((a, b) => b[1].length - a[1].length).map(([who, xs]) => {
    const types = uniq(xs.map((x) => x.type));
    return `<li><span class="actor-name">${esc(who)}</span><span class="actor-count">${esc(fmt(t(xs.length === 1 ? "craftActs1" : "craftActs"), xs.length))}</span>
        <span class="actor-acts">${esc(xs.slice(0, 4).map((x) => shortRef(x)).join("; "))}${xs.length > 4 ? "…" : ""}</span>
        <a href="sources#scope=core&s=${sParam()}${types.length === 1 ? `&type=${esc(types[0])}` : ""}">${esc(t("craftSeeActs"))}</a></li>`;
  }).join("");
  const sect = (expandedSectors() || new Set()).has(D.country.critical.operator) ? `<p class="craft-notice">${esc(t("craftSectoralBody"))}</p>` : "";
  return `${fold("mandatory", fmt(t("tpActs"), mandatory.length), `<div id="craft-mandatory"></div>${textFold("acts", t("craftWhy"))}`)}
      ${waysOn.length ? fold("eu-ways", t("aaEuWays"), waysOut) : ""}
      ${euOwn.length ? fold("eu-direct", fmt(t("aaEuDirect"), euOwn.length), `<p class="hint">${esc(t("aaEuDirectHint"))}</p><ul class="aa-list">${euOwn.map(euItem).join("")}</ul>`) : ""}
      ${bodies ? fold("bodies", fmt(t("tpBodies"), by.size), `<ul class="actor-list">${bodies}</ul>${sect}${textFold("actors", t("craftWhy"))}`) : ""}
      ${rec.length ? fold("rec", fmt(t("craftRecActs"), rec.length), `<ul class="aa-list">${rec.map((x) => check("rec", x)).join("")}</ul>`) : ""}
      ${planned.length ? fold("eu-plan", fmt(t("aaEuPlan"), planned.length), `<p class="hint">${esc(t("aaEuPlanHint"))}</p><ul class="aa-list">${planned.map((x) => check("eu", x)).join("")}</ul>`) : ""}
      ${euRest.length ? fold("eu", fmt(t("aaEu"), euRest.length), `<ul class="aa-list">${euRest.map((x) => check("eu", x)).join("")}</ul>`) : ""}
      ${gapsHtml(gaps, fw)}`;
}
function bindActs(b) {
  drawApplicable(b.querySelector("#craft-mandatory"), true);
  b.querySelectorAll("input[data-set]").forEach((c) => c.addEventListener("change", () => {
    const set = c.dataset.set === "rec" ? CR.recActs : CR.euActs;
    if (c.checked) set.add(c.value); else set.delete(c.value);
    markDirty();
    // an accepted act brings controls to every topic; the page is drawn again where the reader stands
    if (c.dataset.set === "rec") redrawHere();
  }));
}
const OPEN_F = new Set(), OPEN_C = new Set(); // folds of the acts and controls the reader has open, kept across a redraw
// The page drawn again, after a choice or once the scenarios have loaded, with the reader where they were: the same
// scroll, and the same control in focus
function redrawHere() {
  const a = document.activeElement, y = window.scrollY, top = a ? a.getBoundingClientRect().top : 0;
  // read what is open now: the browser reports a fold's opening a moment later
  document.querySelectorAll("details[data-fold]").forEach((d) => { if (d.open) OPEN_F.add(d.dataset.fold); else OPEN_F.delete(d.dataset.fold); });
  document.querySelectorAll("details.soa-detail[open]").forEach((d) => OPEN_C.add(d.dataset.ctl));
  const fwFold = document.getElementById("fw-fold");
  if (fwFold) fwOpen = fwFold.open;
  const at = (el) => ["name", "value", "data-set", "data-pick", "data-sf"].filter((k) => el.hasAttribute(k)).map((k) => `[${k}="${CSS.escape(el.getAttribute(k))}"]`).join("");
  const sel = !a || a === document.body ? "" : a.id ? `#${CSS.escape(a.id)}` : at(a) ? a.localName + at(a)
    : a.localName !== "summary" ? "" : a.parentElement.id ? `#${CSS.escape(a.parentElement.id)} > summary`
      : a.parentElement.dataset.ctl ? `[data-ctl="${CSS.escape(a.parentElement.dataset.ctl)}"] > summary` : "";
  render();
  OPEN_C.clear();
  window.scrollTo(0, y);
  const el = sel && document.querySelector(sel);
  if (el) { el.focus({ preventScroll: true }); window.scrollBy(0, el.getBoundingClientRect().top - top); }
}

// ------------------------------------------------------------------ the topic of risks: who attacks organisations like the reader's
function threatsHtml() {
  const n = rkChosen() ? SC.reg.ids.length : 0, legal = scData ? scLegalActs() : [];
  return `<div class="tp-threats"><p>${esc(n ? fmt(t("tpThreatsOn"), n) : t("tpThreats"))}</p>
      <p class="tk-buttons"><a class="btn${n ? "" : " btn-primary"}" href="risks#step=scenarios&s=${sParam()}">${esc(t(n ? "tpThreatsChange" : "tpThreatsPick"))}</a>
        <a class="btn" href="risks#step=landscape&s=${sParam()}">${esc(t("cs_landscape"))}</a></p>
      ${legal.length ? `<p class="hint">${esc(t("rkLegalLine"))} ${legal.map((x) => `<a href="sources#act=${esc(x.id)}">${esc(shortRef(x))}</a>`).join(", ")}.</p>` : ""}</div>`;
}

// ------------------------------------------------------------------ the standard: the one that fits the profile, why, and the choice
let fwOpen = false;
function drawFramework(box) {
  const [rec, why, args, note] = recFw();
  const leafs = (fw) => D.controls[fw].filter((c) => ["subcategory", "requirement", "control"].includes(c.level)).length;
  // ISO/IEC 27001: Annex A controls and clauses 4-10 counted apart
  const countText = (fw) => {
    const clauses = new Set(D.controls[fw].filter((c) => c.level === "requirement").map((c) => c.id));
    if (!clauses.size) return fmt(t("craftFwCount"), lawCount(fw), leafs(fw));
    const got = withS(MANDATORY, () => Object.keys(driversFor(fw, expandedSectors(), true)));
    const inClauses = got.filter((id) => clauses.has(id)).length;
    return fmt(t("craftFwCountIso"), got.length - inClauses, leafs(fw) - clauses.size, inClauses, clauses.size);
  };
  box.innerHTML = `<details class="fw-fold" id="fw-fold"${fwOpen ? " open" : ""}><summary>${esc(t("tpStandard"))}: <b>${esc(fwLabel(fwRow(S.fw)))}</b>${S.fw === rec ? ` <span class="muted">${esc(t("craftRecommended"))}</span>` : ""}</summary>
      <p class="craft-figure">${esc(fmt(t("craftFwRec"), fwLabel(fwRow(rec))))}</p><p>${esc(fmt(t(why), ...args))}</p>
      ${note ? `<p class="craft-notice">${esc(t(note))}</p>` : ""}
      <fieldset class="fw-choice"><legend>${esc(t("craftFwPick"))}</legend>
        ${D.orgFrameworks.map((f) => `<label class="fw-option${S.fw === f.id ? " on" : ""}"><input type="radio" name="craft-fw" value="${esc(f.id)}"${S.fw === f.id ? " checked" : ""}>
          <span><b>${esc(fwLabel(f))}</b>${f.id === rec ? ` <span class="badge cov-full">${esc(t("craftRecommended"))}</span>` : ""}
          <span class="hint block">${esc(countText(f.id))}</span></span></label>`).join("")}</fieldset>${textFold("framework", t("craftWhy"))}</details>`;
  bindTextFolds(box);
  const d = box.querySelector(".fw-fold");
  d.addEventListener("toggle", (e) => { if (e.target === d) fwOpen = d.open; });
  box.querySelectorAll('input[name="craft-fw"]').forEach((r) => r.addEventListener("change", () => {
    S.fw = r.value; W.fw = r.value; CR.fwChosen = true; markDirty(); redrawHere();
  }));
}
