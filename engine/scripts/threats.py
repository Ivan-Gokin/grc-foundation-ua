#!/usr/bin/env python3
"""Threats (WORK IN PROGRESS): check data/threats.yaml with data/threat-groups.json and build data/threats.json for the site.

threats.yaml is written by hand: attack scenarios, the risks they lead to, examples of attacks. threat-groups.json is
generated: who attacks, whom, when last, with which ATT&CK techniques. Put together they answer, for one kind of
organisation, which scenarios are common now and which controls stand against them. Nothing here rates a risk: likelihood,
impact and treatment are the reader's. Format and rules: <country>/scenarios/README.md.

usage: python3 engine/scripts/threats.py          # check only
"""
import csv
import json
import re
import sys
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parent))
from paths import DATA  # noqa: E402

TEXTS, GROUPS = "threats.yaml", "threat-groups.json"
LANGS = ("uk", "en")
TACTICS = ("reconnaissance", "resource-development", "initial-access", "execution", "persistence", "privilege-escalation", "stealth",
           "defense-evasion", "defense-impairment", "credential-access", "discovery", "lateral-movement", "collection", "command-and-control",
           "exfiltration", "impact")
RATING = re.compile(r"[A-F][1-6]")  # the Admiralty scale: how reliable the source is, how credible the claim
MONTH = re.compile(r"\d{4}-(0[1-9]|1[0-2])")


def load():
    return (yaml.safe_load((DATA / TEXTS).read_text(encoding="utf-8")), json.loads((DATA / GROUPS).read_text(encoding="utf-8")))


def _ids(name, level=None):
    with open(DATA / name, encoding="utf-8", newline="") as f:
        return {r["id"] for r in csv.DictReader(f) if not level or r["level"] == level}


def named(g):
    """Names of groups and tools, and cluster numbers: they belong to the groups and the attacks, not to a scenario or a risk."""
    names = {n for x in g["groups"] for n in [x["name"], *(c["id"] for c in x["clusters"])]} | {x["name"] for x in g["tools"].values()}
    return re.compile(r"\b(?:" + "|".join(sorted(map(re.escape, names), key=len, reverse=True)) + r"|UAC-\d+|APT ?\d+)\b")


def technique_map(d, g):
    """ATT&CK technique -> scenario: as threats.yaml says, and a sub-technique it leaves out goes with its parent."""
    out = {t: s["id"] for s in d["scenarios"] for t in s["attack"]}
    for t in g["techniques"]:
        if t not in out and t.split(".")[0] in out:
            out[t] = out[t.split(".")[0]]
    return out


