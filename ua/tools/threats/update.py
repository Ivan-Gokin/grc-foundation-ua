#!/usr/bin/env python3
"""Refresh ua/data/threat-groups.json: who attacks organisations in Ukraine, when each group was last active, whom it goes
after and which ATT&CK techniques the public reports show.

The facts come from Beket (https://github.com/Ivan-Gokin/beket), its open "data" branch: groups, activity and techniques
found in public reports. What the groups' tools can do comes from MITRE ATT&CK. What is written by hand (the scenarios, the
risks, groups Beket does not describe yet) is in ua/data/threats.yaml and is not touched here.

The site is built from the file in the repository, never from the network, so nothing changes on it without a pull request.

usage: python3 ua/tools/threats/update.py [--beket DIR] [--attack enterprise-attack.json]
  --beket DIR    a folder with facts.json, groups.csv, techniques.csv and uk.yaml instead of the download
  --attack FILE  the ATT&CK STIX bundle instead of the download (about 55 MB)
"""
import argparse
import collections
import csv
import io
import json
import re
import urllib.request
from pathlib import Path

import yaml

OUT = Path(__file__).resolve().parents[2] / "data" / "threat-groups.json"
RAW = "https://raw.githubusercontent.com/Ivan-Gokin/beket/"
BEKET = {"facts.json": RAW + "data/facts.json", "groups.csv": RAW + "data/landscape/groups.csv",
         "techniques.csv": RAW + "data/landscape/techniques.csv", "uk.yaml": RAW + "main/content/uk.yaml"}
ATTACK = "https://raw.githubusercontent.com/mitre-attack/attack-stix-data/master/enterprise-attack/enterprise-attack.json"
# one tool, two spellings: the report's word (letters and digits only) -> ATT&CK's
ALIAS = {"remcosrat": "remcos", "cobaltstrikebeacon": "cobaltstrike", "darkcrystalrat": "dcrat"}
NOT_THE_SAME = {("Sandworm", "S0543")}  # ATT&CK's Spark is another program with the name of the one in the reports
FREE_TOOLS = {"ARTEX": "S9069"}  # open to anyone, so every reader gets their techniques; described in threats.yaml
UNREAD = "found by words"  # a technique nobody read in the report, only matched by keywords


def get(url):
    with urllib.request.urlopen(url, timeout=120) as r:
        return r.read()


def words(tree, key):
    """Beket's Ukrainian words for an English phrase: a key anywhere in its uk.yaml."""
    for k, v in tree.items():
        if k == key and isinstance(v, str):
            return v
        if isinstance(v, dict) and (x := words(v, key)):
            return x
    return ""


def typo(s):
    """Ukrainian typography of the site: «quotes» and the letter apostrophe."""
    return re.sub(r"(?<=\w)'(?=\w)", "’", re.sub(r'[“"]([^“”"]*)[”"]', r"«\1»", s or ""))


def source(x, uk):
    """Who says it, where, and how far to trust it: a mark on the Admiralty scale, such as A2."""
    by = x["by"]
    return {"rating": x["rating"], "by_en": by, "by_uk": typo(words(uk, by) or by.replace(", through ", ", за ")), "date": x.get("date", ""), "url": x["url"], **({"second": x["confirmed"]} if x.get("confirmed") else {})}


def attack(bundle):
    ok = lambda o: not o.get("revoked") and not o.get("x_mitre_deprecated")
    ext = lambda o: next((r["external_id"] for r in o.get("external_references", []) if r.get("source_name") == "mitre-attack"), None)
    objs = bundle["objects"]
    tech = {o["id"]: o for o in objs if o["type"] == "attack-pattern" and ok(o)}
    soft = {o["id"]: o for o in objs if o["type"] in ("malware", "tool") and ok(o)}
    names = {ext(o): [o["name"], o["kill_chain_phases"][0]["phase_name"]] for o in tech.values()}
    does = collections.defaultdict(set)
    for o in objs:
        if o["type"] == "relationship" and o["relationship_type"] == "uses" and ok(o) and o["source_ref"] in soft and o["target_ref"] in tech:
            does[ext(soft[o["source_ref"]])].add(ext(tech[o["target_ref"]]))
    by_name = {}
    for o in soft.values():
        for a in [o["name"], *o.get("x_mitre_aliases", [])]:
            by_name.setdefault(plain(a), (ext(o), o["name"]))
    version = next(o["x_mitre_version"] for o in objs if o["type"] == "x-mitre-collection")
    return names, does, by_name, version


plain = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())


