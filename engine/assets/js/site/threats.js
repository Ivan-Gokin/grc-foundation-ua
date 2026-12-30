// Threats (work in progress): who attacks organisations like the reader's, with which techniques, which controls stand
// against the common ones, and rows for a risk register. data/threats.json is built by engine/scripts/threats.py.
// Nothing here rates a risk: likelihood, impact and treatment are the reader's.
import { D, L, S, SCEN, SCEN_WIP, app, esc, fmt, focusHeading, setTitle, t, uniq, wipBadge } from "./core.js";
import { craftHref, thHref } from "./links.js";
import { expandedSectors, fwLabel, fwRow, secLabel, withS } from "./model.js";
import { W, recFw } from "./profile.js";
import { craftRows, isPicked, setPicked } from "./soa.js";

const ISO = "iso27001-2022", TABS = ["groups", "heat", "protect", "register", "attacks"], YEARS = [1, 2, 3, 99];
const TH = { years: 2, able: true, off: new Set() }; // how far back, what tools can do, risks left out
export let thData = null;
let loading = null;
export function loadThreats() {
  if (!SCEN) return Promise.reject(new Error("the threats are switched off"));
  if (!loading) loading = fetch("data/threats.json", { cache: "no-cache" })
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then((d) => {
      thData = d;
      d.scen = Object.fromEntries(d.scenarios.map((s) => [s.id, s]));
      d.risk = Object.fromEntries(d.risks.map((s) => [s.id, s]));
      d.att = Object.fromEntries(d.attacks.map((s) => [s.id, s]));
      return d;
    }).catch((e) => { loading = null; throw e; });
  return loading;
}

