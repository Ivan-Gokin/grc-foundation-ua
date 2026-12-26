// The map of the national cybersecurity system.
import { D, I18N, IN_EFFECT, L, S, SYSTEM_FW, esc, fmt, t } from "./core.js";
import { expandedSectors, sourceApplies, sourceRef, sourceTitle, typeLabel } from "./model.js";
import { writeHash } from "./route.js";

// ------------------------------------------------------------------ map of the national cybersecurity system
// Bands of bodies (actors.csv) above the organisation and its information systems. Every count and link is
// computed from the register, so the map follows the data. Relations (actor_relations.csv) are drawn only for
// the selected body, to keep the picture readable.
const MAP_BANDS = ["coord", "main", "other"];
// acts in force in the core register that put requirements on organisations
// (the same acts the list shows by default: no drafts, repealed, context or records management)
function actsIssuedBy(id) {
  const types = D.typesByActor[id] || [];
  return D.sources.filter((s) => s.scope === "core" && IN_EFFECT(s.status) && types.includes(s.type));
}
function forYou(list) {
  const exp = expandedSectors();
  return exp ? list.filter((s) => s.role === "requirements" && s.domain !== "records" && sourceApplies(s, exp)) : [];
}
const actorName = (a, short) => (short ? L(a, "short") || L(a, "label") : L(a, "label"));
function actorCard(a) {
  const issued = actsIssuedBy(a.id);
  const mine = forYou(issued);
  const addressed = (D.actorActs[a.id] || []).filter((r) => r.relation === "addressed").length;
  const kids = D.actors.filter((x) => x.parent === a.id);
  const facts = [
    issued.length ? fmt(t("mapIssues"), issued.length) : "",
    S.sectors.length && issued.length ? fmt(t("mapForYou"), mine.length) : "",
    addressed ? fmt(t("mapAddressed"), addressed) : "",
  ].filter(Boolean);
  return `<div class="actor${S.actor === a.id ? " is-sel" : ""}${S.sectors.length && issued.length && !mine.length ? " is-quiet" : ""}" data-actor-box="${esc(a.id)}">
      <button type="button" class="actor-btn" data-actor="${esc(a.id)}" aria-expanded="${S.actor === a.id}">
        <span class="actor-name">${esc(actorName(a))}</span>
        ${facts.length ? `<span class="actor-facts">${facts.map((x) => `<span>${esc(x)}</span>`).join("")}</span>` : ""}
      </button>
      ${kids.map((k) => `<button type="button" class="actor-kid${S.actor === k.id ? " is-sel" : ""}" data-actor="${esc(k.id)}" data-actor-box="${esc(k.id)}" aria-expanded="${S.actor === k.id}">${esc(actorName(k))}</button>`).join("")}
    </div>`;
}
function actorPanel(id) {
  const a = D.actorById[id];
  if (!a) return "";
  const actLink = (sid) => { const s = D.sourceById[sid]; return s ? `<a href="#/sources?act=${encodeURIComponent(s.id)}">${esc(sourceRef(s))}</a>` : esc(sid); };
  const relWord = (r, out) => t((out ? "mapRel_" : "mapRelIn_") + r.relation) || r.relation;
  const rels = D.actorRels.filter((r) => r.from === id || r.to === id).map((r) => {
    const out = r.from === id;
    const other = D.actorById[out ? r.to : r.from];
    const basis = r.source_id ? ` <span class="muted">(${actLink(r.source_id)}${L(r, "ref") ? ", " + esc(L(r, "ref")) : ""})</span>`
      : r.basis_url ? ` <span class="muted">(<a href="${esc(r.basis_url)}" target="_blank" rel="noopener">${esc(t("mapBasisDoc"))}</a>)</span>` : "";
    return `<li>${esc(relWord(r, out))} <button type="button" class="linklike" data-actor="${esc(other.id)}">${esc(actorName(other))}</button>${basis}</li>`;
  });
  const links = (rel) => (D.actorActs[id] || []).filter((r) => r.relation === rel).map((r) => `<li>${actLink(r.source_id)}${L(r, "ref") ? `, ${esc(L(r, "ref"))}` : ""} <span class="muted">${esc(sourceTitle(D.sourceById[r.source_id]) || "")}</span></li>`);
  const issued = actsIssuedBy(id);
  const types = (D.typesByActor[id] || []).filter((ty) => issued.some((s) => s.type === ty));
  const issuedLine = types.map((ty) => `<a href="#/sources?scope=core&type=${encodeURIComponent(ty)}">${esc(typeLabel(ty))}: ${issued.filter((s) => s.type === ty).length}</a>`).join(" · ");
  const mine = forYou(issued);
  const sec = (title, items) => (items.length ? `<h4>${esc(title)}</h4><ul>${items.join("")}</ul>` : "");
  return `<div class="actor-panel" id="actor-panel" role="region" aria-label="${esc(actorName(a))}">
      <div class="actor-panel-head"><h3>${esc(actorName(a))}</h3><button type="button" class="btn btn-quiet" data-actor-close>${esc(t("mapClose"))}</button></div>
      <p>${esc(L(a, "role"))}</p>
      ${L(a, "basis") ? `<p class="muted small"><b>${esc(t("mapBasis"))}:</b> ${esc(L(a, "basis"))}${a.url ? ` · <a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(t("mapBasisDoc"))}</a>` : ""}</p>` : ""}
      ${sec(t("mapRelations"), rels)}
      ${issuedLine ? `<h4>${esc(t("mapIssuesH"))}</h4><p>${issuedLine}${S.sectors.length ? ` <span class="muted">· ${esc(fmt(t("mapForYou"), mine.length))}</span>` : ""}</p>` : ""}
      ${sec(t("mapEstablishes"), links("establishes"))}
      ${sec(t("mapAddressedH"), links("addressed"))}
    </div>`;
}
export function sysBand() {
  const want = D.country.system_baselines.related;
  const rows = D.profiles.filter((p) => p.kind === "baseline").sort((a, b) => +a.sort - +b.sort).map((p) => {
    const n = D.b53.filter((c) => c[p.id] === "yes").length;
    const src = D.sourceById[p.source_id];
    const hit = S.sectors.some((s) => (want[p.id] || []).includes(s));
    return `<li class="sys-row${hit ? " is-on" : ""}"><span class="sys-info">${esc(L(p, "label"))}</span><span class="sys-arrow" aria-hidden="true">→</span>
        <span class="sys-prof">${src ? `<a href="#/sources?act=${encodeURIComponent(src.id)}">${esc(sourceRef(src))}</a>` : ""}</span><span class="sys-arrow" aria-hidden="true">→</span>
        <a class="sys-ctl" href="#/controls?fw=${SYSTEM_FW}&b=${encodeURIComponent(p.id)}">${esc(fmt(t("mapSysControls"), n))}</a></li>`;
  }).join("");
  return `<section class="band band-sys" aria-labelledby="band-sys"><h3 class="kc-sub" id="band-sys">${esc(t("mapBandSys"))}</h3>
      <p class="muted small">${esc(t("mapSysLead"))}</p><ul class="sys-rows">${rows}
      <li class="sys-row sys-none"><span class="sys-info">${esc(t("mapSysSecrets"))}</span><span class="sys-arrow" aria-hidden="true">→</span><span class="sys-prof muted">${esc(t("mapSysSecretsNote"))}</span></li></ul></section>`;
}
export function mapHtml() {
  const band = (b) => {
    const top = D.actors.filter((a) => a.band === b && !a.parent);
    const sel = D.actorById[S.actor];
    const selTop = sel && (sel.parent ? D.actorById[sel.parent] : sel);
    return `<section class="band band-${b}" aria-labelledby="band-${b}"><h3 class="band-title" id="band-${b}">${esc(t("mapBand_" + b))}${I18N.uk["mapBandNote_" + b] ? ` <span class="band-note">${esc(t("mapBandNote_" + b))}</span>` : ""}</h3>
        <div class="actors">${top.map(actorCard).join("")}</div>${selTop && selTop.band === b ? actorPanel(S.actor) : ""}</section>`;
  };
  const link = (k) => `<p class="band-link"><span aria-hidden="true">↓</span> ${esc(t(k))}</p>`;
  const draft = D.actors.some((a) => a.verified !== "yes") ? `<p class="notice small">${esc(t("mapDraft"))}</p>` : "";
  return `${draft}<p class="hint">${esc(t("mapPick"))}</p><div class="ncs-map" id="ncs-map">
      ${band("coord")}${link("mapLinkCoord")}${band("main")}${band("other")}${link("mapLinkReg")}
      <p class="band band-you"><b>${esc(t("mapBandOrg"))}</b> <a href="#/sources?scope=core">${esc(t("mapOrgList"))} →</a></p></div>`;
}
export function bindMap(main, redraw) {
  // the selected body's links: related bodies get a tag with the relation, the rest step back
  const tags = {};
  D.actorRels.filter((r) => r.from === S.actor || r.to === S.actor).forEach((r) => {
    const out = r.from === S.actor, other = out ? r.to : r.from;
    (tags[other] = tags[other] || []).push(t((out ? "mapTag_" : "mapTagIn_") + r.relation));
  });
  if (S.actor) main.querySelectorAll("[data-actor-box]").forEach((e) => {
    const id = e.dataset.actorBox;
    if (id === S.actor) return;
    const parentSel = D.actorById[id] && D.actorById[id].parent === S.actor;
    const kidSel = D.actorById[S.actor] && D.actorById[S.actor].parent === id;
    if (tags[id]) {
      e.classList.add("is-rel");
      const tag = `<span class="rel-tag">${esc([...new Set(tags[id])].join(" · "))}</span>`;
      (e.querySelector(".actor-btn") || e).insertAdjacentHTML("beforeend", tag);
    } else if (!parentSel && !kidSel) e.classList.add("is-dim");
  });
  main.querySelectorAll("[data-actor]").forEach((b) => b.addEventListener("click", () => {
    S.actor = S.actor === b.dataset.actor ? "" : b.dataset.actor;
    writeHash(); redraw();
    const p = main.querySelector("#actor-panel");
    if (p) p.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }));
  main.querySelectorAll("[data-actor-close]").forEach((b) => b.addEventListener("click", () => { S.actor = ""; writeHash(); redraw(); }));
}
