// The reader's acts as chains of legal bases.
import { D, L, esc, fmt, isFallback, t } from "./core.js";
import {
  HIER_REL, MANDATORY, amendedBy, confBadge, hasReq, listedActs, sParam, shortRef, sourceRef, withS,
} from "./model.js";
import { chainWeight } from "./register.js";

// ------------------------------------------------------------------ craft step 5: the reader's mandatory acts as chains
// An act has direct requirements when its provisions are mapped to controls or it is a baseline security profile.
// Chains keep only such acts: each sits under the nearest act above it that has them too, so a law that only
// empowers a regulator is skipped but the link through it is kept. Acts that only amend another act are shown on
// it ("amended by"). "Show full chains" puts every applicable act back.
let actsFull = false;
export function drawApplicable(box, compact) {
  // EU acts that bind the reader directly join the chains once their provisions are mapped; until then step 5 lists them apart
  const acts = withS(MANDATORY, () => listedActs("core")).filter((x) => x.scope === "core" || hasReq(x.id));
  const set = new Set(acts.map((x) => x.id));
  const rank = (id) => { const x = D.sourceById[id]; return [D.typeOrder.indexOf(x.type), x.adopted || "9999"]; };
  const byRank = (a, b) => { const ra = rank(a), rb = rank(b); return ra[0] - rb[0] || ra[1].localeCompare(rb[1]); };
  const amender = (id) => !hasReq(id) && (D.relsOut[id] || []).some((r) => r.relation === "amends" && set.has(r.related_id));
  const keep = new Set(acts.map((x) => x.id).filter((id) => !amender(id) && (actsFull || hasReq(id))));
  const ups = (id) => (D.relsOut[id] || []).filter((r) => HIER_REL.has(r.relation)).map((r) => r.related_id);
  const shownParent = (id) => {
    const seen = new Set([id]);
    let level = ups(id);
    while (level.length) {
      const hit = level.filter((p) => keep.has(p) && p !== id).sort(byRank)[0];
      if (hit) return hit;
      const next = [];
      level.forEach((p) => { if (!seen.has(p)) { seen.add(p); next.push(...ups(p)); } });
      level = next;
    }
    return null;
  };
  const kids = {}, parent = {};
  [...keep].forEach((id) => { const p = shownParent(id); if (p) { parent[id] = p; (kids[p] = kids[p] || []).push(id); } });
  const roots = [...keep].filter((id) => !parent[id]).sort(byRank);
  const chained = roots.filter((id) => kids[id]);
  const alone = roots.filter((id) => !kids[id]);
  const others = acts.map((x) => x.id).filter((id) => !keep.has(id) && !amender(id)).sort(byRank);
  // amending acts are counted in the total but shown only as «amended by» under the act they amend
  const amenders = acts.filter((x) => amender(x.id)).length;
  const node = (id) => {
    const x = D.sourceById[id];
    const am = amendedBy(id);
    const desc = L(x, "description");
    return `<span class="aa-node${hasReq(id) ? "" : " aa-pale"}"><a href="#/sources?act=${esc(id)}">${esc(sourceRef(x))}</a> ${chainWeight(x)}${confBadge(x)}
        ${desc ? `<span class="aa-desc"${isFallback(x, "description") ? ' lang="uk"' : ""}>${esc(desc)}</span>` : ""}
        ${L(x, "act_condition") ? `<details class="aa-cond"><summary>${esc(t("actCondition"))}</summary><span${isFallback(x, "act_condition") ? ' lang="uk"' : ""}>${esc(L(x, "act_condition"))}</span></details>` : ""}
        ${am.length ? `<span class="act-amended">${esc(t("relIn_amends"))} ${esc(am.map((a) => shortRef(a, true)).join("; "))}</span>` : ""}</span>`;
  };
  let inChains = 0;
  const walk = (id, depth, seen) => {
    inChains++;
    const ch = (kids[id] || []).filter((k) => !seen.has(k)).sort(byRank);
    ch.forEach((k) => seen.add(k));
    return `<li>${node(id)}${ch.length && depth < 8 ? `<ul>${ch.map((k) => walk(k, depth + 1, seen)).join("")}</ul>` : ""}</li>`;
  };
  const chainsHtml = chained.map((id) => `<ul class="tree aa-chain">${walk(id, 0, new Set([id]))}</ul>`).join("");
  // on the wizard's step the acts come first as one flat list; how they hang together folds away
  const flat = [...keep].sort(byRank);
  if (compact) {
    box.innerHTML = `<section class="aa" id="aa">
        <p class="aa-summary">${esc(fmt(t("aaSummaryFlat2"), flat.length) + (amenders ? " " + fmt(t("aaAmenders"), amenders) : ""))}</p>
        <ul class="aa-list aa-compact">${flat.map((id) => `<li>${node(id)}</li>`).join("")}</ul>
        ${chained.length ? `<details class="aa-more"><summary>${esc(fmt(t("aaChainsFold"), chained.length))}</summary><p class="hint">${esc(t("aaChainsHint"))}</p><div class="chains aa-chains">${chainsHtml}</div></details>` : ""}
        ${others.length ? `<details class="aa-more"><summary>${esc(fmt(t("aaOther"), others.length))}</summary><p class="hint">${esc(t("aaOtherHint"))}</p><ul class="aa-list">${others.map((id) => `<li>${node(id)}</li>`).join("")}</ul></details>` : ""}
        <p class="aa-links"><a href="#/sources?scope=core&s=${sParam()}">${esc(t("aaOpenActs"))}</a></p></section>`;
    return;
  }
  box.innerHTML = `<section class="aa" id="aa">
      <div class="aa-head"><p class="aa-summary">${esc((chained.length ? fmt(t("aaSummary"), acts.length, inChains, alone.length) : fmt(t("aaSummaryFlat"), acts.length, alone.length)) + (amenders ? " " + fmt(t("aaAmenders"), amenders) : ""))}</p>
        <button type="button" class="btn btn-line" id="aa-full" aria-pressed="${String(actsFull)}">${esc(t(actsFull ? "chainsHide" : "chainsShow"))}</button></div>
      ${chained.length ? `<h4>${esc(t("aaChains"))}</h4><p class="hint">${esc(t(actsFull ? "aaChainsHintFull" : "aaChainsHint"))}</p><div class="chains aa-chains">${chainsHtml}</div>` : ""}
      ${alone.length ? `<h4>${esc(t(chained.length ? "aaAlone" : "aaDirect"))}</h4><ul class="aa-list">${alone.map((id) => `<li>${node(id)}</li>`).join("")}</ul>` : ""}
      ${others.length ? `<details class="aa-more"><summary>${esc(fmt(t("aaOther"), others.length))}</summary><p class="hint">${esc(t("aaOtherHint"))}</p><ul class="aa-list">${others.map((id) => `<li>${node(id)}</li>`).join("")}</ul></details>` : ""}
      <p class="aa-links"><a href="#/sources?scope=core&s=${sParam()}">${esc(t("aaOpenActs"))}</a></p>
    </section>`;
  const btn = document.getElementById("aa-full");
  if (btn) btn.onclick = () => {
    actsFull = !actsFull;
    drawApplicable(box);
    const again = document.getElementById("aa-full");
    if (again) again.focus();
  };
}
