#!/usr/bin/env python3
"""Validate the data: the CSV files in data/ and the mapping workbooks in mappings/*.xlsx. Runs in CI.

Errors (exit code 1): broken IDs, unknown references, invalid enum values, bad dates/URLs.
Warnings (exit code 0): things a maintainer should look at, e.g. unverified rows.

Usage:  python3 engine/scripts/validate.py            # validate
        python3 engine/scripts/validate.py --stats    # also print coverage statistics
Needs openpyxl (pip install openpyxl) to read the workbooks.
"""
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

import mapdata
from paths import CORPUS, COUNTRY, DATA, ENGINE, FOLDERS, KEYS, ROOT, SHARED, home, rules, workbooks
import threats

errors, warnings = [], []

ENUMS = {
    "status": {"in_force", "repealed", "not_yet_in_force", "draft", "unknown"},
    "binding": {"mandatory", "recommended"},
    "role": {"requirements", "context", "procedural", "amending"},
    "text_access": {"public", "restricted"},
    # ELI ontology 1.5 properties (eli:) plus ELI-DL "adopts" (eli-dl:) for a law adopted from a bill, and Dublin Core
    # "replaces" (dct:) for an act that took over another's role while the older one was never formally repealed
    "relation": {"based_on", "amends", "repeals", "transposes", "applies", "ensures_implementation_of",
                 "commences", "cites", "related_to", "adopts", "replaces",
                 # pack spec v0.2: a decision or an order that interprets a provision, a higher law that sets aside
                 # (preempts) or leaves room above (sets_floor_for) a lower one, and an act drafted after another's model
                 "interprets", "preempts", "sets_floor_for", "modelled_on"},
    "scope": {"core", "reference"},
    # the map of the national cybersecurity system (actors.csv, actor_relations.csv, actor_acts.csv)
    "band": {"coord", "main", "other"},
    "actor_relation": {"coordinates", "directs", "cooperates", "member_of", "agrees_with"},
    "actor_act": {"establishes", "addressed"},
    "domain": {"cybersecurity", "records"},
    "confidence": {"high", "medium", "low", ""},
    "provision_type": {"substantive", "recommendation", "delegating", "definitional"},
    "relationship": {"equal", "subset_of", "superset_of", "intersects_with", "no_relationship"},
    "rationale": {"semantic", "syntactic", "functional"},
    "coverage": {"full", "partial", "none"},
    "review_status": {"ai_draft", "draft", "imported", "reviewed"},
    "yesno": {"yes", "no"},
    "decision_kind": {"assumption", "regulator", "practice"},
    "decision_status": {"", "decided", "proposed"},
    "framework_kind": {"control_catalog", "attestation_criteria", "maturity_model", "baseline"},
    "framework_license": {"full_text", "identifiers_only"},
    # organisation features (data/features.csv, pack spec v0.2)
    "feature_group": {"activity", "data", "status", "size", "location"},
    "feature_type": {"boolean", "number", "enum", "set"},
    # how far a court decision or an enforcement action binds (sources.binding_scope, pack spec v0.2); empty: as law
    "binding_scope": {"", "parties", "jurisdiction", "persuasive"},
    "jurisdiction_kind": {"state", "federation", "subnational", "union", "international", "international_organisation"},
}
ID_RE = re.compile(r"^[a-z0-9][a-z0-9.\-]*$")
PROV_RE = re.compile(r"^[a-z0-9][a-z0-9.\-]*:[A-Za-z0-9.:\-]+$")
# the country's approximation of an EU act, as a study or official review assessed it (BLUEPRINT 3.1)
UA_APPROX = {"implemented", "partial", "not_implemented", "in_progress", "not_subject"}
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
# an atom of a feature expression: a boolean feature, or a feature compared with a value (pack spec v0.2)
FEATURE_ATOM_RE = re.compile(r"^(!?)([a-z][a-z0-9_]*)(?:(<=|>=|=|<|>)([A-Za-z0-9.\-]+))?$")


def feature_expr_problems(expr, features, jurisdictions):
    """Problems of an expression over organisation features: terms joined by ';' (or), atoms by '+' (and), '!' negates.
    A set feature takes '=' and a jurisdiction id; a number takes a comparison and a number; a boolean stands alone."""
    out = []
    for term in filter(None, expr.split(";")):
        for atom in term.split("+"):
            m = FEATURE_ATOM_RE.match(atom)
            if not m:
                out.append(f"'{atom}' is not a feature atom")
                continue
            _, fid, op, val = m.groups()
            f = features.get(fid)
            if not f:
                out.append(f"unknown feature '{fid}'")
            elif f["type"] == "boolean" and op:
                out.append(f"'{fid}' is boolean: no comparison")
            elif f["type"] == "number" and not (op and re.match(r"^\d+(\.\d+)?$", val or "")):
                out.append(f"'{fid}' is a number: compare it with one")
            elif f["type"] == "set" and not (op == "=" and val in jurisdictions):
                out.append(f"'{fid}' is a set of jurisdictions: write {fid}=<jurisdiction id>")
            elif f["type"] == "enum" and not (op == "=" and val in f["values"].split(";")):
                out.append(f"'{fid}' takes one of {f['values']}")
    return out
ANY_DATE_RE = re.compile(r"\d{4}-\d{2}(-\d{2})?")
ELI_OFFICIAL_RE = re.compile(r"^http://data\.europa\.eu/eli/[a-z_]+/\d{4}/\d+/oj$")
ELI_LOCAL_RE = re.compile(r"^eli/(ua|int|nato|eu)/[a-z0-9.\-]+(/[a-z0-9.\-]+)+$")


def load(name):
    path = DATA / name
    if not path.exists():
        errors.append(f"{name}: file missing")
        return []
    raw = path.read_bytes()
    if raw.startswith(b"\xef\xbb\xbf"):
        errors.append(f"{name}: remove the UTF-8 BOM (the site adds it to downloads only)")
    with open(path, encoding="utf-8-sig", newline="") as fh:
        rows = list(csv.DictReader(fh))
    for i, r in enumerate(rows, start=2):
        if None in r:
            errors.append(f"{name}:{i}: more fields than header columns (unquoted comma?)")
        r["_line"] = i
    parts, key = DATA.parts(name), KEYS.get(name, ("id",))
    for part in parts if len(parts) > 1 else []:  # a table joined from several folders: the line in the file the row is in
        with open(part, encoding="utf-8", newline="") as fh:
            there = list(csv.DictReader(fh))
        if there and not set(key) <= set(there[0]):  # no id: the whole row is what it is known by
            key = tuple(there[0])
        at = {tuple(r[k] for k in key): i for i, r in enumerate(there, start=2)}
        for r in rows:
            i = at.get(tuple(r[k] for k in key))
            if i:
                r["_line"] = f"{i} ({part.parent.relative_to(ROOT).as_posix()})"
    return rows


def err(name, row, msg):
    # rows from the workbooks carry their own location ("nbu.xlsx / Вимоги, row 12")
    errors.append(f"{row['_where']}: {msg}" if "_where" in row else f"{name}:{row['_line']}: {msg}")


def check_enum(name, row, field, enum=None):
    v = row.get(field, "")
    if v not in ENUMS[enum or field]:
        err(name, row, f"{field}='{v}' not in {sorted(ENUMS[enum or field])}")


DECISIONS = {}  # id -> row of data/decisions.csv
POLICIES = {}  # id -> row of data/policies.csv
USED_DECISIONS = set()
LABEL_RE = re.compile(r"(Припущення автора|Позиція регулятора|Усталена практика)\s*\(\d{4}")


def check_decisions(name, row, notes_field):
    """A row that rests on an interpretation cites it by id; the text lives once in data/decisions.csv."""
    for d in mapdata.split_ids(row.get("decisions", "")):
        if d not in DECISIONS:
            err(name, row, f"unknown decision '{d}' (add it to data/decisions.csv)")
        USED_DECISIONS.add(d)
    if notes_field and LABEL_RE.search(row.get(notes_field, "")):
        err(name, row, f"«{LABEL_RE.search(row[notes_field]).group(1)} (дата): ...» belongs in data/decisions.csv; cite its id in «Рішення»")


# SP 800-53 ids as a baseline profile prints them; the published texts sometimes use Cyrillic look-alikes (АС-3, СР-9)
CTL53_RE = re.compile(r"(?<![\w-])([A-ZА-ЯІ]{2}-\d+(?:\(\d+\))?)(?![\w(])")
HOMOGLYPHS = str.maketrans("АВСЕНІКМОРТХ", "ABCEHIKMOPTX")


