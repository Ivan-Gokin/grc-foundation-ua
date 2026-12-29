// The one path: who you are, your ISMS by topic, your systems, take it away. This file holds its frame and the first and
// last steps; the ISMS is in topics.js, the systems in system.js.
import { D, L, NAV, ORG_FWS, S, SCEN, app, esc, fmt, focusHeading, go, mdCache, setTitle, store, t } from "./core.js";
import { bindPanel, parentNoteHtml, sectorChips } from "./filters.js";
import { craftHref, subHref } from "./links.js";
import { E, MANDATORY, expandedSectors, fwLabel, fwRow, listedActs, presumed, sParam, secLabel, withS } from "./model.js";
import { loadMd, renderMarkdown, scrollToAnchor } from "./pages.js";
import {
  CR, CRAFT_STEPS, LAST_STEP_KEY, PROFILE_KEY, QA, QUIZ, QUIZ_EXCLUSIVE, W, craftReset, quizFromSectors, quizLabel,
  quizGroup, quizQs, quizSectors, quizShown, recFw, rememberedProfile, saveProfile,
} from "./profile.js";
import { render } from "./render.js";
import { rkCaZip } from "./risks.js";
import { writeHash } from "./route.js";
import { SC, loadScenarios, scData, scRegPicked } from "./scenarios.js";
import { craftRows, exportCraft, isPicked, needsSystems, noCategory, rkChosen, withSystems } from "./soa.js";
import { drawSystems, guessBaseline, isIn, systemProfile } from "./system.js";
import { drawTopics } from "./topics.js";
import { alertBox } from "./ui.js";

