#!/usr/bin/env python3
"""Jurisdiction packs: the register in the exchange format of engine/spec/pack-v0.md, written by the build.

The working files (data/*.csv, mappings/*.xlsx) stay as they are, with a column per language (title_uk, title_en),
because they are easier to edit that way. The build turns them into packs:

  packs/index.json                     the packs, the spec version, the data version
  packs/shared/                        what every jurisdiction shares: jurisdictions, kinds of sources, forms of acts
                                       used anywhere, frameworks and their controls, relations between acts of
                                       different jurisdictions
  packs/<jurisdiction>/                one per jurisdiction (ua, eu, int, nato): its sources, forms of acts,
                                       provisions, requirement links (mappings), relations, applicability, legal
                                       categories, bodies, decisions, regulatory chains, retired provision codes
  <pack>/translations/<lang>.csv       every text in that language: (table, key, field, text, origin)

Every pack is a Frictionless Tabular Data Package (datapackage.json). No column name holds a language: a new
language is a new translations file. check() rebuilds the working tables from the packs and fails unless they are
identical, so the packs lose nothing.

Usage:  python3 engine/scripts/packs.py <site data dir> <out dir>     (build.py calls emit() and check())
"""
import csv
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

from paths import rules

SPEC = "0.2"
LANG_COL = re.compile(r"^(.+)_(uk|en)$")
# columns that look like a language column but are not one
NOT_LANG = {"text_uk_source"}
# working notes without a language tag: in the pack they are texts in the country's language, like every other text (spec v0.2)
UNTAGGED = {"provisions": {"notes": "uk"}, "applicability": {"basis": "uk"}}
# optional columns of spec v0.2 that the working files do not have yet: the pack writes them empty, so that every
# pack of this version has the same columns
OPTIONAL = {"sources": ["binding_scope", "bound_to"], "provisions": ["valid_from", "valid_to"],
            "applicability": ["condition", "valid_from", "valid_to"]}

# table -> (file in the site's data/, key columns, how to find its jurisdiction, name in the pack)
# jurisdiction: "source:<col>" (the jurisdiction of the source in that column), "self" (its own column),
# "own" (the country's legal categories, bodies and chains), "shared"
TABLES = {
    "sources": ("sources.csv", ["id"], "self", "sources"),
    "source_types": ("source_types.csv", ["id"], "self_or_shared", "source_forms"),
    "provisions": ("provisions.csv", ["id"], "source:source_id", "provisions"),
    "mappings": ("mappings.csv", ["provision_id", "framework_id", "control_id"], "provision:provision_id", "requirement_links"),
    "source_relations": ("source_relations.csv", ["source_id", "relation", "related_id"], "relation", "source_relations"),
    "applicability": ("applicability.csv", ["source_id", "sector_id", "requires"], "source:source_id", "applicability"),
    "retired_provisions": ("retired_provisions.csv", ["id"], "provision:id", "retired_provisions"),
    "decisions": ("decisions.csv", ["id"], "self_or_method", "decisions"),
    "sectors": ("sectors.csv", ["id"], "own", "legal_categories"),
    "sector_groups": ("sector_groups.csv", ["id"], "own", "legal_category_groups"),
    "actors": ("actors.csv", ["id"], "self", "bodies"),
    "actor_relations": ("actor_relations.csv", ["from", "relation", "to"], "own", "body_relations"),
    "actor_acts": ("actor_acts.csv", ["actor_id", "source_id", "relation"], "own", "body_acts"),
    "chains": ("chains.csv", ["id"], "own", "chains"),
    "chain_steps": ("chain_steps.csv", ["chain_id", "step"], "own", "chain_steps"),
    "approximation": ("approximation.csv", ["source_id"], "own", "approximation"),
    "jurisdictions": ("jurisdictions.csv", ["id"], "shared", "jurisdictions"),
    "features": ("features.csv", ["id"], "shared", "features"),
    "source_kinds": ("source_kinds.csv", ["id"], "shared", "source_kinds"),
    "frameworks": ("frameworks.csv", ["id"], "shared", "frameworks"),
    "controls_iso27001-2022": ("controls_iso27001-2022.csv", ["id"], "shared", "controls_iso27001-2022"),
    "controls_csf-2.0": ("controls_csf-2.0.csv", ["id"], "shared", "controls_csf-2.0"),
    "policies": ("policies.csv", ["id"], "shared", "policies"),
    "csf_policies": ("csf_policies.csv", ["csf_id", "policy_id"], "shared", "csf_policies"),
}
TRANSLATION_FIELDS = ["table", "key", "field", "text", "origin"]
KEY_SEP = "|"


def read(path):
    with open(path, encoding="utf-8", newline="") as fh:
        r = csv.DictReader(fh)
        return list(r.fieldnames or []), list(r)


