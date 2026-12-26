// The start page and its chart of acts.
import { CFG, D, L, S, app, esc, fmt, meterHtml, t } from "./core.js";
import {
  controlName, fwLabel, fwRow, glyph, hasReqs, isDraft, isMapped, reqPart, reqStats, reviewLabel, sourceRef,
} from "./model.js";
import { mdInto, scrollToAnchor } from "./pages.js";
import { isChecked, isReviewed } from "./reviews.js";

// ------------------------------------------------------------------ home
export async function renderHome() {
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
export const quizSkip = () => `<p class="q-skip-top">${esc(t("qSkipLead"))} <a href="#/craft?step=2&s=general">${esc(t("qSkipAll"))}</a><span aria-hidden="true"> · </span><a href="#/sources?scope=core&s=">${esc(t("qSkipBrowse"))}</a></p>`;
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
const AC_PARTS = ["done", "todo", "closed", "none"];
const actPart = (x) => (!hasReqs(x) ? "none" : reqPart(x));
function actsChartStats() {
  const count = (xs) => {
    const n = { done: 0, todo: 0, closed: 0, none: 0, mapped: 0, processed: 0, all: xs.length };
    xs.forEach((x) => { const p = actPart(x); n[p]++; if (p === "done") n[isMapped(x) ? "mapped" : "processed"]++; });
    return n;
  };
  const core = D.sources.filter((x) => x.scope === "core");
  const named = new Set(D.country.act_groups.flatMap(([, ts]) => ts || []));
  const groups = D.country.act_groups.map(([id, ts]) => ({ id, n: count(core.filter((x) => (ts ? ts.includes(x.type) : !named.has(x.type)))) }))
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
export function actsChartHtml(compact) {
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
export function homeReview() {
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
export function heroExample() {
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
