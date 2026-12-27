#!/usr/bin/env python3
"""Reviews of mappings, attributed to the pull request author: check the review files and build the maintainer's inbox.

Reviews live in reviews/*.csv, one file per review (one pull request). Each row is one
reviewer's verdict on one link: a provision of an act mapped to a control of a framework.
Files are only ever added; the maintainer fills «outcome» when a round is processed.

    python3 engine/scripts/reviews.py check                       # every file in reviews/
    python3 engine/scripts/reviews.py check --author LOGIN FILE…  # CI: rows must name the PR author
    python3 engine/scripts/reviews.py inbox [--by act|control] [--out inbox.md] [--json inbox.json]
    python3 engine/scripts/reviews.py apply outcomes.csv          # a round: write the maintainer's outcomes into reviews/*.csv
    python3 engine/scripts/reviews.py ops [--out ops.jsonl]       # turn accepted verdicts into edit ops for <country>/tools/review/apply_ops.py
    python3 engine/scripts/reviews.py sample                      # draw data/review_sample.csv, the random sample the site offers

Columns (<country>/reviews/README.md explains them):
    provision_id, framework, control, verdict, proposed_control, comment, reviewer, credit, data_version, outcome, note

«credit» is the name the reviewer agreed to have published on the site; empty means do not list them.
"""
import argparse
import csv
import json
import random
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mapdata  # noqa: E402
import scenarios  # noqa: E402

from paths import CORPUS, DATA, REVIEWS, ROOT

FIELDS = ["provision_id", "framework", "control", "verdict", "proposed_control", "comment",
          "reviewer", "credit", "data_version", "outcome", "note"]
REQUIRED = ["provision_id", "framework", "control", "verdict", "reviewer", "data_version"]
VERDICTS = {"correct", "wrong", "unsure", "missing"}  # missing: the provision lacks a control or a condition
# outcome is set by the maintainer: accepted, rejected or superseded:<decision id>
OUTCOME = re.compile(r"^(|accepted|rejected|superseded:[A-Z][A-Za-z0-9-]*)$")  # decision ids as in data/decisions.csv
VERSION = re.compile(r"^data-(\d{4})\.(\d{2})\.(\d{2})$")
LOGIN = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$")  # GitHub login rules
NONE = "—"  # a link that says «no matching control»
SCENARIO, SCENARIO_SRC = "scenario", "risk-scenarios"  # risk scenarios (work in progress) in the same log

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
        raise SystemExit("mappings/*.xlsx have errors, run engine/scripts/validate.py first:\n" + "\n".join(errors[:20]))
    links = {(m["provision_id"], m["framework_id"], m["control_id"] or NONE): m for m in mappings}
    controls = {f["id"]: {c["id"]: c for c in read_csv(DATA / f["controls_file"])} for f in frameworks}
    sources = {s["id"]: s for s in read_csv(DATA / "sources.csv")}
    meta = json.loads((DATA / "meta.json").read_text(encoding="utf-8"))
    ds = {"links": links, "provisions": {p["id"]: p for p in provisions}, "controls": controls,
          "sources": sources, "frameworks": {f["id"] for f in frameworks}, "version": meta.get("version", "")}
    add_scenarios(ds)
    return ds