def write(path, fields, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=fields, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def lang_of(col):
    if col in NOT_LANG:
        return None
    m = LANG_COL.match(col)
    return (m.group(1), m.group(2)) if m else None


def origin(table, field, lang, row, src_jur, jur_langs):
    """official: the text is the official one (the act's title in its own language, NIST's English text, the
    country's official translation of CSF 2.0); project: written or translated by this project."""
    if table == "sources" and field in ("title", "short_ref") and lang in jur_langs.get(row.get("jurisdiction"), ()):
        return "official"
    if table == "controls_csf-2.0" and field in ("name", "text"):
        return "official" if lang == "en" or (field == "text" and row.get("text_uk_source")) else "project"
    if table == "provisions" and field == "ref" and lang in jur_langs.get(src_jur, ()):
        return "official"
    return "project"


def emit(data_dir, out_dir, data_version="", base_url=""):
    data_dir, out_dir = Path(data_dir), Path(out_dir)
    pkg = json.loads((data_dir / "datapackage.json").read_text(encoding="utf-8"))
    desc = {r["path"]: {f["name"]: f for f in r.get("schema", {}).get("fields", [])} for r in pkg["resources"]}
    tables = {t: read(data_dir / spec[0]) for t, spec in TABLES.items()}
    jur_rows = tables["jurisdictions"][1]
    jur_langs = {r["id"]: tuple(filter(None, r["languages"].split(";"))) for r in jur_rows}
    seg = {r["id"]: r["eli_segment"] for r in jur_rows}
    src_jur = {r["id"]: r["jurisdiction"] for r in tables["sources"][1]}
    prov_src = {r["id"]: r["source_id"] for r in tables["provisions"][1]}

    def jur_of(table, row):
        how = TABLES[table][2]
        if how == "self":
            return row["jurisdiction"]
        if how == "self_or_method":  # a rule of the method holds for every country
            return "shared" if row["jurisdiction"] == "method" else row["jurisdiction"]
        if how == "self_or_shared":
            return row.get("jurisdiction") or "shared"
        if how == "own":
            return rules().JURISDICTION
        if how == "shared":
            return "shared"
        if how == "relation":
            a, b = src_jur.get(row["source_id"]), src_jur.get(row["related_id"])
            return a if a == b else "shared"
        kind, col = how.split(":")
        sid = row[col] if kind == "source" else prov_src.get(row[col]) or row[col].split(":")[0]
        return src_jur[sid]

    packs = defaultdict(lambda: {"tables": {}, "translations": defaultdict(list)})
    for t, (fname, keys, _, pname) in TABLES.items():
        fields, rows = tables[t]
        untagged = UNTAGGED.get(t, {})
        plain = [f for f in fields if not lang_of(f) and f not in untagged]
        plain += [f for f in OPTIONAL.get(t, []) if f not in plain]
        texts = [f for f in fields if lang_of(f) or f in untagged]
        if t == "mappings" and "id" not in plain:
            plain = ["id"] + plain
        if t == "sources":  # a permanent absolute URI for every source: the official ELI, or the project's ELI-pattern path
            plain.insert(plain.index("eli") + 1, "uri")
        for r in rows:
            j = jur_of(t, r)
            p = packs[j]
            key = KEY_SEP.join(r[k] for k in keys)
            out = {f: r.get(f, "") for f in plain}
            if t == "mappings":
                out["id"] = key
            if t == "sources":
                out["uri"] = r["eli"] if r["eli"].startswith("http") else (base_url.rstrip("/") + "/" + r["eli"] if base_url else r["eli"])
            p["tables"].setdefault(pname, (plain, t, []))[2].append(out)
            for f in texts:
                if r.get(f):
                    base, lang = lang_of(f) or (f, untagged[f])
                    p["translations"][lang].append({"table": pname, "key": key, "field": base, "text": r[f],
                                                    "origin": origin(t, base, lang, r, src_jur.get(r.get("source_id", "")), jur_langs)})
        for p in packs.values():  # a table with no rows in a pack is left out of it
            pass

    index = {"spec": SPEC, "data_version": data_version, "packs": []}
    for j, p in sorted(packs.items()):
        folder = "shared" if j == "shared" else seg[j]
        base = out_dir / folder
        resources = []
        for pname, (fields, t, rows) in sorted(p["tables"].items()):
            write(base / f"{pname}.csv", fields, rows)
            d = desc.get(TABLES[t][0], {})
            sch = []
            for f in fields:
                fd = {"name": f, "type": "string"}
                if f == "uri" and t == "sources":
                    fd["description"] = "Permanent URI of the source: the official ELI where one exists, otherwise the project's ELI-pattern identifier on the site (resolved by its 404 page)."
                elif f == "id" and t == "mappings":
                    fd["description"] = "Key of the link: provision_id|framework_id|control_id (unique)."
                elif f in d and d[f].get("description"):
                    fd["description"] = d[f]["description"]
                sch.append(fd)
            resources.append({"name": pname.replace("_", "-"), "path": f"{pname}.csv", "profile": "tabular-data-resource", "format": "csv", "encoding": "utf-8",
                              "schema": {"fields": sch, "primaryKey": ["id"] if "id" in fields else TABLES[t][1]}})
        for lang, rows in sorted(p["translations"].items()):
            write(base / "translations" / f"{lang}.csv", TRANSLATION_FIELDS, rows)
            resources.append({"name": f"translations-{lang}", "path": f"translations/{lang}.csv", "profile": "tabular-data-resource", "format": "csv", "encoding": "utf-8",
                              "description": f"Every text of this pack in language '{lang}' (ISO 639-1): the row of table <table> with key <key> has <text> in field <field>.",
                              "schema": {"fields": [
                                  {"name": "table", "type": "string", "description": "Table of this pack the text belongs to."},
                                  {"name": "key", "type": "string", "description": "Primary key of the row; composite keys joined with '|'."},
                                  {"name": "field", "type": "string", "description": "Field name, without a language suffix."},
                                  {"name": "text", "type": "string"},
                                  {"name": "origin", "type": "string", "description": "official (the official text) | project (written or translated by this project).",
                                   "constraints": {"enum": ["official", "project"]}}],
                                  "primaryKey": ["table", "key", "field"]}})
        dp = {"name": f"kreslenyk-{folder}", "title": f"ISMS Kreslenyk: pack {folder}",
              "profile": "tabular-data-package", "version": data_version, "kreslenyk_pack_spec": SPEC,
              "jurisdiction": None if j == "shared" else j,
              "licenses": [{"name": "CC-BY-4.0", "path": "https://creativecommons.org/licenses/by/4.0/"}],
              "resources": resources}
        if j == "shared":
            dp["description"] = ("Shared by all jurisdictions. Framework catalogues keep their own status "
                                 "(frameworks.csv license): ISO/IEC 27001 only as identifiers and the project's own short labels.")
        (base / "datapackage.json").write_text(json.dumps(dp, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        index["packs"].append({"id": folder, "jurisdiction": dp["jurisdiction"], "path": f"{folder}/datapackage.json",
                               "tables": {r["name"]: sum(1 for _ in open(base / r["path"], encoding="utf-8")) - 1 for r in resources}})
    (out_dir / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return index


def check(data_dir, out_dir):
    """Rebuild every working table from the packs; any difference is an error (returned as a list of messages)."""
    data_dir, out_dir = Path(data_dir), Path(out_dir)
    index = json.loads((out_dir / "index.json").read_text(encoding="utf-8"))
    rows_by_table, trans = defaultdict(list), defaultdict(dict)
    for p in index["packs"]:
        dp = json.loads((out_dir / p["path"]).read_text(encoding="utf-8"))
        base = (out_dir / p["path"]).parent
        for res in dp["resources"]:
            fields, rows = read(base / res["path"])
            names = [f["name"] for f in res["schema"]["fields"]]
            if fields != names:
                return [f"{p['id']}/{res['path']}: columns {fields} differ from its schema {names}"]
            pk = res["schema"].get("primaryKey") or []
            keys = [tuple(r[k] for k in pk) for r in rows]
            if len(set(keys)) != len(keys):
                return [f"{p['id']}/{res['path']}: primary key {pk} is not unique"]
            if res["name"].startswith("translations-"):
                lang = res["name"].split("-", 1)[1]
                for r in rows:
                    trans[(r["table"], r["key"])][f"{r['field']}_{lang}"] = r["text"]
            else:
                rows_by_table[res["path"][:-4]].extend(rows)
    problems = []
    for t, (fname, keys, _, pname) in TABLES.items():
        fields, orig = read(data_dir / fname)
        got = []
        for r in rows_by_table.get(pname, []):
            key = KEY_SEP.join(r[k] for k in keys)
            full = {f: "" for f in fields}
            full.update({k: v for k, v in r.items() if k in full})
            for k, v in trans.get((pname, key), {}).items():
                base, lang = k.rsplit("_", 1)
                full[base if UNTAGGED.get(t, {}).get(base) == lang else k] = v
            got.append({k: v for k, v in full.items() if k in fields})
        a = sorted(json.dumps(r, ensure_ascii=False, sort_keys=True) for r in orig)
        b = sorted(json.dumps(r, ensure_ascii=False, sort_keys=True) for r in got)
        if a != b:
            missing, extra = set(a) - set(b), set(b) - set(a)
            problems.append(f"{fname}: {len(orig)} rows in data, {len(got)} rebuilt from packs; "
                            f"{len(missing)} not rebuilt, {len(extra)} different, e.g. {(sorted(missing) or sorted(extra))[0][:200]}")
    return problems


if __name__ == "__main__":
    src, dst = sys.argv[1], sys.argv[2]
    idx = emit(src, dst)
    probs = check(src, dst)
    for p in idx["packs"]:
        print(p["id"], p["tables"])
    print("\n".join(probs) if probs else "packs rebuild the working tables exactly")
    sys.exit(1 if probs else 0)
