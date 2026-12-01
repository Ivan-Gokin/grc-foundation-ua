#!/usr/bin/env python3
"""Signed reviews of mappings: check the review files and build the maintainer's inbox.

Reviews live in reviews/*.csv, one file per review (one pull request). Each row is one
reviewer's verdict on one link: a provision of an act mapped to a control of a framework.
Files are only ever added; the maintainer fills «outcome» when a round is processed.

    python3 scripts/reviews.py check                       # every file in reviews/
    python3 scripts/reviews.py check --author LOGIN FILE…  # CI: rows must be signed by the PR author
    python3 scripts/reviews.py inbox [--out inbox.md] [--json inbox.json]

Columns (reviews/README.md explains them):
    provision_id, framework, control, verdict, proposed_control, comment, reviewer, credit, data_version, outcome, note

«credit» is the name the reviewer agreed to have published on the site; empty means do not list them.
"""
import argparse
import csv
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mapdata  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
REVIEWS = ROOT / "reviews"

FIELDS = ["provision_id", "framework", "control", "verdict", "proposed_control", "comment",
          "reviewer", "credit", "data_version", "outcome", "note"]
REQUIRED = ["provision_id", "framework", "control", "verdict", "reviewer", "data_version"]
VERDICTS = {"correct", "wrong", "unsure"}
# outcome is set by the maintainer: accepted, rejected or superseded:<decision id>
OUTCOME = re.compile(r"^(|accepted|rejected|superseded:[A-Z]+-\d+)$")
VERSION = re.compile(r"^data-(\d{4})\.(\d{2})\.(\d{2})$")
LOGIN = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$")  # GitHub login rules
NONE = "—"  # a link that says «no matching control»

# order of the inbox sections: what needs the maintainer first
STATES = [
    ("conflict", "Conflicting verdicts", "Reviewers disagree, or propose different fixes. Needs a ruling."),
    ("agreed_fix", "Agreed fix", "Two or more reviewers call the link wrong and propose the same control. Apply it."),
    ("needs_ruling", "One voice against, or unsure", "A single «wrong», or an «unsure». Decide, or wait for a second reviewer."),
    ("stale", "Reviewed against older data", "The link changed after these verdicts. Re-check them against the current row."),
    ("orphaned", "Link no longer exists", "The provision or control was remapped. Close the verdicts as superseded."),
    ("ready", "Ready to mark reviewed", "Two or more reviewers confirm it, nobody objects."),
    ("checked_once", "Checked once", "One reviewer confirms it. Counts as «checked once» on the site."),
]


def read_csv(path):
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def version_date(v):
    m = VERSION.match(v or "")
    return f"{m[1]}-{m[2]}-{m[3]}" if m else ""


def load_dataset():
    """Current links keyed by (provision_id, framework, control) plus lookups for the report."""
    frameworks = [f for f in read_csv(DATA / "frameworks.csv") if f["tier"] == "organisation"]
    provisions, mappings, errors = mapdata.read_all({f["id"] for f in frameworks})
    if errors:
        raise SystemExit("mappings/*.xlsx have errors, run scripts/validate.py first:\n" + "\n".join(errors[:20]))
    links = {(m["provision_id"], m["framework_id"], m["control_id"] or NONE): m for m in mappings}
    controls = {f["id"]: {c["id"]: c for c in read_csv(DATA / f["controls_file"])} for f in frameworks}
    sources = {s["id"]: s for s in read_csv(DATA / "sources.csv")}
    meta = json.loads((DATA / "meta.json").read_text(encoding="utf-8"))
    return {"links": links, "provisions": {p["id"]: p for p in provisions}, "controls": controls,
            "sources": sources, "frameworks": {f["id"] for f in frameworks}, "version": meta.get("version", "")}