def add_scenarios(ds):
    """Risk scenarios (work in progress) are reviewed in the same log: provision_id scenario:S1, framework
    scenario, control statement or a control objective (CO1, ...). A proposed rewording goes in the comment."""
    d = scenarios.load()
    ds["frameworks"].add(SCENARIO)
    ds["sources"][SCENARIO_SRC] = {"id": SCENARIO_SRC, "short_ref_en": "Risk scenarios", "short_ref_uk": "Сценарії ризиків"}
    ctl = ds["controls"].setdefault(SCENARIO, {"statement": {"name_en": "Scenario statement", "name_uk": "Формулювання сценарію"}})
    for sc in d.get("scenarios") or []:
        pid = f"{SCENARIO}:{sc['id']}"
        ds["provisions"][pid] = {"id": pid, "source_id": SCENARIO_SRC, "ref_en": f"{sc['id']} {sc['title_en']}",
                                 "ref_uk": f"{sc['id']} {sc['title_uk']}"}
        changed = str(sc.get("changed", ""))
        ds["links"][(pid, SCENARIO, "statement")] = {"date": changed, "review_status": "ai_draft"}
        for o in sc.get("objectives") or []:
            ctl.setdefault(o["id"], {"name_en": "Control objective", "name_uk": "Ціль контролю"})
            ds["links"][(pid, SCENARIO, o["id"])] = {"date": changed, "review_status": "ai_draft"}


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
            for c in FIELDS:  # the file is published as data/reviews.csv, which people open in spreadsheets
                if mapdata.spreadsheet_formula(r[c]):
                    errors.append(f"{where}: «{c}» starts with «{r[c][0]}», which a spreadsheet runs as a formula: "
                                  "start it with ' (as the site's export does) or reword it")
            if r["verdict"] == "wrong" and not (r["proposed_control"] or r["comment"]):
                errors.append(f"{where}: a «wrong» verdict needs a proposed control or a comment")
            if r["verdict"] == "unsure" and not r["comment"]:
                errors.append(f"{where}: an «unsure» verdict needs a comment")
            if r["verdict"] == "missing" and not r["comment"]:
                errors.append(f"{where}: a «missing» verdict needs a comment: what is missing, citing the act's paragraph")
            if r["reviewer"] and not LOGIN.match(r["reviewer"]):
                errors.append(f"{where}: reviewer «{r['reviewer']}» is not a GitHub login")
            if author and r["reviewer"].lower() != author.lower():
                errors.append(f"{where}: attributed to «{r['reviewer']}», but the pull request author is «{author}»")
            if r["data_version"] and not VERSION.match(r["data_version"]):
                errors.append(f"{where}: data_version «{r['data_version']}» should look like data-2026.11.19")
            if not OUTCOME.match(r["outcome"]):
                errors.append(f"{where}: outcome «{r['outcome']}» should be empty, accepted, rejected or superseded:<decision id>")
            if author and r["outcome"]:
                errors.append(f"{where}: «outcome» is filled in by the maintainer, leave it empty")
            if r["framework"] and r["framework"] not in ds["frameworks"]:
                errors.append(f"{where}: unknown framework «{r['framework']}»")
            if r["framework"] == SCENARIO:
                if r["proposed_control"]:
                    errors.append(f"{where}: for a risk scenario put the proposed wording in «comment», leave «proposed_control» empty")
                if author and r["provision_id"] and (r["provision_id"], SCENARIO, r["control"]) not in ds["links"]:
                    errors.append(f"{where}: risk scenario part «{r['provision_id']} {r['control']}» does not exist")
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
    if any(v["verdict"] == "missing" for v in verdicts):
        return "needs_ruling"  # a proposal to add a control or a condition: the link it names may not exist yet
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


def to_markdown(inbox, by="act"):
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
        # by act: act, then control; by control: control (across acts), then act
        outer = defaultdict(lambda: defaultdict(list))
        for it in group:
            ctl = (it["framework"], it["control"], it["control_title"])
            if by == "control":
                outer[ctl][it["act"]].append(it)
            else:
                outer[it["act"]][ctl].append(it)
        for key in sorted(outer):
            out += ["", f"### {key[1]} {key[2]} · {key[0]}" if by == "control" else f"### {key}"]
            for inner in sorted(outer[key]):
                out += ["", f"**{inner}**" if by == "control" else f"**{inner[1]}** {inner[2]} · {inner[0]}"]
                for it in outer[key][inner]:
                    out.append(f"- {it['paragraph'] or 'provision removed'} (`{it['provision_id']}`), row changed {it['changed'] or '—'}")
                    for v in it["verdicts"]:
                        fix = f" → {v['proposed_control']}" if v["proposed_control"] else ""
                        old = " · older data" if v["stale"] else ""
                        note = f": {v['comment']}" if v["comment"] else ""
                        out.append(f"  - {v['reviewer']}: **{v['verdict']}**{fix}{note} "
                                   f"({v['data_version']}, {v['_file']}{old})")
    return "\n".join(out) + "\n"


