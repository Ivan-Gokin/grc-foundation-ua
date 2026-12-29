// The register of acts.
import { sysBand } from "./bodies.js";
import { D, IN_EFFECT, L, S, app, esc, fmt, isFallback, t } from "./core.js";
import { downloadCsv, downloadXlsx } from "./files.js";
import { bindPanel, sectorChips, toggle, workspace } from "./filters.js";
import { methodAnchor } from "./guide.js";
import { actsChartHtml, countersHtml } from "./home.js";
import { actFeedUrl, discussLinks, staticActUrl } from "./links.js";
import { bindMore, moreHtml, winReveal, winSig, winTake } from "./lists.js";
import {
  E, EU_WAY_ALL, applLabel, carriedInto, decisionText, euPlan, euWaysOf, expandedSectors, hasReqs, idsOf, roleLabel, shortRef, sourceApplies, sourceRef,
  planWhen, sourceTitle, sourceVisible, statusLabel, typeLabel, whyAct,
} from "./model.js";
import { render } from "./render.js";
import { actReview, actReviewLine } from "./reviews.js";
import { writeHash } from "./route.js";
import { corpusLine } from "./texts.js";
import { flashTo } from "./ui.js";

// ------------------------------------------------------------------ sources
export function renderSources() {
  const act = S.act && (D.sourceByEli[S.act] || D.sourceById[S.act]);
  S.act = "";
  if (act) Object.assign(S, { scope: act.scope, mode: "list", repealed: true, context: true, pending: true, records: true, rec: true, type: "", way: "", sectors: [], q: act.eli });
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
    if (S.scope === "reference" && S.way && !euWaysOf(s).includes(S.way)) return false;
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

// The country's approximation of an EU act: the status, then the assessment behind it and its date
function approxLine(a) {
  if (!a) return "";
  const st = a.status ? `${esc(t("approxBadge")[a.status] || a.status)}. ` : "";
  return `<p><b>${esc(t("approx"))}:</b> ${st}${esc(L(a, "assessment"))}</p>${a.plan_uk ? `<p><b>${esc(t("euPlan"))}:</b> ${esc(L(a, "plan"))}</p>` : ""}`;
}
function sourceBadges(s) {
  return [
    `<span class="badge st-${esc(s.status)}">${esc(statusLabel(s.status))}</span>`,
    s.binding === "recommended" ? `<span class="badge">${esc(t("bRecommended"))}</span>` : "",
    s.role !== "requirements" ? `<span class="badge">${esc(roleLabel(s.role))}</span>` : "",
    s.text_access === "restricted" ? `<span class="badge">${esc(t("restricted"))}</span>` : "",
    s.domain === "records" ? `<span class="badge">${esc(t("domainRecords"))}</span>` : "",
    s.scope === "reference" && E.euDirect(s, expandedSectors()) ? `<span class="badge badge-eu-direct">${esc(t("badgeEuDirect"))}: ${esc(E.euWays(s, expandedSectors()).map((w) => t("euWay")[w]).join(", "))}</span>` : "",
    (D.approxById[s.id] || {}).status ? `<span class="badge badge-approx">${esc(t("approxBadge")[D.approxById[s.id].status] || D.approxById[s.id].status)}</span>` : "",
  ].join("");
}
// The ways an EU act reaches the country's organisations: a filter over the EU tab, each way with what it means
function waysHtml() {
  const all = D.sources.filter((x) => x.scope === "reference" && IN_EFFECT(x.status));
  const item = (w) => `<li><a href="#" class="pill" data-way="${w}"${S.way === w ? ' aria-current="true"' : ""}>${esc(t("euWay")[w])} <span class="muted">${all.filter((x) => euWaysOf(x).includes(w)).length}</span></a> <span class="way-text">${esc(t("euWayText")[w])}</span></li>`;
  return `<div class="ways"><p>${esc(t("euWaysLead"))}</p><ul>${EU_WAY_ALL.map(item).join("")}</ul>${S.way ? `<p><a href="#" data-way="">${esc(t("euWaysAll"))}</a></p>` : ""}</div>`;
}
// which ways an EU act has, and the country's own acts that carry its requirements over
function wayLine(s) {
  if (s.scope !== "reference") return "";
  const ways = E.euWays(s, null), into = carriedInto(s.id), plan = euPlan(s);
  if (!ways.length && !into.length && !plan) return "";
  const links = into.map((r) => `<a href="#src-${esc(r.source_id)}" data-jump="${esc(r.source_id)}">${esc(shortRef(D.sourceById[r.source_id]))}</a> <span class="muted">(${esc(t("rel_" + r.relation))})</span>${esc(pendingMark(r.source_id))}`).join(", ");
  return `<p class="way-line">${ways.map((w) => `<span class="tag tag-way" title="${esc(t("euWayText")[w])}">${esc(t("euWay")[w])}</span>`).join("")}${into.length ? `<span class="tag tag-way" title="${esc(t("euWayText").carried)}">${esc(t("euWay").carried)}</span> ${links}` : ""}${plan ? ` <span class="tag tag-way" title="${esc(L(plan, "plan"))}">${esc(t("euWay").planned)}${plan.plan_by ? `: ${esc(planWhen(plan))}` : ""}</span>` : ""}</p>`;
}
function sourceTabs() {
  // the count beside a tab is every act of the tab in the register; the tooltip says so, with how many set requirements in force
  const tab = (k, label, n) => `<a href="#" data-scope="${k}" class="tab"${S.scope === k ? ' aria-current="page"' : ""} title="${esc(fmt(t("tabCountHint"), n, D.sources.filter((x) => x.scope === k && hasReqs(x)).length))}">${esc(label)} <span class="muted">${n}</span></a>`;
  const count = (sc) => D.sources.filter((x) => x.scope === sc).length;
  return `<div class="tabs"><nav class="tabset" aria-label="${esc(t("navSources"))}">${tab("core", t("tabCore"), count("core"))}${tab("reference", t("tabReference"), count("reference"))}</nav></div>`;
}

// One page: the register chart, the tabs, the key chains folded into one line (a link to #chain-<id> or #key-chains
// opens them), then every act as a list. The downloads are the list only: acts with their status, description and tags.
export function drawSources(main) {
  const rows = sourceRows();
  const total = D.sources.filter((x) => x.scope === S.scope).length;
  const chains = S.scope === "core" ? keyChainsHtml() : "";
  // the list in batches; an address with #src-<id> widens it to that act
  const sig = winSig(S.scope, S.sectors, S.q.trim(), S.type, S.rec, S.repealed, S.context, S.pending, S.records, S.way);
  const n = winTake("sources", sig, rows.length, /^src-/.test(S.anchor || "") ? rows.findIndex((s) => `src-${s.id}` === S.anchor) : -1);
  const head = `
      <div class="results-head">
        <h1>${esc(t(S.scope === "core" ? "navSources" : "tabReference"))}</h1>
        ${countersHtml()}
        ${sourceTabs()}
        ${S.scope === "reference" ? `<p class="notice">${esc(t("refNote"))}</p>${waysHtml()}` : ""}
      </div>`;
  const list = `<section class="acts-list" id="acts-list" aria-labelledby="acts-list-h">
        <h2 class="sr-only" id="acts-list-h">${esc(t("actsAll"))}</h2>
        <p class="summary">${esc(fmt(t(rows.length < total && !S.q.trim() ? "srcSummaryHidden" : "srcSummary"), rows.length, total))}</p>
        ${D.unverifiedAppl ? `<p class="data-status">${esc(t("srcUnverified"))}</p>` : ""}
        <div class="exports"><button type="button" class="btn btn-primary" id="s-csv">${esc(t("srcDownload"))}</button><button type="button" class="btn" id="s-xlsx">${esc(t("srcDownloadX"))}</button></div>
        ${sourcesTable(rows.slice(0, n))}${moreHtml("sources", n, rows.length)}</section>`;
  main.innerHTML = head + chartFold() + chains + list;
  const cf = main.querySelector("#acts-chart");
  if (cf) cf.addEventListener("toggle", () => { CH.chart = cf.open; });
  bindMore(main, "sources", () => drawSources(main), "table.sources tbody tr");
  main.querySelectorAll("[data-chains-all]").forEach((b) => b.addEventListener("click", () => { CH.all = true; drawSources(main); }));
  const fold = main.querySelector("#key-chains");
  if (fold) fold.addEventListener("toggle", () => { CH.open = fold.open; });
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
      Object.assign(S, { scope: x ? x.scope : S.scope, repealed: true, context: true, pending: true, records: true, type: "", way: "", q: x ? x.eli : id });
      render();
    }
  }));
}
function bindSourceTabs(main) {
  main.querySelectorAll("a[data-scope]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); S.scope = a.dataset.scope; S.type = ""; S.way = ""; render(); }));
  main.querySelectorAll("a[data-way]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); S.way = S.way === a.dataset.way ? "" : a.dataset.way; render(); }));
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
          <p class="small src-review"><a href="review#lang=${S.lang}&step=pick&act=${encodeURIComponent(s.id)}">${esc(t("mpReviewIt"))}</a>${discussLinks(s, "<br>")}</p>` : ""}</td>
        <td data-label="${esc(t("srcColDesc"))}"><p${isFallback(s, "description") ? ' lang="uk"' : ""}>${esc(L(s, "description"))}</p>
          ${wayLine(s)}${sectors ? `<p class="tags">${sectors}</p>` : ""}
          ${more ? `<details class="more"><summary>${esc(t("provMore"))}</summary>${more}</details>` : ""}</td>
        <td data-label="${esc(t("srcColChain"))}">${relLinks(s)}</td></tr>`;
  }).join("");
  return `<div class="table-wrap sources-wrap"><table class="sources">
        <thead><tr><th scope="col">${esc(t("srcColRef"))}</th><th scope="col">${esc(t("srcColStatus"))}</th><th scope="col">${esc(t("srcColDesc"))}</th><th scope="col">${esc(t("srcColChain"))}</th></tr></thead>
        <tbody>${body}</tbody></table></div>`;
}