// ------------------------------------------------------------------ words and links
const w = (x) => esc((x || {})[S.lang] || "");
const low = (s) => s.charAt(0).toLowerCase() + s.slice(1), up = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const at = (id) => esc(thHref({ id }));
const link = (x) => `<a href="${at(x.id)}">${w(x.name)}</a>`;
const scen = (id) => link(thData.scen[id]);
const ctlName = (id) => L((D.controlById[ISO] || {})[id], "name");
const ctl = (id) => `<a href="controls#lang=${S.lang}&fw=${ISO}&q=${encodeURIComponent(id)}">${esc(id)}</a>`;
const month = (m) => new Intl.DateTimeFormat(S.lang === "uk" ? "uk" : "en", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`)).replace(/\s*р\.$/, "");
const ai = () => `<span class="badge sc-ai">${esc(t("scAiDraft"))}</span>`;
const list = (xs, sep = ", ") => xs.join(sep);

// ------------------------------------------------------------------ who the reader is, and who attacks such organisations
const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const org = () => thData.organisations.find((o) => same(o.sectors, S.sectors));
function victims() {
  if (!S.sectors.length) return [];
  const o = org();
  return o ? o.seen : uniq([...expandedSectors()].flatMap((id) => thData.seen_by_sector[id] || []));
}
// years since the group was last active; one active within a year counts whole, then half as much with every year
const age = (g) => { const now = new Date(), [y, m] = g.seen.split("-").map(Number); return ((now.getUTCFullYear() - y) * 12 + now.getUTCMonth() + 1 - m) / 12; };
const weight = (g) => { const a = age(g); return a <= 1 ? 1 : a <= 2 ? 0.5 : a <= 3 ? 0.25 : 0.1; };
const recent = (g) => age(g) <= TH.years;
const sorted = (gs) => gs.slice().sort((a, b) => b.top - a.top || b.seen.localeCompare(a.seen) || a.name.localeCompare(b.name));
const anyone = () => thData.groups.filter((g) => g.open);
const aimed = () => { const v = victims(); return thData.groups.filter((g) => !g.open && g.sectors.some((x) => v.includes(x))); };
const mine = () => sorted([...anyone(), ...aimed()].filter(recent));
const sum = (gs) => gs.reduce((n, g) => n + weight(g), 0);
// how common a scenario is: the weighted share of the reader's groups that act so, among those whose ways are known
const LEVELS = [[3, 0.4], [2, 0.2], [1, 0]];
const level = (f) => (f ? LEVELS.find(([, from]) => f >= from)[0] : 0);
function common() {
  const known = mine().filter((g) => g.scenarios.length), all = sum(known) || 1, out = {};
  thData.scenarios.forEach((s) => { out[s.id] = sum(known.filter((g) => g.scenarios.includes(s.id))) / all; });
  return out;
}
const toolTechs = (g) => [...g.can, ...g.tools.flatMap((id) => thData.tools[id].techniques)];
const possible = () => new Set([...thData.free.flatMap((x) => x.techniques), ...mine().flatMap(toolTechs)].map((x) => (thData.techniques[x] || [])[2]).filter(Boolean));
const risksHere = () => { const v = victims(); return thData.risks.filter((r) => !r.only || r.only.some((x) => v.includes(x))); };
const risksOf = (id) => thData.risks.filter((r) => r.causes.some((c) => c.scenarios.includes(id)));

// ------------------------------------------------------------------ tab 1: who attacks
// Whose claim it is that a number belongs to a name, or that a state stands behind a group: a mark on the Admiralty scale
// (the letter rates the source, the digit the claim) that opens the source
const markMeans = (m) => fmt(t("thMarkMeans"), t("thMark_" + m.rating[0]), t("thMark_" + m.rating[1]), m.by[S.lang]);
const mark = (m) => (m ? ` <a class="th-mark" href="${esc(m.url)}" target="_blank" rel="noopener" title="${esc(markMeans(m))}" aria-label="${esc(`${m.rating}. ${markMeans(m)}`)}">[${esc(m.rating)}]</a>` : "");
const claim = (what, m) => `<li>${what}: ${w(m.by)}${m.date ? `, ${esc(m.date.length > 6 ? month(m.date.slice(0, 7)) : m.date)}` : ""}${mark(m)}${m.second ? ` <a href="${esc(m.second)}" target="_blank" rel="noopener">${esc(t("thSecond"))}</a>` : ""}</li>`;
function groupHtml(g) {
  const tools = g.tools.map((id) => `<a href="https://attack.mitre.org/software/${esc(id)}/" target="_blank" rel="noopener">${esc(thData.tools[id].name)}</a>`);
  return `<details class="th-group"><summary><span><b>${esc(g.name)}</b>${g.clusters.length ? ` <span class="muted">${list(g.clusters.slice(0, 3).map((c) => `<span class="th-num">${esc(c.id)}${mark(c.mark)}</span>`))}${g.clusters.length > 3 ? ` ${esc(t("thMore"))}` : ""}</span>` : ""}${g.top ? ` <span class="badge">${esc(t("thTop"))}</span>` : ""}${g.who ? `<span class="th-by">${up(w(g.who))}${mark(g.who.mark)}</span>` : ""}</span>
      <span>${w(g.path) || esc(t("thNoPath"))}</span><span class="muted">${esc(month(g.seen))}</span></summary><div>
      <p>${esc(fmt(t(g.by === "activity" ? "thSeenActivity" : "thSeenReport"), month(g.seen)))}</p>
      ${g.sectors.length ? "" : `<p>${esc(t("thVictimsUnknown"))}</p>`}
      <p>${g.scenarios.length ? `${esc(t("thScenarios"))} ${list(g.scenarios.map(scen), " · ")}` : esc(t("thNoTechniques"))}</p>
      ${tools.length ? `<p>${esc(t("thTools"))} ${list(tools)}</p>` : ""}
      ${g.who || g.clusters.length ? `<p>${esc(t("thClaims"))}</p><ul>${g.who ? claim(esc(t("thBehind")), g.who.mark) : ""}${g.clusters.map((c) => claim(esc(fmt(t("thBelongs"), c.id, g.name)), c.mark)).join("")}</ul>` : ""}</div></details>`;
}
// the groups of one list, by who stands behind them
const byFamily = (gs) => thData.families.map((f) => [f, gs.filter((g) => g.family === f.id)]).filter(([, xs]) => xs.length).map(([f, xs]) => `<h3>${w(f)}</h3>${xs.map(groupHtml).join("")}`).join("");
function groupsHtml() {
  const a = sorted(aimed().filter(recent)), o = sorted(anyone().filter(recent)), old = sorted([...aimed(), ...anyone()].filter((g) => !recent(g)));
  const free = thData.free.map((x) => `<details class="th-group"><summary><span><b>${esc(x.name)}</b></span><span>${w(x.text)}</span><span></span></summary><div>
      <p>${esc(t("thScenarios"))} ${list(x.scenarios.map(scen), " · ")}</p>${x.id ? `<p><a href="https://attack.mitre.org/software/${esc(x.id)}/" target="_blank" rel="noopener">MITRE ATT&amp;CK ${esc(x.id)}</a></p>` : ""}</div></details>`).join("");
  return `<div class="th-bar"><span class="muted" id="th-years">${esc(t("thYears"))}</span><div class="th-switch" role="group" aria-labelledby="th-years">${YEARS.map((y) => `<button type="button" data-years="${y}" aria-pressed="${TH.years === y}">${esc(t("thYears_" + y))}</button>`).join("")}</div><p class="hint">${esc(t("thWeight"))}</p></div>
      <p class="hint">${esc(t("thMarks"))}</p>
      ${S.sectors.length ? `<h2>${esc(t("thAimed"))}</h2>${byFamily(a) || `<p class="hint">${esc(t("thAimedNone"))}</p>`}` : ""}
      <h2>${esc(t("thAnyone"))}</h2>${byFamily(o)}
      <h2>${esc(t("thFree"))}</h2><p class="hint">${esc(t("thFreeHint"))}</p>${free}
      ${old.length ? `<details class="th-fold"><summary>${esc(t("thOld"))}</summary>${byFamily(old)}</details>` : ""}
      ${thData.not_read.length ? `<details class="th-fold"><summary>${esc(t("thNotRead"))}</summary><p>${esc(list(thData.not_read))}</p><p class="hint">${esc(t("thNotReadHint"))}</p></details>` : ""}`;
}

// ------------------------------------------------------------------ tab 2: the heat map of techniques
function heatHtml() {
  const gs = mine().filter((g) => g.did.length), all = sum(gs) || 1, by = {}, able = {};
  gs.forEach((g) => g.did.forEach((x) => { (by[x] = by[x] || []).push(g); }));
  const can = (name, xs) => xs.forEach((x) => { if (thData.techniques[x] && !by[x]) (able[x] = able[x] || new Set()).add(name); });
  if (TH.able) {
    mine().forEach((g) => { can(g.name, g.can); g.tools.forEach((id) => can(thData.tools[id].name, thData.tools[id].techniques)); });
    thData.free.forEach((x) => can(x.name, x.techniques));
  }
  const cell = (x) => {
    const [name, , to] = thData.techniques[x], who = able[x] ? fmt(t("thAble"), list([...able[x]])) : list(by[x].map((g) => g.name));
    const cls = `th-tech ${able[x] ? "able" : `z${level(sum(by[x]) / all)}`}${to ? "" : " none"}`, title = esc(`${x}: ${who}`);
    return to ? `<a class="${cls}" href="${at(to)}" title="${title}">${esc(name)}</a>` : `<span class="${cls}" title="${title}">${esc(name)}</span>`;
  };
  const cols = thData.tactics.map((k) => [k, [...Object.keys(by), ...Object.keys(able)].filter((x) => thData.techniques[x][1] === k).sort((a, b) => sum(by[b] || []) - sum(by[a] || []) || a.localeCompare(b))]).filter(([, xs]) => xs.length);
  return `<p>${esc(t("thHeatLead"))}</p>
      <div class="th-switch" role="group" aria-label="${esc(t("thTab_heat"))}"><button type="button" data-able="0" aria-pressed="${!TH.able}">${esc(t("thDid"))}</button><button type="button" data-able="1" aria-pressed="${TH.able}">${esc(t("thDidAble"))}</button></div>
      <p class="th-key"><span class="th-tech z3">${esc(t("thKeyMany"))}</span><span class="th-tech z2">${esc(t("thKeySome"))}</span><span class="th-tech z1">${esc(t("thKeyFew"))}</span>${TH.able ? `<span class="th-tech able">${esc(t("thKeyAble"))}</span>` : ""}<span class="th-tech none">${esc(t("thKeyNone"))}</span></p>
      <div class="th-heat">${cols.map(([k, xs]) => `<section><h2>${esc(t("thTactic_" + k))}</h2>${xs.map(cell).join("")}</section>`).join("")}</div>
      <p class="hint">${esc(t("thHeatHint"))}</p>`;
}

// ------------------------------------------------------------------ tab 3: the scenarios, how common they are, and the controls
// The reader's own Statement of Applicability says what the law requires and what is picked. It is built on ISO/IEC 27001
// controls, so a reader whose ISMS follows the other framework sees the controls and has nothing to add them to.
const soa = () => new Map(withS({ fw: ISO }, () => craftRows()).map((r) => [r.c.id, r]));
const ownFw = () => W.fw || recFw()[0];
// what the law requires, what is picked, and the chip that shows it: the same in the scenarios and in the register
function controls() {
  const rows = soa(), add = ownFw() === ISO;
  const law = (c) => (rows.get(c) || {}).kind === "required", on = (c) => rows.has(c) && isPicked(rows.get(c));
  const chip = (c) => (law(c) ? `<span class="th-ctl law" title="${esc(`${ctlName(c)}: ${t("thByLaw")}`)}">${esc(c)}</span>`
    : add ? `<button type="button" class="th-ctl" data-ctl="${esc(c)}" aria-pressed="${on(c)}" title="${esc(ctlName(c))}">${on(c) ? "✓" : "+"} ${esc(c)}</button>`
      : `<span class="th-ctl" title="${esc(ctlName(c))}">${esc(c)}</span>`);
  const key = `<p class="th-key"><span><span class="th-ctl law">A.0.0</span> ${esc(t("thByLaw"))}</span>${add ? `<span><span class="th-ctl add">+ A.0.0</span> ${esc(t("thCanAdd"))}</span><span><span class="th-ctl on">✓ A.0.0</span> ${esc(t("thAdded"))}</span>` : `<span><span class="th-ctl">A.0.0</span> ${esc(t("thNotByLaw"))}</span>`}</p>`;
  return { add, law, on, chip, key };
}
function protectHtml() {
  const share = common(), can = possible(), risks = risksHere(), { add, law, on, chip, key } = controls();
  const shown = thData.scenarios.map((s) => ({ s, f: share[s.id], n: level(share[s.id]) })).filter((x) => x.n || can.has(x.s.id)).sort((a, b) => b.f - a.f);
  const need = uniq(shown.filter((x) => x.n === 3).flatMap((x) => x.s.iso)).filter((c) => !law(c)).sort((a, b) => a.localeCompare(b, "en", { numeric: true })), left = need.filter((c) => !on(c));
  const box = !need.length ? `<div class="th-gap ok"><h2>${esc(t("thGapNone"))}</h2><p>${esc(t("thGapNoneText"))}</p></div>`
    : left.length || !add ? `<div class="th-gap"><h2>${esc(t("thGap"))}</h2><ul>${(add ? left : need).map((c) => `<li>${chip(c)} ${esc(ctlName(c))}</li>`).join("")}</ul>${add ? `<button type="button" class="btn btn-primary" id="th-add">${esc(t("thAdd"))}</button>` : `<p class="hint">${esc(fmt(t("thOtherFw"), fwLabel(fwRow(ownFw()))))} <a href="${craftHref("isms")}">${esc(t("thOpenIsms"))}</a></p>`}</div>`
      : `<div class="th-gap ok"><h2>${esc(t("thGapDone"))}</h2><p>${esc(fmt(t("thGapDoneText"), list(need)))} <a href="${craftHref("isms")}">${esc(t("thOpenIsms"))}</a></p></div>`;
  const row = ({ s, n }) => {
    const rs = risksOf(s.id);
    return `<tr><th scope="row">${link(s)}<span class="th-only">${esc(t("thLeadsTo"))} ${list(risks.filter((r) => rs.includes(r)).map((r) => low(w(r.short))))}</span></th>
        ${risks.map((r) => `<td class="th-hit${rs.includes(r) ? ` z${n}` : ""}">${rs.includes(r) ? `<i role="img" aria-label="${esc(t("thLeadsTo"))} ${w(r.name)}" title="${w(r.name)}"></i>` : ""}</td>`).join("")}
        <td>${s.iso.map(chip).join("")}</td></tr>`;
  };
  const groups = [3, 2, 1, 0].map((n) => [n, shown.filter((x) => x.n === n)]).filter(([, xs]) => xs.length);
  return `${box}<table class="th-matrix"><thead><tr><th scope="col">${esc(t("thScenario"))}</th>${risks.map((r) => `<th scope="col" class="th-hit">${w(r.short)}</th>`).join("")}<th scope="col">${esc(t("thControls"))}</th></tr></thead>
      <tbody>${groups.map(([n, xs]) => `<tr class="th-level"><th colspan="${risks.length + 2}" scope="colgroup">${esc(t("thLevel_" + n))} <small>${esc(t("thLevelHint_" + n))}</small></th></tr>${xs.map(row).join("")}`).join("")}</tbody></table>
      ${key}
      <p class="hint">${esc(t("thProtectHint"))}</p>`;
}

// ------------------------------------------------------------------ tab 4: rows for the reader's risk register
const here = (a) => { const v = victims(); return a.seen.some((x) => v.includes(x)); };
const basis = (r) => { const xs = r.attacks.map((id) => thData.att[id]); return [...xs.filter(here), ...xs.filter((a) => !here(a))]; };
function registerRows() {
  const plain = (x) => x[S.lang], { add, law, on } = controls(), own = (c) => add && on(c) && !law(c);
  return [t("thRegHead").split("|"), ...risksHere().filter((r) => !TH.off.has(r.id)).map((r, i) => [i + 1, plain(r.name), plain(r.text), plain(r.assets), list(r.causes.map(plain), "; "), list(r.measures.map(plain), "; "),
    ...[() => true, law, own].map((f) => list(uniq(r.measures.flatMap((m) => m.iso)).filter(f))), list([...basis(r).map((a) => plain(a.name)), ...(r.examples || []).map(plain)], "; "), "", "", "", "", "", ""])];
}
function registerHtml() {
  const { chip, key } = controls();
  const row = (r) => {
    const xs = basis(r), like = xs.filter(here), other = xs.filter((a) => !here(a));
    return `<tr><td><input type="checkbox" data-risk="${esc(r.id)}"${TH.off.has(r.id) ? "" : " checked"} aria-label="${esc(t("thTake"))} ${w(r.name)}"></td><th scope="row"><b>${link(r)}</b>${w(r.text)}</th>
        <td data-l="${esc(t("thAssets"))}">${w(r.assets)}</td><td data-l="${esc(t("thCauses"))}"><ul>${r.causes.map((c) => `<li>${w(c)}</li>`).join("")}</ul></td>
        <td data-l="${esc(t("thControls"))}"><ul>${r.measures.map((m) => `<li>${w(m)}<br>${m.iso.map(chip).join("")}</li>`).join("")}</ul></td>
        <td data-l="${esc(t("thBasis"))}">${like.length ? `<p><b>${esc(t("thBasisLike"))}</b> ${list(like.map(link), "; ")}</p>` : ""}${other.length ? `<p>${like.length ? `${esc(t("thBasisAlso"))} ` : ""}${list(other.slice(0, 2).map(link), "; ")}${other.length > 2 ? ` ${esc(t("thMore"))}` : ""}</p>` : ""}${(r.examples || []).map(source).join("")}</td></tr>`;
  };
  return `<div class="th-bar"><button type="button" class="btn btn-primary" id="th-copy">${esc(t("thCopy"))}</button><p class="hint" id="th-msg" role="status">${esc(t("thCopyHint"))}</p></div>
      <table class="th-reg"><thead><tr><th><span class="sr-only">${esc(t("thTake"))}</span></th>${["thRisk", "thAssets", "thCauses", "thControls", "thBasis"].map((k) => `<th scope="col">${esc(t(k))}</th>`).join("")}</tr></thead><tbody>${risksHere().map(row).join("")}</tbody></table>
      ${key}
      <p class="hint">${esc(t("thProtectHint"))}</p>`;
}
const source = (x) => `<p><a href="${esc(x.url)}" target="_blank" rel="noopener">${w(x)}</a></p>`;

// ------------------------------------------------------------------ tab 5: attacks described in one report
const steps = (a) => a.paths.flatMap((p) => p.steps.map((x) => x.scenario));
function attackCard(a) {
  const ids = uniq(steps(a));
  return `<article class="th-attack"><h3>${link(a)}</h3><p>${w(a.text)}</p><ol class="th-strip" aria-label="${esc(t("thPath"))}">${thData.stages.map((st) => ids.filter((id) => thData.scen[id].stage === st.id)).filter((xs) => xs.length).map((xs) => `<li><span>${list(xs.map(scen), " / ")}</span></li>`).join("")}</ol><p class="muted">${w(a.target)} · ${w(a.when)}</p></article>`;
}
function attacksHtml() {
  const like = thData.attacks.filter(here), any = thData.attacks.filter((a) => a.seen.includes("any")), rest = thData.attacks.filter((a) => !like.includes(a) && !any.includes(a));
  return `${S.sectors.length ? `<h2>${esc(t("thHitLike"))}</h2>${like.map(attackCard).join("") || `<p class="hint">${esc(t("thHitNone"))}</p>`}` : ""}
      <h2>${esc(t("thHitAny"))}</h2>${any.map(attackCard).join("")}${rest.length ? `<h2>${esc(t("thHitOther"))}</h2>${rest.map(attackCard).join("")}` : ""}`;
}

// ------------------------------------------------------------------ the pages of one attack, scenario and risk
const crumbs = (k) => `<p class="crumbs"><a href="${esc(thHref({ tab: k }))}">${esc(t("navThreats"))}</a> › ${esc(t("thTab_" + k))}</p>`;
const page = (k, x, lead, main, side) => `${crumbs(k)}<h1>${w(x.name)} ${ai()}</h1><p class="lead">${lead}</p><div class="th-cols"><div>${main}</div><aside class="th-side">${side}</aside></div>`;
const riskLinks = (xs) => `<h2>${esc(t("thRisks"))}</h2>${xs.map((r) => `<p>${link(r)}</p>`).join("")}`;
function attackPage(a) {
  const dd = (k, v) => `<dt>${esc(t(k))}</dt><dd>${v}</dd>`;
  return page("attacks", a, w(a.text), a.paths.map((p) => `<h2>${p.name ? w(p.name) : esc(t("thPath"))}</h2><ol class="th-path">${p.steps.map((x) => {
    const s = thData.scen[x.scenario];
    return `<li><span class="muted">${w(thData.stages.find((y) => y.id === s.stage))}</span><b>${link(s)}</b><span>${w(x)}</span><span class="th-cut">${esc(t("thBreaks"))} ${low(w(s.stop[0]))}</span></li>`;
  }).join("")}</ol>`).join(""),
  `<h2>${esc(t("thKnown"))}</h2><dl>${dd("thWho", `${esc(a.group)}; ${w(a.who)}`)}${dd("thTarget", w(a.target))}${dd("thWhen", w(a.when))}${dd("thUnknown", w(a.unknown))}${dd("thSource", a.sources.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(new URL(u).hostname)}</a>`).join(", "))}</dl>
      ${riskLinks(thData.risks.filter((r) => r.attacks.includes(a.id)))}`);
}
function scenarioPage(s) {
  const who = mine().filter((g) => g.scenarios.includes(s.id)).map((g) => g.name), inn = thData.attacks.filter((a) => steps(a).includes(s.id));
  const ul = (xs) => `<ul>${xs.map((x) => `<li>${w(x)}</li>`).join("")}</ul>`;
  return page("protect", s, `${w(s.weak)}.`, `<h2>${esc(t("thStops"))}</h2>${ul(s.stop)}<h2>${esc(t("thNotices"))}</h2>${ul(s.notice)}
      <h2>${esc(t("thControls"))}</h2><ul class="th-plain">${s.iso.map((c) => `<li>${ctl(c)} ${esc(ctlName(c))}</li>`).join("")}</ul><p class="hint">NIST SP 800-53: ${esc(list(s.nist))}</p>`,
  `${riskLinks(risksOf(s.id))}<h2>${esc(t("thDoSo"))}</h2><p>${esc(list(who)) || esc(t("thDoSoNone"))}</p>
      ${inn.length ? `<h2>${esc(t("thTab_attacks"))}</h2>${inn.map((a) => `<p>${link(a)}</p>`).join("")}` : ""}
      ${s.attack.length ? `<details class="th-fold"><summary>MITRE ATT&amp;CK</summary><p class="hint">${s.attack.map((x) => `<a href="https://attack.mitre.org/techniques/${esc(x.replace(".", "/"))}/" target="_blank" rel="noopener">${esc(x)}</a>${thData.techniques[x] ? ` ${esc(thData.techniques[x][0])}` : ""}`).join("; ")}</p></details>` : ""}`);
}
function riskPage(r) {
  return page("register", r, w(r.text), `<h2>${esc(t("thWhy"))}</h2><ul class="th-plain">${r.causes.map((c) => `<li><b>${w(c)}</b>${c.scenarios.length ? `<br><span class="hint">${list(c.scenarios.map(scen), " · ")}</span>` : ""}</li>`).join("")}</ul>
      <h2>${esc(t("thLowers"))}</h2><ul class="th-plain">${r.measures.map((m) => `<li><b>${w(m)}</b><br><span class="hint">${m.iso.map((c) => `${ctl(c)} ${esc(ctlName(c))}`).join("; ")}</span></li>`).join("")}</ul>`,
  `<h2>${esc(t("thAssets"))}</h2><p>${w(r.assets)}</p><h2>${esc(t("thWhere"))}</h2>${basis(r).map((a) => `<p>${link(a)}<br><span class="hint">${w(a.target)}, ${w(a.when)}</span></p>`).join("")}${(r.examples || []).map(source).join("")}
      <p class="hint">${esc(t("thNoRating"))}</p>`);
}