def load_reviews(files, ds, author=None):
    """Returns (rows, errors). Each row gets _file and _line for messages."""
    rows, errors = [], []
    for path in files:
        name = Path(path).name
        with open(path, encoding="utf-8", newline="") as f:
            text = f.read()
        if text.startswith("﻿"):
            errors.append(f"{name}: save the file as UTF-8 without BOM")
            text = text[1:]
        reader = csv.DictReader(text.splitlines())
        missing = [c for c in REQUIRED if c not in (reader.fieldnames or [])]
        if missing:
            errors.append(f"{name}: missing columns {missing}")
            continue
        unknown = [c for c in reader.fieldnames if c not in FIELDS]
        if unknown:
            errors.append(f"{name}: unknown columns {unknown}")
        seen = set()
        for i, r in enumerate(reader, start=2):
            r = {k: (r.get(k) or "").strip() for k in FIELDS}
            where = f"{name}, line {i}"
            r["_file"], r["_line"], r["_where"] = name, i, where
            for c in REQUIRED:
                if not r[c]:
                    errors.append(f"{where}: «{c}» is empty")
            r["verdict"] = r["verdict"].lower()
            r["control"] = r["control"] or NONE
            if r["verdict"] and r["verdict"] not in VERDICTS:
                errors.append(f"{where}: verdict «{r['verdict']}» is not one of {sorted(VERDICTS)}")
            if r["verdict"] == "wrong" and not (r["proposed_control"] or r["comment"]):
                errors.append(f"{where}: a «wrong» verdict needs a proposed control or a comment")
            if r["verdict"] == "unsure" and not r["comment"]:
                errors.append(f"{where}: an «unsure» verdict needs a comment")
            if r["reviewer"] and not LOGIN.match(r["reviewer"]):
                errors.append(f"{where}: reviewer «{r['reviewer']}» is not a GitHub login")
            if author and r["reviewer"].lower() != author.lower():
                errors.append(f"{where}: signed by «{r['reviewer']}», but the pull request author is «{author}»")
            if r["data_version"] and not VERSION.match(r["data_version"]):
                errors.append(f"{where}: data_version «{r['data_version']}» should look like data-2026.11.19")
            if not OUTCOME.match(r["outcome"]):
                errors.append(f"{where}: outcome «{r['outcome']}» should be empty, accepted, rejected or superseded:<decision id>")
            if author and r["outcome"]:
                errors.append(f"{where}: «outcome» is filled in by the maintainer, leave it empty")
            if r["framework"] and r["framework"] not in ds["frameworks"]:
                errors.append(f"{where}: unknown framework «{r['framework']}»")
            fw_controls = ds["controls"].get(r["framework"], {})
            for c in ("control", "proposed_control"):
                if r[c] and r[c] != NONE and fw_controls and r[c] not in fw_controls:
                    errors.append(f"{where}: unknown {r['framework']} control «{r[c]}» in «{c}»")
            if r["provision_id"] and r["provision_id"] not in ds["provisions"] and not r["outcome"]:
                # a new review must point at a current provision; old ones may outlive a remapping
                if author:
                    errors.append(f"{where}: provision «{r['provision_id']}» does not exist")
            key = (r["provision_id"], r["framework"], r["control"], r["reviewer"].lower())
            if key in seen:
                errors.append(f"{where}: the same reviewer judges this link twice in one file")
            seen.add(key)
            rows.append(r)
    return rows, errors


def read_log(directory=REVIEWS):
    """Every row of every review file, unvalidated, for the site (build.py). «check» is what enforces the rules."""
    out = []
    for path in sorted(Path(directory).glob("*.csv")):
        with open(path, encoding="utf-8-sig", newline="") as f:
            for r in csv.DictReader(f):
                row = {k: (r.get(k) or "").strip() for k in FIELDS}
                if not row["provision_id"] or not row["reviewer"]:
                    continue
                row["control"] = row["control"] or NONE
                row["verdict"] = row["verdict"].lower()
                row["file"] = path.name
                out.append(row)
    return out


