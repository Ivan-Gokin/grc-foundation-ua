#!/usr/bin/env python3
"""Paragraphs of an act that state a security duty and resemble none of its mapped provisions.

usage: python3 ua/tools/review/uncovered.py                         counts per act, most uncovered paragraphs first
       python3 ua/tools/review/uncovered.py SOURCE_ID [--max 0.33]  the paragraphs themselves

Reads the Ukrainian texts in corpus/ and mappings/*.xlsx; changes nothing. A paragraph is kept when it has a duty word and a
security word. Its score is the share of its words, rare words weighing more, found in the closest mapped provision (its
summary, parameters and notes). A low score is a paragraph to read, not a gap: definitions, powers of state bodies and
technical catalogues score low too. Before adding a row, check the act's mapping_scope_uk and docs/review-*/decisions.md.
"""
import argparse
import csv
import math
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "engine" / "scripts"))
from paths import CORPUS, DATA  # noqa: E402
import mapdata  # noqa: E402

DUTY = re.compile(r"зобов'язан|повин(?:ен|на|ні|но)\b|забезпечу(?:є|ють)\b|заборон|не допуска|ма(?:є|ють) бути|підляга(?:є|ють)|"
                  r"обов'язков|не пізніше|протягом|здійсню(?:є|ють)|вжива(?:є|ють)|надсила|повідомля(?:є|ють)|веде\b|ведуть|"
                  r"зберіга(?:є|ють)|проводи?ть\b|проводять|визнача(?:є|ють)|призначає|затверджує")
SECURITY = re.compile(r"безпек|захист|кібер|доступ|конфіденц|цілісн|резервн|інцидент|вразлив|уразлив|журнал|парол|автентиф|"
                      r"ідентиф|шифр|криптограф|електронн\w+ підпис|несанкц|персональн|зберіган|знищ|носі[їйя]|архів|аудит|"
                      r"ризик|навчан|відновлен|безперервн|таємниц|розголош|оновлен|моніторинг|облік")
ITEM = re.compile(r"(\d+(\.\d+)*[.)]|[а-яіїєґ]\)|Стаття \d|–|—|-)\s")


def norm(t):
    return re.sub("[’ʼ`]", "'", t.lower())


def stems(t):
    return {w[:6] for w in re.findall(r"[а-яіїєґ']{4,}", norm(t))}


def paragraphs(path):
    text = re.sub(r"^---.*?\n---\n", "", path.read_text(encoding="utf-8"), flags=re.S)
    for block in re.split(r"\n\s*\n", text):
        cur = ""
        for line in map(str.strip, block.split("\n")):
            if cur and ITEM.match(line):
                yield cur
                cur = line
            else:
                cur = f"{cur} {line}".strip()
        if cur:
            yield cur


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("source", nargs="?")
    ap.add_argument("--max", type=float, default=0.33)
    a = ap.parse_args()
    table = lambda f: list(csv.DictReader(open(f, encoding="utf-8", newline="")))
    force = {r["id"] for r in table(DATA / "sources.csv") if r["status"] == "in_force"}
    provisions, mappings, _ = mapdata.read_all([r["id"] for r in table(DATA / "frameworks.csv")])
    said = defaultdict(str)
    for p in provisions:
        said[p["id"]] += p["summary_uk"]
    for m in mappings:
        said[m["provision_id"]] += f" {m['parameter_uk']} {m['notes_uk']}"
    mapped = defaultdict(list)
    for pid, t in said.items():
        mapped[pid.split(":")[0]].append(stems(t))
    text = defaultdict(list)
    for r in table(CORPUS / "index.csv"):
        if r["source_id"].startswith("ua-") and r["text"] == "published" and r["file"] and r["source_id"] in force & set(mapped):
            text[r["source_id"]] += paragraphs(CORPUS / r["file"])
    if a.source and a.source not in text:
        sys.exit(f"{a.source}: not a Ukrainian act in force with a text in corpus/ and mapped provisions")
    df = Counter(w for ps in text.values() for q in ps for w in stems(q))
    total = sum(map(len, text.values()))
    weight = lambda ws: sum(math.log(total / (1 + df[w])) for w in ws)
    found = {}
    for s, ps in text.items():
        found[s] = []
        for q in ps if a.source in (None, s) else []:
            if len(q) >= 60 and DUTY.search(norm(q)) and SECURITY.search(norm(q)):
                w = stems(q)
                found[s].append((max(weight(w & b) for b in mapped[s]) / (weight(w) or 1), q))
    if a.source:
        for score, q in found[a.source]:
            if score < a.max:
                print(f"[{score:.2f}] {q[:400]}")
        return
    for s in sorted(found, key=lambda s: -sum(x < a.max for x, _ in found[s])):
        print(f"{sum(x < a.max for x, _ in found[s]):4d} of {len(found[s]):4d} duty paragraphs, {len(mapped[s]):3d} provisions  {s}")


if __name__ == "__main__":
    main()
