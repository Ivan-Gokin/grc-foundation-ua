// The maintainer's inbox of reviews.
import { D, L, S, app, esc, fmt, focusHeading, setTitle, store, t, uniq } from "./core.js";
import { csvCell, download } from "./files.js";
import { actHref, discussLinks, ghProfile, mappingHref } from "./links.js";
import { controlName, fwLabel, fwRow, sourceRef, verDate } from "./model.js";
import { renderOwner } from "./owner.js";
import { SC_FW } from "./scenarios.js";

// ------------------------------------------------------------------ review inbox (the maintainer's)
// Open verdicts from reviews/, grouped for a ruling, as engine/scripts/reviews.py inbox does. The maintainer records an
// outcome per verdict; it stays in this browser until downloaded as outcomes.csv for engine/scripts/reviews.py apply.
const INBOX_STATES = ["conflict", "agreed_fix", "needs_ruling", "stale", "orphaned", "ready", "checked_once"];
const IB = (() => { try { return JSON.parse(store.get("grc-inbox") || "{}") || {}; } catch (e) { return {}; } })();
IB.o = IB.o || {};
IB.by = IB.by === "control" ? "control" : "act";
IB.state = INBOX_STATES.includes(IB.state) ? IB.state : "";
const saveIB = () => store.set("grc-inbox", JSON.stringify(IB));
const verdictId = (r) => [r.file, r.provision_id, r.framework, r.control, (r.reviewer || "").toLowerCase()].join("|");
function inboxState(vs, m) {
  if (vs.some((v) => v.verdict === "missing")) return "needs_ruling"; // a proposal to add: its link may not exist yet
  if (!m) return "orphaned";
  const cur = vs.filter((v) => !v.stale);
  if (!cur.length) return "stale";
  const n = (x) => cur.filter((v) => v.verdict === x).length;
  const fixes = uniq(cur.filter((v) => v.verdict === "wrong" && v.proposed_control).map((v) => v.proposed_control));
  if ((n("correct") && n("wrong")) || fixes.length > 1) return "conflict";
  if (n("wrong") >= 2 && !n("correct") && !n("unsure") && fixes.length === 1) return "agreed_fix";
  if (n("wrong") || n("unsure")) return "needs_ruling";
  return n("correct") >= 2 ? "ready" : "checked_once";
}
function inboxData() {
  const items = [];
  let closed = 0;
  const reviewers = new Set();
  Object.entries(D.revByLink || {}).forEach(([k, per]) => {
    if (k.split("|")[1] === SC_FW) return; // risk scenario verdicts are shown on the scenario pages
    const all = Object.values(per);
    all.forEach((r) => reviewers.add((r.reviewer || "").toLowerCase()));
    closed += all.filter((r) => r.outcome).length;
    const open = all.filter((r) => !r.outcome);
    if (!open.length) return;
    const m = D.mapByKey[k];
    const [pid, fw, ctl] = k.split("|");
    const p = D.provById[pid];
    const src = p ? D.sourceById[p.source_id] : D.sourceById[pid.split(":")[0]];
    const vs = open.map((r) => ({ ...r, stale: !!(m && (m.date || "") > verDate(r.data_version)) }))
      .sort((a, b) => a.reviewer.localeCompare(b.reviewer));
    items.push({ k, m, p, src, pid, fw, ctl, vs, state: inboxState(vs, m) });
  });
  // the same re-mapping proposed on several links of one act: one decision may settle them all
  const pat = new Map();
  items.forEach((it) => it.vs.forEach((v) => {
    if (v.verdict !== "wrong" || !v.proposed_control || v.stale || !it.src) return;
    const key = [it.src.id, it.fw, it.ctl, v.proposed_control].join("|");
    const x = pat.get(key) || { src: it.src, fw: it.fw, from: it.ctl, to: v.proposed_control, items: new Set(), who: new Set() };
    x.items.add(it); x.who.add(v.reviewer);
    pat.set(key, x);
  }));
  const candidates = [...pat.values()].filter((x) => x.items.size >= 2).sort((a, b) => b.items.size - a.items.size);
  const multi = items.filter((it) => it.vs.filter((v) => !v.stale).length >= 2);
  const agree = multi.filter((it) => uniq(it.vs.filter((v) => !v.stale).map((v) => v.verdict)).length === 1).length;
  return { items, candidates, closed, reviewers: reviewers.size, multi: multi.length, agree };
}

// the two queues of the inbox: verdicts from the reviews, and the questions the AI reviews left to the owner
export const inboxTabs = () => `<p class="ib-tabs">${[["reviews", "ibTabReviews", ""], ["owner", "ibTabOwner", "&tab=owner"]].map(([k, label, q]) =>
  S.ibTab === k ? `<b aria-current="page">${esc(t(label))}</b>` : `<a href="#/inbox?lang=${S.lang}${q}">${esc(t(label))}</a>`).join("")}</p>`;