def check_profile_text(prof, b53_rows, b53):
    """Every control id printed in the published text of a baseline profile's act has 'yes' in its column, and no other row does."""
    files = sorted(CORPUS / r["file"] for r in csv.DictReader(open(CORPUS / "index.csv", encoding="utf-8", newline=""))
                   if r["source_id"] == prof["source_id"] and r["file"])
    if not files:
        return
    text = "".join(f.read_text(encoding="utf-8") for f in files)
    found = {x.translate(HOMOGLYPHS) for x in CTL53_RE.findall(text)}
    name = f"sp800-53/baselines_ua.csv [{prof['id']}]"
    for cid in sorted(found - b53):
        warnings.append(f"{name}: '{cid}' is in the text of {prof['source_id']} but not in baselines_ua.csv")
    yes = {r["id"] for r in b53_rows if r.get(prof["id"]) == "yes"}
    for cid in sorted((found & b53) - yes):
        warnings.append(f"{name}: '{cid}' is in the text of {prof['source_id']} but has no 'yes' in column '{prof['id']}'")
    for cid in sorted(yes - found):
        warnings.append(f"{name}: '{cid}' has 'yes' in column '{prof['id']}' but is not in the text of {prof['source_id']}")


PARAM_ENUMS = {
    "kind": {"deadline", "frequency", "retention", "minimum", "maximum"},
    "operator": {"<=", ">=", "="},
    "unit": {"minute", "hour", "day", "working_day", "week", "month", "year", "character", "percent", "attempt"},
}
MEASURE_RE = re.compile(r"^([A-Z]{2}-\d+(?:\(\d+\))?)(?: [a-z](?:\.\d+)?(?:, [a-z])*)?$")


def check_folders(src_rows, prov_rows, map_rows):
    """An act stands in one folder with everything said about it alone: its row, its provisions, its text, its links to
    other acts, whom it concerns. A shared folder holds one jurisdiction, and the country's folder none of theirs, but
    for treaties that bind this country alone (paths.py)."""
    places, treaties = {}, json.loads((DATA / "country.json").read_text(encoding="utf-8"))["treaty_types"]
    for r in src_rows:
        if r["type"] in treaties and home(r["id"]) == COUNTRY:
            continue
        places.setdefault(r["jurisdiction"], {}).setdefault(home(r["id"]).name, r["id"])
    for d in SHARED:
        if not (d / "data" / "sources.csv").is_file():
            errors.append(f"country.txt: the shared folder {d.name}/ has no data/sources.csv")
        inside = sorted(j for j, at in places.items() if d.name in at)
        if len(inside) > 1:
            errors.append(f"{d.name}/data/sources.csv: acts of several jurisdictions: {', '.join(inside)}")
    for j, at in places.items():
        if len(at) > 1:
            errors.append(f"sources.csv: acts of {j} are in several folders: " + ", ".join(f"{k}/ ({v})" for k, v in at.items()))
    files = workbooks()
    for p in prov_rows:
        d = files[p["_where"].split(" / ")[0]].parent.parent
        if d != home(p["source_id"]):
            errors.append(f"{p['_where']}: '{p['source_id']}' belongs in a workbook of {home(p['source_id']).name}/mappings/")
    for d in FOLDERS:
        for name in ("data/source_relations.csv", "data/applicability.csv", "corpus/index.csv"):
            if (d / name).is_file():
                with open(d / name, encoding="utf-8", newline="") as fh:
                    for i, r in enumerate(csv.DictReader(fh), start=2):
                        if home(r["source_id"]) != d:
                            errors.append(f"{d.name}/{name}:{i}: '{r['source_id']}' belongs in {home(r['source_id']).name}/")
    check_self_contained(prov_rows, map_rows)


def check_self_contained(prov_rows, map_rows):
    """A shared folder can stand beside any country: what its rows point at (codes of organisations, kinds of acts,
    decisions, policies, other acts) is in the engine's catalogues or in a shared folder, never in the country's."""
    def rows_of(folder, name):
        if not (folder / name).is_file():
            return []
        with open(folder / name, encoding="utf-8", newline="") as fh:
            return list(csv.DictReader(fh))
    places = [ENGINE / "catalogs", *(d / "data" for d in SHARED)]
    has = {name: {r["id"] for d in places for r in rows_of(d, name + ".csv")}
           for name in ("sectors", "sector_groups", "source_types", "source_kinds", "decisions", "policies", "sources", "features")}
    codes = lambda text: [x.strip() for x in re.split(r"[;+!]", text or "") if x.strip()]
    refs = {"sources.csv": {"type": "source_types"}, "source_relations.csv": {"source_id": "sources", "related_id": "sources", "decisions": "decisions"},
            "applicability.csv": {"sector_id": "sectors", "requires": "sectors", "except": "sectors", "unless": "sectors", "decisions": "decisions"},
            "sectors.csv": {"parent": "sectors", "group": "sector_groups", "implies": "sectors", "only_under": "sectors", "otherwise": "sectors"},
            "source_types.csv": {"kind": "source_kinds"}}

    def look(where, row, cols):
        for col, kind in cols.items():
            for x in codes(row.get(col)):
                if x not in has[kind]:
                    errors.append(f"{where}: {col} '{x}' is not in {kind}.csv of the engine or of a shared folder: a shared folder does not rest on {COUNTRY.name}/")
    for d in places:
        for name, cols in refs.items():
            for i, r in enumerate(rows_of(d, name), start=2):
                look(f"{(d / name).relative_to(ROOT).as_posix()}:{i}", r, cols)
    own = {r["id"] for r in rows_of(COUNTRY / "data", "decisions.csv")} - has["decisions"]
    named = re.compile(r"(?<![\w-])(?:" + "|".join(map(re.escape, sorted(own, key=len, reverse=True))) + r")(?![\w-])") if own else None
    for d in places:
        for f in sorted(d.glob("*.csv")):
            for i, r in enumerate(rows_of(d, f.name), start=2):
                for m in filter(None, (named and named.search(v or "") for v in r.values())):
                    errors.append(f"{f.relative_to(ROOT).as_posix()}:{i}: names {m.group(0)}, a decision of {COUNTRY.name}/")
    src = {p["id"]: p["source_id"] for p in prov_rows}
    for rows, cols in ((prov_rows, {"applies_to": "sectors", "decisions": "decisions"}), (map_rows, {"decisions": "decisions", "policies": "policies"})):
        for r in rows:
            if home(r.get("source_id") or src.get(r["provision_id"], "")) in SHARED:
                look(r["_where"], r, cols)


def check_parameters(prov_rows, map_rows, sectors, b53):
    """data/parameters.csv (<country>/tools/parameters/extract.py): each row points to an existing mapping link and keeps the
    fragment of that link's «Параметр за законом» it was read from. A fragment the text no longer contains is a warning:
    the parameter was edited after the reading, so the row may be stale (rerun the extractor and check it)."""
    name = "parameters.csv"
    if not (DATA / name).exists():
        return
    rows = load(name)
    provs = {r["id"] for r in prov_rows}
    links = {(m["provision_id"], m["framework_id"], m["control_id"]): m.get("parameter_uk") or "" for m in map_rows}
    seen, stale = set(), 0
    for r in rows:
        if not re.match(r"^prm-[0-9a-f]{10}(-\d+)?$", r["id"]) or r["id"] in seen:
            err(name, r, f"id '{r['id']}' is a duplicate or not like prm-0123456789")
        seen.add(r["id"])
        for f, allowed in PARAM_ENUMS.items():
            if r[f] not in allowed:
                err(name, r, f"{f}='{r[f]}' not in {sorted(allowed)}")
        try:
            if float(r["value"]) <= 0:
                err(name, r, f"value '{r['value']}' must be a positive number")
        except ValueError:
            err(name, r, f"value '{r['value']}' is not a number")
        for f in ("subject", "source_fragment_uk", "checked"):
            if not r[f].strip():
                err(name, r, f"{f} is required")
        if r["provision_id"] not in provs:
            err(name, r, f"unknown provision '{r['provision_id']}'")
            continue
        key = (r["provision_id"], r["framework_id"], r["control_id"])
        if key not in links:
            err(name, r, f"no mapping link {r['provision_id']} / {r['framework_id']} / {r['control_id'] or '—'} (renamed or deleted?)")
        elif r["source_fragment_uk"] not in links[key]:
            stale += 1
            warnings.append(f"{name}:{r['_line']}: «{r['source_fragment_uk'][:60]}» is no longer in the parameter of "
                            f"{r['provision_id']} [{r['framework_id']} {r['control_id'] or '—'}]: the text changed, the row may be stale "
                            f"(rerun {COUNTRY.name}/tools/parameters/extract.py and check it)")
        if r["measure"]:
            m = MEASURE_RE.match(r["measure"])
            if not m:
                err(name, r, f"measure '{r['measure']}' is not an SP 800-53 id with an item (AC-2 h, IR-6 a, RA-3 d, f)")
            elif m.group(1) not in b53:
                err(name, r, f"measure '{r['measure']}': {m.group(1)} is not in sp800-53/baselines_ua.csv")
        for term in filter(None, r["addressee"].split(";")):
            for part in term.split("+"):
                if part.lstrip("!") not in sectors:
                    err(name, r, f"addressee: unknown sector '{part.lstrip('!')}' (sectors.csv)")
    if stale:
        warnings.append(f"{name}: {stale} rows no longer match their parameter text")


CHECK_MANDATORY = {"yes", "conditional", "recommended"}


