// Values set by law: deadlines, frequencies, minimums.
import { CFG, D, L, S, app, esc, fmt, focusHeading, setTitle, t } from "./core.js";
import { bindMore, isNarrow, moreHtml, winSig, winTake } from "./lists.js";
import { prmProfs, sourceRef } from "./model.js";
import { normQ } from "./search.js";

const PRM_MIN = { minute: 1, hour: 60, day: 1440, working_day: 1440, week: 10080, month: 43200, year: 525600 };
const PRM_KINDS = ["deadline", "frequency", "retention", "minimum", "maximum"];
const PS = { only: true, act: "incidents", kind: "", q: "" };
export const prmAct = (r) => r.provision_id.split(":")[0];
export const prmVal = (r) => `${{ "<=": "≤ ", ">=": "≥ " }[r.operator] || ""}${r.value} ${t("prmU_" + r.unit)}`;
export const prmSize = (r) => +r.value * (PRM_MIN[r.unit] || 1);
function prmProfiles(rows) {
  const b53 = Object.fromEntries(D.b53.map((c) => [c.id, c]));
  const by = new Map();
  rows.filter((r) => prmProfs().some((p) => p[0] === prmAct(r)) && r.measure).forEach((r) => {
    const k = `${r.measure}|${r.kind}`;
    if (!by.has(k)) by.set(k, { measure: r.measure, kind: r.kind, subject: r.subject, cells: {} });
    const col = prmProfs().find((p) => p[0] === prmAct(r))[1];
    (by.get(k).cells[col] = by.get(k).cells[col] || []).push(r);
  });
  return [...by.values()].map((x) => {
    const ctl = b53[x.measure.split(" ")[0]] || {};
    const sig = prmProfs().map(([, col]) => (x.cells[col] ? x.cells[col].map((r) => `${r.operator}${r.value}${r.unit}`).sort().join(";") : ctl[col] === "yes" ? "org" : "none"));
    // values differ: among the profiles that have the control, not all set the same number (or one sets none)
    const valueDiffer = new Set(sig.filter((x) => x !== "none")).size > 1;
    return { ...x, ctl, sig, differ: new Set(sig).size > 1, valueDiffer };
  }).sort((a, b) => (b.valueDiffer - a.valueDiffer) || (b.differ - a.differ) || a.measure.localeCompare(b.measure, "en", { numeric: true }));
}
export function renderParameters() {
  setTitle(t("prmTitle"));
  const rows = D.params || [];
  const repo = (CFG.repoUrl || "").replace(/\/$/, "");
  const doc = repo ? `${repo}/blob/${CFG.branch || "main"}/docs/parameters-conflicts.md` : "";
  app.innerHTML = `<article class="page prm-page"><h1>${esc(t("prmTitle"))}</h1>
      <p class="lead">${esc(t("prmLede"))}</p>
      <p class="notice">${esc(t("prmAi"))}${S.lang === "en" ? " " + esc(t("prmUkOnly")) : ""}</p>
      <p class="exports"><a class="btn btn-primary" href="data/parameters.csv" download>${esc(t("prmDownload"))}</a>${doc ? ` <a class="btn btn-quiet" href="${esc(doc)}" target="_blank" rel="noopener">${esc(t("prmConflicts"))}</a>` : ""}</p>
      ${rows.length ? `<section id="prm-prof"></section><section id="prm-all"></section>` : `<p class="empty">${esc(t("prmNone"))}</p>`}</article>`;
  focusHeading();
  if (!rows.length) return;
  drawPrmProfiles(rows);
  drawPrmTable(rows);
}
function drawPrmProfiles(rows) {
  const box = document.getElementById("prm-prof");
  const all = prmProfiles(rows);
  const list = PS.only ? all.filter((x) => x.differ) : all;
  const cell = (x, col) => {
    const rs = x.cells[col];
    if (!rs) return `<span class="muted">${esc(t(x.ctl[col] === "yes" ? "prmOrg" : "prmNotIn"))}</span>`;
    return rs.slice().sort((a, b) => prmSize(a) - prmSize(b)).map((r) => `<b>${esc(prmVal(r))}</b>${rs.length > 1 && r.condition_uk ? ` <span class="muted small">(${esc(r.condition_uk)})</span>` : ""}`).join("<br>");
  };
  // on a phone the side-by-side table starts folded under its heading: the list of every value below is the page's body
  const open = PS.profOpen === undefined ? !isNarrow() : PS.profOpen;
  box.innerHTML = `<details class="prm-fold" id="prm-prof-fold"${open ? " open" : ""}><summary><h2>${esc(t("prmProfilesH"))}</h2> <span class="muted">(${list.length})</span></summary><p class="hint">${esc(t("prmProfilesHint"))}</p>
      <p><label class="toggle"><input type="checkbox" id="prm-only"${PS.only ? " checked" : ""}> ${esc(fmt(t("prmOnlyDiff"), all.filter((x) => x.differ).length, all.length))}</label></p>
      <div class="table-wrap"><table class="system prm-prof">
        <thead><tr><th scope="col">${esc(t("prmColMeasure"))}</th>${prmProfs().map(([, col]) => `<th scope="col">${esc(t("prmCol_" + col))}</th>`).join("")}</tr></thead>
        <tbody>${list.map((x) => `<tr${x.valueDiffer ? ' class="prm-diff"' : ""}><th scope="row"><span class="ctl-id">${esc(x.measure)}</span><span class="ctl-name">${esc(x.subject)}</span><span class="muted small block">${esc(t("prmKind_" + x.kind))}</span></th>
          ${prmProfs().map(([, col]) => `<td data-label="${esc(t("prmCol_" + col))}">${cell(x, col)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`;
  box.querySelector("#prm-only").onchange = (e) => { PS.only = e.target.checked; drawPrmProfiles(rows); };
  const fold = box.querySelector("#prm-prof-fold");
  fold.addEventListener("toggle", () => { PS.profOpen = fold.open; });
}
function drawPrmTable(rows) {
  const box = document.getElementById("prm-all");
  const acts = [...new Set(rows.map(prmAct))].sort((a, b) => rows.filter((r) => prmAct(r) === b).length - rows.filter((r) => prmAct(r) === a).length);
  const q = normQ(PS.q);
  const list = rows.filter((r) => (PS.act === "incidents" ? !prmProfs().some((p) => p[0] === prmAct(r)) : PS.act === "profiles" ? prmProfs().some((p) => p[0] === prmAct(r)) : !PS.act || prmAct(r) === PS.act)
    && (!PS.kind || r.kind === PS.kind)
    && (!q || normQ([r.subject, r.measure, r.condition_uk, r.source_fragment_uk, r.provision_id].join(" ")).includes(q)))
    .sort((a, b) => a.subject.localeCompare(b.subject, "uk") || prmSize(a) - prmSize(b));
  const src = (r) => D.sourceById[prmAct(r)];
  const pref = (r) => { const p = D.provById[r.provision_id]; return p ? L(p, "ref") : r.provision_id; };
  const opt = (v, label, cur) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(label)}</option>`;
  const n = winTake("params", winSig(PS.act, PS.kind, PS.q.trim()), list.length);
  box.innerHTML = `<h2>${esc(t("prmTableH"))}</h2><p class="hint">${esc(t("prmTableHint"))}</p>
      <div class="sc-filters">
        <label class="field"><span>${esc(t("prmColAct"))}</span><select id="prm-act">${opt("incidents", t("prmGroupInc"), PS.act)}${opt("profiles", t("prmGroupProf"), PS.act)}${opt("", t("prmAllActs"), PS.act)}
          ${acts.map((a) => opt(a, src({ provision_id: a }) ? sourceRef(src({ provision_id: a })) : a, PS.act)).join("")}</select></label>
        <label class="field"><span>${esc(t("prmColKind"))}</span><select id="prm-kind">${opt("", t("prmAllKinds"), PS.kind)}${PRM_KINDS.map((k) => opt(k, t("prmKind_" + k), PS.kind)).join("")}</select></label>
        <label class="field"><span>${esc(t("search"))}</span><input id="prm-q" type="search" value="${esc(PS.q)}"></label>
      </div>
      <p class="hint" role="status">${esc(fmt(t("prmShown"), list.length, rows.length))}</p>
      ${list.length ? `<div class="table-wrap"><table class="system prm-table">
        <thead><tr><th scope="col">${esc(t("prmColSubject"))}</th><th scope="col">${esc(t("prmColValue"))}</th><th scope="col">${esc(t("prmColAct"))}</th><th scope="col">${esc(t("prmColCond"))}</th></tr></thead>
        <tbody>${list.slice(0, n).map((r) => `<tr><th scope="row"><span class="ctl-name">${esc(r.subject)}</span><span class="muted small block">${esc(t("prmKind_" + r.kind))}${r.measure ? ` · <code>${esc(r.measure)}</code>` : ""}</span></th>
          <td data-label="${esc(t("prmColValue"))}"><b class="prm-val">${esc(prmVal(r))}</b></td>
          <td data-label="${esc(t("prmColAct"))}"><a href="#/mapping?lang=${S.lang}&id=${encodeURIComponent(r.provision_id)}&fw=${encodeURIComponent(r.framework_id)}&c=${encodeURIComponent(r.control_id)}">${esc(src(r) ? sourceRef(src(r)) : prmAct(r))}, ${esc(pref(r))}</a></td>
          <td data-label="${esc(t("prmColCond"))}">${esc(r.condition_uk)}<span class="muted small block" title="${esc(t("prmColFrag"))}">«${esc(r.source_fragment_uk)}»</span></td></tr>`).join("")}</tbody></table></div>${moreHtml("params", n, list.length)}` : `<p class="empty">${esc(t("prmNone"))}</p>`}`;
  bindMore(box, "params", () => drawPrmTable(rows), ".prm-table tbody tr");
  box.querySelector("#prm-act").onchange = (e) => { PS.act = e.target.value; drawPrmTable(rows); };
  box.querySelector("#prm-kind").onchange = (e) => { PS.kind = e.target.value; drawPrmTable(rows); };
  const qi = box.querySelector("#prm-q");
  qi.oninput = () => { PS.q = qi.value; clearTimeout(drawPrmTable.tm); drawPrmTable.tm = setTimeout(() => { drawPrmTable(rows); const n = document.getElementById("prm-q"); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200); };
}