OUTCOME_FIELDS = ["file", "provision_id", "framework", "control", "reviewer", "outcome", "note"]


def apply_outcomes(path, ds, directory=REVIEWS, dry_run=False):
    """Write the outcomes of a round (outcomes.csv from the site's inbox) into the review files.
    Returns (changed rows, errors, workbook changes still to make by hand). Writes nothing if any row has a problem."""
    decisions = {r["id"] for r in read_csv(DATA / "decisions.csv")}
    todo, errors = defaultdict(dict), []
    for i, r in enumerate(read_csv(path), start=2):
        r = {k: (r.get(k) or "").strip() for k in OUTCOME_FIELDS}
        where = f"{Path(path).name}, line {i}"
        if not OUTCOME.match(r["outcome"]) or not r["outcome"]:
            errors.append(f"{where}: outcome «{r['outcome']}» should be accepted, rejected or superseded:<decision id>")
            continue
        if r["outcome"].startswith("superseded:") and r["outcome"].split(":", 1)[1] not in decisions:
            errors.append(f"{where}: decision «{r['outcome'].split(':', 1)[1]}» is not in data/decisions.csv yet; add it first")
            continue
        key = (r["provision_id"], r["framework"], r["control"] or NONE, r["reviewer"].lower())
        todo[r["file"]][key] = r
    changed, workbook, writes = 0, [], []
    for name, rows in todo.items():
        f = Path(directory) / name
        if not f.exists() or f.parent.resolve() != Path(directory).resolve():
            errors.append(f"{name}: no such review file in {Path(directory).name}/")
            continue
        with open(f, encoding="utf-8", newline="") as fh:
            reader = csv.DictReader(fh)
            fields = list(reader.fieldnames or [])
            data = list(reader)
        for c in ("outcome", "note"):
            if c not in fields:
                fields.append(c)
        found = set()
        for r in data:
            key = ((r.get("provision_id") or "").strip(), (r.get("framework") or "").strip(),
                   (r.get("control") or "").strip() or NONE, (r.get("reviewer") or "").strip().lower())
            o = rows.get(key)
            if not o:
                continue
            found.add(key)
            if r.get("outcome") != o["outcome"] or (o["note"] and r.get("note") != o["note"]):
                r["outcome"] = o["outcome"]
                if o["note"]:
                    r["note"] = o["note"]
                changed += 1
            if o["outcome"] == "accepted" and (r.get("verdict") or "").lower() == "wrong" and r.get("proposed_control"):
                link = ds["links"].get(key[:3])
                wb = link.get("_where", "") if link else ""  # «nbu.xlsx / iso27001-2022, row 41»
                line = f"{key[0]} · {key[1]}: {key[2]} → {r['proposed_control']}" + (f" ({wb})" if wb else "")
                if line not in workbook:
                    workbook.append(line)
        for key in set(rows) - found:
            errors.append(f"{name}: no verdict of «{key[3]}» on {key[0]} → {key[2]}")
        writes.append((f, fields, data))
    if not dry_run and not errors:  # all or nothing: a round is never half applied
        for f, fields, data in writes:
            with open(f, "w", encoding="utf-8", newline="") as fh:
                w = csv.DictWriter(fh, fieldnames=fields, lineterminator="\n")
                w.writeheader()
                w.writerows(data)
    return changed, errors, workbook