// Chains: hierarchy from eli:based_on and the implementation properties; amendments, repeals and the rest shown alongside.
// Where the requirements of an act live: mapped provisions, a baseline profile, or a framework act
export function chainWeight(x) {
  // «рекомендація» rows never lock a control (REV-D1), so they are counted apart from the requirements
  const ids = D.mappedProvs[x.id] ? [...D.mappedProvs[x.id]] : [];
  const r = ids.filter((id) => (D.provById[id] || {}).provision_type === "recommendation").length, n = ids.length - r;
  if (ids.length) return `<span class="badge weight-req" title="${esc(t("weightReqHint"))}">${esc(fmt(t("weightReq"), n) + (r ? fmt(t("weightRecs"), r) : ""))}</span>`;
  if (D.profileSources.has(x.id)) return `<span class="badge weight-req">${esc(t("weightProfile"))}</span>`;
  if (x.role === "context") return `<span class="badge">${esc(t("weightFrame"))}</span>`;
  return "";
}
// Key chains: a narrated path through the register, step by step (chains.csv + chain_steps.csv). A chain concerns the reader
// when an act of it does, or when it starts from an EU act the country is to implement for the reader's sector
// The first sentence of a text, and the rest (split after a full stop followed by a capital letter)
function splitLead(text) {
  const m = (text || "").match(/^(.+?[.!?])\s+(?=[A-ZА-ЯІЇЄҐ«])/u);
  return m ? [m[1], text.slice(m[0].length)] : [text || "", ""];
}
// A long official title cut at a word boundary, for one-line lists; the full title goes in the tooltip
export const shortTitle = (s, n = 90) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n)).replace(/[,;:\s]+$/, "") + "…");
// Key chains on the register page: with a profile, those with a step that concerns the reader come first and the
// rest wait behind a button; without a profile, all. Each chain folds to its title and first sentence; a link to
// #chain-<id> opens it. The chain «Захист інформаційних систем» carries the baseline profiles by kind of information.
const CH = { all: false, open: false, chart: true }; // the acts page's folds: all key chains shown, the chains open, the chart open
const chartFold = () => `<details class="chains-fold" id="acts-chart"${CH.chart ? " open" : ""}><summary><span class="cf-name">${esc(t("acFold"))}:</span> ${esc(t("acTitle"))}</summary>${actsChartHtml()}</details>`;
function keyChainsHtml() {
  if (!D.chains.length) return "";
  const exp = expandedSectors();
  const concerns = (c) => !exp || (D.chainSteps[c.id] || []).some((st) => { const x = D.sourceById[st.source_id]; return x && (sourceApplies(x, exp) || (euPlan(x) && E.sourceAppliesLoose(x, exp))); });
  const mine = D.chains.filter(concerns);
  const open = /^chain-/.test(S.anchor || "") ? S.anchor.replace(/^chain-/, "") : "";
  if (open || S.anchor === "key-chains") CH.open = true;
  const shown = CH.all || !exp || (open && !mine.some((c) => c.id === open)) ? D.chains : mine;
  const items = shown.map((c) => {
    const steps = (D.chainSteps[c.id] || []).map((st) => {
      if (!st.source_id) return `<li class="kc-empty"><span class="kc-act">${esc(L(st, "ref"))}</span><span class="kc-role">${esc(L(st, "role"))}</span>
          <span class="kc-badges"><span class="badge badge-approx">${esc(t("chainEmpty"))}</span></span></li>`; // the country's act is still to come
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
        ${rest ? `<p class="kc-rest">${esc(rest)}</p>` : ""}<ol class="kc-steps">${steps}</ol>${c.id === D.country.system_baselines.chain ? sysBand() : ""}</details>`;
  }).join("");
  const more = shown.length < D.chains.length
    ? `<button type="button" class="btn btn-quiet" data-chains-all>${esc(fmt(t("chainsMore"), D.chains.length - mine.length))}</button>` : "";
  const lead = exp ? fmt(t("chainsMine"), mine.length, D.chains.length) : t("chainsLead");
  return `<details class="key-chains chains-fold" id="key-chains"${CH.open ? " open" : ""}><summary><span class="cf-name">${esc(t("chainsKey"))}:</span> ${esc(t("chainsFold"))} <span class="muted">(${D.chains.length})</span></summary>
      <p class="lead-sm">${esc(lead)} <a href="method#${methodAnchor("chains")}">${esc(t("navMethod"))} →</a></p>${items}${more}</details>`;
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