def build(files, bundle):
    facts, uk = json.loads(files["facts.json"]), yaml.safe_load(files["uk.yaml"])
    table = lambda name: list(csv.DictReader(io.StringIO(files[name].decode("utf-8-sig"))))
    rows = {r["group"]: r for r in table("groups.csv")}
    names, does, by_name, version = attack(bundle)
    seen_techs, evidence = {}, collections.defaultdict(lambda: (set(), set(), set()))
    for r in table("techniques.csv"):
        seen_techs[r["technique"]] = [r["name"].split(": ")[-1], r["tactic"]]
        did, can, read = evidence[r["group"]]
        (can if "can do" in r["how"] else did).add(r["technique"])
        if r["how"] != UNREAD and "can do" not in r["how"]:
            read.add(r["technique"])
    tools, groups = {}, []
    for g in facts["groups"]:
        r = rows.get(g["name"], {})
        did, can, read = evidence[g["name"]]
        uses = set()
        for t in filter(None, (x.strip() for x in (r.get("tools") or "").split(";"))):
            sid, name = by_name.get(ALIAS.get(plain(t), plain(t)), (None, None))
            if sid and (g["name"], sid) not in NOT_THE_SAME:
                uses.add(sid)
                tools[sid] = {"name": name, "techniques": sorted(does[sid])}
        month = max([facts["activity"][c]["month"] for c in g["clusters"] if c in facts["activity"]] or [""])
        last = max(g["seen"] or "", r.get("last_report") or "")[:7]
        by = g.get("attribution")
        who = by["who"] if by else ""
        first = lambda c: (g["ties"].get(c, {}).get("link") != "known as", c)  # the number that stands for the whole group, then its parts
        path = r.get("path") or ""
        groups.append({
            "name": g["name"], "clusters": [{"id": c, **(source(g["ties"][c], uk) if c in g["ties"] else {})} for c in sorted(g["clusters"], key=first) if c != g["name"]],
            "family": g["family"],
            "who_en": who, "who_uk": typo(words(uk, who)) if who else "", **({"who_source": source(by, uk)} if by else {}),
            "path_en": path, "path_uk": typo(r.get("path_uk")), "aim": g["aim"], "sectors": sorted(g["sectors"]), "ways": sorted(g["ways"]),
            "seen": max(month, last), "seen_by": "activity" if month >= last and month else "report", "most_active": r.get("most_active") == "yes",
            "did": sorted(did), "read": sorted(read), "can": sorted(can - did), "tools": sorted(uses)})
    for name, sid in FREE_TOOLS.items():
        tools[sid] = {"name": name, "techniques": sorted(does[sid])}
    used = {t for g in groups for k in ("did", "can") for t in g[k]} | {t for x in tools.values() for t in x["techniques"]} | {"T1200"}
    missing = sorted(t for t in used if t not in names and t not in seen_techs)
    if missing:
        raise SystemExit(f"techniques without a name: {missing}")
    return {
        "about": "Generated by ua/tools/threats/update.py; do not edit. Facts from public reports, collected by AI and not proofread by a person: "
                 "Beket, https://github.com/Ivan-Gokin/beket, MIT License. Technique names and what the tools can do: MITRE ATT&CK, "
                 "(c) The MITRE Corporation, reproduced and distributed with its permission.",
        "made": facts["made"], "attack": version,
        "sectors": facts["sectors"],
        "families": {k: [v, typo(words(uk, v))] for k, v in facts["families"].items()},
        "activity": {k: v["month"] for k, v in sorted(facts["activity"].items())},
        "techniques": {t: names.get(t) or seen_techs[t] for t in sorted(used)},
        "tools": dict(sorted(tools.items())), "groups": sorted(groups, key=lambda x: x["name"].lower())}


def main():
    ap = argparse.ArgumentParser(description="Refresh ua/data/threat-groups.json from Beket and MITRE ATT&CK.")
    ap.add_argument("--beket")
    ap.add_argument("--attack")
    a = ap.parse_args()
    files = {n: (Path(a.beket) / n).read_bytes() if a.beket else get(u) for n, u in BEKET.items()}
    bundle = json.loads(Path(a.attack).read_bytes() if a.attack else get(ATTACK))
    out = build(files, bundle)
    dump = lambda v: json.dumps(v, ensure_ascii=False)
    body = []  # one group, tool and technique per line, so that a refresh shows in a pull request as what it is
    for k, v in out.items():
        if isinstance(v, dict):
            body.append(f'"{k}": {{\n' + ",\n".join(f"  {dump(x)}: {dump(y)}" for x, y in v.items()) + "\n}")
        elif isinstance(v, list):
            body.append(f'"{k}": [\n' + ",\n".join("  " + dump(x) for x in v) + "\n]")
        else:
            body.append(f'"{k}": {dump(v)}')
    OUT.write_text("{\n" + ",\n".join(body) + "\n}\n", encoding="utf-8")
    print(f"{OUT.name}: {len(out['groups'])} groups, {len(out['techniques'])} techniques, {len(out['tools'])} tools, facts of {out['made']}, ATT&CK {out['attack']}")


if __name__ == "__main__":
    main()