def human_ops(rows, ds):
    """Edit operations (<country>/tools/review/apply_ops.py) for what the maintainer accepted, over the whole log, so that a
    person's review reaches the workbooks the same way an AI chair's rulings do. Returns (ops, by hand).

    - A link with an accepted «correct» and no accepted «wrong» or «missing»: review_status reviewed, reviewed_by the
      reviewers' logins. Skipped if it is already so.
    - An accepted «wrong» with one proposed control: the proposed link is added (the old link's relationship and
      parameter kept, review_status reviewed, mapped_by the reviewer) and the old one deleted.
    - Anything else accepted (a «wrong» without a proposal, «missing», two proposals): listed for a person to decide.
    Only the latest verdict of each reviewer on a link counts, and only if the link has not changed since."""
    latest = {}
    for r in sorted(rows, key=lambda r: (version_date(r["data_version"]), r["_file"], r["_line"])):
        latest[(r["provision_id"], r["framework"], r["control"], r["reviewer"].lower())] = r
    by_link = defaultdict(list)
    for (pid, fw, ctl, _), r in latest.items():
        if r["outcome"] == "accepted" and fw != SCENARIO:
            by_link[(pid, fw, ctl)].append(r)
    ops, manual = [], []
    for (pid, fw, ctl), vs in sorted(by_link.items()):
        link = ds["links"].get((pid, fw, ctl))
        where = f"{pid} · {fw}: {ctl}"
        if link is None:
            manual.append(f"{where}: the link no longer exists")
            continue
        fresh = [v for v in vs if link.get("date", "") <= version_date(v["data_version"])]
        if len(fresh) < len(vs):
            manual.append(f"{where}: changed after {len(vs) - len(fresh)} accepted verdict(s); re-check them")
        if not fresh:
            continue
        kinds = Counter(v["verdict"] for v in fresh)
        files = ", ".join(sorted({v["_file"] for v in fresh}))
        logins = sorted({v["reviewer"] for v in fresh})
        if kinds["missing"] or kinds["unsure"]:
            manual.append(f"{where}: accepted «missing» or «unsure» ({files}); decide what to add")
            continue
        if kinds["correct"] and not kinds["wrong"]:
            by = ";".join(sorted({v["reviewer"] for v in fresh if v["verdict"] == "correct"}))
            if link.get("review_status") == "reviewed" and link.get("reviewed_by") == by:
                continue
            ops.append({"op": "set_link", "id": f"HR-{pid}-{fw}-{ctl}", "why": f"accepted «correct» in {files}",
                        "pid": pid, "fw": fw, "control": "" if ctl == NONE else ctl,
                        "set": {"review_status": "reviewed", "reviewed_by": by}})
            continue
        fixes = {v["proposed_control"] for v in fresh if v["verdict"] == "wrong" and v["proposed_control"]}
        if kinds["correct"] or len(fixes) != 1:
            manual.append(f"{where}: accepted verdicts disagree or propose no single control ({files}); decide by hand")
            continue
        new = fixes.pop()
        if new not in ds["controls"].get(fw, {}) and new != NONE:
            manual.append(f"{where}: proposed control «{new}» is not in {fw}")
            continue
        if (pid, fw, new) not in ds["links"]:
            row = {"control_id": "" if new == NONE else new, "relationship": "no_relationship" if new == NONE else link.get("relationship", "intersects_with"),
                   "rationale": link.get("rationale", "semantic"), "parameter_uk": link.get("parameter_uk", ""),
                   "decisions": link.get("decisions", ""), "review_status": "reviewed",
                   "mapped_by": ";".join(logins), "reviewed_by": ";".join(logins),
                   "notes_uk": f"Запропонував рецензент ({files}) замість {ctl}."}
            ops.append({"op": "add_link", "id": f"HR-{pid}-{fw}-{new}", "why": f"accepted «wrong» → {new} in {files}",
                        "pid": pid, "fw": fw, "row": row})
        ops.append({"op": "del_link", "id": f"HR-{pid}-{fw}-{ctl}-del", "why": f"accepted «wrong» → {new} in {files}",
                    "pid": pid, "fw": fw, "control": "" if ctl == NONE else ctl})
    return ops, manual


SAMPLE = DATA / "review_sample.csv"
SAMPLE_FIELDS = ["n", "provision_id", "framework", "control"]
SAMPLE_SIZE, SAMPLE_SEED = 300, 20261224


