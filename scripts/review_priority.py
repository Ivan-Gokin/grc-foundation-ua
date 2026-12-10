#!/usr/bin/env python3
"""How much of each act a person has checked, and in which order the acts should be reviewed (issue #97).

Review state of a mapping: the same rule as the site's status badge (reviewInfo() in assets/js/app.js). The workbook's
«перевірено» (review_status = reviewed, with «Хто перевірив») makes a link reviewed. Otherwise the attributed reviews in
reviews/*.csv decide: two confirmations («correct») make it reviewed, one makes it checked once, and an open «wrong»,
«unsure» or «missing» puts it under discussion. A verdict given before the row last changed does not count, nor does one
the maintainer rejected or replaced by a decision.

Review priority: acts whose errors spread furthest come first. For each act with mappings:
  cited_rows       provisions and mappings of OTHER acts whose caveat or note names the act («ПКМУ № 1533», «наказ № 75/2026»)
  cited_decisions  decisions (data/decisions.csv) whose statement names the act
  chain_steps      steps of the key chains (data/chain_steps.csv) that are this act
  relations_in     other acts that rest on it (data/source_relations.csv: based_on, ensures_implementation_of, commences,
                   applies, transposes, cites, pointing at this act)
  locked_controls  distinct controls that its provisions lock in a Statement of Applicability or CSF profile: an act in
                   force and mandatory, a provision that is not a recommendation, a link to a control that is not
                   «no relationship» (the rows the SoA step marks as required by law)
  score = cited_rows + locked_controls + 5 * (cited_decisions + chain_steps + relations_in)
A decision, a chain step or an act resting on this one weighs five rows: each is a place where one wrong reading of the
act is repeated across other acts. Ties: more mappings first, then the register order.

build.py writes the list to _site/data/review_priority.csv; the site shows the top of it on «Як долучитися».

  python3 scripts/review_priority.py [N]      print the first N acts (default 20)
"""
import csv
import re
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
sys.path.insert(0, str(ROOT / "scripts"))
import reviews  # noqa: E402

NONE = "—"
WEIGHT = 5  # a decision, a chain step or an act resting on this one, against one row
RELATIONS_IN = {"based_on", "ensures_implementation_of", "commences", "applies", "transposes", "cites"}
FIELDS = ["rank", "source_id", "short_ref_uk", "short_ref_en", "score", "mappings", "reviewed", "checked_once", "disputed",
          "cited_rows", "cited_decisions", "chain_steps", "relations_in", "locked_controls"]


