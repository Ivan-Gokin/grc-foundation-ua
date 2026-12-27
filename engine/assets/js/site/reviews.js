// People's reviews (reviews/*.csv): the status of each mapping and act, and the reviewer's own work kept in this browser.
import { D, ORG_FWS, esc, fmt, linkKey, store, t } from "./core.js";
import { groundsOf, mKey, verDate } from "./model.js";

// One quiet line instead of the warnings: how much a person has checked (with a way to help while some is left), how much
// rests on an interpretation
export function dataStatus(ms) {
  const checked = ms.filter((m) => m.review_status === "reviewed").length;
  const interp = ms.filter((m) => groundsOf(m)).length;
  return `<p class="data-status">${esc(fmt(t("dsLine"), checked, ms.length))}${checked < ms.length ? ` · <a href="contribute#review-order">${esc(t("dsHelp"))}</a>` : ""}${interp ? ` · ${esc(fmt(t("dsInterp"), interp))}` : ""} · <a href="about#${esc(t("dsAnchor"))}">${esc(t("dsWhat"))}</a></p>`;
}
export const LOGIN_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
export const REVIEW_HEAD = ["provision_id", "framework", "control", "verdict", "proposed_control", "comment", "reviewer", "credit", "data_version", "outcome", "note"];
export function indexReviews(rows) {
  // a review file written by this site keeps a text that starts like a formula behind a ' (csvCell): show the text
  rows.forEach((r) => ["comment", "credit", "note"].forEach((f) => { if (r[f]) r[f] = KrSafe.csvPlain(r[f]); }));
  D.reviews = rows;
  actReviewIdx = null;
  D.revByLink = {};
  D.mapByKey = {};
  D.mappings.forEach((m) => { D.mapByKey[mKey(m)] = m; });
  // the latest verdict of each reviewer on each link: the newest data version, then the newest file
  rows.slice().sort((a, b) => verDate(a.data_version).localeCompare(verDate(b.data_version)) || (a.file || "").localeCompare(b.file || ""))
    .forEach((r) => {
      const k = linkKey(r.provision_id, r.framework, r.control);
      (D.revByLink[k] = D.revByLink[k] || {})[(r.reviewer || "").toLowerCase()] = r;
    });
}
// The workbook's «перевірено» wins. Otherwise two confirmations make a link reviewed and one makes it checked once;
// an open «wrong» or «unsure» puts it under discussion. A verdict given before the row last changed does not count,
// nor does one the maintainer rejected or replaced by a decision.
const infoCache = new Map();
export function reviewInfo(m) {
  const k = mKey(m);
  if (infoCache.has(k)) return infoCache.get(k);
  const all = Object.values((D.revByLink || {})[k] || {});
  const live = all.filter((r) => !/^(rejected|superseded)/.test(r.outcome || "") && !(!r.outcome && (m.date || "") > verDate(r.data_version)));
  const yes = live.filter((r) => r.verdict === "correct").length;
  const against = live.filter((r) => !r.outcome && r.verdict !== "correct").length;
  const state = m.review_status === "reviewed" ? "reviewed" : against ? "disputed" : yes >= 2 ? "reviewed" : yes ? "checked" : "";
  const out = { state, all, yes };
  infoCache.set(k, out);
  return out;
}
export const isReviewed = (m) => reviewInfo(m).state === "reviewed";
export const isChecked = (m) => ["reviewed", "checked"].includes(reviewInfo(m).state);
export const statusBadge = (m) => { const st = reviewInfo(m).state; return st ? ` <span class="badge rs-${st}">${esc(t("rs_" + st))}</span>` : ""; };
// How much of an act a person has checked, by the same rule as the badge (engine/scripts/review_priority.py counts the same
// for the pages without JavaScript and data/review_priority.csv): { n: mappings, done: reviewed, once, disputed }
let actReviewIdx = null;
export function actReview(sid) {
  if (!actReviewIdx) {
    actReviewIdx = {};
    D.mappings.forEach((m) => {
      const p = D.provById[m.provision_id];
      if (!p) return;
      const a = (actReviewIdx[p.source_id] = actReviewIdx[p.source_id] || { n: 0, done: 0, once: 0, disputed: 0 });
      const st = reviewInfo(m).state;
      a.n++;
      if (st === "reviewed") a.done++; else if (st === "checked") a.once++; else if (st === "disputed") a.disputed++;
    });
  }
  return actReviewIdx[sid] || { n: 0, done: 0, once: 0, disputed: 0 };
}
// «вичитано 3 з 84 зіставлень» (and how many more are checked once or disputed)
export function actReviewLine(sid) {
  const a = actReview(sid);
  if (!a.n) return "";
  return fmt(t("actReviewed"), a.done, a.n) + (a.once ? fmt(t("actCheckedOnce"), a.once) : "") + (a.disputed ? fmt(t("actDisputed"), a.disputed) : "");
}

// The reviewer's work in progress lives in this browser only: the batch, the verdicts and the reviewer's details
export const RV = (() => { try { return JSON.parse(store.get("grc-review") || "{}") || {}; } catch (e) { return {}; } })();
RV.fw = ORG_FWS.includes(RV.fw) ? RV.fw : "iso27001-2022";
RV.n = [10, 25].includes(+RV.n) ? +RV.n : 10;
RV.v = RV.v || {};
RV.keys = RV.keys || [];
if (RV.consent === undefined) RV.consent = true;
export const saveRV = () => store.set("grc-review", JSON.stringify(RV));

// What this reviewer has already judged, so a new batch skips it and the pages say so: the verdicts published under
// their GitHub login (data/reviews.csv, on any device) and the files sent from this browser (RV.sent, kept here only).
// A verdict that is published wins over the same one only sent.
RV.sent = Array.isArray(RV.sent) ? RV.sent : [];
export const verdictsOn = (k) => Object.values((D.revByLink || {})[k] || {});
