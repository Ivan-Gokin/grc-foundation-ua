// The search field in the header.
import { D, L, S, esc, fmt, t } from "./core.js";
import { controlName, reqStats, shortRef } from "./model.js";
import { scData } from "./scenarios.js";

// ------------------------------------------------------------------ search in the header
// One field for the reference: acts, ISO/IEC 27001 and NIST CSF 2.0 controls, risk scenarios. Empty, it offers the four
// parts of the reference and a few example queries; typing lists matches by group; Enter opens the highlighted one,
// and the last line searches every provision of every act (the acts page with q). Everything is in the browser already.
let searchIx = null, searchLang = "";
export const actsMenuLine = () => { const s = reqStats(); return fmt(t("navSourcesD"), s.done.length, s.open, s.closed.length, (D.sources || []).length); };
export const normQ = (x) => String(x || "").toLowerCase().replace(/[’'ʼ`]/g, "'").replace(/\s+/g, " ").trim();
function searchIndex() {
  if (searchIx && searchLang === S.lang && (searchIx.sc || !scData)) return searchIx;
  searchLang = S.lang;
  // an act shows what it is about: its title, or the first sentence of its description when the title is only the formal
  // «Постанова … № 95»; both are searched
  const about = (x) => { const ti = L(x, "title") || "", de = (L(x, "description") || "").split(/(?<=\.)\s/)[0];
    return /№|No\./.test(ti) && de ? de.replace(/\.$/, "") : ti; };
  const acts = D.sources.map((x) => ({ g: "acts", id: shortRef(x), name: about(x), extra: `${L(x, "title")} ${L(x, "description")}`, href: `#/sources?act=${encodeURIComponent(x.id)}` }));
  const ctl = (fw, g) => (D.controls[fw] || []).filter((c) => ["control", "subcategory", "requirement"].includes(c.level))
    .map((c) => ({ g, id: c.id, name: controlName(fw, c), href: `#/controls?fw=${fw}&all=1&drafts=1&only=0&q=${encodeURIComponent(c.id)}` }));
  const sc = scData ? scData.scenarios.map((x) => ({ g: "sc", id: x.id, name: x["title_" + S.lang] || x.title_uk, href: `#/scenarios?id=${encodeURIComponent(x.id)}` })) : [];
  const all = [...acts, ...ctl("iso27001-2022", "iso"), ...ctl("csf-2.0", "csf"), ...sc];
  all.forEach((r) => { r.key = normQ(`${r.id} ${r.name} ${r.extra || ""}`); r.idk = normQ(r.id); });
  searchIx = { all, sc: !!scData };
  return searchIx;
}
const SEARCH_GROUPS = ["acts", "iso", "csf", "sc"];
function searchFind(q) {
  const words = normQ(q).split(" ").filter(Boolean);
  if (!words.length) return [];
  const hits = searchIndex().all.filter((r) => words.every((w) => r.key.includes(w)));
  const score = (r) => { const nm = normQ(`${r.id} ${r.name}`);
    return r.idk === normQ(q) ? 0 : r.idk.startsWith(words[0]) ? 1 : normQ(r.name).startsWith(words[0]) ? 2 : words.every((w) => nm.includes(w)) ? 3 : 4; };
  return SEARCH_GROUPS.flatMap((g) => hits.filter((r) => r.g === g).sort((a, b) => score(a) - score(b) || a.id.localeCompare(b.id, undefined, { numeric: true })).slice(0, 5));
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
  let active = -1;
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
    if (!v) {
      const card = (href, k, d) => `<a class="hs-card" href="${href}"><b>${esc(t(k))}</b><span>${esc(d)}</span></a>`;
      pop.innerHTML = `<p class="hs-head">${esc(t("searchBrowse"))}</p><div class="hs-cards">
            ${card("#/sources", "navSources", actsMenuLine())}${card("#/controls", "navControls", t("navControlsD"))}
            ${card("#/scenarios", "navScenarios", t("navScenariosD"))}${card("#/about#about-ncs", "navMap", t("navMapD"))}</div>
          <p class="hs-head">${esc(t("searchTry"))}</p><p class="hs-try">${t("searchExamples").split("|").map((x) => `<button type="button" class="link-btn" data-try="${esc(x)}">${esc(x)}</button>`).join(" · ")}</p>`;
      pop.querySelectorAll("[data-try]").forEach((b) => b.addEventListener("mousedown", (e) => { e.preventDefault(); q.value = b.dataset.try; draw(); }));
      open(true);
      return;
    }
    const hits = searchFind(v);
    let n = 0;
    const groups = SEARCH_GROUPS.map((g) => {
      const rows = hits.filter((r) => r.g === g);
      if (!rows.length) return "";
      return `<p class="hs-head">${esc(t("searchGroup_" + g))}</p>${rows.map((r) => `<a class="hs-row" role="option" id="hs-o${n++}" aria-selected="false" href="${r.href}"><span class="hs-id">${markHit(r.id, v)}</span><span>${markHit(r.name, v)}</span></a>`).join("")}`;
    }).join("");
    pop.innerHTML = `${hits.length ? `<p class="hs-count">${esc(fmt(t("searchCount"), hits.length, v))}</p>${groups}` : `<p class="hs-count">${esc(fmt(t("searchNone"), v))}</p>`}
        <a class="hs-all" role="option" id="hs-o${n}" aria-selected="false" href="#/sources?q=${encodeURIComponent(v)}">${esc(fmt(t("searchAll"), v))}</a>`;
    open(true);
  };
  q.addEventListener("focus", draw);
  q.addEventListener("input", draw);
  q.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (pop.hidden) draw(); setActive(active + (e.key === "ArrowDown" ? 1 : -1)); }
    else if (e.key === "Enter") {
      const os = options(), o = os[active >= 0 ? active : 0];
      if (o) { e.preventDefault(); location.hash = o.getAttribute("href"); open(false); q.blur(); }
    } else if (e.key === "Escape") { open(false); q.blur(); }
  });
  // a click on a result navigates (mousedown keeps focus long enough for the link to work); leaving the box closes it
  pop.addEventListener("mousedown", (e) => { if (e.target.closest("a")) e.preventDefault(); });
  pop.addEventListener("click", (e) => { const a = e.target.closest("a"); if (a) { location.hash = a.getAttribute("href"); open(false); q.value = ""; } });
  box.addEventListener("focusout", () => setTimeout(() => { if (!box.contains(document.activeElement)) open(false); }, 0));
}
