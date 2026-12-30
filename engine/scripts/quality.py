#!/usr/bin/env python3
"""Data quality: how complete, how checked and how current the data is, from the repository alone.

No reader's data goes into these numbers: they describe the register, the mappings and the corpus. build.py writes them to _site/data/quality.json for the site's «Стан даних» section;
data/quality_history.csv keeps one row per data release, so the trend shows.

  python3 engine/scripts/quality.py              the current figures
  python3 engine/scripts/quality.py --record     also write (or update) the row of the current data version in
                                          data/quality_history.csv; run it when cutting a release

What is counted:
  coverage   in-force acts that set requirements, restricted text included (the site's figure, reqActs and
             reqStats in the site), split as the register chart splits them: done (mapped: at least one provision
             mapped to a control; or processed without a counterpart: every provision that could be mapped has a
             mapping row, «—» included, and the others only delegate or define, or the act's requirements are
             mapped in the rows of the acts named in its mapped_via), not done with a public text (the work left),
             and not done with a restricted text (restricted documents, paid standards), which cannot be mapped publicly
             and stays out of the denominator; of the acts with a public text, how many have their text in corpus/
  review     mappings drafted by AI and those a person has checked (reviews attributed to their pull request author, or a maintainer's check);
             acts that went through an AI hostile review (data/ai_reviews.csv), and acts whose last review
             round found no valid major comment: the beta target «mapped by AI, then reviewed and refined by AI
             until the AI reviewer has no major comments». Questions only the owner can settle are counted
             apart (owner) and do not hold an act back
  grounds    mapping rows that rest on an interpretation rather than the act's text: their own decisions, else
             their provision's (as the downloads label them). Only interpretations recorded as decisions
             (data/decisions.csv) count; one written only into a caveat is not seen here
  freshness  acts whose checked edition (data/sources.csv) is the edition of the copy in corpus/
  owner      questions the reviews left to the owner (data/owner_questions.csv), open and decided
"""
import csv
import datetime as dt
import json
import re
import sys
from pathlib import Path

from paths import CORPUS, DATA, ROOT, rules
import mapdata  # noqa: E402

HISTORY = DATA / "quality_history.csv"
HISTORY_FIELDS = ["version", "date", "beta_scope", "beta_done", "acts_in_scope", "acts_mapped", "acts_done", "acts_with_text", "mappings", "mappings_human",
                  "acts_ai_reviewed", "acts_converged", "rows_interpretation", "acts_edition_current", "owner_open"]
BETA_OPTIONAL_TYPES = rules().BETA_OPTIONAL_TYPES  # kinds of acts the beta target does not count
# provisions that get mapped (BLUEPRINT 3.4); delegating and definitional ones are not
MAPPABLE_TYPES = {"substantive", "recommendation"}
DATE_RE = re.compile(r"(\d\d)\.(\d\d)\.(\d{4})")


