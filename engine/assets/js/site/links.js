// Addresses inside the site and on GitHub.
import { CFG, NONE_CTL, S, esc, fmt, siteBase, t } from "./core.js";
import { rawRef, sParam, sourceRef } from "./model.js";
import { CRAFT_STEPS } from "./profile.js";

export const subHref = () => `subscribe${S.sectors.length ? `#s=${sParam()}` : ""}`;
export const craftHref = (k) => `craft#step=${typeof k === "number" ? CRAFT_STEPS[k - 1] : k}${S.sectors.length ? `&s=${sParam()}` : ""}`;

// A link that opens the "mapping error" issue form with the provision, framework and control filled in
export function reportLink(m, ctlId) {
  const repo = (CFG.repoUrl || "").replace(/\/$/, "");
  if (!repo) return "";
  const ctl = ctlId || m.control_id || "";
  const q = new URLSearchParams({ template: "mapping-error.yml", provision: m.provision_id, framework: m.framework_id === "csf-2.0" ? "NIST CSF 2.0" : "ISO/IEC 27001:2022" });
  if (ctl) q.set("control", ctl);
  q.set("title", `${m.provision_id}${ctl ? " → " + ctl : ""}`);
  return `<a href="${esc(repo)}/issues/new?${esc(q.toString())}" target="_blank" rel="noopener">${esc(t("reportMapping"))}</a>`;
}
// the act's own Atom feed (engine/scripts/act_feeds.py): what changed in its provisions and mappings, one entry a day
export const actFeedUrl = (sid) => `${siteBase()}feeds/acts/${S.lang === "en" ? "en" : "uk"}/${encodeURIComponent(sid)}.xml`;
export const mappingHref = (m) => `mapping#lang=${S.lang}&id=${encodeURIComponent(m.provision_id)}&fw=${encodeURIComponent(m.framework_id)}&c=${encodeURIComponent(m.control_id || NONE_CTL)}`;
export const actHref = (src) => `sources#lang=${S.lang}&act=${encodeURIComponent(src.id)}`;
// The permanent address of a provision: its act's page without JavaScript (laws/<act>/, built by engine/scripts/static_pages.py)
// with the provision's code (its id after the first ":") as the anchor. It does not change when the mappings change.
const provCode = (pid) => (pid.includes(":") ? pid.slice(pid.indexOf(":") + 1) : pid);
export const staticActUrl = (sid) => `${siteBase()}${S.lang === "en" ? "en/" : ""}laws/${encodeURIComponent(sid)}/`;
export const provUrl = (p) => `${staticActUrl(p.source_id)}#${provCode(p.id).replace(/[^A-Za-z0-9._:~-]/g, (c) => encodeURIComponent(c))}`;
export const copyBtn = (p) => `<button type="button" class="link-btn perma-copy" data-perma="${esc(provUrl(p))}" title="${esc(provUrl(p))}">${esc(t("copyLink"))}</button>`;
export const permaLine = (p) => `<p class="perma-line hint"><b>${esc(t("permaLink"))}:</b> <a href="${esc(provUrl(p))}" title="${esc(t("permaHint"))}">${esc(provUrl(p))}</a> ${copyBtn(p)}</p>`;
export const ghProfile = (login) => `https://github.com/${encodeURIComponent(login)}`;
export const textHref = (id, part, ref) => `text#lang=${S.lang}&id=${encodeURIComponent(id)}${part ? `&part=${encodeURIComponent(part)}` : ""}${ref ? `&ref=${encodeURIComponent(ref)}` : ""}`;

// One GitHub Discussion per act, found by the act's id in its title. Off until Discussions is enabled and
// config.js names the category (discussions: "<category slug>").
export function discussLinks(src, lead) {
  const repo = (CFG.repoUrl || "").replace(/\/$/, "");
  if (!repo || !CFG.discussions || !src) return "";
  const find = `${repo}/discussions?discussions_q=${encodeURIComponent(`${src.id} in:title`)}`;
  const page = `${siteBase()}${actHref(src)}`;
  const start = `${repo}/discussions/new?category=${encodeURIComponent(CFG.discussions)}&title=${encodeURIComponent(`${src.id}: ${rawRef(src)}`)}&body=${encodeURIComponent(fmt(t("discussBody"), sourceRef(src), page))}`;
  return `${lead || ""}<span class="discuss">${esc(t("discussAct"))}: <a href="${esc(find)}" target="_blank" rel="noopener">${esc(t("discussFind"))}</a> · <a href="${esc(start)}" target="_blank" rel="noopener">${esc(t("discussStart"))}</a></span>`;
}
// the page of threats: a tab, or one scenario, risk or attack (id), for the reader's profile or another one (s)
export const thHref = (o = {}) => {
  const s = o.s || S.sectors.join(","), p = new URLSearchParams({ ...(o.tab ? { tab: o.tab } : {}), ...(o.id ? { id: o.id } : {}), ...(s ? { s } : {}) });
  return `scenarios#${p.toString().replace(/%2C/g, ",")}`;
};
