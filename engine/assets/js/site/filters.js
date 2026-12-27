// The filter panel of the controls and acts pages.
import { D, L, S, app, esc, fmt, t } from "./core.js";
import { secLabel } from "./model.js";
import { render } from "./render.js";
import { searchBox } from "./ui.js";

// ------------------------------------------------------------------ filter panel (shared)
// a ticked industry code whose narrower industry codes are all unticked (bare «Фінансовий сектор»): acts addressed only
// to a sub-group are not in the profile; offer the sub-groups in its place. Shown on craft steps 2-6, in #/controls
// and in the Explore filter panel, so a reader who skips step 2 (a side-pick pill, a shared link) still sees it
const kidsOf = (id) => (D.children[id] || []).filter((k) => D.sectorById[k] && D.sectorById[k].selectable === "yes" && D.sectorById[k].group === "industry");
export function parentNoteHtml() {
  const bare = S.sectors.filter((id) => D.sectorById[id] && D.sectorById[id].group === "industry" && kidsOf(id).length && !kidsOf(id).some((k) => S.sectors.includes(k)));
  return bare.map((id) => `<p class="craft-notice parent-note">${esc(fmt(t("craftParentOnly"), secLabel(id)))}${t("craftParentOnly_" + id) !== "craftParentOnly_" + id ? " " + esc(t("craftParentOnly_" + id)) : ""}
      ${esc(t("craftParentPick"))} ${kidsOf(id).map((k) => `<button type="button" class="link-btn" data-swap="${esc(id)}" data-to="${esc(k)}">${esc(secLabel(k))}</button>`).join(" · ")}</p>`).join("");
}
// the swap buttons of parentNoteHtml(): replace the bare code by the picked narrower one
export function bindSwap(root, rerender) {
  root.querySelectorAll("button[data-swap]").forEach((b) => { b.onclick = () => { S.sectors = S.sectors.filter((x) => x !== b.dataset.swap).concat(b.dataset.to); rerender(); }; });
}
export function sectorChips(withSearch = true) {
  const chip = (s) => `<label class="chip${D.parents[s.id].length ? " chip-sub" : ""}" title="${esc(L(s, "description"))}"><input type="checkbox" name="sector" value="${esc(s.id)}" ${S.sectors.includes(s.id) ? "checked" : ""}><span>${esc(L(s, "label"))}</span></label>`;
  const groups = D.groups.map((g) => {
    const items = D.sectors.filter((s) => s.selectable === "yes" && s.group === g.id);
    const open = g.sort === "0" || items.some((s) => S.sectors.includes(s.id));
    return `<details class="chip-group"${open ? " open" : ""}><summary>${esc(L(g, "label"))}</summary>${items.map(chip).join("")}</details>`;
  }).join("");
  return `<fieldset class="chips"><legend>${esc(t("orgType"))}</legend>
      <p class="hint">${esc(t("orgTypeHint"))} <a href="#/craft?step=who">${esc(t("orgTypeQuiz"))}</a></p>
      ${withSearch ? searchBox() : ""}
      ${!S.sectors.length ? (withSearch ? `<p class="none-note">${esc(t("noOrgType"))}</p>` : "") : S.sectors.every((id) => id === "general") ? `<p class="none-note">${esc(t("orgTypeGeneral"))}</p>` : ""}
      ${withSearch ? parentNoteHtml() : ""}
      ${groups}
    </fieldset>`;
}
export function toggle(key, label) {
  return `<label class="toggle"><input type="checkbox" data-toggle="${key}" ${S[key] ? "checked" : ""}><span>${esc(label)}</span></label>`;
}
export function bindPanel(root, rerender) {
  bindSwap(root, () => rerender());
  root.querySelectorAll('input[name="sector"]').forEach((el) => el.addEventListener("change", () => {
    S.sectors = [...root.querySelectorAll('input[name="sector"]:checked')].map((x) => x.value);
    rerender();
  }));
  root.querySelectorAll("input[data-toggle]").forEach((el) => el.addEventListener("change", () => { S[el.dataset.toggle] = el.checked; rerender(); }));
  root.querySelectorAll('input[name="fw"]').forEach((el) => el.addEventListener("change", () => { S.fw = el.value; rerender(); }));
  root.querySelectorAll('input[name="baseline"]').forEach((el) => el.addEventListener("change", () => { S.baseline = el.value; rerender(); }));
  const typeSel = root.querySelector("#type");
  if (typeSel) typeSel.addEventListener("change", () => { S.type = typeSel.value; rerender(); });
  const q = root.querySelector("#q");
  if (q) {
    let timer;
    q.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => { S.q = q.value; rerender(true); }, 200); });
  }
  const reset = root.querySelector("#reset");
  if (reset) reset.addEventListener("click", () => {
    Object.assign(S, { sectors: [], only: true, rec: true, drafts: true, repealed: false, context: false, q: "", type: "", sb: true, sp: true, sl: true, pending: false, records: false, all: false });
    render();
  });
}
export function workspace(panel, mainId) {
  app.innerHTML = `<div class="workspace">
      <details class="panel" open><summary>${esc(t("filters"))}</summary><div class="panel-body">${panel}</div></details>
      <section class="results" id="${mainId}" aria-live="polite"></section></div>`;
  const narrow = window.matchMedia("(max-width: 900px)").matches;
  if (narrow) app.querySelector(".panel").removeAttribute("open");
  return app.querySelector(`#${mainId}`);
}
