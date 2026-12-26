#!/usr/bin/env python3
"""OSCAL export: the requirements as an OSCAL catalog and their mappings as OSCAL mapping collections (OSCAL 1.2.3).

An additional export for corporate GRC tools that read OSCAL; the CISO Assistant libraries stay the main one.
The build writes into _site/oscal/:

  kreslenyk-requirements.catalog.uk.json   every provision as a control, grouped by act (Ukrainian text)
  kreslenyk-requirements.catalog.en.json   the same in English; a provision with no English summary keeps the
                                           Ukrainian one, marked with the prop text-language=uk
  kreslenyk-<framework>.catalog.json       the framework as a catalog: NIST CSF 2.0 with NIST's text,
                                           ISO/IEC 27001:2022 with identifiers and the project's own short labels only
  kreslenyk-<framework>.mapping.json       requirement -> control, one mapping per act, with the IR 8477 relationship

OSCAL ids must start with a letter: a provision id loses its colons (ua-law-2163-viii:a5 -> ua-law-2163-viii_a5),
an ISO clause gets a prefix (4.1 -> clause-4.1); the original id is kept as the prop "label". UUIDs are derived
from the ids (uuid5), so they stay the same from build to build. engine/scripts/test_oscal.js validates the files
against the official OSCAL JSON schemas (engine/tools/oscal/schemas/).

Usage:  python3 engine/scripts/oscal.py <site data dir> <out dir>
"""
import csv
import datetime as dt
import json
import re
import sys
import uuid
from collections import defaultdict
from pathlib import Path

OSCAL_VERSION = "1.2.3"
NS = "https://ivan-gokin.github.io/grc-foundation-ua/ns/oscal"
UUID_NS = uuid.uuid5(uuid.NAMESPACE_URL, NS)
TOKEN = re.compile(r"^[A-Za-z_][A-Za-z0-9._\-]*$")
REL = {"equal": "equal-to", "subset_of": "subset-of", "superset_of": "superset-of",
       "intersects_with": "intersects-with", "no_relationship": "no-relationship"}


