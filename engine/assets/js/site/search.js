// The search field in the header.
import { D, L, S, SCEN, esc, fmt, go, t } from "./core.js";
import { ensureWords } from "./data.js";
import { thHref } from "./links.js";
import { controlName, reqStats, shortRef } from "./model.js";
import { thData } from "./threats.js";

// ------------------------------------------------------------------ search in the header
// One field for the reference: acts, ISO/IEC 27001 and NIST CSF 2.0 controls, risk scenarios. Empty, it offers the four
// parts of the reference and a few example queries; typing lists matches by group; Enter opens the highlighted one,
// and the last line searches every provision of every act (the acts page with q). Everything is in the browser already.
let searchIx = null, searchLang = "";
export const actsMenuLine = () => { const s = reqStats(); return fmt(t("navSourcesD"), s.done.length, s.open, s.closed.length, (D.sources || []).length); };
export const normQ = (x) => String(x || "").toLowerCase().replace(/[’'ʼ`]/g, "'").replace(/\s+/g, " ").trim();
const ctlRow = (fw, g, c) => ({ g, id: c.id, name: controlName(fw, c), href: `controls#fw=${fw}&all=1&drafts=1&only=0&q=${encodeURIComponent(c.id)}` });
function searchIndex() {
  if (searchIx && searchLang === S.lang && (searchIx.sc || !thData)) return searchIx;
  searchLang = S.lang;
  // an act shows what it is about: its title, or the first sentence of its description when the title is only the formal
  // «Постанова … № 95»; both are searched
  const about = (x) => { const ti = L(x, "title") || "", de = (L(x, "description") || "").split(/(?<=\.)\s/)[0];
    return /№|No\./.test(ti) && de ? de.replace(/\.$/, "") : ti; };
  const acts = D.sources.map((x) => ({ g: "acts", id: shortRef(x), name: about(x), extra: `${L(x, "title")} ${L(x, "description")}`, href: `sources#act=${encodeURIComponent(x.id)}` }));
  const ctl = (fw, g) => (D.controls[fw] || []).filter((c) => ["control", "subcategory", "requirement"].includes(c.level)).map((c) => ctlRow(fw, g, c));
  const sc = thData ? [...thData.scenarios, ...thData.risks, ...thData.attacks].map((x) => ({ g: "sc", id: "", name: x.name[S.lang], href: thHref({ id: x.id }) })) : [];
  const all = [...acts, ...ctl("iso27001-2022", "iso"), ...ctl("csf-2.0", "csf"), ...sc];
  all.forEach((r) => { r.key = normQ(`${r.id} ${r.name} ${r.extra || ""}`); r.idk = normQ(r.id); });
  searchIx = { all, sc: !!thData };
  return searchIx;
}
const SEARCH_GROUPS = ["acts", "iso", "csf", "sc"];
// Everyday words («password», «backups») are seldom in the names of controls, but they are in the requirements, and each
// requirement is linked to its controls. So the words are looked up in the requirements, and the controls these lead to
// most often are offered. Words the requirements never use («firewall») are replaced first (search_words in country.json).
const wordsOf = (x) => normQ(x).split(/[^\p{L}\p{N}']+/u).filter(Boolean);
const stem = (w) => (w.length < 5 || /\d/.test(w) ? `${w}${/\d/.test(w) ? " " : ""}` : w.slice(0, w.length - (w.length < 8 ? 2 : 3)));
let wordIx = null; // { rows: [{ text, controls }], total: how many requirements each control has }
function wordIndex() {
  if (wordIx) return wordIx;
  const by = {}, total = {};
  D.mappings.forEach((m) => { if (m.control_id && m.relationship !== "no_relationship") (by[m.provision_id] = by[m.provision_id] || new Set()).add(`${m.framework_id}|${m.control_id}`); });
  const rows = Object.entries(by).map(([id, controls]) => { const p = D.provById[id]; controls.forEach((k) => { total[k] = (total[k] || 0) + 1; });
    return { text: ` ${wordsOf(`${p.summary_uk} ${p.summary_en}`).join(" ")} `, controls }; });
  return (wordIx = { rows, total });
}
function findByWords(q) {
  let s = normQ(q);
  ((D.country.search_words || {}).list || []).forEach(([from, to]) => { s = s.replace(new RegExp(`(^|\\s)(?:${from})\\S*`, "gu"), ` ${to}`); });
  const stems = wordsOf(s).map((w) => ` ${stem(w)}`);
  if (!stems.length || stems.join("").trim().length < 3) return [];
  const { rows, total } = wordIndex(), hits = rows.filter((r) => stems.every((w) => r.text.includes(w))), n = {};
  hits.forEach((r) => r.controls.forEach((k) => { n[k] = (n[k] || 0) + 1; }));
  // often among these requirements, and more often than among all of them
  const score = (k) => n[k] * Math.log(1 + (n[k] / hits.length) / (total[k] / rows.length));
  return [["iso27001-2022", "iso"], ["csf-2.0", "csf"]].flatMap(([fw, g]) => (D.controls[fw] || []).filter((c) => n[`${fw}|${c.id}`] > 1)
    .sort((a, b) => score(`${fw}|${b.id}`) - score(`${fw}|${a.id}`)).slice(0, 3).map((c) => ({ ...ctlRow(fw, g, c), g: "words", n: n[`${fw}|${c.id}`] })));
}
function searchFind(q) {
  const words = normQ(q).split(" ").filter(Boolean);
  if (!words.length) return [];
  const hits = searchIndex().all.filter((r) => words.every((w) => r.key.includes(w)));
  const score = (r) => { const nm = normQ(`${r.id} ${r.name}`);
    return r.idk === normQ(q) ? 0 : r.idk.startsWith(words[0]) ? 1 : normQ(r.name).startsWith(words[0]) ? 2 : words.every((w) => nm.includes(w)) ? 3 : 4; };
  hits.named = hits.some((r) => score(r) < 4); // something is called so, not only described so
  const out = SEARCH_GROUPS.flatMap((g) => hits.filter((r) => r.g === g).sort((a, b) => score(a) - score(b) || a.id.localeCompare(b.id, undefined, { numeric: true })).slice(0, 5));
  out.named = hits.named;
  return out;
}
function markHit(text, q) {
  let out = esc(text);
  normQ(q).split(" ").filter((w) => w.length > 1).forEach((w) => {
    const re = new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "giu");
    out = out.replace(re, "<mark>$1</mark>");
  });
  return out;
}
export function bindHeaderSearch() {
  const box = document.getElementById("hsearch"), q = document.getElementById("hs-q"), pop = document.getElementById("hs-pop");
  if (!box) return;
  let active = -1, wordsReady = false, wordsAsked = false;
  const options = () => [...pop.querySelectorAll("[role=option]")];
  const setActive = (i) => {
    const os = options();
    active = os.length ? (i + os.length) % os.length : -1;
    os.forEach((o, j) => o.setAttribute("aria-selected", String(j === active)));
    q.setAttribute("aria-activedescendant", active >= 0 ? os[active].id : "");
    if (active >= 0) os[active].scrollIntoView({ block: "nearest" });
  };
  const open = (on) => { pop.hidden = !on; q.setAttribute("aria-expanded", String(on)); };
  const draw = () => {
    const v = q.value.trim();
    active = -1;
    if (v && !wordsAsked) { // the requirements' words load when someone starts typing
      wordsAsked = true;
      ensureWords().then(() => { wordsReady = true; if (!pop.hidden && active < 0) draw(); }).catch(() => { wordsAsked = false; });
    }
    if (!v) {
      const card = (href, k, d) => `<a class="hs-card" href="${href}"><b>${esc(t(k))}</b><span>${esc(d)}</span></a>`;
      pop.innerHTML = `<p class="hs-head">${esc(t("searchBrowse"))}</p><div class="hs-cards">
            ${card("sources", "navSources", actsMenuLine())}${card("controls", "navControls", t("navControlsD"))}
            ${SCEN ? card("scenarios", "navThreats", t("navThreatsD")) : ""}${card("about#about-ncs", "navMap", t("navMapD"))}</div>
          <p class="hs-head">${esc(t("searchTry"))}</p><p class="hs-try">${t("searchExamples").split("|").map((x) => `<button type="button" class="link-btn" data-try="${esc(x)}">${esc(x)}</button>`).join(" · ")}</p>`;
      pop.querySelectorAll("[data-try]").forEach((b) => b.addEventListener("mousedown", (e) => { e.preventDefault(); q.value = b.dataset.try; draw(); }));
      open(true);
      return;
    }
    const direct = searchFind(v), isId = direct.some((r) => r.idk.startsWith(normQ(v))), // «A.8.13», «DORA»: a name, not words
      byWords = wordsReady && !isId ? findByWords(v).filter((r) => !direct.some((d) => d.href === r.href)) : [];
    const hits = [...direct, ...byWords];
    let n = 0;
    // what is called so comes first; when nothing is, the controls behind the requirements with these words do
    const groups = (direct.named ? [...SEARCH_GROUPS, "words"] : ["words", ...SEARCH_GROUPS]).map((g) => {
      const rows = hits.filter((r) => r.g === g);
      if (!rows.length) return "";
      return `<p class="hs-head">${esc(t("searchGroup_" + g))}</p>${rows.map((r) => `<a class="hs-row" role="option" id="hs-o${n++}" aria-selected="false" href="${r.href}"><span class="hs-id">${markHit(r.id, v)}</span><span>${markHit(r.name, v)}${r.n ? ` <small class="muted">${esc(fmt(t("searchWordsN"), r.n))}</small>` : ""}</span></a>`).join("")}`;
    }).join("");
    pop.innerHTML = `${hits.length ? `<p class="hs-count">${esc(fmt(t("searchCount"), hits.length, v))}</p>${groups}` : `<p class="hs-count">${esc(fmt(t("searchNone"), v))}</p>`}
        <a class="hs-all" role="option" id="hs-o${n}" aria-selected="false" href="sources#q=${encodeURIComponent(v)}">${esc(fmt(t("searchAll"), v))}</a>`;
    open(true);
  };
  q.addEventListener("focus", draw);
  q.addEventListener("input", draw);
  q.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (pop.hidden) draw(); setActive(active + (e.key === "ArrowDown" ? 1 : -1)); }
    else if (e.key === "Enter") {
      const os = options(), o = os[active >= 0 ? active : 0];
      if (o) { e.preventDefault(); go(o.getAttribute("href")); open(false); q.blur(); }
    } else if (e.key === "Escape") { open(false); q.blur(); }
  });
  // a click on a result navigates (mousedown keeps focus long enough for the link to work); leaving the box closes it
  pop.addEventListener("mousedown", (e) => { if (e.target.closest("a")) e.preventDefault(); });
  pop.addEventListener("click", (e) => { const a = e.target.closest("a"); if (a) { open(false); q.value = ""; } });
  box.addEventListener("focusout", () => setTimeout(() => { if (!box.contains(document.activeElement)) open(false); }, 0));
}