// The path's profile and framework: until the reader picks a framework, it follows the recommendation for the profile
export function followFw() {
  if (!CR.fwChosen && S.sectors.length) { S.fw = recFw()[0]; writeHash(); }
  W.sectors = S.sectors.slice();
  if (ORG_FWS.includes(S.fw)) W.fw = S.fw;
}
export const guideOf = (step) => `content/craft/${step}.${S.lang}.md`;
export async function renderCraft() {
  followFw();
  const n = S.step, step = CRAFT_STEPS[n - 1], text = guideOf(step);
  store.set(LAST_STEP_KEY, step);
  // the step's text first: drawn after the step, it would push down what the reader has begun to read
  if (mdCache[text] === undefined) {
    await loadMd(text);
    if (S.view !== "craft" || S.step !== n || text !== guideOf(step)) return;
  }
  app.innerHTML = frameHtml(n, step);
  setTitle(t("ps_" + step));
  bindReset("craft#step=who");
  const box = document.getElementById("craft-answer");
  if (step !== "who" && !S.sectors.length) box.innerHTML = noProfile();
  else ({ who: stepWho, isms: drawTopics, systems: drawSystems, take: stepTake })[step](box);
  if (!(await pageGuide(text, () => S.view === "craft" && S.step === n))) return;
  focusHeading(document.getElementById("craft-guide"));
  scrollToAnchor();
}
// The steps as a bar on top (the ISMS may be skipped, the systems may be optional), the step's heading and first paragraph, «Why this» folded, the step itself, back and forward
function frameHtml(n, step) {
  const mark = { isms: CR.noIsms ? t("csSkipped") : "", systems: S.sectors.length && !withSystems() ? t("csOptional") : "" };
  const at = (d) => { let i = n - 1 + d; while (mark[CRAFT_STEPS[i]]) i += d; return CRAFT_STEPS[i]; }; // the step before, past a skipped one
  const bar = `<ol class="cs-bar">${CRAFT_STEPS.map((k, i) => `<li class="${i === n - 1 ? "on" : i < n - 1 && !mark[k] ? "done" : ""}"><a href="${craftHref(k)}"${i === n - 1 ? ' aria-current="step"' : ""}><span class="cs-seg" aria-hidden="true"></span>
        <span class="cs-lab"><span class="cs-n">${i + 1}</span> ${esc(t("ps_" + k))}${mark[k] ? ` <span class="cs-mark">${esc(mark[k])}</span>` : ""}</span></a></li>`).join("")}</ol>`;
  return `<article class="craft"><div class="craft-main">
        <nav class="craft-steps" aria-label="${esc(t("psLabel"))}">
          <div class="cs-head"><span class="cs-of">${esc(fmt(t("navStepOf"), n, CRAFT_STEPS.length))}<span class="cs-name"> · ${esc(t("ps_" + step))}</span></span>
            <button type="button" class="link-btn craft-reset" id="craft-reset">${esc(t("craftReset"))}</button></div>
          ${bar}</nav>
        <div class="prose craft-guide" id="craft-guide"><h1>${esc(t("ps_" + step))}</h1></div>
        ${whyHtml()}
        <section class="craft-answer" id="craft-answer"></section>
        <nav class="pager craft-pager" aria-label="${esc(t("psLabel"))} ${esc(t("craftPagerEnd"))}">
          ${n > 1 ? `<a class="pager-prev" href="${craftHref(at(-1))}"><span>${esc(t("chPrev"))}</span>${esc(t("ps_" + at(-1)))}</a>` : "<span></span>"}
          ${step === "take" ? `<a class="pager-next" href="${subHref()}"><span>${esc(t("craftAfter"))}</span>${esc(t("craftSubscribe"))}</a>` : ""}</nav>
        ${["isms", "systems"].includes(step) ? "" : `<p class="craft-note">${esc(t("craftNote"))}</p>`}
      </div></article>`;
}
let whyOpen = false;
export const whyHtml = () => `<details class="craft-why" id="craft-why" hidden${whyOpen ? " open" : ""}><summary>${esc(t("craftWhy"))}</summary><div class="prose" id="craft-why-body"></div></details>`;
// The page's text (content/): the heading and the first paragraph on top, the rest behind «Why this», which stays open once
// the reader opens it. Returns false if the reader has moved on meanwhile.
export async function pageGuide(path, still) {
  // a text already here goes in at once: a page drawn again must have its full height before the scroll is put back
  const md = mdCache[path] === undefined ? await loadMd(path) : mdCache[path];
  const g = document.getElementById("craft-guide");
  if (!g || !still()) return false;
  const tmp = document.createElement("div");
  renderMarkdown(tmp, md);
  const h1 = tmp.querySelector("h1");
  const lead = h1 && h1.nextElementSibling && h1.nextElementSibling.tagName === "P" ? h1.nextElementSibling : null;
  g.innerHTML = "";
  if (h1) g.appendChild(h1);
  if (lead) g.appendChild(lead);
  const body = document.getElementById("craft-why-body"), why = document.getElementById("craft-why");
  while (tmp.firstChild) body.appendChild(tmp.firstChild);
  why.hidden = !body.textContent.trim();
  why.addEventListener("toggle", () => { whyOpen = why.open; });
  return true;
}
// a fold with a text of its own (content/craft/<name>), loaded when it is opened
export const textFold = (name, label) => `<details class="craft-why text-fold" data-md="${esc(name)}"><summary>${esc(label)}</summary><div class="prose"></div></details>`;
export function bindTextFolds(root) {
  root.querySelectorAll("details[data-md]").forEach((d) => d.addEventListener("toggle", async () => {
    const box = d.querySelector(".prose");
    if (!d.open || box.innerHTML) return;
    box.innerHTML = `<p class="muted">${esc(t("loading"))}</p>`;
    const md = await loadMd(`content/craft/${d.dataset.md}.${S.lang}.md`);
    renderMarkdown(box, md);
    const h1 = box.querySelector("h1");
    if (h1) h1.remove(); // the fold's own label is the heading
  }));
}
// «Start again» asks once more before it forgets the answers
function bindReset(to) {
  const reset = document.getElementById("craft-reset");
  let armed = null;
  reset.onclick = () => {
    if (armed) { clearTimeout(armed); craftReset(to); return; }
    reset.textContent = t("craftResetConfirm");
    armed = setTimeout(() => { armed = null; reset.textContent = t("craftReset"); }, 4000);
  };
}
// No answers yet: the way to the questions, or the kind of organisation in one click. An industry's narrower codes are
// offered too: acts addressed only to them apply only when they are picked
function noProfile() {
  const subIndustry = (x) => x.group === "industry" && D.parents[x.id].length && D.parents[x.id].every((p) => D.sectorById[p] && D.sectorById[p].group === "industry");
  const items = D.sectors.filter((x) => x.selectable === "yes" && !["eu", "size", "supply"].includes(x.group) && (!D.parents[x.id].length || subIndustry(x)));
  return `<div class="craft-card side-pick"><p>${esc(t("craftPickText"))}</p>
      <p><a class="btn btn-primary" href="craft#step=who">${esc(t("craftStart"))}</a></p>
      <p class="hint">${esc(t("sidePickOr"))}</p>
      <div class="pills">${items.map((x) => `<a class="pill" href="craft#step=${CRAFT_STEPS[S.step - 1]}&s=${encodeURIComponent(x.id)}">${esc(L(x, "label"))}</a>`).join("")}</div></div>`;
}
// the way past the questions
const quizSkip = () => `<p class="q-skip-top">${esc(t("qSkipLead"))} <a href="craft#step=isms&s=general">${esc(t("qSkipAll"))}</a><span aria-hidden="true"> · </span><a href="sources#scope=core&s=">${esc(t("qSkipBrowse"))}</a></p>`;

