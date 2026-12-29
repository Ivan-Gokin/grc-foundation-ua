"""What changed in the register and the mappings, as dated events, and the laws feeds built from them.

Events:
  added     an act appears in data/sources.csv              (git history of data/sources.csv)
  edition   the edition date in checked_edition («ред. DD.MM.YYYY») moves forward  (git history)
  repealed  an act's status becomes "repealed"               (git history)
  mapped    provisions of an act are mapped on a date        (the date of each mapping row)
  reviewed  a review of an act's mappings is merged          (reviews/*.csv, the date in the file name)

The git events need the full history (CI checks out with fetch-depth: 0). In a shallow clone they are skipped with a
warning and the feeds carry only mapped and reviewed events. The first commit that adds more than BASELINE acts at once
is the initial import, not news: its acts get no "added" event.

Every event also gets the date it was first published (engine/scripts/digest.py): the site and the feeds group updates by
that day, one digest per day.

Outputs (under <out>, normally _site/):
  data/updates.json                    every event (and the scenario events of engine/scripts/scenarios.py), newest first,
                                       with its publication date, for the site's «Оновлення» page
  feeds/laws/<lang>/all.xml            Atom: one entry per completed day with every event of that day
  feeds/laws/<lang>/<sector>.xml       the same for the acts that apply to that sector (data/applicability.csv; a
                                       sector also gets the acts of its broader and narrower sectors and of "general")
Entries link each act to its page without JavaScript (laws/<source_id>/). The feed of a single act, with the provisions
and mappings that changed, is engine/scripts/act_feeds.py.

usage: python3 engine/scripts/updates.py [outdir=_site]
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

from paths import DATA, NAME, ROOT, SITE, kept
import digest  # noqa: E402
import reviews  # noqa: E402

BASELINE = 30  # a commit adding more acts than this is an import, not news
PACKAGER = NAME
LANGS = ("uk", "en")
# how a day's digest counts each kind (its title); the counted thing is the act
COUNT = {
    "added": ("new acts", "нові акти"),
    "edition": ("new wordings", "нові редакції"),
    "repealed": ("repealed", "втратили чинність"),
    "mapped": ("acts mapped", "зіставлено актів"),
    "reviewed": ("acts reviewed", "перевірено актів"),
}
KIND = {
    "added": ("New act in the register", "Новий акт у реєстрі"),
    "edition": ("New wording checked", "Звірено нову редакцію"),
    "repealed": ("Act repealed", "Акт втратив чинність"),
    "mapped": ("Provisions mapped", "Нові зіставлення"),
    "reviewed": ("Mappings reviewed", "Зіставлення перевірено"),
}


def git(*args):
    return subprocess.run(["git", "-C", str(ROOT), *args], capture_output=True, text=True, check=True).stdout


def show(sha, rel):
    """The texts of a table as it was in a commit, wherever its rows were kept then: one file, or one per folder."""
    texts = []
    for path in kept(rel):
        r = subprocess.run(["git", "-C", str(ROOT), "show", f"{sha}:{path}"], capture_output=True, text=True)
        if r.returncode == 0:
            texts.append(r.stdout)
    if not texts:
        raise subprocess.CalledProcessError(r.returncode, r.args)
    return texts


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
        log = git("log", "--reverse", "--format=%H %cs", "--", *kept("data/sources.csv")).split("\n")
    except (subprocess.CalledProcessError, FileNotFoundError):
        warn("updates: no git history, so no added/edition/repealed events")
        return []
    events, prev, baseline_done = [], None, False
    for line in filter(None, log):
        sha, date = line.split()
        try:
            rows = {r["id"]: r for text in show(sha, "data/sources.csv") for r in read_csv_text(text) if r.get("id")}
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
    """mapped events from the mapping dates, reviewed events from the review files."""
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
    rows = list(csv.DictReader(open(DATA / "sectors.csv", encoding="utf-8")))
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
    for r in csv.DictReader(open(DATA / "applicability.csv", encoding="utf-8")):
        if r["source_id"] in ds_sources:
            acts[r["source_id"]].add(r["sector_id"])
    return acts


def events_all(warn=print):
    ds = reviews.load_dataset()
    events = git_events(warn) + data_events(ds)
    events = [e for e in events if e["source_id"] in ds["sources"]]
    events.sort(key=lambda e: (e["date"], e["kind"], e["source_id"]), reverse=True)
    return events, ds


def event_key(e):
    """What identifies an event across builds (engine/scripts/digest.py keeps its publication date under this key)."""
    return "|".join(["laws", e["kind"], e["source_id"], e["date"], str(e.get("count", "")), e.get("note", "")])


def day_title(day, items, lang):
    per = defaultdict(set)
    for e in items:
        per[e["kind"]].add(e["source_id"])
    parts = [f"{COUNT[k][0 if lang == 'en' else 1]}: {len(per[k])}" for k in COUNT if per.get(k)]
    head = "Laws and regulations" if lang == "en" else "Закони й нормативні акти"
    text = ", ".join(parts)
    return f"{head}, {digest.day_label(day, lang)}. {text[:1].upper()}{text[1:]}"


def day_html(day, items, lang, site, sources):
    base = site.rstrip("/")
    rows = []
    for k in COUNT:
        es = [e for e in items if e["kind"] == k]
        if not es:
            continue
        rows.append(f"<p><strong>{escape(KIND[k][0 if lang == 'en' else 1])}</strong></p><ul>")
        for e in es:
            src = sources[e["source_id"]]
            ref = src.get(f"short_ref_{lang}") or src.get("short_ref_uk") or e["source_id"]
            full = src.get(f"title_{lang}") or src.get("title_uk") or ""
            extra = (f", {e['count']} provisions" if lang == "en" else f", положень: {e['count']}") if k == "mapped" else (
                f" ({e['note']})" if e.get("note") else f" ({e['reviewer']})" if k == "reviewed" and e.get("reviewer") else "")
            # the act's page without JavaScript (engine/scripts/static_pages.py): a real address feed readers can open and index
            page = f'{base}/{"en/" if lang == "en" else ""}laws/{e["source_id"]}/'
            rows.append(f'<li><a href="{escape(page)}">{escape(ref)}</a>{escape(extra)}'
                        + (f". {escape(full)}" if full and full != ref else "") + "</li>")
        rows.append("</ul>")
    return "".join(rows)


def export(out, site, warn=print, pub=None, extra_events=()):
    """Write updates.json and the laws feeds. pub: digest.Published (publication dates); extra_events: the scenario
    events of engine/scripts/scenarios.py, already stamped, to list on the site beside these."""
    out = Path(out)
    events, ds = events_all(warn)
    pub = pub or digest.Published(site, warn, fetch=False)
    for e in events:
        e["published"] = pub.stamp(event_key(e), e["date"])
    events.sort(key=lambda e: (e["published"], e["date"], e["kind"], e["source_id"]), reverse=True)
    listed = sorted([*events, *extra_events], key=lambda e: (e["published"], e["date"]), reverse=True)
    (out / "data").mkdir(parents=True, exist_ok=True)
    (out / "data" / "updates.json").write_text(json.dumps(listed, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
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
            xml = digest.atom(site=site, lang=lang, title=feed_title, feed_path=path, alternate=site.rstrip("/") + "/subscribe",
                              packager=PACKAGER, stream="laws", days=digest.completed_days(items, pub.today),
                              entry_title=lambda d, its, lang=lang: day_title(d, its, lang),
                              entry_html=lambda d, its, lang=lang: day_html(d, its, lang, site, ds["sources"]))
            (out / path).write_text(xml, encoding="utf-8")
            files.append(path)
    return files, events


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else SITE
    site = json.loads((DATA / "meta.json").read_text(encoding="utf-8"))["site_url"]
    files, events = export(out, site)
    kinds = defaultdict(int)
    for e in events:
        kinds[e["kind"]] += 1
    print(f"{len(events)} events ({dict(kinds)}), {len(files)} files under {out}")


if __name__ == "__main__":
    main()
