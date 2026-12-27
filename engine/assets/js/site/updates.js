// Updates and subscriptions.
import { CFG, D, L, S, SCEN, app, esc, fmt, focusHeading, setTitle, siteBase, store, t } from "./core.js";
import { download } from "./files.js";
import { craftHref, scHref } from "./links.js";
import { expandedSectors, secLabel, shortRef, sourceApplies } from "./model.js";
import { scProfileChips } from "./risks.js";
import { loadScenarios, scData, scProfileSet, scWhere } from "./scenarios.js";

// ------------------------------------------------------------------ subscribe: laws and regulations, threat scenarios
// Atom feeds per questionnaire sector, built with the site: feeds/laws/<lang>/<sector>.xml (engine/scripts/updates.py) and
// feeds/scenarios/<lang>/<sector>.xml (engine/scripts/scenarios.py). The reader picks one stream or both; the page lists one
// feed per answer and makes an OPML file of them. Nothing about the reader is sent anywhere.
const SUB = (() => { try { return JSON.parse(store.get("grc-subscribe") || "{}") || {}; } catch (e) { return {}; } })();
if (SUB.laws === undefined) SUB.laws = true;
if (SUB.scen === undefined) SUB.scen = true;
if (!SCEN) { SUB.scen = false; SUB.laws = true; }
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
// «Що нового»: the updates of the reader's profile by the day they were published (engine/scripts/digest.py), the latest days first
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
    items.push({ day, k: e.kind, key: src.id, kind: t("upd_" + e.kind), cls: "laws", html: `<a href="sources#act=${esc(src.id)}">${esc(shortRef(src))}</a>${extra ? ` <span class="muted">${esc(extra)}</span>` : ""}` });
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
export function renderSubscribe() {
  setTitle(t("subTitle"));
  if (!updData || (SCEN && !scData)) {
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
      ${S.sectors.length ? `<p class="hint">${esc(t("cs_profile"))}: ${esc(S.sectors.filter((id) => D.sectorById[id]).map(secLabel).join(" · "))} · <a href="${craftHref("isms")}">${esc(t("craftAdjust"))}</a></p>` : scProfileChips()}
      ${recentHtml}
      <h2>${esc(t("subSubH"))}</h2>
      ${!SCEN ? "" : `<fieldset class="sub-picks"><legend>${esc(t("subPickLegend"))}</legend>
        ${pick("laws", "laws", "")}${pick("scen", "scenarios", "")}</fieldset>`}
      ${feeds.length ? `<section class="craft-card sub-feeds"><h2>${esc(fmt(t("subYourFeeds"), feeds.length))}</h2>
        <ul>${feeds.map((f) => `<li><span class="sub-feed-label">${esc(f.label)}</span><code class="sc-url">${esc(f.url)}</code>
          <button type="button" class="link-btn" data-copy="${esc(f.url)}">${esc(t("scCopy"))}</button></li>`).join("")}</ul>
        <p><button type="button" class="btn btn-primary" id="sub-opml">${esc(fmt(t("subOpml"), feeds.length))}</button> <span class="hint">${esc(t("subOpmlHint"))}</span></p>
        <p class="hint">${esc(t("scSubReaders"))}</p></section>` : `<p class="notice">${esc(t("subPickOne"))}</p>`}
      <section class="sub-ca"><h2>${esc(t("subCaH"))}</h2><p>${esc(t("subCaText"))}</p>
        <p>${repo ? `<a class="btn" href="${esc(`${repo}/blob/${CFG.branch || "main"}/docs/${S.lang === "uk" ? "CISO_ASSISTANT_SYNC.uk.md" : "CISO_ASSISTANT_SYNC.md"}`)}" target="_blank" rel="noopener">${esc(t("subCaGuide"))}</a> ` : ""}<a class="btn" href="data/ciso-assistant/ciso_assistant_sync.py" download>${esc(t("subCaScript"))}</a></p></section>
      <h2>${esc(t("subOtherH"))}</h2>
      <details class="sub-all"><summary>${esc(t("subAllFeeds"))}</summary><div class="sub-all-cols">
        <div><h3>${esc(t("subStream_laws"))}</h3><ul>${others("laws")}</ul></div>${SCEN ? `<div><h3>${esc(t("subStream_scenarios"))}</h3><ul>${others("scenarios")}</ul></div>` : ""}</div></details>
      <p class="hint">${esc(t("subActFeeds"))} <a href="sources#lang=${S.lang}">${esc(t("navSources"))} →</a></p>
      ${repo && SCEN ? `<p>${esc(t("scSubGh"))} <a href="${esc(repo)}/issues?q=is%3Aissue+label%3Ascenarios" target="_blank" rel="noopener">${esc(t("scSubGhLink"))}</a></p>` : ""}</article>`;
  app.querySelectorAll("input[data-sub]").forEach((c) => { c.onchange = () => { SUB[c.dataset.sub] = c.checked; saveSUB(); renderSubscribeNow(); }; });
  const opml = app.querySelector("#sub-opml");
  if (opml) opml.onclick = () => {
    const xml = `<?xml version="1.0" encoding="utf-8"?>\n<opml version="2.0"><head><title>${esc(t("siteName"))}</title></head><body>\n${feeds.map((f) =>
      `<outline type="rss" text="${esc(f.label)}" title="${esc(f.label)}" xmlUrl="${esc(f.url)}" htmlUrl="${esc(siteBase())}"/>`).join("\n")}\n</body></opml>\n`;
    download(`kreslenyk-feeds_${S.lang}.opml`, xml, "text/x-opml;charset=utf-8");
  };
  focusHeading();
}