// ------------------------------------------------------------------ 1. who you are
function stepWho(box) {
  quizFromSectors();
  const opt = (q, [id]) => {
    const multi = QUIZ[q].multi;
    const on = multi ? QA[q].includes(id) : QA[q] === id;
    return `<label class="q-opt"><input type="${multi ? "checkbox" : "radio"}" name="${q}" value="${esc(id)}" ${on ? "checked" : ""}><span>${esc(quizLabel(q, id))}</span></label>`;
  };
  // answers that share a heading fold under it; a fold with a tick in it is open, and says how many
  const options = (q) => {
    const groups = [...new Set(QUIZ[q].opts.map(([id]) => quizGroup(q, id)))];
    const list = (os) => `<div class="q-opts${groups.length > 1 || os.length > 6 ? " q-opts-wide" : os.every(([id]) => quizLabel(q, id).length < 22) ? " q-opts-row" : ""}">${os.map((o) => opt(q, o)).join("")}</div>`;
    return groups.map((g) => {
      const os = QUIZ[q].opts.filter(([id]) => quizGroup(q, id) === g), n = os.filter(([id]) => [].concat(QA[q]).includes(id)).length;
      return g ? `<details class="q-group"${n ? " open" : ""}><summary><span>${esc(g)}</span> <span class="q-group-n" aria-live="polite">${n || ""}</span></summary>${list(os)}</details>` : list(os);
    }).join("");
  };
  // the explanation of each question folds behind «?»: the options come first, the help is one click away
  const help = (q) => (t(q + "Hint") !== q + "Hint" ? `<details class="q-help"><summary><span aria-hidden="true">?</span><span class="sr-only">${esc(t("qHelp"))}</span><span class="q-help-label">${esc(t("qHelp"))}</span></summary><p class="hint">${esc(t(q + "Hint"))}</p></details>` : "");
  const followUp = (q) => `<fieldset class="q-sub" data-q="${esc(q)}"${quizShown(q) ? "" : " hidden"}><legend>${esc(t(q))}</legend>${help(q)}${options(q)}</fieldset>`;
  const question = (q, i) => `<fieldset class="q" id="q-${i}" data-q="${esc(q)}"><legend><span class="q-num">${i}</span>${esc(t(q))}</legend>
      ${help(q)}
      ${options(q)}${quizQs().filter((x) => QUIZ[x].showIf.length && QUIZ[x].showIf[0][0] === q).map(followUp).join("")}</fieldset>`;
  box.innerHTML = `${quizSkip()}<form id="quiz" class="quiz">${quizQs().filter((q) => !QUIZ[q].showIf.length).map((q, i) => question(q, i + 1)).join("")}
      <p class="craft-notice" id="q-sys" aria-live="polite" hidden></p>
      <div class="q-actions"><button type="submit" class="btn btn-primary btn-lg" id="q-go">${esc(t("craftToIsms"))}</button>
        <button type="submit" class="btn btn-lg" id="q-sys-go" value="systems">${esc(t("craftToSystems"))}</button></div></form>`;
  const form = box.querySelector("#quiz");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    S.sectors = quizSectors();
    if (!S.sectors.length) S.sectors = ["general"];
    if (!CR.fwChosen) S.fw = recFw()[0];
    CR.noIsms = !!e.submitter && e.submitter.value === "systems";
    go(craftHref(CR.noIsms ? "systems" : "isms"));
  });
  form.addEventListener("change", (e) => {
    const q = e.target.name;
    if (!QUIZ[q]) return;
    QA.touched = true;
    if (QUIZ[q].multi) {
      const ex = QUIZ_EXCLUSIVE[q];
      if (e.target.checked && e.target.value === ex) form.querySelectorAll(`input[name="${q}"]`).forEach((x) => { if (x.value !== ex) x.checked = false; });
      else if (e.target.checked && ex) { const x = form.querySelector(`input[name="${q}"][value="${ex}"]`); if (x) x.checked = false; }
      QA[q] = [...form.querySelectorAll(`input[name="${q}"]:checked`)].map((x) => x.value);
    } else QA[q] = e.target.value;
    form.querySelectorAll("fieldset.q-sub").forEach((x) => { x.hidden = !quizShown(x.dataset.q); });
    const fold = e.target.closest("details.q-group"); // «other» clears ticks in every fold
    if (fold) form.querySelectorAll("details.q-group").forEach((d) => { d.querySelector(".q-group-n").textContent = d.querySelectorAll("input:checked").length || ""; });
    else form.querySelectorAll(`fieldset[data-q="${q}"] .q-group-n`).forEach((x) => { x.textContent = ""; });
    presetQ2();
    sysLine();
  });
  // the answers call for a security profile of the systems: say so before the reader goes on
  const sysLine = () => {
    const [is, need, id] = withS({ sectors: quizSectors() }, () => [S.sectors.length, needsSystems(), guessBaseline()]);
    const p = need && D.profiles.find((x) => x.id === id), el = form.querySelector("#q-sys");
    el.textContent = is && p ? fmt(t("qNeedsSys"), L(p, "label")) : "";
    el.hidden = !el.textContent;
  };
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
    if (!note) { form.querySelector('fieldset[data-q="q2"]').insertAdjacentHTML("beforeend", '<p class="hint" id="q2-preset" aria-live="polite"></p>'); note = form.querySelector("#q2-preset"); }
    note.textContent = names.length ? fmt(t("q2Preset"), names.join("; ")) : "";
    note.hidden = !names.length;
  };
  if (QA.touched || S.sectors.length) { presetQ2(); sysLine(); }
  // arriving from a link to one question
  const q = /^q-\d$/.test(S.anchor) && document.getElementById(S.anchor);
  if (q && NAV.focus) { NAV.focus = false; const first = q.querySelector("input"); if (first) first.focus({ preventScroll: true }); }
}