def check_checklists(prov_rows, sectors, src_rows):
    """data/documents.csv and data/doc_checklists.csv (issue #98): what a document must contain, element by element,
    each traced to provisions. Unknown provisions, parameters, documents or addressee codes and repeated ids are errors.
    The status must agree with the provisions: «recommended» rests on recommendations only, «yes» and «conditional» on
    at least one binding provision, and «conditional» (and only it) names its addressees in applies_to."""
    if not (DATA / "documents.csv").exists() and not (DATA / "doc_checklists.csv").exists():
        return
    docs = load("documents.csv")
    doc_ids = unique("documents.csv", docs)
    topics = {r["id"] for r in load("topics.csv")}
    for r in docs:
        if r["topic_id"] not in topics:
            err("documents.csv", r, f"unknown topic_id '{r['topic_id']}' (engine/catalogs/topics.csv)")
        if r["policy_id"] and r["policy_id"] not in POLICIES:
            err("documents.csv", r, f"unknown policy_id '{r['policy_id']}' (data/policies.csv)")
        if not r["sort"].isdigit():
            err("documents.csv", r, "sort must be a whole number")
        for f in ("name_uk", "name_en"):
            if not r[f].strip():
                err("documents.csv", r, f"{f} is required")
    provs = {r["id"]: r for r in prov_rows}
    binding = {r["id"]: r["binding"] for r in src_rows}
    params = {r["id"]: r for r in load("parameters.csv")} if (DATA / "parameters.csv").exists() else {}
    name = "doc_checklists.csv"
    rows = load(name)
    unique(name, rows)
    used = set()
    for r in rows:
        if r["doc_id"] not in doc_ids:
            err(name, r, f"unknown doc_id '{r['doc_id']}' (documents.csv)")
        used.add(r["doc_id"])
        if not r["sort"].isdigit():
            err(name, r, "sort must be a whole number")
        for f in ("section_uk", "section_en", "element_uk", "element_en", "keywords_uk", "checked"):
            if not r[f].strip():
                err(name, r, f"{f} is required")
        pids = [x.strip() for x in r["provision_ids"].split(";") if x.strip()]
        if not pids:
            err(name, r, "provision_ids: at least one provision is required")
        if len(pids) != len(set(pids)):
            err(name, r, "provision_ids repeats a provision")
        unknown = [p for p in pids if p not in provs]
        for p in unknown:
            err(name, r, f"unknown provision '{p}'")
        known = [provs[p] for p in pids if p in provs]
        for x in filter(None, (y.strip() for y in r["parameter_ids"].split(";"))):
            if x not in params:
                err(name, r, f"unknown parameter '{x}' (parameters.csv)")
            elif params[x]["provision_id"] not in pids:
                err(name, r, f"parameter '{x}' belongs to {params[x]['provision_id']}, which is not among the element's provisions")
        for term in filter(None, r["applies_to"].split(";")):
            parts = term.split("+")
            for part in parts:
                if not part or part.lstrip("!") not in sectors:
                    err(name, r, f"applies_to: unknown sector '{part.lstrip('!')}' (sectors.csv)")
            if all(x.startswith("!") for x in parts):
                err(name, r, f"applies_to term '{term}' needs at least one sector without '!'")
        m = r["mandatory"]
        if m not in CHECK_MANDATORY:
            err(name, r, f"mandatory='{m}' not in {sorted(CHECK_MANDATORY)}")
        elif known and not unknown:
            binds = any(p["provision_type"] == "substantive" and binding.get(p["source_id"]) == "mandatory" for p in known)
            if m == "recommended" and binds:
                err(name, r, "mandatory=recommended, but a provision binds: use yes or conditional")
            if m != "recommended" and not binds:
                err(name, r, f"mandatory={m}, but no provision binds (only recommendations or definitions): use recommended")
        if (m == "conditional") != bool(r["applies_to"].strip()) and m in ("yes", "conditional"):
            err(name, r, "conditional elements, and only they, name their addressees in applies_to")
        for f in ("keywords_uk", "keywords_en"):
            if r[f] and any(not alt.strip() for grp in r[f].split(";") for alt in grp.split("|")):
                err(name, r, f"{f}: empty group or alternative (groups ';', alternatives '|')")
    for d in sorted(doc_ids - used):
        err("documents.csv", {"_line": "-"}, f"document '{d}' has no elements in {name}")


def check_country(acts, codes, provs):
    """country.json, what the site's code knows about the country: every act, act type, legal category, control, baseline
    and question it names exists, and every text key is in both languages."""
    c = json.loads((DATA / "country.json").read_text(encoding="utf-8"))
    bad = lambda what, x: errors.append(f"country.json: {what} '{x}' does not exist")
    kinds = {r["id"] for r in load("source_types.csv")}
    controls = {r["id"] for f in ("controls_iso27001-2022.csv", "controls_csf-2.0.csv") for r in load(f)}
    frameworks = {r["id"] for r in load("frameworks.csv")}
    bases = {r["id"] for r in load("sp800-53/profiles.csv")}
    options = {(r["question"], r["option"]) for r in load("questionnaire.csv")}
    rules, areas, ci, sysb = c["framework_rules"]["list"], c["milestones"]["list"], c["critical"], c["system_baselines"]
    named = {
        "act": [r["act"] for r in rules if "act" in r] + [a for a, _ in sysb["acts"]],
        "act type": [k for k in c["act_types"] if k != "_about"] + c["treaty_types"] + [t for _, ts in c["act_groups"] for t in ts or []]
        + [t for r in areas for t in r.get("types", [])],
        "legal category": [x for r in rules for k in ("is", "not", "ticked") for x in r.get(k, [])] + [x for r in areas for x in r.get("sectors", [])]
        + c["closed_lists"] + [ci["operator"], ci["owner"], *ci["categories"]] + [x for x, _ in sysb["first"]]
        + [x for xs in sysb["related"].values() for x in xs] + [x for o in c["offers"] for x in (o["is"], o["add"], *o["not"])]
        + [r["sector"] for k in ("instead", "holder") for r in c["questionnaire"][k]] + [x for _, xs in c["ai_modes"]["list"] for x in xs],
        "control": c["incident_controls"] + c["duty_controls"],
        "framework": [r["fw"] for r in rules],
        "baseline": [b for _, b in sysb["first"]] + [b for _, b in sysb["acts"]] + list(sysb["related"]),
    }
    for what, known in (("act", acts), ("act type", kinds), ("legal category", codes), ("control", controls), ("framework", frameworks), ("baseline", bases)):
        for x in sorted({x for x in named[what] if x not in known}):
            bad(what, x)
    for q, o in [(r["q"], r[k]) for r in c["questionnaire"]["instead"] for k in ("then", "else")] + [(r["q"], r["answer"]) for r in c["questionnaire"]["holder"]]:
        if (q, o) not in options:
            bad("answer", f"{q}:{o}")
    if any(k in rules[-1] for k in ("is", "not", "ticked", "act")) or not areas[-1].get("rest"):
        errors.append("country.json: the last framework rule and the last milestone must fit everything")
    words = " ".join(p[k].lower() for p in provs for k in ("summary_uk", "summary_en"))
    for frm, to in c.get("search_words", {}).get("list", []):  # a replacement nobody uses would find nothing
        re.compile(frm)
        for w in to.lower().split():
            if w[:max(4, len(w) - 3)] not in words:
                errors.append(f"country.json: search_words '{frm}' leads to '{to}', but no requirement uses '{w}'")
    texts = [r["why"] for r in rules] + [o["text"] for o in c["offers"]] + [v["short"] for k, v in c["act_types"].items() if k != "_about"]
    for lang in ("uk", "en"):
        i18n = "".join(f.read_text(encoding="utf-8") for f in (ENGINE / "assets/js/i18n" / f"{lang}.js", COUNTRY / "site/i18n" / f"{lang}.js"))
        for k in sorted({k for k in texts if not re.search(rf"\b{re.escape(k)}:", i18n)}):
            bad(f"text ({lang})", k)
        for rx, _ in c["act_names"][lang]:
            re.compile(rx)


def check_topics():
    """topics.csv and control_topics.csv: every clause requirement, control and subcategory hangs on exactly one topic."""
    topics = {r["id"]: r for r in load("topics.csv")}
    for r in topics.values():
        for f in ("name_uk", "name_en", "do_uk", "do_en"):
            if not r[f].strip():
                err("topics.csv", r, f"empty {f}")
    rows = load("control_topics.csv")
    got = Counter((r["framework_id"], r["control_id"]) for r in rows)
    want = {(fw["id"], c["id"]) for fw in load("frameworks.csv") if fw["tier"] == "organisation"
            for c in load(fw["controls_file"]) if c["level"] in ("requirement", "control", "subcategory")}
    for what, xs in (("no topic", want - set(got)), ("not a control", set(got) - want), ("more than one topic", {k for k, n in got.items() if n > 1})):
        errors.extend(f"control_topics.csv: {fw} {c}: {what}" for fw, c in sorted(xs))
    errors.extend(f"control_topics.csv: unknown topic '{x}'" for x in sorted({r["topic_id"] for r in rows} - set(topics)))
    errors.extend(f"topics.csv: '{x}' has no control" for x in sorted(set(topics) - {r["topic_id"] for r in rows}))