def classify(verdicts, link):
    """verdicts: the latest open verdict of each reviewer on one link."""
    if link is None:
        return "orphaned"
    current = [v for v in verdicts if not v["_stale"]]
    if not current:
        return "stale"
    n = Counter(v["verdict"] for v in current)
    fixes = {v["proposed_control"] for v in current if v["verdict"] == "wrong" and v["proposed_control"]}
    if (n["correct"] and n["wrong"]) or len(fixes) > 1:
        return "conflict"
    if n["wrong"] >= 2 and not n["correct"] and not n["unsure"] and len(fixes) == 1:
        return "agreed_fix"
    if n["wrong"] or n["unsure"]:
        return "needs_ruling"
    return "ready" if n["correct"] >= 2 else "checked_once"


def build_inbox(rows, ds):
    links = ds["links"]
    latest = {}  # one verdict per reviewer per link: the newest data version, then the newest file
    for r in sorted(rows, key=lambda r: (version_date(r["data_version"]), r["_file"], r["_line"])):
        latest[(r["provision_id"], r["framework"], r["control"], r["reviewer"].lower())] = r
    by_link = defaultdict(list)
    closed = 0
    for (pid, fw, ctl, _), r in latest.items():
        if r["outcome"]:
            closed += 1
            continue
        link = links.get((pid, fw, ctl))
        r["_stale"] = bool(link and link.get("date", "") > version_date(r["data_version"]))
        by_link[(pid, fw, ctl)].append(r)

    items = []
    for key, vs in by_link.items():
        pid, fw, ctl = key
        link = links.get(key)
        prov = ds["provisions"].get(pid, {})
        src = ds["sources"].get(prov.get("source_id", pid.split(":")[0]), {})
        ctitle = ds["controls"].get(fw, {}).get(ctl, {})
        items.append({
            "state": classify(vs, link), "provision_id": pid, "framework": fw, "control": ctl,
            "control_title": ctitle.get("name_en", ""), "act": src.get("short_ref_en") or src.get("id", ""),
            "act_id": src.get("id", ""), "paragraph": prov.get("ref_en") or prov.get("ref_uk", ""),
            "status": (link or {}).get("review_status", ""), "changed": (link or {}).get("date", ""),
            "verdicts": [{k: v[k] for k in ("reviewer", "verdict", "proposed_control", "comment", "data_version", "_file")}
                         | {"stale": v["_stale"]} for v in sorted(vs, key=lambda v: v["reviewer"].lower())],
        })

    # the same re-mapping proposed on several links: one decision may settle them all
    patterns = defaultdict(lambda: {"links": set(), "reviewers": set()})
    for it in items:
        for v in it["verdicts"]:
            if v["verdict"] == "wrong" and v["proposed_control"] and not v["stale"]:
                p = patterns[(it["act_id"], it["framework"], it["control"], v["proposed_control"])]
                p["links"].add(it["provision_id"])
                p["reviewers"].add(v["reviewer"])
    candidates = [{"act_id": a, "framework": fw, "from": c, "to": t, "links": sorted(p["links"]),
                   "reviewers": sorted(p["reviewers"])}
                  for (a, fw, c, t), p in patterns.items() if len(p["links"]) >= 2]
    candidates.sort(key=lambda c: -len(c["links"]))

    # agreement between reviewers, on links with two or more current verdicts
    multi = [it for it in items if sum(not v["stale"] for v in it["verdicts"]) >= 2]
    agree = sum(len({v["verdict"] for v in it["verdicts"] if not v["stale"]}) == 1 for it in multi)
    reviewers = Counter(r["reviewer"] for r in latest.values())
    return {
        "data_version": ds["version"], "items": items, "decision_candidates": candidates,
        "stats": {"review_files": len({r["_file"] for r in rows}), "verdicts": len(latest), "closed": closed,
                  "links_reviewed": len(items), "links_total": len(links),
                  "links_with_2plus": len(multi), "agreement": round(agree / len(multi), 3) if multi else None,
                  "reviewers": len(reviewers), "by_state": dict(Counter(it["state"] for it in items))},
    }