// ------------------------------------------------------------------ the page
function pickHtml() {
  const o = org(), pill = (x) => `<a class="pill" href="${esc(thHref({ tab: S.thTab, s: x.sectors.join(",") }))}"${o === x ? ' aria-current="true"' : ""}>${w(x)}</a>`;
  const own = S.sectors.length && !o ? `<span class="pill" aria-current="true" title="${esc(list(S.sectors.map(secLabel)))}">${esc(t("thOwnProfile"))}</span>` : "";
  return `<nav class="th-who" aria-label="${esc(t("thYou"))}"><span class="muted">${esc(t("thYou"))}</span>${own}${thData.organisations.map(pill).join("")}</nav>
      ${S.sectors.length ? "" : `<p class="hint">${esc(t("thPick"))} <a href="craft#step=who">${esc(t("thAnswer"))}</a></p>`}`;
}
export function renderThreats() {
  const head = `${esc(t("navThreats"))}${SCEN_WIP ? ` ${wipBadge()}` : ""}`;
  if (!thData) {
    app.innerHTML = `<article class="page threats"><h1>${head}</h1><p class="muted">${esc(t("loading"))}</p></article>`;
    loadThreats().then(() => { if (S.view === "scenarios") renderThreats(); })
      .catch((e) => { app.innerHTML = `<article class="page"><h1>${head}</h1><p class="notice">${esc(fmt(t("loadError"), e.message))}</p></article>`; });
    return;
  }
  const s = thData.scen[S.sid], r = thData.risk[S.sid], a = thData.att[S.sid], one = s || r || a;
  if (!TABS.includes(S.thTab)) S.thTab = TABS[0];
  const body = { groups: groupsHtml, heat: heatHtml, protect: protectHtml, register: registerHtml, attacks: attacksHtml };
  const html = s ? scenarioPage(s) : r ? riskPage(r) : a ? attackPage(a)
    : `<h1>${head}</h1><p class="lead">${esc(t("thLead"))}</p>${pickHtml()}
      <nav class="th-switch th-tabs" aria-label="${esc(t("navThreats"))}">${TABS.map((k) => `<a href="${esc(thHref({ tab: k }))}"${S.thTab === k ? ' aria-current="page"' : ""}>${esc(t("thTab_" + k))}</a>`).join("")}</nav>
      <section id="th-body">${body[S.thTab]()}</section><p class="hint th-made">${esc(fmt(t("thMade"), thData.made))}</p>`;
  app.innerHTML = `<article class="page threats">${html}</article>`;
  setTitle(one ? one.name[S.lang] : t("navThreats"));
  if (!one) bind();
  focusHeading();
}
function bind() {
  const again = (sel) => { const y = window.scrollY; renderThreats(); window.scrollTo(0, y); const b = sel && app.querySelector(sel); if (b) b.focus({ preventScroll: true }); };
  app.querySelectorAll("[data-years]").forEach((b) => { b.onclick = () => { TH.years = +b.dataset.years; again(`[data-years="${TH.years}"]`); }; });
  app.querySelectorAll("[data-able]").forEach((b) => { b.onclick = () => { TH.able = b.dataset.able === "1"; again(`[data-able="${b.dataset.able}"]`); }; });
  app.querySelectorAll("[data-risk]").forEach((b) => { b.onchange = () => { if (b.checked) TH.off.delete(b.dataset.risk); else TH.off.add(b.dataset.risk); }; });
  const rows = ["protect", "register"].includes(S.thTab) ? soa() : null, table = "#th-body table [data-ctl]";
  app.querySelectorAll("button[data-ctl]").forEach((b) => {
    b.onclick = () => {
      const x = rows.get(b.dataset.ctl), i = [...app.querySelectorAll(table)].indexOf(b);
      setPicked(x, !isPicked(x));
      again(`${table}[data-ctl="${b.dataset.ctl}"]`);
      if (i >= 0) app.querySelectorAll(table)[i].focus({ preventScroll: true }); // the same control stands in several rows: stay in this one
    };
  });
  const add = app.querySelector("#th-add");
  if (add) add.onclick = () => { app.querySelectorAll(".th-gap [data-ctl]").forEach((b) => setPicked(rows.get(b.dataset.ctl), true)); again(".th-gap a"); };
  const copy = app.querySelector("#th-copy");
  if (copy) copy.onclick = async () => {
    const msg = app.querySelector("#th-msg"), text = registerRows().map((r) => r.join("\t")).join("\n");
    try { await navigator.clipboard.writeText(text); msg.textContent = t("thCopied"); } catch (e) {
      const area = document.createElement("textarea"); // no access to the clipboard: the rows to copy by hand
      area.className = "th-out"; area.readOnly = true; area.value = text;
      copy.closest(".th-bar").after(area); area.select(); copy.disabled = true; msg.textContent = t("thCopyByHand");
    }
  };
}

// The block on a control's page: the scenarios it stands against
export function threatsFor(ctlId) {
  const hits = SCEN && thData ? thData.scenarios.filter((s) => s.iso.includes(ctlId)) : [];
  return hits.length ? `<div class="act-block th-against"><p><b>${esc(t("thAgainst"))}</b> ${ai()}</p><p>${list(hits.map(link), " · ")}</p></div>` : "";
}