def _csv(path):
    with open(path, encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


# ---------------------------------------------------------------- review state
def review_states(mappings, log):
    """{(provision_id, framework_id, control or «—»): "reviewed" | "checked" | "disputed" | ""}, as the site's badge.
    log: reviews.read_log() rows."""
    vd = reviews.version_date
    latest = {}  # the latest verdict of each reviewer on each link: the newest data version, then the newest file
    for r in sorted(log, key=lambda r: (vd(r.get("data_version", "")), r.get("file", ""))):
        latest[(r["provision_id"], r["framework"], r["control"] or NONE, r["reviewer"].lower())] = r
    by_link = defaultdict(list)
    for (pid, fw, ctl, _), r in latest.items():
        by_link[(pid, fw, ctl)].append(r)
    out = {}
    for m in mappings:
        key = (m["provision_id"], m["framework_id"], m["control_id"] or NONE)
        live = [r for r in by_link.get(key, []) if not re.match(r"^(rejected|superseded)", r.get("outcome", ""))
                and not (not r.get("outcome") and (m.get("date") or "") > vd(r.get("data_version", "")))]
        yes = sum(r["verdict"] == "correct" for r in live)
        against = sum(not r.get("outcome") and r["verdict"] != "correct" for r in live)
        out[key] = ("reviewed" if m.get("review_status") == "reviewed" else "disputed" if against
                    else "reviewed" if yes >= 2 else "checked" if yes else "")
    return out


def act_review(provisions, mappings, states=None):
    """{source_id: {"mappings", "reviewed", "checked_once", "disputed"}} for every act with mappings."""
    if states is None:
        states = review_states(mappings, reviews.read_log())
    src = {p["id"]: p["source_id"] for p in provisions}
    out = {}
    for m in mappings:
        sid = src.get(m["provision_id"])
        if not sid:
            continue
        a = out.setdefault(sid, {"mappings": 0, "reviewed": 0, "checked_once": 0, "disputed": 0})
        a["mappings"] += 1
        st = states.get((m["provision_id"], m["framework_id"], m["control_id"] or NONE), "")
        if st == "reviewed":
            a["reviewed"] += 1
        elif st == "checked":
            a["checked_once"] += 1
        elif st == "disputed":
            a["disputed"] += 1
    return out


# ---------------------------------------------------------------- which act a text names
# Cyrillic letters that look like Latin ones, so «2163-VIII» and «2163-VІІІ», «80/94-ВР» and «80/94-BP» compare equal
LOOKALIKE = str.maketrans("АВЕІКМНОРСТХаеіорсхУу", "ABEIKMHOPCTXaeiopcxYy")
# (words before «№», family of the act types it can name); the families are matched against data/sources.csv «type»
KEYWORDS = [
    (r"закон\w*(?:\s+України)?|кодекс\w*(?:\s+України)?", ("law",)),
    (r"ПКМУ|постанов\w*\s+(?:КМУ|Кабінету\s+Міністрів(?:\s+України)?|Уряду)", ("cmu",)),
    (r"РКМУ|розпорядж\w*\s+(?:КМУ|Кабінету\s+Міністрів(?:\s+України)?)", ("cmu_order",)),
    (r"постанов\w*\s+(?:Правління\s+)?(?:НБУ|Національного\s+банку(?:\s+України)?)", ("nbu",)),
    (r"наказ\w*(?:\s+(?:Адміністрації\s+)?Держспецзв\S*|\s+СБУ|\s+Мін\w+)?", ("order",)),
    (r"указ\w*(?:\s+Президента(?:\s+України)?)?", ("decree",)),
    (r"постанов\w*", ("cmu", "nbu")),
]
FAMILY = {"law": "law", "cmu_resolution": "cmu", "cmu_order": "cmu_order", "nbu_resolution": "nbu", "ssscip_order": "order",
          "sbu_order": "order", "moj_order": "order", "ombudsman_order": "order", "other_order": "order",
          "presidential_decree": "decree"}
MENTION = re.compile(r"(?i)(?<![\w-])(" + "|".join(f"(?P<k{i}>{k})" for i, (k, _) in enumerate(KEYWORDS))
                     + r")(?:\s+від\s+\d{1,2}\.\d{2}\.\d{4}(?:\s*р\.)?)?\s*№\s*(?P<num>[0-9][0-9A-Za-zА-Яа-яІіЇїЄєҐґ./\-–]*)")


def _norm(n):
    return re.sub(r"\s+", "", n or "").translate(LOOKALIKE).upper()


class Mentions:
    """Finds the acts of the register that a text names by kind and number («ПКМУ № 1533», «наказ № 75/2026»)."""

    def __init__(self, sources):
        self.idx = defaultdict(list)
        for s in sources:
            fam = FAMILY.get(s["type"])
            if fam and s.get("number"):
                self.idx[(fam, _norm(s["number"]))].append(s)

    def _find(self, fams, num):
        hits = [s for f in fams for s in self.idx.get((f, _norm(num)), [])]
        if not hits and "/" in num:
            head, tail = num.rsplit("/", 1)
            if re.fullmatch(r"\d{4}", tail):  # «№ 75/2026»: the number and the year of adoption
                hits = [s for f in fams for s in self.idx.get((f, _norm(head)), []) if s["adopted"][:4] == tail]
            elif re.fullmatch(r"\d+", head) and re.fullmatch(r"\d+", tail):  # «накази № 409/419»: two acts
                return self._find(fams, head) + self._find(fams, tail)
        if len(hits) > 1:  # the same kind and number twice: the one in force, if only one is
            live = [s for s in hits if s["status"] == "in_force"]
            hits = live if len(live) == 1 else []
        return hits

    def __call__(self, text):
        out = set()
        for m in MENTION.finditer(text or ""):
            fams = next(f for i, (_, f) in enumerate(KEYWORDS) if m.group(f"k{i}"))
            out.update(s["id"] for s in self._find(fams, m.group("num").rstrip(".-–/")))
        return out


# ---------------------------------------------------------------- priority
def priority(sources, provisions, mappings, share):
    """The review priority list: one row per act with mappings, best first (FIELDS)."""
    by_id = {s["id"]: s for s in sources}
    order = {s["id"]: int(s.get("register_no") or 0) for s in sources}
    prov = {p["id"]: p for p in provisions}
    names = Mentions(sources)
    cited_rows, cited_dec, steps, rel_in, locked = (defaultdict(int), defaultdict(int), defaultdict(int), defaultdict(int),
                                                    defaultdict(set))
    for p in provisions:
        for sid in names(p.get("notes", "")) - {p["source_id"]}:
            cited_rows[sid] += 1
    for m in mappings:
        p = prov.get(m["provision_id"])
        if not p:
            continue
        for sid in names(m.get("notes_uk", "")) - {p["source_id"]}:
            cited_rows[sid] += 1
        s = by_id.get(p["source_id"], {})
        if (s.get("status") == "in_force" and s.get("binding") == "mandatory" and p.get("provision_type") != "recommendation"
                and m.get("control_id") and m.get("relationship") != "no_relationship"):
            locked[p["source_id"]].add((m["framework_id"], m["control_id"]))
    for d in _csv(DATA / "decisions.csv"):
        for sid in names(d.get("statement_uk", "")):
            cited_dec[sid] += 1
    for r in _csv(DATA / "chain_steps.csv"):
        steps[r["source_id"]] += 1
    for r in _csv(DATA / "source_relations.csv"):
        if r["relation"] in RELATIONS_IN and r["source_id"] != r["related_id"]:
            rel_in[r["related_id"]] += 1
    rows = []
    for sid, a in share.items():
        s = by_id.get(sid)
        if not s:
            continue
        row = {"source_id": sid, "short_ref_uk": s.get("short_ref_uk", ""), "short_ref_en": s.get("short_ref_en", ""), **a,
               "cited_rows": cited_rows[sid], "cited_decisions": cited_dec[sid], "chain_steps": steps[sid],
               "relations_in": rel_in[sid], "locked_controls": len(locked[sid])}
        row["score"] = row["cited_rows"] + row["locked_controls"] + WEIGHT * (row["cited_decisions"] + row["chain_steps"] + row["relations_in"])
        rows.append(row)
    rows.sort(key=lambda r: (-r["score"], -r["mappings"], order.get(r["source_id"], 0)))
    for i, r in enumerate(rows, start=1):
        r["rank"] = i
    return rows


def compute():
    """(rows, share) from the workbooks and reviews/, as build.py computes them."""
    import mapdata
    frameworks = {f["id"] for f in _csv(DATA / "frameworks.csv") if f["tier"] == "organisation"}
    provisions, mappings, errors = mapdata.read_all(frameworks)
    if errors:
        raise SystemExit("mappings/*.xlsx have errors, run scripts/validate.py first")
    share = act_review(provisions, mappings)
    return priority(_csv(DATA / "sources.csv"), provisions, mappings, share), share


def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 20
    rows, _ = compute()
    print(f"{'#':>3} {'score':>5} {'reviewed':>10}  rows dec chain rel lock  act")
    for r in rows[:n]:
        print(f"{r['rank']:>3} {r['score']:>5} {r['reviewed']:>4}/{r['mappings']:<5} {r['cited_rows']:>5} {r['cited_decisions']:>3} "
              f"{r['chain_steps']:>5} {r['relations_in']:>3} {r['locked_controls']:>4}  {r['short_ref_uk']} ({r['source_id']})")


if __name__ == "__main__":
    main()