def _csv(path):
    if not path.exists():
        return []
    with open(path, encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


def edition_state(src, rows):
    """same: the checked edition is the one in corpus/; differs; unknown: nothing to compare."""
    checked = src.get("checked_edition", "")
    eds = [r["edition"] for r in rows if r.get("text") == "published"]
    if not checked or not rows:
        return "unknown"
    m = DATE_RE.search(checked)
    dated = [DATE_RE.search(e) for e in eds if DATE_RE.search(e)]
    if not dated:
        # a copy with no edition line is an act never amended; so is a checked edition marked «первинна»
        return "same" if "первинн" in checked and any(rules().own_copy(r.get("retrieved_from", "")) for r in rows) else "unknown"
    if not m:
        return "unknown"
    return "same" if any(d.group(0) == m.group(0) for d in dated) else "differs"


def compute():
    meta = json.loads((DATA / "meta.json").read_text(encoding="utf-8"))
    sources = _csv(DATA / "sources.csv")
    frameworks = {f["id"] for f in _csv(DATA / "frameworks.csv") if f["tier"] == "organisation"}
    provisions, mappings, _ = mapdata.read_all(frameworks)
    prov_src = {p["id"]: p["source_id"] for p in provisions}
    corpus = {}
    for r in _csv(CORPUS / "index.csv"):
        corpus.setdefault(r["source_id"], []).append(r)

    # coverage, as the site counts it (reqActs in the site): acts in force with requirements, restricted text included;
    # the figures about texts and AI review stay with the acts whose text is public
    acts = [s for s in sources if s["scope"] == "core" and s["status"] == "in_force" and s["role"] == "requirements"]
    open_acts = [s for s in acts if s["text_access"] != "restricted"]
    with_prov = {p["source_id"] for p in provisions}
    with_ctl = {prov_src[m["provision_id"]] for m in mappings if m.get("control_id") and m["provision_id"] in prov_src}
    linked = {m["provision_id"] for m in mappings}  # any mapping row, «—» (no counterpart) included
    unchecked = {p["source_id"] for p in provisions if p["provision_type"] in MAPPABLE_TYPES and p["id"] not in linked}
    # processed without a control counterpart: provisions all accounted for, or mapped through other acts (mapped_via)
    processed = [s for s in acts if s["id"] not in with_ctl
                 and ((s["id"] in with_prov and s["id"] not in unchecked) or s.get("mapped_via"))]
    mapped_all = [s for s in acts if s["id"] in with_ctl]
    done_ids = {s["id"] for s in mapped_all + processed}
    closed = [s for s in acts if s["id"] not in done_ids and s["text_access"] == "restricted"]
    todo = [s for s in acts if s["id"] not in done_ids and s["text_access"] != "restricted"]
    mapped = [s for s in open_acts if s["id"] in with_ctl]
    only_prov = [s for s in open_acts if s["id"] in with_prov and s["id"] not in with_ctl]
    with_text = [s for s in open_acts if any(r["text"] == "published" for r in corpus.get(s["id"], []))]

    # review
    human = [m for m in mappings if m.get("review_status") not in ("ai_draft", "imported", "")]
    ai_rev, last = {}, {}
    for r in sorted(_csv(DATA / "ai_reviews.csv"), key=lambda r: r["review"]):
        ai_rev.setdefault(r["source_id"], []).append(r["review"])
        last[r["source_id"]] = r  # the latest review of the act decides whether it converged
    acts_ai = [s for s in mapped + only_prov if s["id"] in ai_rev]
    converged = [s for s in acts_ai if last[s["id"]].get("converged") == "yes"]
    beta = [s for s in open_acts if s["type"] not in BETA_OPTIONAL_TYPES]
    beta_ids = {s["id"] for s in beta}
    beta_done = [s for s in converged if s["id"] in beta_ids]
    pending = sorted(s["id"] for s in acts_ai if last[s["id"]].get("converged") != "yes")
    # a mapping rests on what its own decisions say, else on its provision's (as build.py's grounds_uk)
    prov_grounds = {p["id"]: p.get("grounds") or "" for p in provisions}
    grounds = {}
    for m in mappings:
        g = m.get("grounds") if m.get("grounds") not in ("", "text", None) else prov_grounds.get(m["provision_id"], "")
        if g:
            grounds[g] = grounds.get(g, 0) + 1

    # freshness
    fresh = {"same": [], "differs": [], "unknown": []}
    for s in mapped:
        fresh[edition_state(s, corpus.get(s["id"], []))].append(s["id"])

    owner = _csv(DATA / "owner_questions.csv")

    return {
        "version": meta["version"], "date": meta["date"], "computed": dt.date.today().isoformat(),
        "coverage": {"acts_in_force": len(acts), "acts_restricted": len(closed), "acts_in_scope": len(open_acts),
                     "acts_mapped": len(mapped_all), "acts_processed": len(processed), "acts_done": len(done_ids),
                     "acts_open": len(done_ids) + len(todo), "acts_todo": sorted(s["id"] for s in todo),
                     "acts_provisions_only": len(only_prov), "acts_with_text": len(with_text),
                     "provisions": len(provisions), "mappings": len(mappings)},
        "review": {"mappings_ai": len(mappings) - len(human), "mappings_human": len(human),
                   "acts_ai_reviewed": len(acts_ai), "acts_ai_reviewable": len(mapped) + len(only_prov),
                   "acts_converged": len(converged), "acts_pending_confirmation": pending,
                   "beta_scope": len(beta), "beta_done": len(beta_done),
                   "beta_todo": len([s for s in beta if s["id"] not in with_prov]),
                   "beta_optional": sorted(BETA_OPTIONAL_TYPES),
                   "ai_reviews": sorted({x for v in ai_rev.values() for x in v})},
        "grounds": {"text": len(mappings) - sum(grounds.values()), **grounds},
        "freshness": {k: len(v) for k, v in fresh.items()},
        "owner": {"open": sum(r["status"] == "open" for r in owner), "decided": sum(r["status"] == "decided" for r in owner),
                  "dropped": sum(r["status"] == "dropped" for r in owner)},
    }


def history_row(q):
    c, r = q["coverage"], q["review"]
    return {"version": q["version"], "date": q["date"], "beta_scope": r["beta_scope"], "beta_done": r["beta_done"], "acts_in_scope": c["acts_in_scope"], "acts_mapped": c["acts_mapped"], "acts_done": c["acts_done"],
            "acts_with_text": c["acts_with_text"], "mappings": c["mappings"], "mappings_human": r["mappings_human"],
            "acts_ai_reviewed": r["acts_ai_reviewed"], "acts_converged": r["acts_converged"], "rows_interpretation": sum(v for k, v in q["grounds"].items() if k != "text"),
            "acts_edition_current": q["freshness"]["same"], "owner_open": q["owner"]["open"]}


def history():
    return _csv(HISTORY)


def record(q):
    rows = [r for r in history() if r["version"] != q["version"]] + [history_row(q)]
    rows.sort(key=lambda r: r["date"])
    with open(HISTORY, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=HISTORY_FIELDS, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def main():
    q = compute()
    c, r = q["coverage"], q["review"]
    pct = lambda a, b: f"{a}/{b} ({round(100 * a / b) if b else 0}%)"  # noqa: E731
    print(f"{q['version']}:")
    print(f"  acts processed           {pct(c['acts_done'], c['acts_open'])} of the acts with an available text: mapped to controls "
          f"{c['acts_mapped']}, processed without a counterpart {c['acts_processed']}; not processed yet: {len(c['acts_todo'])}; "
          f"text not available (not in the count): {c['acts_restricted']}")
    print(f"  acts with text in corpus {pct(c['acts_with_text'], c['acts_in_scope'])}")
    print(f"  AI hostile review        {pct(r['acts_ai_reviewed'], r['acts_ai_reviewable'])} of mapped acts ({', '.join(r['ai_reviews'])})")
    print(f"  beta target ({', '.join(sorted(BETA_OPTIONAL_TYPES))} optional): {pct(r['beta_done'], r['beta_scope'])}; not mapped yet: {r['beta_todo']}")
    print(f"  all acts: mapped and reviewed by AI to no major comment  {pct(r['acts_converged'], c['acts_in_force'])}; "
          f"awaiting a confirmation round: {', '.join(r['acts_pending_confirmation']) or 'none'}")
    print(f"  checked by a person      {pct(r['mappings_human'], c['mappings'])} mappings")
    print(f"  on an interpretation     {pct(sum(v for k, v in q['grounds'].items() if k != 'text'), c['mappings'])} rows {q['grounds']}")
    print(f"  edition current          {pct(q['freshness']['same'], c['acts_mapped'])}; differs {q['freshness']['differs']}, unknown {q['freshness']['unknown']}")
    print(f"  owner questions          open {q['owner']['open']}, decided {q['owner']['decided']}")
    if "--record" in sys.argv:
        record(q)
        print(f"recorded {q['version']} in {HISTORY.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