def check(d, g, iso=None):
    """The list of errors."""
    errors = []
    E = lambda where, msg: errors.append(f"{TEXTS} {where}: {msg}")  # noqa: E731
    iso = _ids("controls_iso27001-2022.csv", "control") if iso is None else iso
    sector_ids, victims = _ids("sectors.csv"), set(g["sectors"])
    names = named(g)

    def both(where, x, free_of_names=True):
        for lang in LANGS:
            v = (x or {}).get(lang)
            if not isinstance(v, str) or not v.strip():
                E(where, f"needs {lang}")
            elif free_of_names and (m := names.search(v)):
                E(where, f"names '{m.group(0)}': groups and tools stand with the groups and the attacks")

    def known(where, xs, allowed, what):
        for x in xs or []:
            if x not in allowed:
                E(where, f"'{x}' is not {what}")

    stages, scenarios, attacks = ({x["id"] for x in d[k]} for k in ("stages", "scenarios", "attacks"))
    every = [x["id"] for k in ("scenarios", "risks", "attacks") for x in d[k]]
    for x in sorted({x for x in every if every.count(x) > 1}):
        E(x, "the id stands twice; scenarios, risks and attacks share one address")
    for x in every:
        if not re.fullmatch(r"[a-z][a-z0-9-]+", x):
            E(x, "an id is lower-case words joined by hyphens")
    for x in d["stages"]:
        both(f"stage {x['id']}", x)
    for x in d["organisations"]:
        both(f"organisation {x['id']}", x)
        known(f"organisation {x['id']}", x["sectors"], sector_ids, "in sectors.csv")
        known(f"organisation {x['id']}", x["seen"], victims, f"a sector of {GROUPS}")
    known("seen_by_sector", d["seen_by_sector"], sector_ids, "in sectors.csv")
    for k, v in d["seen_by_sector"].items():
        known(f"seen_by_sector {k}", v, victims, f"a sector of {GROUPS}")
    known("ways", d["ways"].values(), scenarios, "a scenario")
    taken = {}
    for s in d["scenarios"]:
        w = f"scenario {s['id']}"
        known(w, [s["stage"]], stages, "a stage")
        for k in ("name", "weak"):
            both(f"{w} {k}", s[k])
        for k in ("stop", "notice"):
            if not s[k]:
                E(w, f"{k} is empty")
            for x in s[k]:
                both(f"{w} {k}", x)
        if not s["iso"]:
            E(w, "needs a control")
        known(w, s["iso"], iso, "an ISO/IEC 27001 Annex A control")
        for c in s["nist"]:
            if not re.fullmatch(r"[A-Z]{2}-\d+(\(\d+\))?", c):
                E(w, f"NIST SP 800-53 id '{c}' is not like AC-2(12)")
        for t in s["attack"]:
            if not re.fullmatch(r"T\d{4}(\.\d{3})?", t):
                E(w, f"ATT&CK id '{t}' is not like T1566.001")
            if t in taken:
                E(w, f"{t} already belongs to {taken[t]}: one technique, one scenario")
            taken[t] = s["id"]
    for r in d["risks"]:
        w = f"risk {r['id']}"
        for k in ("name", "short", "text", "assets"):
            both(f"{w} {k}", r[k])
        known(w, r.get("only"), victims, f"a sector of {GROUPS}")
        known(w, r["attacks"], attacks, "an attack")
        for x in r["causes"]:
            both(f"{w} cause", x)
            known(w, x["scenarios"], scenarios, "a scenario")
        for x in r["measures"]:
            both(f"{w} measure", x)
            known(w, x["iso"], iso, "an ISO/IEC 27001 Annex A control")
        for x in r.get("examples") or []:
            both(f"{w} example", x)
            if not x["url"].startswith("https://"):
                E(w, "an example needs an https address")
        if not r["attacks"] and not r.get("examples"):
            E(w, "rests on no attack: name one in attacks or examples")
    reached = {s for r in d["risks"] for x in r["causes"] for s in x["scenarios"]}
    for s in sorted(scenarios - reached):
        E(f"scenario {s}", "leads to no risk")
    for a in d["attacks"]:
        w = f"attack {a['id']}"
        both(f"{w} name", a["name"])
        both(f"{w} text", a["text"])
        for k in ("who", "when", "target", "unknown"):
            both(f"{w} {k}", a[k], free_of_names=False)
        known(w, a["seen"], victims, f"a sector of {GROUPS}")
        if not a["sources"] or any(not u.startswith("https://") for u in a["sources"]):
            E(w, "needs sources with https addresses")
        for p in a["paths"]:
            if p["name"]:
                both(f"{w} path", p["name"], free_of_names=False)
            for x in p["steps"]:
                both(f"{w} step", x, free_of_names=False)
                known(w, [x["scenario"]], scenarios, "a scenario")
    for x in d["free_tools"]:
        both(f"tool {x['name']}", x["text"], free_of_names=False)
        if x.get("attack_id") and x["attack_id"] not in g["tools"]:
            E(f"tool {x['name']}", f"{x['attack_id']} is not in {GROUPS}")
    described = {x["name"]: x for x in g["groups"]}
    for x in d["groups"]:
        w = f"group {x['name']}"
        if x.get("path"):
            both(w, x["path"], free_of_names=False)
        known(w, x.get("scenarios"), scenarios, "a scenario")
        known(w, x.get("sectors"), victims, f"a sector of {GROUPS}")
        if x["name"] not in described and x["name"] not in g["activity"]:
            E(w, f"{GROUPS} knows neither the group nor its last month of activity")
    for x in g["groups"]:
        known(f"{GROUPS} {x['name']}", x["ways"], set(d["ways"]) | {"money", "other_group"}, "a way in that threats.yaml ties to a scenario")
        known(f"{GROUPS} {x['name']}", [x["family"]], set(g["families"]), "in its families")
        claims = [(c["id"], c) for c in x["clusters"]] + ([("who is behind it", x.get("who_source") or {})] if x["who_en"] else [])
        for what, s in claims:  # a number beside a name, or a state behind a group, is somebody's claim: say whose
            if not RATING.fullmatch(s.get("rating", "")) or not s.get("by_en") or not all(u.startswith("https://") for u in (s.get("url", ""), s.get("second", "https://"))):
                E(f"{GROUPS} {x['name']}", f"{what}: needs a source with an https address and a mark like A2")
        if not MONTH.fullmatch(x["seen"]):
            E(f"{GROUPS} {x['name']}", f"seen is '{x['seen']}', not a month")
    for t, (_, tactic) in g["techniques"].items():
        if tactic not in TACTICS:
            E(f"{GROUPS} {t}", f"unknown tactic '{tactic}'")
    return errors


