#!/usr/bin/env python3
"""Check an example pack written by hand (docs/spec/examples/<x>/) against pack spec v0.1: does every table have the
columns of the pack the build writes, and does every value come from the v0.1 vocabularies? Prints FIT or GAP for
each check; a GAP is what the next spec version has to add (docs/spec/examples/us/README.md).

Usage:  python3 scripts/check_pack_example.py docs/spec/examples/us     (after scripts/build.py, which writes _site/packs)
"""
import csv
import json
import sys
from pathlib import Path

import validate

ROOT = Path(__file__).resolve().parent.parent
PACKS = ROOT / "_site" / "packs"


def read(p):
    with open(p, encoding="utf-8", newline="") as fh:
        r = csv.DictReader(fh)
        return list(r.fieldnames or []), list(r)


def columns():
    out = {}
    for pack in ("shared", "ua"):
        dp = json.loads((PACKS / pack / "datapackage.json").read_text(encoding="utf-8"))
        for res in dp["resources"]:
            out.setdefault(res["path"].replace("translations/uk.csv", "translations/en.csv"), [f["name"] for f in res["schema"]["fields"]])
    return out


def main(folder):
    folder = Path(folder)
    cols = columns()
    E = validate.ENUMS
    kinds = {r["id"] for r in read(ROOT / "data" / "source_kinds.csv")[1]}
    groups = {r["id"] for r in read(ROOT / "data" / "sector_groups.csv")[1]}
    fw = {r["id"] for r in read(ROOT / "data" / "frameworks.csv")[1]}
    checks = []  # (ok, what)

    def check(ok, what):
        checks.append((ok, what))

    for f in sorted(folder.rglob("*.csv")):
        rel = str(f.relative_to(folder))
        fields, rows = read(f)
        want = cols.get(rel)
        check(want == fields, f"{rel}: columns " + ("as in v0.1" if want == fields else f"{fields} vs v0.1 {want}"))
        for r in rows:
            if rel == "jurisdictions.csv":
                check(r["kind"] in E["jurisdiction_kind"], f"jurisdiction {r['id']}: kind {r['kind']}")
            if rel in ("sources.csv", "source_forms.csv"):
                check(r["kind"] in kinds, f"{rel} {r['id']}: kind {r['kind']}")
            if rel == "sources.csv":
                for k in ("status", "binding", "role", "scope", "domain", "text_access"):
                    check(r[k] in E[k], f"source {r['id']}: {k} {r[k]}")
            if rel == "source_relations.csv":
                check(r["relation"] in E["relation"], f"relation {r['source_id']} {r['relation']} {r['related_id']}")
            if rel == "requirement_links.csv":
                check(r["relationship"] in E["relationship"] and r["framework_id"] in fw,
                      f"link {r['id']}: {r['relationship']} to {r['framework_id']}")
            if rel == "frameworks.csv":
                check(r["kind"] in E["framework_kind"] and r["license"] in E["framework_license"],
                      f"framework {r['id']}: {r['kind']}, {r['license']}")
            if rel == "legal_categories.csv":
                check(r["group"] in groups, f"legal category {r['id']}: group '{r['group']}'"
                      + ("" if r["group"] in groups else " (v0.1 groups: " + ", ".join(sorted(groups)) + ")"))
            if rel == "translations/en.csv":
                check(r["origin"] in ("official", "project"), f"translation {r['table']} {r['key']}: origin {r['origin']}")
    fit = sum(ok for ok, _ in checks)
    for ok, what in checks:
        if not ok:
            print("GAP ", what)
    print(f"{fit} of {len(checks)} checks fit spec v0.1; {len(checks) - fit} gaps")


if __name__ == "__main__":
    main(sys.argv[1])