def draw_sample(ds):
    """A simple random sample of the links in acts in force whose text is in corpus/, so a reviewer can check them.
    Drawn once and then frozen: a link corrected after its review must stay in the sample, or the errors found would
    drop out of the count. The order is random too, so the first 50 rows are a sample by themselves."""
    texts = {r["source_id"] for r in read_csv(CORPUS / "index.csv") if r["text"] == "published" and r["file"]}
    pool = sorted(k for k in ds["links"] if k[1] != SCENARIO
                  and (s := ds["provisions"][k[0]]["source_id"]) in texts and ds["sources"][s]["status"] == "in_force")
    return len(pool), random.Random(SAMPLE_SEED).sample(pool, SAMPLE_SIZE)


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
    i.add_argument("--by", choices=["act", "control"], default="act", help="group by act, then control (default), or by control across acts")
    ap_ = sub.add_parser("apply", help="write a round's outcomes (outcomes.csv from the site's inbox) into reviews/*.csv")
    ap_.add_argument("outcomes", help="outcomes.csv")
    ap_.add_argument("--dir", help="review files are in this folder instead of reviews/")
    ap_.add_argument("--dry-run", action="store_true", help="report what would change, write nothing")
    o = sub.add_parser("ops", help="edit ops (<country>/tools/review/apply_ops.py) for every accepted verdict not yet in the workbooks")
    o.add_argument("--out", help="write the ops here as JSON Lines (default: print)")
    o.add_argument("--dir", help="read review files from this folder instead of reviews/")
    sub.add_parser("sample", help="draw data/review_sample.csv (only if it does not exist)")
    a = ap.parse_args()

    ds = load_dataset()
    if a.cmd == "sample":
        if SAMPLE.exists():
            sys.exit(f"{SAMPLE.relative_to(ROOT)} exists. It is frozen: delete it only to start a new measurement.")
        size, rows = draw_sample(ds)
        with open(SAMPLE, "w", encoding="utf-8", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(SAMPLE_FIELDS)
            w.writerows((n, *k) for n, k in enumerate(rows, start=1))
        print(f"{SAMPLE.relative_to(ROOT)}: {len(rows)} of {size} links")
        return
    if a.cmd == "check":
        files = review_files(a.files)
        rows, errors = load_reviews(files, ds, author=a.author)
        # a page open since before the folders moved, or an old branch, still adds its file at the old address
        errors += [f"reviews/{p.name}: move it to {REVIEWS.relative_to(ROOT)}/, nothing reads this folder" for p in sorted((ROOT / "reviews").glob("*.csv"))]
        for e in errors:
            print(f"::error::{e}" if a.author else e)
        print(f"{len(files)} review files, {len(rows)} verdicts, {len(errors)} errors")
        sys.exit(1 if errors else 0)

    if a.cmd == "apply":
        changed, errors, workbook = apply_outcomes(a.outcomes, ds, Path(a.dir) if a.dir else REVIEWS, a.dry_run)
        for e in errors:
            print(e)
        if errors and not a.dry_run:
            print(f"{len(errors)} problems: nothing written. Fix outcomes.csv (or data/decisions.csv) and run again.")
        else:
            print(f"{changed} verdicts {'would get' if a.dry_run else 'got'} an outcome")
        if workbook:
            print("\nAccepted fixes to make in the workbooks (mappings/*.xlsx):", *workbook, sep="\n  ")
        sys.exit(1 if errors else 0)

    files = sorted(Path(a.dir).glob("*.csv")) if a.dir else review_files([])
    rows, errors = load_reviews(files, ds)
    if a.cmd == "ops":
        ops, manual = human_ops(rows, ds)
        text = "".join(json.dumps(op, ensure_ascii=False) + "\n" for op in ops)
        if a.out:
            Path(a.out).write_text(text, encoding="utf-8")
        else:
            print(text, end="")
        print(f"{len(ops)} ops from accepted verdicts" + (f"; {len(manual)} to decide by hand:" if manual else ""), file=sys.stderr)
        for m in manual:
            print("  " + m, file=sys.stderr)
        sys.exit(0)
    if errors:
        print("Some review rows have problems (run «reviews.py check»):", *errors[:10], sep="\n  ", file=sys.stderr)
    inbox = build_inbox(rows, ds)
    md = to_markdown(inbox, a.by)
    if a.out:
        Path(a.out).write_text(md, encoding="utf-8")
    else:
        print(md)
    if a.json:
        Path(a.json).write_text(json.dumps(inbox, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