def unique(name, rows, key="id", pattern=ID_RE):
    seen = set()
    for r in rows:
        v = r.get(key, "")
        if not v:
            err(name, r, f"empty {key}")
        elif pattern and not pattern.match(v):
            err(name, r, f"{key}='{v}' has invalid characters (use lowercase a-z, 0-9, '.', '-')")
        if v in seen:
            err(name, r, f"duplicate {key} '{v}'")
        seen.add(v)
    return seen


def main():
    stats = "--stats" in sys.argv

    # every CSV in data/ described in datapackage.json has exactly the columns its schema lists, in that order
    pkg = json.loads((DATA / "datapackage.json").read_text(encoding="utf-8"))
    for res in pkg["resources"]:
        path = DATA / res["path"]
        if res.get("format") != "csv" or "schema" not in res or not path.exists():
            continue
        with open(path, encoding="utf-8", newline="") as fh:
            header = next(csv.reader(fh), [])
        names = [f["name"] for f in res["schema"]["fields"]]
        if header != names:
            errors.append(f"datapackage.json [{res['name']}]: columns of {res['path']} {header} differ from the schema {names}")
    # the indexing switch (engine/scripts/static_pages.py): one of two values, and the site address the static pages build on
    meta = json.loads((DATA / "meta.json").read_text(encoding="utf-8"))
    if meta.get("indexing", "noindex") not in ("noindex", "index"):
        errors.append(f'meta.json: "indexing" must be "noindex" (pre-release) or "index" (launch), not {meta.get("indexing")!r}')
    if not re.match(r"^https://[^\s]+/$", meta.get("site_url", "")):
        errors.append('meta.json: "site_url" must be the https address of the site, ending with "/"')
    if not re.match(r"^https://github\.com/[\w.-]+/[\w.-]+$", meta.get("repo_url", "")) or not re.match(r"^[a-z0-9-]+$", meta.get("name", "")):
        errors.append('meta.json: "repo_url" must be the repository on GitHub and "name" the project\'s name in file names and URNs')
    # jurisdictions and the shared kinds of sources (engine/spec/pack-v0.md)
    jur_rows = load("jurisdictions.csv")
    jurisdictions = unique("jurisdictions.csv", jur_rows, pattern=re.compile(r"^[A-Z]{2,4}(-[A-Z0-9]{1,3})?$"))
    jur_eli = {r["id"]: r["eli_segment"] for r in jur_rows}
    for r in jur_rows:
        check_enum("jurisdictions.csv", r, "kind", "jurisdiction_kind")
        if r["parent"] and r["parent"] not in jurisdictions:
            err("jurisdictions.csv", r, f"unknown parent '{r['parent']}'")
    kinds = unique("source_kinds.csv", load("source_kinds.csv"), pattern=re.compile(r"^[a-z_]+$"))
    type_rows = load("source_types.csv")
    types = unique("source_types.csv", type_rows, pattern=re.compile(r"^[a-z_]+$"))
    type_jur = {r["id"]: r.get("jurisdiction", "") for r in type_rows}
    for r in type_rows:
        if r.get("jurisdiction") and r["jurisdiction"] not in jurisdictions:
            err("source_types.csv", r, f"unknown jurisdiction '{r['jurisdiction']}'")
        if r.get("kind") and r["kind"] not in kinds:
            err("source_types.csv", r, f"unknown kind '{r['kind']}' (see source_kinds.csv)")
    groups = unique("sector_groups.csv", load("sector_groups.csv"))
    # organisation features (pack spec v0.2): a shared vocabulary that legal categories are expressed in
    feature_rows = load("features.csv")
    features = {r["id"]: r for r in feature_rows}
    unique("features.csv", feature_rows, pattern=re.compile(r"^[a-z][a-z0-9_]*$"))
    for r in feature_rows:
        check_enum("features.csv", r, "group", "feature_group")
        check_enum("features.csv", r, "type", "feature_type")
        if r["type"] == "number" and not r["unit"]:
            err("features.csv", r, "a number feature needs a unit")
    sector_rows = load("sectors.csv")
    sectors = unique("sectors.csv", sector_rows)
    for r in sector_rows:
        for parent in filter(None, r["parent"].split(";")):
            if parent not in sectors:
                err("sectors.csv", r, f"unknown parent '{parent}'")
        if r["group"] and r["group"] not in groups:
            err("sectors.csv", r, f"unknown group '{r['group']}'")
        check_enum("sectors.csv", r, "selectable", "yesno")
        for col in ("implies", "only_under", "otherwise"):
            for x in filter(None, r.get(col, "").split(";")):
                if x not in sectors:
                    err("sectors.csv", r, f"unknown sector '{x}' in {col}")
        if bool(r.get("only_under")) != bool(r.get("otherwise")):
            err("sectors.csv", r, "a refinement needs both only_under and otherwise")
        for p in feature_expr_problems(r.get("features", ""), features, jurisdictions):
            err("sectors.csv", r, f"features: {p}")
    # the step-1 questionnaire (data/questionnaire.csv): every answer gives known sectors
    quiz_rows = load("questionnaire.csv")
    seen_opt, quiz_multi, quiz_default = set(), {}, {}
    for r in quiz_rows:
        key = (r["question"], r["option"])
        if key in seen_opt:
            err("questionnaire.csv", r, f"answer '{r['option']}' repeats in {r['question']}")
        seen_opt.add(key)
        check_enum("questionnaire.csv", r, "multi", "yesno")
        if quiz_multi.setdefault(r["question"], r["multi"]) != r["multi"]:
            err("questionnaire.csv", r, f"{r['question']}: every answer must say the same «multi»")
        for x in filter(None, r["sectors"].split(";")):
            if x not in sectors:
                err("questionnaire.csv", r, f"unknown sector '{x}'")
        if not r["label_uk"]:
            err("questionnaire.csv", r, "label_uk is required")
        if r["default"] == "yes":
            quiz_default[r["question"]] = quiz_default.get(r["question"], 0) + 1
    for r in quiz_rows:
        for x in filter(None, (r.get("show_if") or "").split(";")):
            if tuple(x.split(":")) not in seen_opt or x.startswith(r["question"] + ":"):
                err("questionnaire.csv", r, f"show_if: no such answer '{x}' in another question")
    for q, m in quiz_multi.items():
        if m == "no" and quiz_default.get(q, 0) != 1:
            errors.append(f"questionnaire.csv: single-answer question {q} needs exactly one default answer")

    fw_rows = load("frameworks.csv")
    frameworks = unique("frameworks.csv", fw_rows)
    controls = {}
    for fw in fw_rows:
        check_enum("frameworks.csv", fw, "kind", "framework_kind")
        check_enum("frameworks.csv", fw, "license", "framework_license")
        if not fw.get("maintained_by"):
            err("frameworks.csv", fw, "maintained_by is required (project, or who added the package)")
        if fw["tier"] != "organisation":
            continue
        name = fw["controls_file"]
        rows = load(name)
        ids = unique(name, rows, pattern=None)
        for r in rows:
            if r["parent"] and r["parent"] not in ids:
                err(name, r, f"unknown parent '{r['parent']}'")
        controls[fw["id"]] = {r["id"]: r for r in rows}

    src_rows = load("sources.csv")
    sources = unique("sources.csv", src_rows)
    numbers, elis = set(), set()
    for r in src_rows:
        e = r["eli"]
        if r["type"] == "eu_act" and not ELI_OFFICIAL_RE.match(e):
            err("sources.csv", r, f"EU acts use their official ELI (http://data.europa.eu/eli/<type>/<year>/<number>/oj), got '{e}'")
        elif r["type"] != "eu_act" and not ELI_LOCAL_RE.match(e):
            err("sources.csv", r, f"eli '{e}' must follow the project template eli/<jurisdiction>/<agent>/<type>/<year>/<number> (see BLUEPRINT 3.1)")
        if e in elis:
            err("sources.csv", r, f"eli '{e}' is used twice")
        elis.add(e)
        if r["type"] not in types:
            err("sources.csv", r, f"unknown type '{r['type']}'")
        if r.get("jurisdiction") not in jurisdictions:
            err("sources.csv", r, f"unknown jurisdiction '{r.get('jurisdiction')}' (see jurisdictions.csv)")
        elif type_jur.get(r["type"]) and type_jur[r["type"]] != r["jurisdiction"]:
            err("sources.csv", r, f"jurisdiction {r['jurisdiction']} differs from that of its type {r['type']} ({type_jur[r['type']]})")
        elif not e.startswith("http") and e.split("/")[1:2] != [jur_eli[r["jurisdiction"]]]:
            err("sources.csv", r, f"eli '{e}' must start with eli/{jur_eli[r['jurisdiction']]}/ for jurisdiction {r['jurisdiction']}")
        if r.get("kind") not in kinds:
            err("sources.csv", r, f"unknown kind '{r.get('kind')}' (see source_kinds.csv)")
        for f in ("status", "binding", "role", "text_access", "scope", "domain"):
            check_enum("sources.csv", r, f)
        n = r["register_no"]
        if not n.isdigit():
            err("sources.csv", r, f"register_no '{n}' must be a whole number")
        elif n in numbers:
            err("sources.csv", r, f"register_no {n} is used twice (numbers are never reused)")
        numbers.add(n)
        if r["scope"] == "reference" and r["type"] not in ("eu_act", "eu_proposal"):
            warnings.append(f"sources.csv:{r['_line']}: '{r['id']}' is in the reference scope but is not an EU act")
        if not r["description_en"] or not r["concerns_en"]:
            warnings.append(f"sources.csv:{r['_line']}: '{r['id']}' has no English description or concerns")
        for f in ("adopted", "last_verified"):
            if r[f] and not DATE_RE.match(r[f]):
                err("sources.csv", r, f"{f}='{r[f]}' must be YYYY-MM-DD")
        if r["url"] and not r["url"].startswith(("https://", "http://")):
            err("sources.csv", r, f"url must start with http(s):// ('{r['url'][:40]}')")
        if not r["title_uk"] and not r["short_ref_uk"]:
            err("sources.csv", r, "needs title_uk or short_ref_uk")
        if r["text_access"] == "public" and not r["url"]:
            warnings.append(f"sources.csv:{r['_line']}: public text but no url ({r['id']})")

    for r in load("policies.csv"):
        if r["id"] in POLICIES or not re.match(r"^[a-z0-9][a-z0-9\-]*$", r["id"]):
            err("policies.csv", r, f"id '{r['id']}' is a duplicate or not like access-control")
        POLICIES[r["id"]] = r
        if r["origin"] not in ("cis-2024", rules().CODE):
            err("policies.csv", r, f"origin must be cis-2024 or {rules().CODE}")
        if not r["name_uk"] or not r["name_en"]:
            err("policies.csv", r, "name_uk and name_en are required")
        if r.get("url") and not r["url"].startswith("https://www.cisecurity.org/"):
            err("policies.csv", r, "url: only CIS template links (https://www.cisecurity.org/...) are kept here")
        if r.get("url") and r["origin"] != "cis-2024":
            err("policies.csv", r, "url is for the CIS templates only (origin=cis-2024)")
    csf_ids = {r["id"] for r in load("controls_csf-2.0.csv")}
    seen_cp = set()
    for r in load("csf_policies.csv"):
        if (r["csf_id"], r["policy_id"]) in seen_cp:
            err("csf_policies.csv", r, f"duplicate row {r['csf_id']},{r['policy_id']}")
        seen_cp.add((r["csf_id"], r["policy_id"]))
        if r["csf_id"] not in csf_ids or r["policy_id"] not in POLICIES:
            err("csf_policies.csv", r, f"unknown CSF subcategory or document: {r['csf_id']} / {r['policy_id']}")
    for r in load("decisions.csv"):
        if r["id"] in DECISIONS or not re.match(r"^[A-Z][A-Za-z0-9\-]*$", r["id"]):
            err("decisions.csv", r, f"id '{r['id']}' is a duplicate or not like AUTH-30")
        DECISIONS[r["id"]] = r
        if r.get("jurisdiction") not in jurisdictions | {"method"}:
            err("decisions.csv", r, f"jurisdiction '{r.get('jurisdiction')}' must be one of jurisdictions.csv or 'method' (a rule of the method)")
        check_enum("decisions.csv", r, "kind", "decision_kind")
        check_enum("decisions.csv", r, "status", "decision_status")
        if not DATE_RE.match(r["date"]):
            err("decisions.csv", r, "date must be YYYY-MM-DD")
        if not r["statement_uk"]:
            err("decisions.csv", r, "statement_uk is required")
        if r["kind"] == "assumption" and not r["status"]:
            err("decisions.csv", r, "an assumption needs status decided (by the owner) or proposed")
    appl = load("applicability.csv")
    covered = set()
    for r in appl:
        if r["source_id"] not in sources:
            err("applicability.csv", r, f"unknown source '{r['source_id']}'")
        if r["sector_id"] not in sectors:
            err("applicability.csv", r, f"unknown sector '{r['sector_id']}'")
        check_enum("applicability.csv", r, "verified", "yesno")
        for col in ("requires", "except", "unless"):
            for x in filter(None, (r.get(col) or "").split(";")):
                if x not in sectors:
                    err("applicability.csv", r, f"unknown sector '{x}' in {col}")
        if r.get("confidence", "") not in ("", "low", "potential"):
            err("applicability.csv", r, f"confidence='{r['confidence']}' not in low, potential (or empty)")
        check_decisions("applicability.csv", r, None)
        if r.get("unless") and not r.get("except"):
            err("applicability.csv", r, "unless needs except (it only lifts an exception)")
        covered.add(r["source_id"])
    for r in src_rows:
        if r["id"] not in covered and r["status"] != "repealed" and r["role"] == "requirements":
            warnings.append(f"sources.csv:{r['_line']}: '{r['id']}' has no applicability rows (will not show for any sector)")

    rel_seen = set()
    by_src = {r["id"]: r for r in src_rows}
    for r in load("source_relations.csv"):
        for f in ("source_id", "related_id"):
            if r[f] not in sources:
                err("source_relations.csv", r, f"unknown {f} '{r[f]}'")
        if r["source_id"] == r["related_id"]:
            err("source_relations.csv", r, "an act cannot be linked to itself")
        check_enum("source_relations.csv", r, "relation")
        check_enum("source_relations.csv", r, "confidence")
        check_enum("source_relations.csv", r, "verified", "yesno")
        if r["source_id"] in sources and r["related_id"] in sources:
            a, b = by_src[r["source_id"]], by_src[r["related_id"]]
            if r["relation"] == "replaces" and b["status"] == "repealed":
                warnings.append(f"source_relations.csv:{r['_line']}: '{b['id']}' is repealed: use repeals (by the act that repealed it), not replaces")
            if r["relation"] == "adopts" and not (b["status"] == "draft" and a["status"] != "draft"):
                err("source_relations.csv", r, "adopts links an adopted act (source_id) to the draft it was adopted from (related_id)")
            if r["relation"] == "transposes" and not b["id"].startswith("eu-dir-"):
                warnings.append(f"source_relations.csv:{r['_line']}: transposes is meant for EU directives; for a regulation use applies, for a treaty ensures_implementation_of")
        if r["source_url"] and not r["source_url"].startswith(("https://", "http://")):
            err("source_relations.csv", r, "source_url must start with http(s)://")
        k = (r["source_id"], r["relation"], r["related_id"])
        if k in rel_seen:
            err("source_relations.csv", r, "duplicate relation")
        rel_seen.add(k)

    # approximation: how far the country has implemented an EU act, as a study or official review assessed it (BLUEPRINT 3.1)
    seen = set()
    for r in load("approximation.csv"):
        s = by_src.get(r["source_id"])
        if not s:
            err("approximation.csv", r, f"unknown source_id '{r['source_id']}'")
            continue
        if s["type"] not in ("eu_act", "eu_proposal"):
            err("approximation.csv", r, f"'{r['source_id']}' is not an EU act")
        if r["source_id"] in seen:
            err("approximation.csv", r, f"'{r['source_id']}' is listed twice")
        seen.add(r["source_id"])
        if r["status"] and r["status"] not in UA_APPROX:
            err("approximation.csv", r, f"unknown status '{r['status']}' (one of {', '.join(sorted(UA_APPROX))})")
        if not (r["assessment_uk"] and r["assessment_en"]):
            err("approximation.csv", r, "assessment_uk and assessment_en name the assessment and its date")

    # translations: editions in the country's language of a framework's text, side by side
    eds = {}
    for r in load("translation_editions.csv"):
        if r["edition"] in eds:
            err("translation_editions.csv", r, f"'{r['edition']}' is listed twice")
        eds[r["edition"]] = r
        if r["kind"] not in ("original", "official", "standard", "machine"):
            err("translation_editions.csv", r, f"unknown kind '{r['kind']}'")
        if r["source_id"] and r["source_id"] not in by_src:
            err("translation_editions.csv", r, f"unknown source_id '{r['source_id']}'")
        if not (r["source_id"] or r["url"] or r["kind"] == "machine"):
            err("translation_editions.csv", r, "an edition that is not a register act needs its url")
        if not (r["rights_uk"] and r["rights_en"]):
            err("translation_editions.csv", r, "rights_uk and rights_en say whose the text is and on what terms it is shown")
        if r["framework"] not in frameworks:
            err("translation_editions.csv", r, f"unknown framework '{r['framework']}' (frameworks.csv)")
    csf_ids = {r["id"] for r in load("controls_csf-2.0.csv")}
    tr_seen = set()
    for r in load("translations_csf-2.0.csv"):
        if r["edition"] not in eds:
            err("translations_csf-2.0.csv", r, f"unknown edition '{r['edition']}'")
        elif eds[r["edition"]]["framework"] != "csf-2.0" or eds[r["edition"]]["kind"] == "original":
            err("translations_csf-2.0.csv", r, f"edition '{r['edition']}' is not a translation of CSF 2.0")
        if r["id"] not in csf_ids:
            err("translations_csf-2.0.csv", r, f"unknown CSF 2.0 id '{r['id']}'")
        if (r["edition"], r["id"]) in tr_seen:
            err("translations_csf-2.0.csv", r, "listed twice")
        tr_seen.add((r["edition"], r["id"]))
        if not r["text"].strip():
            err("translations_csf-2.0.csv", r, "empty text")
    for e in eds.values():
        if e["framework"] == "csf-2.0" and e["kind"] != "original":
            miss = csf_ids - {i for ed, i in tr_seen if ed == e["edition"]}
            if miss:
                warnings.append(f"translations_csf-2.0.csv: edition '{e['edition']}' lacks {len(miss)} CSF 2.0 ids, e.g. {sorted(miss)[0]}")
    # SP 800-53: control and enhancement names only. The original edition (nist-sp800-53r5, from the OSCAL catalog) is
    # the list of ids; every other edition may use only those ids (<country>/tools/translations/extract_sp80053.py)
    name = "translations_sp800-53.csv"
    s53_rows = load(name)
    s53_orig = {e["edition"] for e in eds.values() if e["framework"] == "sp800-53r5" and e["kind"] == "original"}
    if len(s53_orig) != 1:
        errors.append(f"translation_editions.csv: SP 800-53 needs exactly one original edition, found {len(s53_orig)}")
    s53_ids = {r["id"] for r in s53_rows if r["edition"] in s53_orig}
    s53_seen = set()
    for r in s53_rows:
        if r["edition"] not in eds:
            err(name, r, f"unknown edition '{r['edition']}'")
        elif eds[r["edition"]]["framework"] != "sp800-53r5":
            err(name, r, f"edition '{r['edition']}' is not an edition of SP 800-53")
        if not re.fullmatch(r"(AC|AT|AU|CA|CM|CP|IA|IR|MA|MP|PE|PL|PM|PS|PT|RA|SA|SC|SI|SR)-\d+(\(\d+\))?", r["id"]):
            err(name, r, f"'{r['id']}' is not an SP 800-53 control or enhancement id")
        elif r["id"] not in s53_ids:
            err(name, r, f"'{r['id']}' is not in the NIST catalog (edition {'/'.join(sorted(s53_orig))})")
        if (r["edition"], r["id"]) in s53_seen:
            err(name, r, "listed twice")
        s53_seen.add((r["edition"], r["id"]))
        if not r["name"].strip():
            err(name, r, "empty name")
        if r["withdrawn"] not in ("", "yes"):
            err(name, r, f"withdrawn must be 'yes' or empty, not '{r['withdrawn']}'")
    b53_rows = load("sp800-53/baselines_ua.csv")
    b53_ids = {r["id"] for r in b53_rows}
    s53_wd = {r["id"] for r in s53_rows if r["edition"] in s53_orig and r["withdrawn"] == "yes"}
    for r in b53_rows:
        if (r["withdrawn"] == "yes") != (r["id"] in s53_wd):
            err("sp800-53/baselines_ua.csv", r, f"withdrawn is '{r['withdrawn']}', but {name} says otherwise for the NIST catalog")
    # name_uk_machine repeats the machine edition («control | enhancement»), so that a name reads the same everywhere
    s53_mt = {r["id"]: r["name"] for r in s53_rows if eds.get(r["edition"], {}).get("kind") == "machine"}
    for r in b53_rows:
        want = " | ".join(s53_mt.get(i, "") for i in dict.fromkeys((r["id"].split("(")[0], r["id"])))
        if s53_mt and r["name_uk_machine"] != want:
            err("sp800-53/baselines_ua.csv", r, f"name_uk_machine is '{r['name_uk_machine']}', the machine translation in {name} says '{want}'")
    if s53_ids and b53_ids - s53_ids:
        errors.append(f"{name}: the NIST catalog lacks {len(b53_ids - s53_ids)} ids of sp800-53/baselines_ua.csv, e.g. {sorted(b53_ids - s53_ids)[0]}")
    for e in eds.values():
        if e["framework"] == "sp800-53r5" and e["kind"] != "original":
            miss = s53_ids - {i for ed, i in s53_seen if ed == e["edition"]}
            # an official edition older than the catalog release lacks the newer ids (the seven
            # of release 5.2.0); the page shows them as «—». The machine translation must cover every id.
            if miss and e["kind"] == "machine":
                errors.append(f"{name}: the machine translation lacks {len(miss)} ids, e.g. {sorted(miss)[0]}")

    # key chains: a narrated path through the register (chains.csv + chain_steps.csv)
    chain_rows = load("chains.csv")
    chains = unique("chains.csv", chain_rows)
    step_seen = set()
    for r in load("chain_steps.csv"):
        if r["chain_id"] not in chains:
            err("chain_steps.csv", r, f"unknown chain_id '{r['chain_id']}'")
        if not r["source_id"]:  # a place kept for an act that does not exist yet: named in «ref» instead
            if not r["ref_uk"].strip():
                err("chain_steps.csv", r, "a step without an act needs ref_uk: what act is expected")
        elif r["source_id"] not in sources:
            err("chain_steps.csv", r, f"unknown source_id '{r['source_id']}'")
        if not r["step"].isdigit():
            err("chain_steps.csv", r, "step must be a whole number")
        if (r["chain_id"], r["step"]) in step_seen:
            err("chain_steps.csv", r, "duplicate step")
        step_seen.add((r["chain_id"], r["step"]))
        if not r["role_uk"].strip():
            err("chain_steps.csv", r, "role_uk is required")

    # currency: a chain shows the path that applies today. A repealed act may stay as a step only to tell the history,
    # and then the act that repealed it must be a step of the same chain
    repealed_by = {}
    for r in load("source_relations.csv"):
        if r["relation"] == "repeals":
            repealed_by.setdefault(r["related_id"], set()).add(r["source_id"])
    chain_acts = {}
    for r in load("chain_steps.csv"):
        chain_acts.setdefault(r["chain_id"], set()).add(r["source_id"])
    for r in load("chain_steps.csv"):
        s = by_src.get(r["source_id"])
        if not s:
            continue
        if s["status"] == "repealed" and not (repealed_by.get(s["id"], set()) & chain_acts[r["chain_id"]]):
            err("chain_steps.csv", r, f"'{s['id']}' is repealed and the act that repealed it is not in chain '{r['chain_id']}': "
                                      "replace the step with the act in force, or add the successor as a later step")
    # currency: an act replaced in fact (relation replaces) is no longer the path that applies today
    replaced_by = {}
    for r in load("source_relations.csv"):
        if r["relation"] == "replaces" and r["related_id"] in sources:
            replaced_by.setdefault(r["related_id"], set()).add(r["source_id"])
    steps_of = {}
    for r in load("chain_steps.csv"):
        steps_of.setdefault(r["chain_id"], set()).add(r["source_id"])
    for r in load("chain_steps.csv"):
        succ = replaced_by.get(r["source_id"], set())
        if succ and not succ & steps_of[r["chain_id"]]:
            err("chain_steps.csv", r, f"'{r['source_id']}' is replaced in fact by {', '.join(sorted(succ))}, which is not in chain "
                                      f"'{r['chain_id']}': use the successor, or add it as a later step")
    for sid, succ in sorted(replaced_by.items()):
        s = by_src[sid]
        if s["status"] == "in_force" and s["role"] == "requirements":
            warnings.append(f"sources.csv:{s['_line']}: '{sid}' is replaced in fact by {', '.join(sorted(succ))} but still sets requirements: "
                            "set role context and say why in mapping_scope")

    # the map of the national cybersecurity system
    actor_rows = load("actors.csv")
    actors = unique("actors.csv", actor_rows)
    for r in actor_rows:
        check_enum("actors.csv", r, "band")
        if r.get("jurisdiction") not in jurisdictions:
            err("actors.csv", r, f"unknown jurisdiction '{r.get('jurisdiction')}'")
        check_enum("actors.csv", r, "verified", "yesno")
        if r["parent"] and r["parent"] not in actors:
            err("actors.csv", r, f"unknown parent '{r['parent']}'")
        if not r["sort"].isdigit():
            err("actors.csv", r, "sort must be a whole number")
        if r["url"] and not r["url"].startswith(("http://", "https://")):
            err("actors.csv", r, "url must start with http(s)://")
        for fld in ("label_uk", "label_en", "role_uk"):
            if not r[fld].strip():
                err("actors.csv", r, f"{fld} is required")
    for r in load("actor_relations.csv"):
        for fld in ("from", "to"):
            if r[fld] not in actors:
                err("actor_relations.csv", r, f"unknown {fld} '{r[fld]}'")
        check_enum("actor_relations.csv", r, "relation", "actor_relation")
        check_enum("actor_relations.csv", r, "verified", "yesno")
        if r["source_id"] and r["source_id"] not in sources:
            err("actor_relations.csv", r, f"unknown source_id '{r['source_id']}'")
        if not r["source_id"] and not r["basis_url"]:
            err("actor_relations.csv", r, "needs a source_id or a basis_url")
    for r in load("actor_acts.csv"):
        if r["actor_id"] not in actors:
            err("actor_acts.csv", r, f"unknown actor_id '{r['actor_id']}'")
        if r["source_id"] not in sources:
            err("actor_acts.csv", r, f"unknown source_id '{r['source_id']}'")
        check_enum("actor_acts.csv", r, "relation", "actor_act")
        check_enum("actor_acts.csv", r, "verified", "yesno")
    for r in load("source_types.csv"):
        if r.get("actor") and r["actor"] not in actors:
            err("source_types.csv", r, f"unknown actor '{r['actor']}'")

    # currency: an act in force that sets requirements but rests only on repealed acts may be dead letter
    basis = {}
    for r in load("source_relations.csv"):
        if r["relation"] == "based_on" and r["source_id"] in sources and r["related_id"] in sources:
            basis.setdefault(r["source_id"], []).append(by_src[r["related_id"]])
    for sid, bs in sorted(basis.items()):
        s = by_src[sid]
        if s["status"] == "in_force" and s["role"] == "requirements" and all(b["status"] == "repealed" for b in bs):
            warnings.append(f"sources.csv:{s['_line']}: '{sid}' is in force but every act it is based on is repealed "
                            f"({', '.join(b['id'] for b in bs)}): check whether it still applies; if not, say so in mapping_scope and set role context")

    prov_rows, map_rows, wb_errors = mapdata.read_all(set(controls))
    errors.extend(wb_errors)
    provisions = {r["id"] for r in prov_rows}
    # mapped_via (ACT-7): an act with requirements and no provisions of its own whose requirements are mapped in the
    # rows of the acts it names; it counts as processed, so every act it names must have rows linked to a control
    prov_src = {r["id"]: r["source_id"] for r in prov_rows}
    with_ctl = {prov_src[m["provision_id"]] for m in map_rows if m.get("control_id") and m["provision_id"] in prov_src}
    with_prov = set(prov_src.values())
    for r in src_rows:
        via = mapdata.split_ids(r.get("mapped_via", ""))
        if not via:
            continue
        if r["role"] != "requirements":
            err("sources.csv", r, f"mapped_via is for an act with requirements (role is {r['role']})")
        if r["id"] in with_prov:
            warnings.append(f"sources.csv:{r['_line']}: '{r['id']}' has provisions of its own and mapped_via: map the provisions or drop them")
        if not r["mapping_scope_uk"]:
            err("sources.csv", r, "mapped_via needs mapping_scope_uk saying which rows carry the act's requirements")
        for x in via:
            if x not in sources or x == r["id"]:
                err("sources.csv", r, f"mapped_via '{x}' is not another act of the register")
            elif x not in with_ctl:
                err("sources.csv", r, f"mapped_via '{x}' has no provision mapped to a control")
    # a decision an act's mapping_scope names (STD-2, ACT-1) counts as cited, as one in a «decisions» column does
    for r in src_rows:
        for d in re.findall(r"\b[A-Z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)+\b", r["mapping_scope_uk"]):
            if d in DECISIONS:
                USED_DECISIONS.add(d)
    # retired codes stay retired: a deleted provision's code is never given to a new provision
    for r in load("retired_provisions.csv"):
        if r["id"] in provisions:
            errors.append(f"retired_provisions.csv:{r['_line']}: code '{r['id']}' was retired on {r['retired']} and must not be reused")
        for x in filter(None, r["replaced_by"].split(";")):
            if x not in provisions:
                errors.append(f"retired_provisions.csv:{r['_line']}: replaced_by '{x}' is not a provision")
    # currency: a row that points to another row («рядок ua-…:p5») must point to one that exists, and not to a repealed act
    ref_re = re.compile(r"\b((?:ua|eu|intl|nato)-[a-z0-9.\-]+?)(?::([A-Za-z0-9.\-]+))?(?=[\s,;.)\]»]|$)")
    prefixes = {pid.rsplit(":", 1)[0] for pid in provisions if pid.count(":") > 1}
    def check_refs(owner, text):
        for m in ref_re.finditer(text or ""):
            sid, code = m.group(1).rstrip(".-"), m.group(2)
            if sid not in sources:
                continue
            if by_src[sid]["status"] == "repealed":
                warnings.append(f"{owner}: refers to '{m.group(0)}' of a repealed act: point to the act in force")
            if code:
                rid = f"{sid}:{code.rstrip('.')}"
                if rid not in provisions and rid not in prefixes:
                    errors.append(f"{owner}: refers to row '{rid}', which does not exist (renamed, merged or retired?)")
    for r in prov_rows:
        for f in ("summary_uk", "notes"):
            check_refs(r["id"], r.get(f))
    for r in map_rows:
        for f in ("parameter_uk", "notes_uk"):
            check_refs(f"{r['provision_id']} [{r.get('framework_id', '')} {r.get('control_id') or '—'}]", r.get(f))
    for r in prov_rows:
        if not PROV_RE.match(r["id"]):
            err("", r, f"code '{r['id'].split(':', 1)[-1]}' has invalid characters (use a-z, 0-9, '.', ':', '-')")
    for r in prov_rows:
        if r["source_id"] not in sources:
            err("provisions.csv", r, f"unknown source '{r['source_id']}'")
        elif not r["id"].startswith(r["source_id"] + ":"):
            err("provisions.csv", r, f"id must start with '{r['source_id']}:'")
        check_enum("provisions.csv", r, "provision_type")
        check_decisions("provisions.csv", r, "notes")
        # ';' = any of the terms; '+' = all parts of a term; '!' = the part must NOT apply (public-sector+!banks)
        for term in filter(None, r["applies_to"].split(";")):
            parts = term.split("+")
            for part in parts:
                s = part[1:] if part.startswith("!") else part
                if s not in sectors:
                    err("provisions.csv", r, f"unknown sector '{s}' in applies_to")
            if all(x.startswith("!") for x in parts):
                err("provisions.csv", r, f"applies_to term '{term}' needs at least one sector without '!'")
            # one spelling per condition: sectors in alphabetical order, the '!' parts last (kii+public-sector+!banks)
            canon = "+".join(sorted(x for x in parts if not x.startswith("!")) + sorted(x for x in parts if x.startswith("!")))
            if term != canon:
                err("provisions.csv", r, f"applies_to term '{term}' should be written '{canon}' (sectors in alphabetical order, '!' parts last)")
        terms = [t for t in r["applies_to"].split(";") if t]
        if len(terms) != len(set(terms)):
            err("provisions.csv", r, "applies_to repeats a term")
    # a sector code earns its place when at least two acts use it (CONTRIBUTING.md, «Нові коди»)
    used_by = {}
    for a in load("applicability.csv"):
        for x in [a["sector_id"]] + [y for col in ("requires", "except", "unless") for y in (a.get(col) or "").split(";") if y]:
            used_by.setdefault(x, set()).add(a["source_id"])
    for r in prov_rows:
        for term in filter(None, r["applies_to"].split(";")):
            for x in term.split("+"):
                used_by.setdefault(x.lstrip("!"), set()).add(r["source_id"])
    thin = sorted(x for x in sectors if x != "general" and len(used_by.get(x, ())) < 2)
    if thin:
        warnings.append(f"sectors.csv: used by fewer than two acts: {', '.join(thin)} (keep only if the code will gain acts)")
    # a condition every provision of an act shares belongs to the act (data/applicability.csv), not to each row
    by_act = {}
    for r in prov_rows:
        by_act.setdefault(r["source_id"], []).append(r["applies_to"])
    for sid, tags in sorted(by_act.items()):
        if len(tags) >= 2 and tags[0] and all(t == tags[0] for t in tags):
            warnings.append(f"provisions.csv: every provision of '{sid}' has applies_to '{tags[0]}'; say it once in applicability.csv")

    seen, mapped = set(), set()
    for r in map_rows:
        if r["provision_id"] not in provisions:
            err("mappings.csv", r, f"unknown provision '{r['provision_id']}'")
        if r["framework_id"] not in controls:
            err("mappings.csv", r, f"unknown framework '{r['framework_id']}'")
        elif not r["control_id"]:
            # empty control_id = the provision was checked against the whole framework: no counterpart
            if r["relationship"] != "no_relationship":
                err("mappings.csv", r, "an empty control_id is only allowed with relationship=no_relationship")
        else:
            c = controls[r["framework_id"]].get(r["control_id"])
            if not c:
                err("mappings.csv", r, f"unknown control '{r['control_id']}' in {r['framework_id']}")
            elif c["level"] not in ("subcategory", "requirement", "control"):
                err("mappings.csv", r, f"map to a subcategory/requirement/control, not a {c['level']} ('{r['control_id']}')")
        for f in ("relationship", "rationale", "coverage", "review_status"):
            check_enum("mappings.csv", r, f)
        check_decisions("mappings.csv", r, "notes_uk")
        for x in mapdata.split_ids(r.get("policies", "")):
            if x not in POLICIES:
                err("mappings.csv", r, f"unknown document '{x}' in «Куди внести» (see data/policies.csv)")
        # coverage is derived from the relationship (issue #187): equal / subset_of = full,
        # superset_of / intersects_with = partial, no_relationship = none
        want = mapdata.DEFAULT_COVERAGE.get(r["relationship"])
        if want and r["coverage"] != want:
            err("mappings.csv", r, f"relationship={r['relationship']} requires coverage={want}")
        if r["date"] and not DATE_RE.match(r["date"]):
            err("mappings.csv", r, "date must be YYYY-MM-DD")
        if r["review_status"] == "reviewed" and not r["reviewed_by"]:
            err("mappings.csv", r, "reviewed mappings need reviewed_by")
        k = (r["provision_id"], r["framework_id"], r["control_id"])
        if k in seen:
            err("mappings.csv", r, "duplicate provision/framework/control triple")
        seen.add(k)
        mapped.add(r["provision_id"])

    b53_rows = load("sp800-53/baselines_ua.csv")
    b53 = {r["id"] for r in b53_rows}
    b53_cols = set(b53_rows[0]) if b53_rows else set()
    for r in load("sp800-53/profiles.csv"):
        if r["kind"] not in ("baseline", "sector", "plan"):
            err("sp800-53/profiles.csv", r, f"kind='{r['kind']}' must be baseline, sector or plan")
        if r["source_id"] not in sources:
            err("sp800-53/profiles.csv", r, f"unknown source '{r['source_id']}'")
        if r["kind"] in ("baseline", "sector") and not {r["id"], r["id"] + "_params_uk"} <= b53_cols:
            err("sp800-53/profiles.csv", r, f"baselines_ua.csv needs the columns '{r['id']}' and '{r['id']}_params_uk'")
        elif r["kind"] == "baseline" and sum(x["source_id"] == r["source_id"] for x in load("sp800-53/profiles.csv") if x["kind"] == "baseline") == 1:
            check_profile_text(r, b53_rows, b53)  # an act that prints several profiles in one table cannot be read this way
    csf = controls.get("csf-2.0", {})
    for r in load("sp800-53/map_csf-2.0_sp800-53r5.csv"):
        if r["csf_id"] not in csf:
            err("sp800-53/map_csf-2.0_sp800-53r5.csv", r, f"unknown CSF id '{r['csf_id']}'")
        sid = r["sp800_53_id"]
        # 2 letters = whole family; the bridge is release 5.2.0 (IA-13, SA-24 are newer than the baselines)
        if sid not in s53_ids and not re.match(r"^[A-Z]{2}$", sid):
            err("sp800-53/map_csf-2.0_sp800-53r5.csv", r, f"'{sid}' is not in the NIST SP 800-53 catalog")
    # NIST SP 800-53 -> ISO 27001 and the links derived through CSF (engine/tools/sp800-53/derive.py --check keeps them current)
    iso = controls.get("iso27001-2022", {})
    for r in load("sp800-53/map_sp800-53r5_iso27001-2022.csv"):
        if r["sp800_53_id"] not in s53_ids:
            err("sp800-53/map_sp800-53r5_iso27001-2022.csv", r, f"'{r['sp800_53_id']}' is not in the NIST SP 800-53 catalog")
        if r["iso_id"] not in iso:
            err("sp800-53/map_sp800-53r5_iso27001-2022.csv", r, f"unknown ISO 27001 id '{r['iso_id']}'")
    prov_ids = {r["id"] for r in prov_rows}
    for r in load("sp800-53/derived_sp800-53r5.csv"):
        if r["provision_id"] not in prov_ids:
            err("sp800-53/derived_sp800-53r5.csv", r, f"unknown provision '{r['provision_id']}'")
        if r["relationship"] != "related_derived" or r["triangulated"] != ("yes" if r["via_iso"] else "no"):
            err("sp800-53/derived_sp800-53r5.csv", r, "relationship must be related_derived; triangulated = yes iff via_iso")

    check_parameters(prov_rows, map_rows, sectors, b53)
    check_checklists(prov_rows, sectors, src_rows)

    unverified = sum(1 for r in src_rows if r["status"] != "repealed" and not r["last_verified"])
    if unverified:
        warnings.append(f"{unverified} in-force sources have no last_verified date")
    unv_appl = sum(1 for r in appl if r["verified"] != "yes")
    if unv_appl:
        warnings.append(f"{unv_appl} applicability rows are not verified")
    drafts = Counter(r["review_status"] for r in map_rows)
    if drafts.get("draft"):
        warnings.append(f"{drafts['draft']} mappings are drafts")
    if drafts.get("ai_draft"):
        warnings.append(f"{drafts['ai_draft']} mappings are AI-generated and not yet reviewed by a person")
    for d in sorted(set(DECISIONS) - USED_DECISIONS):
        warnings.append(f"decisions.csv: '{d}' is not cited by any row")
    proposed = sorted(d for d, r in DECISIONS.items() if r["status"] == "proposed")
    if proposed:
        warnings.append(f"{len(proposed)} decisions await the owner's confirmation: {', '.join(proposed)}")
    grounds = Counter(r["grounds"] for r in prov_rows + map_rows if r.get("grounds") not in ("", "text"))
    if grounds:
        warnings.append("rows that rest on an interpretation, not the act text: "
                        + ", ".join(f"{mapdata.GROUNDS.get(k, k)} {n}" for k, n in sorted(grounds.items())))

    # threats (work in progress): data/threats.yaml with data/threat-groups.json
    th = threats.load()
    iso = {k for k, r in controls.get("iso27001-2022", {}).items() if r.get("level") == "control"}
    errors.extend(threats.check(*th, iso))
    warnings.append(f"threats.yaml: {len(th[0]['scenarios'])} scenarios, {len(th[0]['risks'])} risks, {len(th[0]['attacks'])} attacks, all AI drafts (work in progress)")

    if not errors:
        # mappings/<workbook>.csv: the readable copies that make pull requests reviewable; build.py writes them
        import build
        frs = [f for f in build.read_csv("frameworks.csv") if f["tier"] == "organisation"]
        ctls = {f["id"]: {c["id"]: c for c in build.read_csv(f["controls_file"])} for f in frs}
        for path, text in build.readable_copies(src_rows, {r["id"]: r for r in sector_rows}, prov_rows, map_rows, frs, ctls).items():
            if not path.exists() or path.read_text(encoding="utf-8") != text:
                warnings.append(f"mappings/{path.name} is out of date: run python3 engine/scripts/build.py and commit it "
                                "(CI does this itself on branches of this repository)")

    # data/owner_questions.csv: what the reviews left to the owner (<country>/tools/review/owner_questions.py, inbox tab on the site)
    if (DATA / "owner_questions.csv").exists():
        oq = load("owner_questions.csv")
        seen = set()
        for r in oq:
            if not r["id"] or r["id"] in seen:
                err("owner_questions.csv", r, f"missing or repeated id '{r['id']}'")
            seen.add(r["id"])
            if r["kind"] not in {"реєстр", "обсяг", "правило", "тлумачення", "джерело"}:
                err("owner_questions.csv", r, f"kind='{r['kind']}' not in реєстр, обсяг, правило, тлумачення, джерело")
            if r["status"] not in {"open", "decided", "dropped"}:
                err("owner_questions.csv", r, f"status='{r['status']}' not in open, decided, dropped")
            for a in filter(None, re.split(r"[;,]\s*", r["act"])):
                if a not in sources:
                    err("owner_questions.csv", r, f"unknown act '{a}'")
            if r["status"] != "open" and not (r["decision_uk"].strip() and re.match(r"^\d{4}-\d{2}-\d{2}$", r["decided"])):
                err("owner_questions.csv", r, "a decided or dropped question needs decision_uk and decided (YYYY-MM-DD)")
            if not r["question_uk"].strip():
                err("owner_questions.csv", r, "empty question_uk")

    check_folders(src_rows, prov_rows, map_rows)
    check_country(sources, sectors, prov_rows)
    check_topics()

    if stats:
        print("Sources by scope:", dict(Counter(r["scope"] for r in src_rows)))
        print("Sources by type:", dict(Counter(r["type"] for r in src_rows)))
        print("Sources by status:", dict(Counter(r["status"] for r in src_rows)))
        print("Applicability by sector:", dict(Counter(r["sector_id"] for r in appl)))
        print(f"Provisions: {len(provisions)} ({len(provisions - mapped)} unmapped)")
        print("Mappings by framework:", dict(Counter(r["framework_id"] for r in map_rows)))
        print("Mappings by review status:", dict(drafts))
        print("Rows by grounds (non-text):", dict(grounds))
        no_prov = sorted(sources - {r["source_id"] for r in prov_rows})
        print(f"Sources without any provisions: {len(no_prov)} of {len(sources)}")

    for w in warnings[:40]:
        print("WARNING", w)
    if len(warnings) > 40:
        print(f"... and {len(warnings) - 40} more warnings")
    for e in errors:
        print("ERROR", e)
    print(f"\n{len(errors)} errors, {len(warnings)} warnings")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