def to_markdown(inbox):
    s = inbox["stats"]
    out = [f"# Review inbox · {inbox['data_version']}", "",
           f"{s['verdicts']} verdicts from {s['reviewers']} reviewers in {s['review_files']} files "
           f"({s['closed']} already processed). {s['links_reviewed']} of {s['links_total']:,} links have open verdicts."]
    if s["agreement"] is not None:
        out.append(f"Agreement where two or more reviewers judged a link: {s['agreement']:.0%} of {s['links_with_2plus']} links.")
    if inbox["decision_candidates"]:
        out += ["", "## Same fix proposed on several links", "",
                "One decision in data/decisions.csv may settle all of them.", ""]
        for c in inbox["decision_candidates"]:
            out.append(f"- {c['act_id']} · {c['framework']}: {c['from']} → {c['to']} on {len(c['links'])} links "
                       f"({', '.join(x.split(':', 1)[1] for x in c['links'])}), proposed by {', '.join(c['reviewers'])}")
    items = inbox["items"]
    for state, title, hint in STATES:
        group = [it for it in items if it["state"] == state]
        if not group:
            continue
        out += ["", f"## {title} ({len(group)})", "", hint]
        if state in ("ready", "checked_once"):  # long and calm: one line per link
            out.append("")
            for it in sorted(group, key=lambda it: (it["act"], it["control"])):
                out.append(f"- {it['act']} {it['paragraph']} → {it['control']} · "
                           f"{', '.join(v['reviewer'] for v in it['verdicts'])}")
            continue
        acts = defaultdict(lambda: defaultdict(list))
        for it in group:
            acts[it["act"]][(it["framework"], it["control"], it["control_title"])].append(it)
        for act in sorted(acts):
            out += ["", f"### {act}"]
            for (fw, ctl, ctitle) in sorted(acts[act]):
                out += ["", f"**{ctl}** {ctitle} · {fw}"]
                for it in acts[act][(fw, ctl, ctitle)]:
                    out.append(f"- {it['paragraph'] or 'provision removed'} (`{it['provision_id']}`), row changed {it['changed'] or '—'}")
                    for v in it["verdicts"]:
                        fix = f" → {v['proposed_control']}" if v["proposed_control"] else ""
                        old = " · older data" if v["stale"] else ""
                        note = f": {v['comment']}" if v["comment"] else ""
                        out.append(f"  - {v['reviewer']}: **{v['verdict']}**{fix}{note} "
                                   f"({v['data_version']}, {v['_file']}{old})")
    return "\n".join(out) + "\n"


def review_files(paths):
    if paths:
        return [Path(p) for p in paths if Path(p).suffix == ".csv"]
    return sorted(p for p in REVIEWS.glob("*.csv"))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("check", help="check review files")
    c.add_argument("--author", help="GitHub login of the pull request author: every row must be signed by it")
    c.add_argument("files", nargs="*", help="review files (default: every reviews/*.csv)")
    i = sub.add_parser("inbox", help="group open verdicts for the maintainer")
    i.add_argument("--out", help="write Markdown here (default: print)")
    i.add_argument("--json", help="also write the inbox as JSON here")
    i.add_argument("--dir", help="read review files from this folder instead of reviews/")
    a = ap.parse_args()

    ds = load_dataset()
    if a.cmd == "check":
        files = review_files(a.files)
        rows, errors = load_reviews(files, ds, author=a.author)
        for e in errors:
            print(f"::error::{e}" if a.author else e)
        print(f"{len(files)} review files, {len(rows)} verdicts, {len(errors)} errors")
        sys.exit(1 if errors else 0)

    files = sorted(Path(a.dir).glob("*.csv")) if a.dir else review_files([])
    rows, errors = load_reviews(files, ds)
    if errors:
        print("Some review rows have problems (run «reviews.py check»):", *errors[:10], sep="\n  ", file=sys.stderr)
    inbox = build_inbox(rows, ds)
    md = to_markdown(inbox)
    if a.out:
        Path(a.out).write_text(md, encoding="utf-8")
    else:
        print(md)
    if a.json:
        Path(a.json).write_text(json.dumps(inbox, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