def read(path):
    with open(path, encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


def uid(*parts):
    return str(uuid.uuid5(UUID_NS, "|".join(parts)))


def prov_id(pid):
    return pid.replace(":", "_")


def ctl_id(cid):
    return cid if TOKEN.match(cid) else "clause-" + cid


def clean(s):
    """OSCAL strings may not start or end with whitespace and may not be empty."""
    return re.sub(r"\s+", " ", s or "").strip()


def metadata(title, version, now, remarks=""):
    m = {"title": title, "last-modified": now, "version": version or "unversioned", "oscal-version": OSCAL_VERSION,
         "links": [{"href": "https://ivan-gokin.github.io/grc-foundation-ua/", "rel": "homepage"}]}
    if remarks:
        m["remarks"] = remarks
    return m


def prop(name, value, ns=True):
    p = {"name": name, "value": clean(value)}
    if ns:
        p["ns"] = NS
    return p


def requirements_catalog(lang, sources, provisions, version, now):
    by_src = defaultdict(list)
    for p in provisions:
        by_src[p["source_id"]].append(p)
    groups = []
    for s in sources:
        provs = by_src.get(s["id"])
        if not provs:
            continue
        g_title = clean(s.get(f"short_ref_{lang}") or s.get("short_ref_uk") or s["number"] or s["id"])
        controls = []
        for p in provs:
            text = clean(p.get(f"summary_{lang}"))
            fallback = not text
            text = text or clean(p.get("summary_uk")) or clean(p.get(f"ref_{lang}") or p.get("ref_uk")) or p["id"]
            props = [prop("label", p["id"], ns=False), prop("provision-type", p["provision_type"] or "substantive")]
            if fallback and lang != "uk":
                props.append(prop("text-language", "uk"))
            if p.get("applies_to"):
                props.append(prop("applies-to", p["applies_to"]))
            controls.append({"id": prov_id(p["id"]), "title": clean(p.get(f"ref_{lang}") or p.get("ref_uk")) or p["id"],
                             "props": props,
                             "parts": [{"id": prov_id(p["id"]) + "_smt", "name": "statement", "prose": text}]})
        g = {"id": s["id"], "title": g_title, "props": [prop("jurisdiction", s["jurisdiction"]), prop("kind", s["kind"]),
                                                        prop("status", s["status"])],
             "controls": controls}
        link = s["eli"] if s["eli"].startswith("http") else "https://ivan-gokin.github.io/grc-foundation-ua/" + s["eli"]
        g["links"] = [{"href": link, "rel": "reference"}] + ([{"href": s["url"], "rel": "alternate"}] if s.get("url") else [])
        groups.append(g)
    title = {"uk": "Кресленик відповідності СУІБ: вимоги актів", "en": "Compliant ISMS Kreslenyk: requirements of the acts"}[lang]
    return {"catalog": {"uuid": uid("catalog", "requirements", lang), "metadata": metadata(title, version, now,
            "AI drafts, not yet reviewed by a person unless a mapping says so. Data: CC BY 4.0."), "groups": groups}}


def framework_catalog(fw, rows, version, now):
    """Rows of controls_<fw>.csv as nested controls; ISO keeps the project's short labels (identifiers_only)."""
    kids = defaultdict(list)
    for r in sorted(rows, key=lambda r: float(r["sort"] or 0)):
        kids[r["parent"]].append(r)

    def node(r):
        c = {"id": ctl_id(r["id"]), "class": r["level"], "title": clean(r["name_en"]) or r["id"],
             "props": [prop("label", r["id"], ns=False)]}
        if r.get("text_en"):
            c["parts"] = [{"id": ctl_id(r["id"]) + "_smt", "name": "statement", "prose": clean(r["text_en"])}]
        if kids.get(r["id"]):
            c["controls"] = [node(k) for k in kids[r["id"]]]
        return c
    title = {"iso27001-2022": "ISO/IEC 27001:2022 Annex A and clauses: identifiers and the project's own short labels (not ISO text)",
             "csf-2.0": "NIST Cybersecurity Framework 2.0 (text: NIST, public domain)"}.get(fw, fw)
    return {"catalog": {"uuid": uid("catalog", fw), "metadata": metadata(title, version, now),
                        "controls": [node(r) for r in kids[""]]}}


def mapping_collection(fw, sources, provisions, mappings, version, now):
    src_of = {p["id"]: p["source_id"] for p in provisions}
    by_src = defaultdict(list)
    for m in mappings:
        if m["framework_id"] == fw and m["control_id"] and m["relationship"] in REL:
            by_src[src_of[m["provision_id"]]].append(m)
    items = []
    for s in sources:
        ms = by_src.get(s["id"])
        if not ms:
            continue
        maps = []
        for m in ms:
            mp = {"uuid": uid("map", m["provision_id"], fw, m["control_id"]),
                  "matching-rationale": m["rationale"] or "semantic", "relationship": REL[m["relationship"]],
                  "sources": [{"type": "control", "id-ref": prov_id(m["provision_id"])}],
                  "targets": [{"type": "control", "id-ref": ctl_id(m["control_id"])}],
                  "props": [prop("review-status", m["review_status"]), prop("grounds", m.get("grounds") or "text")]}
            if m.get("coverage"):
                mp["props"].append(prop("coverage", m["coverage"]))
            if m.get("decisions"):
                mp["props"].append(prop("decisions", m["decisions"]))
            if clean(m.get("parameter_uk")):
                mp["remarks"] = "Параметр за законом: " + clean(m["parameter_uk"])
            maps.append(mp)
        reviewed = all(m["review_status"] == "reviewed" for m in ms)
        items.append({"uuid": uid("mapping", s["id"], fw), "status": "complete" if reviewed else "draft",
                      "source-resource": {"type": "catalog", "href": "kreslenyk-requirements.catalog.en.json"},
                      "target-resource": {"type": "catalog", "href": f"kreslenyk-{fw}.catalog.json"},
                      "props": [prop("source-id", s["id"])], "maps": maps})
    return {"mapping-collection": {
        "uuid": uid("mapping-collection", fw), "metadata": metadata(f"Compliant ISMS Kreslenyk: requirements mapped to {fw}", version, now),
        "provenance": {"method": "automation", "matching-rationale": "semantic", "status": "draft",
                       "mapping-description": "Requirements of legal acts mapped to framework controls by AI and checked by AI "
                                              "hostile review, with NIST IR 8477 set-theory relationships (the requirement is the "
                                              "source, the control the target). A map's status is in its prop review-status; "
                                              "no person has reviewed a map marked ai_draft."},
        "mappings": items}}


def export(data_dir, out_dir, version=""):
    data_dir, out_dir = Path(data_dir), Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    now = dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()
    sources = read(data_dir / "sources.csv")
    provisions = read(data_dir / "provisions.csv")
    mappings = read(data_dir / "mappings.csv")
    frameworks = [f for f in read(data_dir / "frameworks.csv") if f["tier"] == "organisation"]
    ids = [prov_id(p["id"]) for p in provisions]
    if len(set(ids)) != len(ids):
        raise SystemExit("OSCAL ids of provisions are not unique once colons are replaced")
    files = {}
    for lang in ("uk", "en"):
        files[f"kreslenyk-requirements.catalog.{lang}.json"] = requirements_catalog(lang, sources, provisions, version, now)
    for f in frameworks:
        files[f"kreslenyk-{f['id']}.catalog.json"] = framework_catalog(f["id"], read(data_dir / f["controls_file"]), version, now)
        files[f"kreslenyk-{f['id']}.mapping.json"] = mapping_collection(f["id"], sources, provisions, mappings, version, now)
    for name, doc in files.items():
        (out_dir / name).write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return sorted(files)


if __name__ == "__main__":
    print("\n".join(export(sys.argv[1], sys.argv[2])))