// ------------------------------------------------------------------ the profile: shown on the step of topics
const profGroupsHtml = () => D.groups.map((g) => {
  const items = S.sectors.map((id) => D.sectorById[id]).filter((x) => x && x.group === g.id);
  if (!items.length) return "";
  return `<div class="prof-group"><p class="prof-group-label">${esc(L(g, "label"))}</p><ul>${items.map((x) => `<li><b>${esc(L(x, "label"))}</b>${L(x, "description") ? `<span>${esc(L(x, "description"))}</span>` : ""}</li>`).join("")}</ul></div>`;
}).join("");
let profileOpen = false, catOpen = false;
export function drawProfile(box) {
  const exp = expandedSectors() || new Set(), CI = D.country.critical;
  // CI operator and CII owner brought only by a category code from question 3 (the categories have both as parents):
  // the generic «untick the code» advice would drop the category too, so they are explained by their own notice
  const byCat = S.sectors.some((id) => CI.categories.includes(id)) ? [CI.operator, CI.owner].filter((id) => exp.has(id) && !S.sectors.includes(id)) : [];
  // codes the profile holds without the reader ticking them: broader groups of the ticked ones, and presumptions
  const implied = [...exp].filter((id) => id !== "general" && !S.sectors.includes(id) && D.sectorById[id] && D.sectorById[id].selectable === "yes" && !byCat.includes(id));
  // the owner of critical information infrastructure is a status of its own; a category brings it, «don't know» does not
  const notice = (html) => `<p class="craft-notice">${html}</p>`;
  // one sentence, the rest behind it: on a phone the whole text would stand between the reader and the topics
  const folded = (lead, more) => `<div class="craft-notice"><p>${esc(lead)}</p><details id="cat-more"${catOpen ? " open" : ""}><summary>${esc(t("craftCatMore"))}</summary><p>${esc(more)}</p></details></div>`;
  const kiiNote = exp.has(CI.operator) && !exp.has(CI.owner)
    ? notice(`${esc(t("craftKiiMissing"))} <button type="button" class="link-btn" data-add="${esc(CI.owner)}">${esc(t("craftKiiAdd"))}</button>`)
    : byCat.length === 2 ? folded(t("craftCatBoth"), fmt(t("craftCatBothText"), secLabel(CI.operator), secLabel(CI.owner), t("appliesOnly")))
    : byCat.includes(CI.owner) ? folded(t("craftKiiByCategory"), t("craftKiiByCategoryText")) : "";
  const parentNote = parentNoteHtml(); // its swap buttons are bound by bindPanel below
  const offers = D.country.offers.filter((o) => exp.has(o.is) && !o.not.some((id) => exp.has(id)) && D.sectorById[o.add])
    .map((o) => notice(`${esc(t(o.text))} <button type="button" class="link-btn" data-add="${esc(o.add)}">${esc(fmt(t("craftAddCode"), secLabel(o.add)))}</button>`)).join("");
  const acts = withS(MANDATORY, () => listedActs("core")).length;
  const names = S.sectors.filter((id) => D.sectorById[id]).map(secLabel).join(" · ");
  box.innerHTML = `<div class="profile-top"><p>${esc(t("profileIs"))}: <b>${esc(names || t("orgTypeGeneral"))}</b>. ${esc(fmt(t("profileActs"), acts))}</p>
        <label class="remember"><input type="checkbox" id="remember"${rememberedProfile() ? " checked" : ""}> ${esc(t("craftRemember"))}</label></div>
      ${kiiNote}${noCategory() ? notice(esc(t("craftNoCategory"))) : ""}${parentNote}${offers}
      <details class="craft-adjust" id="profile-adjust"${profileOpen ? " open" : ""}><summary>${esc(t("craftAdjust"))}</summary>
        <div class="prof-groups">${profGroupsHtml() || `<p>${esc(t("orgTypeGeneral"))}</p>`}</div>
        ${implied.length ? `<p class="hint">${esc(fmt(t("craftImplied"), implied.map(secLabel).join(", ")))}</p>` : ""}
        ${sectorChips(false)}${textFold("profile", t("craftWhy"))}</details>`;
  const redraw = () => { QA.touched = false; render(); };
  bindPanel(box, redraw);
  bindTextFolds(box);
  box.querySelectorAll("[data-add]").forEach((b) => { b.onclick = () => { S.sectors = [...S.sectors, b.dataset.add]; redraw(); }; });
  const cat = box.querySelector("#cat-more");
  if (cat) cat.addEventListener("toggle", () => { catOpen = cat.open; });
  const det = box.querySelector("#profile-adjust");
  det.addEventListener("toggle", () => { profileOpen = det.open; });
  const rem = box.querySelector("#remember");
  rem.onchange = () => { if (rem.checked) saveProfile(); else store.set(PROFILE_KEY, ""); };
  if (rem.checked) saveProfile(); // the profile changed: keep the remembered one current
}

