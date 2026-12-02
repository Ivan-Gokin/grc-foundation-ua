"""What changed in the register and the mappings, as dated events, and the laws feeds built from them.

Events:
  added     an act appears in data/sources.csv              (git history of data/sources.csv)
  edition   the edition date in checked_edition («ред. DD.MM.YYYY») moves forward  (git history)
  repealed  an act's status becomes "repealed"               (git history)
  mapped    provisions of an act are mapped on a date        (the date of each mapping row)
  reviewed  a signed review of an act's mappings is merged   (reviews/*.csv, the date in the file name)

The git events need the full history (CI checks out with fetch-depth: 0). In a shallow clone they are skipped with a
warning and the feeds carry only mapped and reviewed events. The first commit that adds more than BASELINE acts at once
is the initial import, not news: its acts get no "added" event.

Outputs (under <out>, normally _site/):
  data/updates.json                    every event, newest first, for the site's Subscribe page
  feeds/laws/<lang>/all.xml            Atom: every event
  feeds/laws/<lang>/<sector>.xml       Atom: events of acts that apply to that sector (data/applicability.csv; a
                                       sector also gets the acts of its broader and narrower sectors and of "general")

usage: python3 scripts/updates.py [outdir=_site]
"""
import csv
import datetime as dt
import io
import json
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import reviews  # noqa: E402

BASELINE = 30  # a commit adding more acts than this is an import, not news
MAX_ENTRIES = 100  # per feed
PACKAGER = "grc-foundation-ua"
LANGS = ("uk", "en")
KIND = {
    "added": ("New act in the register", "Новий акт у реєстрі"),
    "edition": ("New wording checked", "Звірено нову редакцію"),
    "repealed": ("Act repealed", "Акт втратив чинність"),
    "mapped": ("Provisions mapped", "Нові зіставлення"),
    "reviewed": ("Mappings reviewed", "Зіставлення перевірено"),
}


def git(*args):
    return subprocess.run(["git", "-C", str(ROOT), *args], capture_output=True, text=True, check=True).stdout


def read_csv_text(text):
    return list(csv.DictReader(io.StringIO(text.lstrip("﻿"))))


EDITION = re.compile(r"ред\.\s*(\d{2})\.(\d{2})\.(\d{4})")


def edition_date(text):
    m = EDITION.search(text or "")
    if not m:
        return None
    try:
        return dt.date(int(m.group(3)), int(m.group(2)), int(m.group(1)))
    except ValueError:
        return None


def git_events(warn):
    """added / edition / repealed events from the history of data/sources.csv."""
    try:
        if git("rev-parse", "--is-shallow-repository").strip() == "true":
            warn("updates: shallow clone, so no added/edition/repealed events (CI needs fetch-depth: 0)")
            return []
        log = git("log", "--reverse", "--format=%H %cs", "--", "data/sources.csv").split("\n")
    except (subprocess.CalledProcessError, FileNotFoundError):
        warn("updates: no git history, so no added/edition/repealed events")
        return []
    events, prev, baseline_done = [], None, False
    for line in filter(None, log):
        sha, date = line.split()
        try:
            rows = {r["id"]: r for r in read_csv_text(git("show", f"{sha}:data/sources.csv")) if r.get("id")}
        except subprocess.CalledProcessError:
            continue
        if prev is None:
            prev, baseline_done = rows, len(rows) > BASELINE
            continue
        new = [i for i in rows if i not in prev]
        if not baseline_done and len(new) > BASELINE:
            baseline_done = True
        else:
            events += [{"kind": "added", "date": date, "source_id": i} for i in new]
        for i, r in rows.items():
            old = prev.get(i)
            if not old:
                continue
            if r.get("status") == "repealed" and old.get("status") != "repealed":
                events.append({"kind": "repealed", "date": date, "source_id": i})
            # a new wording only when the edition date moves forward; a reworded note («змін немає», «звірено з друком») is not news
            ed, oed = edition_date(r.get("checked_edition")), edition_date(old.get("checked_edition"))
            if ed and oed and ed > oed:
                events.append({"kind": "edition", "date": date, "source_id": i, "note": f"ред. {ed:%d.%m.%Y}"})
        prev = rows
    return events


def data_events(ds):
    """mapped events from the mapping dates, reviewed events from the signed review files."""
    events = []
    by_day = defaultdict(set)
    for (pid, fw, ctl), link in ds["links"].items():
        p = ds["provisions"].get(pid)
        if not p or fw == reviews.SCENARIO or not link.get("date"):
            continue
        by_day[(p["source_id"], str(link["date"])[:10])].add(pid)
    for (sid, date), pids in by_day.items():
        events.append({"kind": "mapped", "date": date, "source_id": sid, "count": len(pids)})
    for path in reviews.review_files([]):
        date = path.name[:10]
        per_act = defaultdict(int)
        login = ""
        for r in reviews.read_csv(path):
            if r.get("framework") == reviews.SCENARIO:
                continue
            p = ds["provisions"].get(r.get("provision_id"))
            if p:
                per_act[p["source_id"]] += 1
                login = r.get("reviewer") or login
        for sid, n in per_act.items():
            events.append({"kind": "reviewed", "date": date, "source_id": sid, "count": n, "reviewer": login})
    return events


