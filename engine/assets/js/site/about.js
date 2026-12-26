// About, contribute, data quality and the mapping roadmap.
import { bindMap, mapHtml } from "./bodies.js";
import { CFG, D, FILES, HELP_IC, I18N, L, S, esc, fmt, loadCsv, meterHtml, svgIcon, t } from "./core.js";
import { methodAnchor } from "./guide.js";
import { homeReview } from "./home.js";
import { actFeedUrl, actHref, ghProfile, staticActUrl } from "./links.js";
import { milestoneStats, sourceRef, sourceTitle } from "./model.js";
import { buildToc, docLayout, loadMd, mdInto, scrollToAnchor } from "./pages.js";
import { shortTitle } from "./register.js";
import { actReview } from "./reviews.js";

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
// engine/scripts/review_priority.py; the formula is on the methodology page), with how much of each a person has checked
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
export async function renderContribute() {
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
export async function renderAbout() {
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
// «Стан даних»: engine/scripts/quality.py's figures for this release, with the previous release beside them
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
export function fillMethod(el) {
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
