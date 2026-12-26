#!/usr/bin/env python3
"""Collect the questions a hostile review left to the owner into data/owner_questions.csv.

Reads a review workspace (env REVIEW_WS, default /home/claude/rws12):
  u/uf_items_*.jsonl  issues of the unfreeze pass; class OWNER is a question for the owner
  <last>/ac_*.jsonl   the area-chair rulings of the control round after the pass (env REVIEW_LAST, default r11);
                      AUTHOR items that raise a question not yet among the issues (no U-… id in their action, or
                      listed in EXTRA) are added too. Earlier rounds' AUTHOR items are already grouped into the issues.

Rows already in data/owner_questions.csv keep their status, decision and date: re-running adds new questions and
never overwrites an answer. Env REVIEW_PERIOD (e.g. 2026-12) names the review the questions come from.
"""
import csv
import glob
import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "engine" / "scripts"))
from paths import DATA, ROOT  # noqa: E402
OUT = DATA / "owner_questions.csv"
WS = Path(os.environ.get("REVIEW_WS", "/home/claude/rws12"))
PERIOD = os.environ.get("REVIEW_PERIOD", "2026-12")
LAST = os.environ.get("REVIEW_LAST", "r11")
FIELDS = ["id", "review", "act", "provisions", "kind", "question_uk", "basis_uk", "refs", "status", "decision_uk", "decided"]
# control-round items that cite an issue but ask something the issue does not
EXTRA = {"R11-D-003", "R11-G-008", "R11-G-009"}

# what kind of decision: the register (codes, applicability, act conditions), the scope of the set (add or drop a
# provision or an act), a rule applied across the set, a text to add to the corpus, or a reading of the law
KINDS = [
    ("реєстр", r"sectors\.csv|applicability\.csv|sources\.csv|act_condition|checked_edition|код[ауи]? «|завести код|заводити .{0,20}код|застосовн|до реєстру|нових актів|наказ .{0,60}про затвердження"),
    ("джерело", r"друк zakon|до бібліотеки|до корпусу|звірити ЦК"),
    ("обсяг", r"нов(е|ого|им) положенн|окрем(е|им|і) положенн|додава(ти|ння) положенн|(додавати|зіставляти|вносити|розширювати|розширити|виділити)\b.{0,60}(п\.|пп\.|ст\.|розд\.|Пункт|положенн|норм)|сферу на"),
    ("правило", r"правил[оау]|для всього набору|до всього набору|симетрично"),
]


def kind_of(text):
    for k, rx in KINDS:
        if re.search(rx, text, re.I):
            return k
    return "тлумачення"


def act_of(loc):
    m = re.search(r"\b((?:ua|eu|intl)-[a-z0-9.-]+?)(?=[:\s\[,;]|$)", loc)
    return m.group(1) if m else ""


def main():
    old = {}
    if OUT.exists():
        with open(OUT, encoding="utf-8", newline="") as fh:
            old = {r["id"]: r for r in csv.DictReader(fh)}
    rows = []
    for f in sorted(glob.glob(str(WS / "u" / "uf_items_*.jsonl"))):
        for line in open(f, encoding="utf-8"):
            if not line.strip():
                continue
            r = json.loads(line)
            if r["class"] != "OWNER":
                continue
            rows.append({"id": r["issue"], "act": r["act"], "provisions": r["provision"], "question_uk": r["what"],
                         "basis_uk": r["basis"], "refs": ";".join(r["rids"])})
    for f in sorted(glob.glob(str(WS / LAST / "ac_*.jsonl"))):
        for line in open(f, encoding="utf-8"):
            if not line.strip():
                continue
            r = json.loads(line)
            act = r.get("action") or ""
            if r["ruling"] != "AUTHOR" or (re.search(r"U-[A-G]-\d+", act) and r["rid"] not in EXTRA):
                continue
            q = re.sub(r"\s*(Без op\.|Без опів\.|Ops немає\.)\s*", " ", act).strip()
            q = re.sub(r"^(Власнику|Автору)( \([^)]*\))?:\s*", "", q)
            rows.append({"id": r["rid"], "act": act_of(r["loc"]), "provisions": r["loc"], "question_uk": q[:1:].upper() + q[1:],
                         "basis_uk": r["rationale"], "refs": r["rid"]})
    out = []
    for r in rows:
        prev = old.pop(r["id"], None)
        r.update(review=PERIOD, kind=(prev or {}).get("kind") or kind_of(r["question_uk"]),
                 status=(prev or {}).get("status") or "open", decision_uk=(prev or {}).get("decision_uk", ""),
                 decided=(prev or {}).get("decided", ""))
        out.append(r)
    out.extend(old.values())  # questions of other reviews, or added by hand, stay
    with open(OUT, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=FIELDS, lineterminator="\n")
        w.writeheader()
        w.writerows({k: r.get(k, "") for k in FIELDS} for r in out)
    kinds = {}
    for r in out:
        kinds[r["kind"]] = kinds.get(r["kind"], 0) + 1
    print(f"{OUT.relative_to(ROOT)}: {len(out)} questions ({sum(r['status'] == 'open' for r in out)} open); by kind: {kinds}")


if __name__ == "__main__":
    sys.exit(main())