def sector_tree():
    rows = list(csv.DictReader(open(ROOT / "data" / "sectors.csv", encoding="utf-8")))
    parents = {r["id"]: [x for x in (r.get("parent") or "").replace(",", ";").split(";") if x] for r in rows}
    children = defaultdict(list)
    for k, ps in parents.items():
        for p in ps:
            children[p].append(k)

    def walk(start, nxt):
        out, todo = set(), [start]
        while todo:
            x = todo.pop()
            for y in nxt(x):
                if y not in out:
                    out.add(y)
                    todo.append(y)
        return out
    return {r["id"]: {r["id"], "general"} | walk(r["id"], lambda x: parents.get(x, [])) | walk(r["id"], lambda x: children.get(x, []))
            for r in rows}, rows


def applies(ds_sources):
    acts = defaultdict(set)
    for r in csv.DictReader(open(ROOT / "data" / "applicability.csv", encoding="utf-8")):
        if r["source_id"] in ds_sources:
            acts[r["source_id"]].add(r["sector_id"])
    return acts


def events_all(warn=print):
    ds = reviews.load_dataset()
    events = git_events(warn) + data_events(ds)
    events = [e for e in events if e["source_id"] in ds["sources"]]
    events.sort(key=lambda e: (e["date"], e["kind"], e["source_id"]), reverse=True)
    return events, ds


def title(e, src, lang):
    ref = src.get(f"short_ref_{lang}") or src.get("short_ref_uk") or e["source_id"]
    k = KIND[e["kind"]][0 if lang == "en" else 1]
    if e["kind"] == "mapped":
        return f"{k}: {ref}" + (f", {e['count']} provisions" if lang == "en" else f", положень: {e['count']}")
    if e["kind"] == "reviewed":
        return f"{k}: {ref}" + (f" ({e['reviewer']})" if e.get("reviewer") else "")
    return f"{k}: {ref}"


def atom(site, lang, feed_title, path, items, sources):
    base = site.rstrip("/")
    updated = f"{items[0]['date']}T00:00:00Z" if items else "2026-12-01T00:00:00Z"
    x = ['<?xml version="1.0" encoding="utf-8"?>', f'<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="{lang}">',
         f"<title>{escape(feed_title)}</title>", f'<link rel="self" href="{escape(base + "/" + path)}"/>',
         f'<link rel="alternate" href="{escape(base + "/#/subscribe")}"/>', f"<id>urn:{PACKAGER}:feed:{path}</id>",
         f"<updated>{updated}</updated>",
         f"<author><name>{'ISMS Compliance Kreslenyk' if lang == 'en' else 'Кресленик відповідності СУІБ'}</name></author>"]
    for e in items[:MAX_ENTRIES]:
        src = sources[e["source_id"]]
        body = src.get(f"title_{lang}") or src.get("title_uk") or ""
        if e.get("note"):
            body += f" ({e['note']})"
        x += ["<entry>", f"<title>{escape(title(e, src, lang))}</title>",
              f'<link rel="alternate" href="{escape(base + "/#/sources?act=" + e["source_id"])}"/>',
              f"<id>urn:{PACKAGER}:update:{e['kind']}:{e['source_id']}:{e['date']}</id>",
              f"<updated>{e['date']}T00:00:00Z</updated>", f"<summary>{escape(body)}</summary>",
              f'<category term="{e["kind"]}"/>', "</entry>"]
    x.append("</feed>")
    return "\n".join(x) + "\n"


def export(out, site, warn=print):
    out = Path(out)
    events, ds = events_all(warn)
    (out / "data").mkdir(parents=True, exist_ok=True)
    (out / "data" / "updates.json").write_text(json.dumps(events, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    tree, sector_rows = sector_tree()
    acts = applies(ds["sources"])
    files = ["data/updates.json"]
    for lang in LANGS:
        base = Path("feeds") / "laws" / lang
        (out / base).mkdir(parents=True, exist_ok=True)
        head = "Laws and regulations" if lang == "en" else "Закони й нормативні акти"
        feeds = [("all", head, events)]
        for r in sector_rows:
            want = tree[r["id"]]
            label = r.get(f"label_{lang}") or r["label_uk"]
            feeds.append((r["id"], f"{head}: {label}", [e for e in events if acts.get(e["source_id"], set()) & want]))
        for name, feed_title, items in feeds:
            path = (base / f"{name}.xml").as_posix()
            (out / path).write_text(atom(site, lang, feed_title, path, items, ds["sources"]), encoding="utf-8")
            files.append(path)
    return files, events


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "_site"
    site = json.loads((ROOT / "data" / "meta.json").read_text(encoding="utf-8"))["site_url"]
    files, events = export(out, site)
    kinds = defaultdict(int)
    for e in events:
        kinds[e["kind"]] += 1
    print(f"{len(events)} events ({dict(kinds)}), {len(files)} files under {out}")


if __name__ == "__main__":
    main()
