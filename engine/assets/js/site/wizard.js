// wizard
import { drawApplicable } from "./chains.js";
import { D, L, NAV, ORG_FWS, S, app, esc, fmt, focusHeading, setTitle, store, t, uniq } from "./core.js";
import { bindPanel, bindSwap, parentNoteHtml, sectorChips } from "./filters.js";
import { quizSkip } from "./home.js";
import { craftHref, subHref } from "./links.js";
import {
  E, MANDATORY, WITH_REC, confBadge, confOf, driversFor, expandedSectors, fwLabel, fwRow, hasReq, issuerOf,
  listedActs, presumed, sParam, secLabel, shortRef, sourceRef, withS,
} from "./model.js";
import { loadMd, renderMarkdown, scrollToAnchor } from "./pages.js";
import {
  CR, CRAFT_STEPS, LAST_STEP_KEY, PARTS, PROFILE_KEY, QA, QUIZ, QUIZ_EXCLUSIVE, W, craftReset, lawCount, markDirty,
  partOf, quizFromSectors, quizLabel, quizQs, quizSectors, recFw, rememberedProfile, saveProfile,
} from "./profile.js";
import { render } from "./render.js";
import { rkLandscape, rkScenarios } from "./risks.js";
import { writeHash } from "./route.js";
import { scData, scLegalActs } from "./scenarios.js";
import { craftSoa, noCategory } from "./soa.js";

export async function renderCraft() {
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
  if (q && NAV.focus) { NAV.focus = false; const first = q.querySelector("input"); if (first) first.focus({ preventScroll: true }); }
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
  const exp = expandedSectors() || new Set(), CI = D.country.critical;
  // CI operator and CII owner brought only by a category code from question 3 (cii-1-2, cii-3-4 have both as parents):
  // the generic «untick the code» advice would drop the category too, so they are explained by their own notice
  const byCat = S.sectors.some((id) => CI.categories.includes(id)) ? [CI.operator, CI.owner].filter((id) => exp.has(id) && !S.sectors.includes(id)) : [];
  // codes the profile holds without the reader ticking them: broader groups of the ticked ones, and presumptions
  const implied = [...exp].filter((id) => id !== "general" && !S.sectors.includes(id) && D.sectorById[id] && D.sectorById[id].selectable === "yes" && !byCat.includes(id));
  // CII owner is a status of its own (Law 2163-VIII Art. 1(1)(19)); a category code from question 3 brings it, «don't know» does not.
  // CI operator (Law 1882-IX Art. 1(1)(14)) is another: a category brings both, and the reader may hold only one of them
  const kiiNote = exp.has(CI.operator) && !exp.has(CI.owner)
    ? `<p class="craft-notice">${esc(t("craftKiiMissing"))} <button type="button" class="link-btn" id="add-kii">${esc(t("craftKiiAdd"))}</button></p>`
    : byCat.length === 2 ? `<p class="craft-notice">${esc(fmt(t("craftCatBoth"), secLabel(CI.operator), secLabel(CI.owner), t("appliesOnly")))}</p>`
    : byCat.includes(CI.owner) ? `<p class="craft-notice">${esc(t("craftKiiByCategory"))}</p>` : "";
  const parentNote = parentNoteHtml(); // its swap buttons are bound by bindPanel(box, …) below
  // a non-bank FI that participates in NBU information systems also applies НБУ № 95 розд. III (п. 5 розд. I)
  const offers = D.country.offers.filter((o) => exp.has(o.is) && !o.not.some((id) => exp.has(id)) && D.sectorById[o.add]);
  const offerNotes = offers.map((o) => `<p class="craft-notice">${esc(t(o.text))} <button type="button" class="link-btn" data-offer="${esc(o.add)}">${esc(fmt(t("craftAddCode"), secLabel(o.add)))}</button></p>`).join("");
  box.innerHTML = `<div class="craft-card">${answerHead("craftYourAnswer")}
      <div class="prof-groups">${groups || `<p>${esc(t("orgTypeGeneral"))}</p>`}</div>
      ${implied.length ? `<p class="hint">${esc(fmt(t("craftImplied"), implied.map(secLabel).join(", ")))}</p>` : ""}
      <p class="craft-figure">${esc(fmt(t("craftProfileActs"), acts))}</p>
      ${kiiNote}${noCategory() ? `<p class="craft-notice">${esc(t("craftNoCategory"))}</p>` : ""}${parentNote}${offerNotes}
      <details class="craft-adjust"><summary>${esc(t("craftAdjust"))}</summary>${sectorChips(false)}</details></div>`;
  bindPanel(box, () => { QA.touched = false; render(); });
  const addKii = box.querySelector("#add-kii");
  if (addKii) addKii.onclick = () => { S.sectors = [...S.sectors, D.country.critical.owner]; QA.touched = false; render(); };
  box.querySelectorAll("[data-offer]").forEach((b) => { b.onclick = () => { S.sectors = [...S.sectors, b.dataset.offer]; QA.touched = false; render(); }; });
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
  const sect = (expandedSectors() || new Set()).has(D.country.critical.operator) ? `<p class="craft-notice">${esc(t("craftSectoralBody"))}</p>` : "";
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
