// The review page: pick mappings, judge them, send the result; and the page of one mapping.
import {
  CFG, D, L, NONE_CTL, S, app, esc, fmt, focusHeading, isFallback, linkKey, meterHtml, setTitle, t, uniq,
} from "./core.js";
import { csvCell, download, downloadWorkbook, loadXlsx } from "./files.js";
import { actHref, discussLinks, ghProfile, mappingHref, permaLine, reportLink, textHref } from "./links.js";
import {
  E, addrLine, controlName, fwLabel, fwRow, glyph, idsOfList, industries, mKey, milestoneStats, policyLinks,
  policyText, rawRef, relWords, reviewLabel, sourceRef, statusLabel, verDate,
} from "./model.js";
import {
  LOGIN_RE, REVIEW_HEAD, RV, isChecked, isReviewed, reviewInfo, saveRV, statusBadge, verdictsOn,
} from "./reviews.js";
import { corpusTexts, paraPanel } from "./texts.js";

const markedKeys = () => RV.keys.filter((k) => RV.v[k] && RV.v[k].v);
const missingKeys = () => RV.keys.filter((k) => RV.v[k] && ((RV.v[k].mc || "").trim() || (RV.v[k].m || "").trim()));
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
function sampleBatch(n) {
  if (RV.ind) return industryLinks(RV.ind).map((k) => [Math.random(), k]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
  const mine = myVerdicts();
  return D.sample.map((k, i) => ({ k, i, seen: verdictsOn(k).length }))
    .filter((x) => D.mapByKey[x.k] && !mine[x.k] && x.seen < 2)
    .sort((a, b) => a.seen - b.seen || a.i - b.i)
    .slice(0, n).map((x) => x.k);
}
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
export function renderReview() {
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
  const url = repo ? `${repo}/new/${branch}/${CFG.folder}/reviews?filename=${encodeURIComponent(reviewFileName())}&value=${encodeURIComponent(csv)}` : "";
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
          ${tooLong && !problems.length ? `<p class="notice">${esc(t("rvTooLong"))} <a href="${esc(repo)}/upload/${esc(branch)}/${esc(CFG.folder)}/reviews" target="_blank" rel="noopener">${esc(t("rvUpload"))}</a></p>` : `<p class="hint">${esc(t("rvPrNote"))}</p>`}
        </section>
        <section class="rv-box rv-file">
          <h2>${esc(t("rvPreview"))}</h2>
          <p class="hint"><code>${esc(CFG.folder)}/reviews/${esc(reviewFileName())}</code></p>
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
export function renderMapping() {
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