// ------------------------------------------------------------------ 4. take it away
function stepTake(box) {
  const isms = !CR.noIsms, rows = isms ? craftRows() : [], sys = withSystems() && systemProfile();
  const redraw = () => { if (S.view === "craft" && CRAFT_STEPS[S.step - 1] === "take") stepTake(box); };
  if (!scData) loadScenarios().then(redraw).catch(() => {}); // the chosen scenarios go into the file
  else scRegPicked();
  const risks = isms && rkChosen();
  const line = (label, value, href, go) => `<li><span class="tk-l">${esc(label)}</span><b>${esc(value)}</b>${href ? `<a href="${href}">${esc(go)}</a>` : ""}</li>`;
  const inProfile = sys ? sys.rows.filter(isIn).length : 0, own = sys ? sys.rows.filter((c) => c._carried).length : 0;
  const sysText = !sys ? "" : sys.base ? fmt(t(own ? "tkSysPickedOwn" : "tkSysPicked"), L(sys.base, "label"), inProfile, sys.rows.length - inProfile, own) : fmt(t(own ? "tkSysOwn" : "tkSysNone"), sys.rows.length - inProfile, own);
  const docs = (D.ckDocs || []).slice().sort((a, b) => +a.sort - +b.sort);
  box.innerHTML = `<div class="craft-card"><ul class="tk-list">
        ${line(t("profileIs"), S.sectors.filter((id) => D.sectorById[id]).map(secLabel).join(" · "), craftHref("who"), t("tkChange"))}
        ${isms ? "" : line(t("tkIsms"), t("csSkipped"), craftHref("isms"), t("tkIsmsAdd"))}
        ${isms ? line(t("framework"), fwLabel(fwRow(S.fw)), craftHref("isms"), t("tkChange")) : ""}
        ${isms ? line(t("tkControls"), fmt(t("tkPicked"), rows.filter(isPicked).length, rows.length, rows.filter((r) => r.kind === "required").length), craftHref("isms"), t("tkOpen")) : ""}
        ${isms && SCEN ? line(t("tkRisks"), risks ? String(SC.reg.ids.length) : t("tkNone"), `risks#step=scenarios&s=${sParam()}`, t(risks ? "tkOpen" : "tpThreatsPick")) : ""}
        ${sys ? line(t("tkSystems"), sysText, craftHref("systems"), t("tkOpen")) : ""}</ul></div>
      <div class="craft-card"><h2 class="craft-sub">${esc(t("tkFile"))}</h2><p>${esc(t(!isms ? "tkFileSys" : risks ? "tkFileBoth" : S.fw === "csf-2.0" ? "tkFileCsf" : "tkFileIso"))}${isms && sys ? ` ${esc(t("tkFileSysToo"))}` : ""}</p>
        <p class="tk-buttons"><button type="button" class="btn btn-primary btn-lg" id="soa-xlsx">${esc(t("tkExcel"))}</button>
          <button type="button" class="btn btn-lg" id="soa-csv" title="${esc(t(isms ? "csvPartial" : "csvSys"))}">CSV</button></p></div>
      ${isms ? `<div class="craft-card"><h2 class="craft-sub">CISO Assistant</h2><p>${esc(t(risks ? "caHintRisks" : "caHint"))}</p>
        <p class="tk-buttons">${risks ? `<button type="button" class="btn" id="soa-ca">${esc(t("caBtn"))}</button>` : `<a class="btn" href="data/ciso-assistant-libraries.zip" download id="soa-ca-link">${esc(t("caBtn"))}</a>`}</p></div>` : ""}
      ${isms && docs.length ? `<div class="craft-card"><h2 class="craft-sub">${esc(t("tkDocs"))}</h2><p>${esc(t("tkDocsHint"))}</p><ul class="tp-docs">${docs.map((d) => `<li><a href="checklist#doc=${esc(d.id)}&s=${sParam()}">${esc(L(d, "name"))}</a></li>`).join("")}</ul></div>` : ""}
      <div class="craft-card soa-after" id="soa-after" role="status" hidden><p>${esc(t("soaAfterText"))} ${esc(t("soaAfterReview"))} <a href="review#step=pick">${esc(t("soaAfterReviewGo"))}</a></p><a class="btn btn-primary" href="${subHref()}">${esc(t("navSubscribe"))}</a></div>`;
  const done = () => { box.querySelector("#soa-after").hidden = false; };
  // «downloaded» only once there is a file; otherwise what went wrong, beside the button
  const run = (btn, make) => { btn.onclick = async () => {
    const line = btn.closest(".tk-buttons");
    alertBox(line);
    box.querySelector("#soa-after").hidden = true;
    try { await make(); done(); } catch (e) { alertBox(line, fmt(t("rkZipErr"), e.message || t("errNetwork"))); }
  }; };
  run(box.querySelector("#soa-xlsx"), () => exportCraft("xlsx"));
  run(box.querySelector("#soa-csv"), () => exportCraft("csv"));
  const ca = box.querySelector("#soa-ca"), link = box.querySelector("#soa-ca-link");
  if (ca) run(ca, () => rkCaZip(ca));
  if (link) link.addEventListener("click", done);
}