export function renderInbox() {
  if (S.ibTab === "owner") { renderOwner(); return; }
  setTitle(t("ibTitle"));
  const d = inboxData();
  const count = (st) => d.items.filter((it) => it.state === st).length;
  const ruling = count("conflict") + count("agreed_fix") + count("needs_ruling");
  const openVerdicts = d.items.reduce((n, it) => n + it.vs.length, 0);
  const recorded = Object.keys(IB.o).length;
  const tile = (n, label, cls) => `<div class="rv-tile rv-tile-${cls}"><b>${n}</b><span>${esc(label)}</span></div>`;
  const shown = d.items.filter((it) => !IB.state || it.state === IB.state);
  const sections = INBOX_STATES.filter((st) => (!IB.state || IB.state === st) && count(st)).map((st) => {
    const group = shown.filter((it) => it.state === st);
    const body = inboxGroups(group);
    const calm = st === "ready" || st === "checked_once";
    return `<section class="ib-state ib-${st}"><h2>${esc(t("ib_" + st))} <span class="muted">${group.length}</span></h2><p class="hint">${esc(t("ibHint_" + st))}</p>
        ${calm && !IB.state ? `<details><summary>${esc(fmt(t("ibShow"), group.length))}</summary>${body}</details>` : body}</section>`;
  }).join("");
  app.innerHTML = `<article class="page review inbox">
      <p class="crumbs"><a href="#/contribute?lang=${S.lang}">${esc(t("navContribute"))}</a> › ${esc(t("ibTitle"))}</p>
      <h1>${esc(t("ibTitle"))} <span class="mp-id">${esc(D.meta ? D.meta.version : "")}</span></h1>
      ${inboxTabs()}
      <p class="lead">${esc(t("ibLead"))}</p>
      <div class="rv-tiles">${tile(openVerdicts, fmt(t("ibTileOpen"), d.reviewers), "muted")}${tile(d.items.length, fmt(t("ibTileLinks"), D.mappings.length.toLocaleString(S.lang === "uk" ? "uk-UA" : "en-GB")), "muted")}${tile(ruling, t("ibTileRuling"), "bad")}${tile(d.multi ? Math.round((d.agree / d.multi) * 100) + "%" : "—", fmt(t("ibTileAgree"), d.multi), "ok")}</div>
      ${d.closed ? `<p class="hint">${esc(fmt(t("ibClosed"), d.closed))}</p>` : ""}
      <div class="rv-layout ib-layout">
        <nav class="rv-aside ib-nav" aria-label="${esc(t("ibFilter"))}">
          <div class="ib-by" role="group" aria-label="${esc(t("ibGroupBy"))}">${["act", "control"].map((b) =>
          `<button type="button" class="rv-pill" data-by="${b}" aria-pressed="${IB.by === b}">${esc(t("ibBy_" + b))}</button>`).join("")}</div>
          <ul class="ib-states"><li><button type="button" class="link-btn${IB.state ? "" : " is-on"}" data-st="">${esc(t("ibAll"))} <span>${d.items.length}</span></button></li>
          ${INBOX_STATES.map((st) => `<li><button type="button" class="link-btn${IB.state === st ? " is-on" : ""}" data-st="${st}"${count(st) ? "" : " disabled"}>${esc(t("ib_" + st))} <span>${count(st)}</span></button></li>`).join("")}</ul>
        </nav>
        <div class="ib-main">
          ${d.candidates.map(candidateHtml).join("")}
          ${sections || `<p class="empty">${esc(t("ibEmpty"))}</p>`}
        </div>
      </div>
      <section class="rv-box ib-round" aria-live="polite">${roundHtml(d)}</section>
      </article>`;
  bindInbox(d);
  focusHeading();
}
// by act: act, then control; by control: control across acts, then act
function inboxGroups(group) {
  const outer = new Map();
  group.forEach((it) => {
    const ctlKey = `${it.fw}|${it.ctl}`;
    const actKey = it.src ? it.src.id : it.pid.split(":")[0];
    const [a, b] = IB.by === "control" ? [ctlKey, actKey] : [actKey, ctlKey];
    if (!outer.has(a)) outer.set(a, new Map());
    const inner = outer.get(a);
    if (!inner.has(b)) inner.set(b, []);
    inner.get(b).push(it);
  });
  const ctlHead = (key) => { const [fw, ctl] = key.split("|"); const c = (D.controlById[fw] || {})[ctl];
    return `<b class="ib-ctl">${esc(ctl)}</b> ${c ? esc(controlName(fw, c)) : ""} <span class="muted">· ${esc(fwLabel(fwRow(fw)))}</span>`; };
  const actHead = (id) => { const src = D.sourceById[id]; return src ? `<a href="${actHref(src)}">${esc(sourceRef(src))}</a>` : esc(id); };
  return [...outer.entries()].sort((x, y) => x[0].localeCompare(y[0])).map(([a, inner]) =>
    `<div class="ib-group"><h3>${IB.by === "control" ? ctlHead(a) : actHead(a)}</h3>${[...inner.entries()].map(([b, its]) =>
      `<p class="ib-sub">${IB.by === "control" ? actHead(b) : ctlHead(b)}</p>${its.map(inboxCard).join("")}`).join("")}</div>`).join("");
}
function inboxCard(it) {
  const head = it.p
    ? `<span>${esc(L(it.p, "ref"))}</span> <code>${esc(it.pid)}</code>${it.m ? ` · <a href="${mappingHref(it.m)}">${esc(t("rvDetails"))}</a>` : ""}${it.src ? discussLinks(it.src, " · ") : ""}`
    : `<code>${esc(it.pid)}</code> · ${esc(t("ibGone"))}`;
  const rows = it.vs.map((v) => {
    const id = verdictId(v), o = IB.o[id] || {};
    const kind = (o.o || "").split(":")[0];
    return `<tr><td><a href="${esc(ghProfile(v.reviewer))}" target="_blank" rel="noopener">${esc(v.reviewer)}</a>${v.credit ? `<br><span class="hint">${esc(v.credit)}</span>` : ""}</td>
        <td><span class="badge rv-b-${esc(v.verdict)}">${esc(t("rv_" + v.verdict))}</span>${v.stale ? ` <span class="badge rv-b-changed">${esc(t("rvChanged"))}</span>` : ""}</td>
        <td>${v.proposed_control ? `→ <b>${esc(v.proposed_control)}</b> ` : ""}${esc(v.comment)}<br><span class="hint">${esc(v.data_version)} · ${esc(v.file)}</span></td>
        <td class="ib-outcome"><label class="sr-only" for="o-${esc(id)}">${esc(t("ibOutcome"))}</label>
          <select id="o-${esc(id)}" data-oid="${esc(id)}">${["", "accepted", "rejected", "superseded"].map((x) =>
          `<option value="${x}"${kind === x ? " selected" : ""}>${esc(x ? t("mpOutcome_" + x) : t("ibOpen"))}</option>`).join("")}</select>
          ${kind === "superseded" ? `<input type="text" data-dec="${esc(id)}" value="${esc((o.o || "").split(":")[1] || "")}" placeholder="${esc(t("ibDecisionId"))}" aria-label="${esc(t("ibDecisionId"))}" list="ib-decisions">` : ""}
          ${kind ? `<input type="text" data-note="${esc(id)}" value="${esc(o.note || "")}" placeholder="${esc(t("ibNote"))}" aria-label="${esc(t("ibNote"))}">` : ""}</td></tr>`;
  }).join("");
  return `<article class="rv-card ib-card ib-card-${it.state}"><p class="ib-card-head">${head}</p>
      <div class="table-wrap"><table class="rv-table"><tbody>${rows}</tbody></table></div>
      <p class="rv-actions"><button type="button" class="btn" data-all="${esc(it.k)}" data-o="accepted">${esc(t(it.state === "agreed_fix" ? "ibAcceptFix" : "ibAcceptAll"))}</button>
        <button type="button" class="btn" data-all="${esc(it.k)}" data-o="rejected">${esc(t("ibRejectAll"))}</button></p></article>`;
}
function candidateHtml(c) {
  const its = [...c.items];
  return `<section class="ib-cand"><div><b>${esc(fmt(t("ibCandH"), its.length))}</b>
      <p>${esc(sourceRef(c.src))}: ${esc(c.from)} → ${esc(c.to)} · ${esc(its.map((it) => L(it.p, "ref")).join("; "))} · ${esc([...c.who].join(", "))}</p></div>
      <details><summary class="btn">${esc(t("ibDraft"))}</summary><p class="hint">${esc(t("ibDraftHint"))}</p><textarea readonly rows="3" class="rv-pre">${esc(decisionDraft(c))}</textarea></details></section>`;
}
// a row for data/decisions.csv the maintainer completes and adds; its id then closes the verdicts as superseded
function decisionDraft(c) {
  const its = [...c.items];
  const n = Object.values(D.decById).filter((x) => /^REV-R\d+$/.test(x.id)).length + 1;
  const refs = (lang) => its.map((it) => it.p[`ref_${lang}`] || it.p.ref_uk).join("; ");
  const why = uniq(its.flatMap((it) => it.vs.filter((v) => v.verdict === "wrong" && v.proposed_control === c.to).map((v) => v.comment)).filter(Boolean)).join(" / ");
  const uk = `${c.src.short_ref_uk || c.src.id}, ${refs("uk")}: зіставлення з ${c.from} замінити на ${c.to}. [Обґрунтування] (рецензії: ${why})`;
  const en = `${c.src.short_ref_en || c.src.short_ref_uk || c.src.id}, ${refs("en")}: map to ${c.to} instead of ${c.from}. [Reasoning] (reviews: ${why})`;
  return [["id", "kind", "status", "date", "statement_uk", "statement_en"], [`REV-R${n}`, "assumption", "proposed", new Date().toISOString().slice(0, 10), uk, en]]
    .map((r) => r.map(csvCell).join(",")).join("\n");
}
function roundRows() {
  const byId = new Map();
  (D.reviews || []).forEach((r) => byId.set(verdictId(r), r));
  return Object.entries(IB.o).map(([id, o]) => ({ r: byId.get(id), o })).filter((x) => x.r && x.o.o && !/:$/.test(x.o.o));
}
function roundHtml() {
  const rows = roundRows();
  const fixes = uniq(rows.filter((x) => x.o.o === "accepted" && x.r.verdict === "wrong" && x.r.proposed_control)
    .map((x) => `${x.r.provision_id} · ${x.r.control} → ${x.r.proposed_control}`));
  return `<h2>${esc(t("ibRoundH"))}</h2>
      <p>${esc(fmt(t("ibRoundCount"), rows.length))}</p>
      ${fixes.length ? `<p><b>${esc(t("ibRoundFixes"))}</b></p><ul class="ib-fixes">${fixes.map((f) => `<li><code>${esc(f)}</code></li>`).join("")}</ul>` : ""}
      <p class="rv-actions"><button type="button" class="btn btn-primary" id="ib-dl"${rows.length ? "" : " disabled"}>${esc(t("ibRoundDl"))}</button>
        <button type="button" class="link-btn" id="ib-clear"${Object.keys(IB.o).length ? "" : " disabled"}>${esc(t("ibRoundClear"))}</button></p>
      <p class="hint">${esc(t("ibRoundHow"))}</p><pre class="rv-pre">python3 engine/scripts/reviews.py apply outcomes.csv --dry-run
python3 engine/scripts/reviews.py apply outcomes.csv
python3 engine/scripts/reviews.py ops --out ops.jsonl
REVIEW_BY="human review" python3 ua/tools/review/apply_ops.py . ops.jsonl</pre>`;
}
function bindInbox() {
  // redraw after the event has finished (a change fires on blur), keeping the scroll position
  let queued = false;
  const again = () => {
    saveIB();
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; const y = window.scrollY; renderInbox(); window.scrollTo(0, y); }, 0);
  };
  app.querySelectorAll("[data-by]").forEach((b) => { b.onclick = () => { IB.by = b.dataset.by; again(); }; });
  app.querySelectorAll("[data-st]").forEach((b) => { b.onclick = () => { IB.state = b.dataset.st; again(); }; });
  app.querySelectorAll("[data-oid]").forEach((s) => {
    s.onchange = () => {
      const id = s.dataset.oid;
      if (!s.value) delete IB.o[id];
      else IB.o[id] = { ...(IB.o[id] || {}), o: s.value === "superseded" ? "superseded:" : s.value };
      again();
    };
  });
  app.querySelectorAll("[data-dec]").forEach((x) => { x.onchange = () => { IB.o[x.dataset.dec].o = `superseded:${x.value.trim()}`; again(); }; });
  app.querySelectorAll("[data-note]").forEach((x) => { x.oninput = () => { IB.o[x.dataset.note].note = x.value; saveIB(); }; });
  app.querySelectorAll("[data-all]").forEach((b) => {
    b.onclick = () => {
      Object.values((D.revByLink || {})[b.dataset.all] || {}).filter((r) => !r.outcome).forEach((r) => {
        const id = verdictId(r);
        IB.o[id] = { ...(IB.o[id] || {}), o: b.dataset.o };
      });
      again();
    };
  });
  const dl = app.querySelector("#ib-dl");
  if (dl) dl.onclick = () => {
    const head = ["file", "provision_id", "framework", "control", "reviewer", "outcome", "note"];
    const rows = roundRows().map(({ r, o }) => [r.file, r.provision_id, r.framework, r.control, r.reviewer, o.o, (o.note || "").trim()]);
    download("outcomes.csv", [head, ...rows].map((x) => x.map(csvCell).join(",")).join("\n") + "\n", "text/csv;charset=utf-8");
  };
  const clear = app.querySelector("#ib-clear");
  if (clear) clear.onclick = () => { IB.o = {}; again(); };
  if (!document.getElementById("ib-decisions")) {
    const dlist = document.createElement("datalist");
    dlist.id = "ib-decisions";
    dlist.innerHTML = Object.values(D.decById).map((x) => `<option value="${esc(x.id)}"></option>`).join("");
    document.body.appendChild(dlist);
  }
}
