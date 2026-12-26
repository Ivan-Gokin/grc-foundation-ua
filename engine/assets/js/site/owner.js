// owner
import { D, S, app, esc, fmt, focusHeading, loadCsv, setTitle, store, t } from "./core.js";
import { download } from "./files.js";
import { inboxTabs } from "./inbox.js";
import { actHref } from "./links.js";
import { sourceRef } from "./model.js";

// ------------------------------------------------------------------ owner's decisions (data/owner_questions.csv)
// What a review could not settle without the owner: a register code, the scope of the set, a rule for all acts, a
// text to add, or a reading of the law. The owner records a decision here; it stays in this browser until the
// file is downloaded and committed (ua/tools/review/owner_questions.py keeps recorded decisions when it adds questions).
const OQ_KINDS = ["реєстр", "обсяг", "правило", "джерело", "тлумачення"];
const OQ = (() => { try { return JSON.parse(store.get("grc-owner") || "{}") || {}; } catch (e) { return {}; } })();
OQ.d = OQ.d || {};
OQ.kind = OQ_KINDS.includes(OQ.kind) ? OQ.kind : "";
OQ.status = ["open", "decided", "dropped", "all"].includes(OQ.status) ? OQ.status : "open";
const saveOQ = () => store.set("grc-owner", JSON.stringify(OQ));
let oqRows = null;
const oqState = (r) => Object.assign({ status: r.status, decision_uk: r.decision_uk, decided: r.decided }, OQ.d[r.id] || {});
export function renderOwner() {
  setTitle(t("oqTitle"));
  if (!oqRows) {
    app.innerHTML = `<article class="page review inbox"><h1>${esc(t("ibTitle"))}</h1>${inboxTabs()}<p class="hint">${esc(t("paraLoading"))}</p></article>`;
    loadCsv("owner_questions.csv").then((rows) => { oqRows = rows; }).catch(() => { oqRows = []; })
      .then(() => { if (S.view === "inbox" && S.ibTab === "owner") renderOwner(); });
    return;
  }
  const rows = oqRows.map((r) => ({ r, st: oqState(r) }));
  const byStatus = (x) => OQ.status === "all" || x.st.status === OQ.status;
  const shown = rows.filter((x) => byStatus(x) && (!OQ.kind || x.r.kind === OQ.kind));
  const kindN = (k) => rows.filter((x) => byStatus(x) && x.r.kind === k).length;
  const changed = Object.keys(OQ.d).filter((id) => rows.some((x) => x.r.id === id)).length;
  const actLinks = (ids) => ids.split(/[;,]\s*/).filter(Boolean).map((id) => (D.sourceById[id] ? `<a href="${actHref(D.sourceById[id])}">${esc(sourceRef(D.sourceById[id]))}</a>` : esc(id))).join(", ");
  const groups = new Map();
  shown.forEach((x) => { const k = x.r.act || "—"; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
  const card = ({ r, st }) => `<article class="rv-card oq-card oq-${esc(st.status)}" id="oq-${esc(r.id)}">
      <p class="ib-card-head"><code>${esc(r.id)}</code> <span class="badge oq-kind">${esc(t("oqKind_" + r.kind))}</span>${r.review ? ` <span class="hint">${esc(fmt(t("oqReview"), r.review))}</span>` : ""}</p>
      ${r.provisions ? `<p class="hint">${esc(t("oqWhere"))}: <span lang="uk">${esc(r.provisions)}</span></p>` : ""}
      <p class="oq-q" lang="uk">${esc(r.question_uk)}</p>
      <details><summary>${esc(t("oqBasis"))}</summary><p lang="uk">${esc(r.basis_uk)}</p>${r.refs ? `<p class="hint">${esc(t("oqRefs"))}: ${esc(r.refs.split(";").join(", "))}</p>` : ""}</details>
      <div class="oq-decide">
        <label>${esc(t("oqStatus"))} <select data-oq="${esc(r.id)}" data-f="status">${["open", "decided", "dropped"].map((v) => `<option value="${v}"${st.status === v ? " selected" : ""}>${esc(t("oqSt_" + v))}</option>`).join("")}</select></label>
        <label class="oq-dec">${esc(t("oqDecision"))}<textarea rows="2" data-oq="${esc(r.id)}" data-f="decision_uk" lang="uk">${esc(st.decision_uk || "")}</textarea></label>
        ${st.decided ? `<span class="hint">${esc(st.decided)}</span>` : ""}</div></article>`;
  app.innerHTML = `<article class="page review inbox owner">
      <p class="crumbs"><a href="#/contribute?lang=${S.lang}">${esc(t("navContribute"))}</a> › ${esc(t("ibTitle"))}</p>
      <h1>${esc(t("ibTitle"))} <span class="mp-id">${esc(D.meta ? D.meta.version : "")}</span></h1>
      ${inboxTabs()}
      <p class="lead">${esc(t("oqLead"))}</p>
      <div class="rv-tiles">${OQ_KINDS.map((k) => `<div class="rv-tile rv-tile-muted"><b>${kindN(k)}</b><span>${esc(t("oqKind_" + k))}</span></div>`).join("")}</div>
      <div class="rv-layout ib-layout">
        <nav class="rv-aside ib-nav" aria-label="${esc(t("ibFilter"))}">
          <label class="field"><span>${esc(t("oqStatus"))}</span><select id="oq-status">${["open", "decided", "dropped", "all"].map((v) => `<option value="${v}"${OQ.status === v ? " selected" : ""}>${esc(t("oqSt_" + v))} (${v === "all" ? rows.length : rows.filter((x) => x.st.status === v).length})</option>`).join("")}</select></label>
          <ul class="ib-states"><li><button type="button" class="link-btn${OQ.kind ? "" : " is-on"}" data-kind="">${esc(t("ibAll"))} <span>${OQ_KINDS.reduce((n, k) => n + kindN(k), 0)}</span></button></li>
          ${OQ_KINDS.map((k) => `<li><button type="button" class="link-btn${OQ.kind === k ? " is-on" : ""}" data-kind="${k}" title="${esc(t("oqKindHint_" + k))}">${esc(t("oqKind_" + k))} <span>${kindN(k)}</span></button></li>`).join("")}</ul>
          ${OQ.kind ? `<p class="hint">${esc(t("oqKindHint_" + OQ.kind))}</p>` : ""}
        </nav>
        <div class="ib-main">${[...groups.entries()].map(([act, xs]) => `<div class="ib-group"><h3>${actLinks(act)} <span class="muted">${xs.length}</span></h3>${xs.map(card).join("")}</div>`).join("") || `<p class="empty">${esc(t("oqEmpty"))}</p>`}</div>
      </div>
      <section class="rv-box ib-round"><p>${esc(fmt(t("oqChanged"), changed))}</p>
        <p><button type="button" class="btn btn-primary" id="oq-dl"${changed ? "" : " disabled"}>${esc(t("oqDownload"))}</button>
        <button type="button" class="btn btn-quiet" id="oq-clear"${changed ? "" : " hidden"}>${esc(t("oqClear"))}</button></p><p class="hint">${esc(t("oqHow"))}</p></section>
      </article>`;
  app.querySelector("#oq-status").onchange = (e) => { OQ.status = e.target.value; saveOQ(); renderOwner(); };
  app.querySelectorAll("button[data-kind]").forEach((b) => { b.onclick = () => { OQ.kind = b.dataset.kind; saveOQ(); renderOwner(); }; });
  app.querySelectorAll("[data-oq]").forEach((el) => {
    el.onchange = () => {
      const r = oqRows.find((x) => x.id === el.dataset.oq);
      const cur = Object.assign(oqState(r), { [el.dataset.f]: el.value });
      if (cur.status !== "open" && !cur.decided) cur.decided = new Date().toISOString().slice(0, 10);
      if (cur.status === "open") cur.decided = "";
      const same = cur.status === r.status && cur.decision_uk === r.decision_uk && cur.decided === r.decided;
      if (same) delete OQ.d[r.id]; else OQ.d[r.id] = cur;
      saveOQ();
      // the card stays where it is (a filter on «open» would hide it before the decision is typed); the counts follow
      const card = el.closest(".oq-card");
      card.className = `rv-card oq-card oq-${cur.status}`;
      const n = app.querySelector(".ib-round p"); if (n) n.textContent = fmt(t("oqChanged"), Object.keys(OQ.d).length);
      app.querySelector("#oq-dl").disabled = !Object.keys(OQ.d).length;
      app.querySelector("#oq-clear").hidden = !Object.keys(OQ.d).length;
    };
  });
  const dl = app.querySelector("#oq-dl");
  if (dl) dl.onclick = () => {
    const fields = Object.keys(oqRows[0] || {}).filter((k) => !k.startsWith("_"));
    // no BOM: this file goes back into data/, which engine/scripts/validate.py checks
    const text = Papa.unparse(oqRows.map((r) => { const o = {}; fields.forEach((f) => (o[f] = r[f])); return Object.assign(o, OQ.d[r.id] || {}); }), { columns: fields, newline: "\n" }) + "\n";
    download("owner_questions.csv", text, "text/csv;charset=utf-8");
  };
  const clr = app.querySelector("#oq-clear");
  if (clr) clr.onclick = () => { OQ.d = {}; saveOQ(); renderOwner(); };
  focusHeading();
}