def site_data(d, g):
    """What the page needs, in one file."""
    to = technique_map(d, g)
    order = {s["id"]: i for i, s in enumerate(d["scenarios"])}
    own = {x["name"]: x for x in d["groups"]}
    texts = lambda x, k: {lang: x[f"{k}_{lang}"] for lang in LANGS}  # noqa: E731
    mark = lambda x: {"rating": x["rating"], "url": x["url"], "second": x.get("second", ""), "date": x["date"], "by": texts(x, "by")}  # noqa: E731
    groups = []
    for x in g["groups"]:
        mine = own.pop(x["name"], {})
        found = {to[t] for t in x["did"] if t in to} | {d["ways"][w] for w in x["ways"] if w in d["ways"]} | set(mine.get("scenarios") or [])
        groups.append({"name": x["name"], "clusters": [{"id": c["id"], "mark": mark(c)} for c in x["clusters"]], "family": x["family"],
                       "who": {**texts(x, "who"), "mark": mark(x["who_source"])} if x["who_en"] else None, "path": texts(x, "path") if x["path_uk"] else mine.get("path"),
                       "sectors": x["sectors"], "open": not x["sectors"] or (x["aim"] in ("mass", "both") and "any" in x["sectors"]),
                       "seen": x["seen"], "by": x["seen_by"], "top": x["most_active"], "did": x["did"], "can": x["can"], "tools": x["tools"],
                       "scenarios": sorted(found, key=order.get)})
    for x in own.values():
        groups.append({"name": x["name"], "clusters": [], "family": "none", "who": None, "path": x.get("path"), "sectors": x.get("sectors") or [],
                       "open": not x.get("sectors"), "seen": g["activity"][x["name"]], "by": "activity", "top": False, "did": [], "can": [], "tools": [],
                       "scenarios": sorted(x.get("scenarios") or [], key=order.get)})
    free = []
    for x in d["free_tools"]:
        ts = x.get("attack") or g["tools"][x["attack_id"]]["techniques"]
        free.append({"name": x["name"], "id": x.get("attack_id", ""), "text": x["text"], "techniques": ts,
                     "scenarios": sorted({to[t] for t in ts if t in to}, key=order.get)})
    keep = {t for x in groups for k in ("did", "can") for t in x[k]} | {t for x in free for t in x["techniques"]} \
        | {t for x in g["tools"].values() for t in x["techniques"]} | {t for s in d["scenarios"] for t in s["attack"]}
    return {"made": g["made"], "attack": g["attack"], "stages": d["stages"], "organisations": d["organisations"], "seen_by_sector": d["seen_by_sector"],
            "families": [{"id": k, "en": en, "uk": uk} for k, (en, uk) in g["families"].items()],
            "tactics": list(TACTICS), "scenarios": d["scenarios"], "risks": d["risks"], "attacks": d["attacks"], "groups": groups, "tools": g["tools"],
            "free": free, "not_read": d["not_read"], "techniques": {t: [*g["techniques"][t], to.get(t, "")] for t in sorted(keep) if t in g["techniques"]}}


def main():
    d, g = load()
    errors = check(d, g)
    if errors:
        raise SystemExit("\n".join(errors))
    x = site_data(d, g)
    print(f"threats: {len(x['scenarios'])} scenarios, {len(x['risks'])} risks, {len(x['attacks'])} attacks, {len(x['groups'])} groups, "
          f"{len(x['techniques'])} techniques, facts of {x['made']}; all AI drafts")


if __name__ == "__main__":
    main()
