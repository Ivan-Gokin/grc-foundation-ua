#!/usr/bin/env python3
"""One Atom feed per act (issue #99): what changed in that act's rows, one entry per day.

Where the changes come from:
  the mappings   the readable copies of the workbooks (mappings/*.csv, committed next to each workbook by build.py), in
                 the git history of the main line (first parent): the state at the end of each day in Kyiv against the
                 state at the end of the previous day with a change. Provisions are matched by id, mappings by provision,
                 framework and control. What counts:
                   provisions  added, changed (which fields: paragraph, requirement, type, applies only to, caveat,
                               decisions, English wording), retired (the id is gone; retired_provisions.csv says where to)
                   mappings    added, changed (relationship, rationale, where to record, note, decisions, review status,
                               reviewer), removed
                   parameters  the value the law sets for a control («Параметр за законом») changed on a mapping that stayed
                 The first state in the history is the starting point, not news.
  the register   the events of scripts/updates.py: the act added to the register, a new wording checked, repealed, a signed
                 review merged; they keep the publication day scripts/digest.py gave them.
Without git history (a shallow clone) the feeds fall back to updates.py's «mapped» events and say less.

Like the laws feeds, a feed carries completed days only, so an entry does not change once published. Every link points
at the act's page without JavaScript (laws/<source_id>/, en/laws/<source_id>/), a provision at its permanent anchor
(#<code>).

Output (under <out>, normally _site/): feeds/acts/<lang>/<source_id>.xml for every act of data/sources.csv, uk and en.

  python3 scripts/act_feeds.py [outdir=_site]     the feeds alone (build.py writes them with everything else)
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
import digest  # noqa: E402

PACKAGER = "grc-foundation-ua"
LANGS = ("uk", "en")
NONE = "—"
MAX_ITEMS = 40  # per kind of change in one entry; the rest is counted
MAX_PARAM = 240  # characters of a parameter's old and new value shown in an entry
FW_LABEL = {"iso27001-2022": "ISO/IEC 27001:2022", "csf-2.0": "NIST CSF 2.0"}
PARAM = "Параметр за законом"
# (column of the readable copy, word uk, word en)
PROV_FIELDS = [("Пункт", "пункт", "paragraph"), ("Вимога", "вимога", "requirement"), ("Тип", "тип", "type"),
               ("Стосується лише", "стосується лише", "applies only to"), ("Застереження", "застереження", "caveat"),
               ("Рішення", "рішення", "decisions"), ("Пункт (EN)", "пункт англійською", "paragraph in English"),
               ("Вимога (EN)", "вимога англійською", "requirement in English")]
LINK_FIELDS = [("Відношення", "відношення", "relationship"), ("Обґрунтування", "обґрунтування", "rationale"),
               ("Куди внести", "куди внести", "where to record"), ("Примітка", "примітка", "note"),
               ("Рішення", "рішення", "decisions"), ("Статус", "статус перевірки", "review status"),
               ("Хто перевірив", "хто перевірив", "reviewer")]
# the order of the sections of an entry, with their headings
KINDS = {
    "added": ("Act added to the register", "Акт додано до реєстру"),
    "repealed": ("Act repealed", "Акт втратив чинність"),
    "edition": ("New wording checked", "Звірено нову редакцію"),
    "prov_added": ("Provisions added", "Додано положення"),
    "prov_changed": ("Provisions changed", "Змінено положення"),
    "prov_retired": ("Provisions retired", "Вилучено положення"),
    "map_added": ("Mappings added", "Додано відповідності"),
    "map_changed": ("Mappings changed", "Змінено відповідності"),
    "map_removed": ("Mappings removed", "Вилучено відповідності"),
    "param": ("Legal parameters changed", "Змінено параметри за законом"),
    "reviewed": ("Mappings reviewed", "Зіставлення перевірено"),
    "mapped": ("Provisions mapped", "Нові зіставлення"),
}


def git(*args):
    return subprocess.run(["git", "-C", str(ROOT), *args], capture_output=True, text=True, check=True).stdout


def kyiv_day(iso):
    return dt.datetime.fromisoformat(iso).astimezone(digest.KYIV).date().isoformat()


# ---------------------------------------------------------------- the history of the readable copies
def parse(text):
    """({provision id: row}, {(provision id, framework label, control): row}) of one readable copy."""
    provs, links = {}, {}
    for r in csv.DictReader(io.StringIO(text.lstrip("﻿"))):
        pid = (r.get("id") or "").strip()
        if not pid:
            continue
        if r.get("Стандарт"):
            links[(pid, r["Стандарт"], r.get("Захід") or NONE)] = r
        else:
            provs[pid] = r
    return provs, links


def day_states(warn=print):
    """[(day, sha)]: the last first-parent commit of each Kyiv day that changed mappings/*.csv, oldest first."""
    try:
        if git("rev-parse", "--is-shallow-repository").strip() == "true":
            warn("act feeds: shallow clone, so no provision and mapping changes (CI needs fetch-depth: 0)")
            return None
        log = git("log", "--first-parent", "--reverse", "--format=%H %cI", "--", "mappings/*.csv").split("\n")
    except (subprocess.CalledProcessError, FileNotFoundError):
        warn("act feeds: no git history, so no provision and mapping changes")
        return None
    last = {}
    for line in filter(None, log):
        sha, when = line.split()
        last[kyiv_day(when)] = sha  # later commits of the same day replace earlier ones
    return sorted(last.items())


def diff_events(warn=print):
    """Change events per act and day from the history of mappings/*.csv; None without history."""
    days = day_states(warn)
    if days is None:
        return None
    events, files, prev_sha = [], {}, None
    prev_p, prev_l = {}, {}
    for n, (day, sha) in enumerate(days):
        names = [f for f in git("ls-tree", "--name-only", sha, "mappings/").split("\n") if f.endswith(".csv")]
        changed = set(names) if prev_sha is None else set(
            f for f in git("diff", "--name-only", prev_sha, sha, "--", "mappings/*.csv").split("\n") if f)
        for f in list(files):
            if f not in names:
                del files[f]
        for f in names:
            if f in changed or f not in files:
                try:
                    files[f] = parse(git("show", f"{sha}:{f}"))
                except subprocess.CalledProcessError:
                    files[f] = ({}, {})
        cur_p = {k: v for p, _ in files.values() for k, v in p.items()}
        cur_l = {k: v for _, l in files.values() for k, v in l.items()}
        if n:  # the first state is where the history starts, not news
            events += compare(day, prev_p, prev_l, cur_p, cur_l)
        prev_p, prev_l, prev_sha = cur_p, cur_l, sha
    return events


def compare(day, old_p, old_l, new_p, new_l):
    out = []
    sid = lambda pid: pid.split(":", 1)[0]  # noqa: E731
    prow = lambda pid: new_p.get(pid) or old_p.get(pid) or {}  # noqa: E731  the provision's row, for its paragraph
    # in the order of the files, so an entry reads like the act and comes out the same on every build
    for pid in [k for k in new_p if k not in old_p]:
        out.append({"kind": "prov_added", "day": day, "source_id": sid(pid), "pid": pid, "row": new_p[pid]})
    for pid in [k for k in old_p if k not in new_p]:
        out.append({"kind": "prov_retired", "day": day, "source_id": sid(pid), "pid": pid, "row": old_p[pid]})
    for pid in [k for k in new_p if k in old_p]:
        fields = [i for i, (col, _, _) in enumerate(PROV_FIELDS) if (old_p[pid].get(col) or "") != (new_p[pid].get(col) or "")]
        if fields:
            out.append({"kind": "prov_changed", "day": day, "source_id": sid(pid), "pid": pid, "row": new_p[pid], "fields": fields})
    for k in [k for k in new_l if k not in old_l]:
        out.append({"kind": "map_added", "day": day, "source_id": sid(k[0]), "pid": k[0], "fw": k[1], "ctl": k[2], "row": prow(k[0])})
    for k in [k for k in old_l if k not in new_l]:
        out.append({"kind": "map_removed", "day": day, "source_id": sid(k[0]), "pid": k[0], "fw": k[1], "ctl": k[2], "row": prow(k[0])})
    for k in [k for k in new_l if k in old_l]:
        a, b = old_l[k], new_l[k]
        base = {"day": day, "source_id": sid(k[0]), "pid": k[0], "fw": k[1], "ctl": k[2], "row": prow(k[0])}
        if (a.get(PARAM) or "") != (b.get(PARAM) or ""):
            out.append({"kind": "param", **base, "old": a.get(PARAM) or "", "new": b.get(PARAM) or ""})
        fields = [i for i, (col, _, _) in enumerate(LINK_FIELDS) if (a.get(col) or "") != (b.get(col) or "")]
        if fields:
            out.append({"kind": "map_changed", **base, "fields": fields})
    return out


# ---------------------------------------------------------------- one entry
class Writer:
    def __init__(self, site, sources, provisions, retired, frameworks):
        self.site = site.rstrip("/") + "/"
        self.src = {s["id"]: s for s in sources}
        self.prov = {p["id"]: p for p in provisions}
        self.anchored = set(self.prov) | set(retired)  # ids with an anchor on their act's page
        self.retired = retired
        self.fw = {f"{f['name']} {f['version']}": FW_LABEL.get(f["id"], f"{f['name']} {f['version']}") for f in frameworks}

    def page(self, sid, lang):
        return f"{self.site}{'en/' if lang == 'en' else ''}laws/{sid}/"

    def ref(self, sid, lang):
        s = self.src.get(sid, {})
        return s.get(f"short_ref_{lang}") or s.get("short_ref_uk") or sid

    def prov_link(self, sid, pid, row, lang):
        p = self.prov.get(pid)
        if p:
            label = (p.get("ref_en") if lang == "en" else "") or p.get("ref_uk") or pid
        else:
            label = ((row or {}).get("Пункт (EN)") if lang == "en" else "") or (row or {}).get("Пункт") or pid
        code = pid.split(":", 1)[1] if ":" in pid else pid
        href = self.page(sid, lang) + ("#" + re.sub(r"[^A-Za-z0-9._:~\-]", lambda m: "".join(f"%{b:02X}" for b in m.group(0).encode()), code)
                                       if pid in self.anchored else "")
        return f'<a href="{escape(href)}">{escape(label)}</a>'

    def ctl(self, e, lang):
        fw = self.fw.get(e["fw"], e["fw"])
        return f"{fw}: {'no counterpart' if lang == 'en' else 'немає відповідника'}" if e["ctl"] == NONE else f"{fw} {e['ctl']}"

    def title(self, sid, day, items, lang):
        n = defaultdict(int)
        for e in items:
            n[e["kind"]] += 1
        en = lang == "en"
        parts = []
        for k, word in (("added", ("added to the register", "акт у реєстрі")), ("repealed", ("repealed", "втратив чинність")),
                        ("edition", ("new wording", "нова редакція"))):
            if n[k]:
                parts.append(word[0 if en else 1])

        def counts(label, keys):
            xs = [f"{n[k]} {w[0]}" if en else f"{w[1]} {n[k]}" for k, w in keys if n[k]]
            if xs:
                parts.append(f"{label}: {', '.join(xs)}")
        counts("provisions" if en else "положення", [("prov_added", ("added", "додано")), ("prov_changed", ("changed", "змінено")),
                                                     ("prov_retired", ("retired", "вилучено"))])
        counts("mappings" if en else "відповідності", [("map_added", ("added", "додано")), ("map_changed", ("changed", "змінено")),
                                                      ("map_removed", ("removed", "вилучено"))])
        counts("parameters" if en else "параметри", [("param", ("changed", "змінено"))])
        rev = sum(e.get("count", 0) for e in items if e["kind"] == "reviewed")
        if rev:
            parts.append(f"{'reviewed' if en else 'перевірено'}: {rev}")
        mapped = sum(e.get("count", 0) for e in items if e["kind"] == "mapped")
        if mapped:
            parts.append(f"{'provisions mapped' if en else 'зіставлено положень'}: {mapped}")
        return f"{self.ref(sid, lang)}, {digest.day_label(day, lang)}: {'; '.join(parts)}"

    def html(self, sid, day, items, lang):
        en = lang == "en"
        out = []
        more = lambda k: f"<li>{'and' if en else 'і ще'} {k}{' more' if en else ''}</li>"  # noqa: E731
        for kind, (head_en, head_uk) in KINDS.items():
            es = [e for e in items if e["kind"] == kind]
            if not es:
                continue
            out.append(f"<p><strong>{escape(head_en if en else head_uk)}</strong>"
                       + (f" ({len(es)})" if kind.startswith(("prov_", "map_", "param")) else "") + "</p>")
            if kind in ("added", "repealed"):
                continue
            if kind == "edition":
                out.append("<ul>" + "".join(f"<li>{escape(e.get('note', ''))}</li>" for e in es if e.get("note")) + "</ul>")
                continue
            if kind in ("reviewed", "mapped"):
                out.append("<ul>" + "".join(
                    f"<li>{(str(e.get('count', '')) + (' links' if en else ' зв’язків') if kind == 'reviewed' else str(e.get('count', '')) + (' provisions' if en else ' положень'))}"
                    + (f" ({escape(e['reviewer'])})" if e.get("reviewer") else "") + "</li>" for e in es) + "</ul>")
                continue
            lis = []
            if kind.startswith("prov_"):
                for e in es:
                    extra = ""
                    if kind == "prov_changed":
                        extra = ": " + ", ".join(PROV_FIELDS[i][2 if en else 1] for i in e["fields"])
                    elif kind == "prov_retired":
                        r = self.retired.get(e["pid"])
                        if r and r.get("replaced_by"):
                            to = [x for x in r["replaced_by"].split(";") if x]
                            extra = (" → " if to else "") + ", ".join(self.prov_link(x.split(":", 1)[0], x, None, lang) for x in to)
                            lis.append(f"<li>{self.prov_link(sid, e['pid'], e['row'], lang)}{extra}</li>")
                            continue
                    lis.append(f"<li>{self.prov_link(sid, e['pid'], e['row'], lang)}{escape(extra)}</li>")
            else:  # mappings and parameters, grouped by provision
                by = {}
                for e in es:
                    by.setdefault(e["pid"], []).append(e)
                for pid, xs in by.items():
                    bits = []
                    for e in xs:
                        b = self.ctl(e, lang)
                        if kind == "map_changed":
                            b += f" ({', '.join(LINK_FIELDS[i][2 if en else 1] for i in e['fields'])})"
                        elif kind == "param":
                            cut = lambda v: v if len(v) <= MAX_PARAM else v[:MAX_PARAM].rsplit(" ", 1)[0] + "…"  # noqa: E731
                            b += f": «{cut(e['old']) or NONE}» → «{cut(e['new']) or NONE}»"
                        bits.append(escape(b))
                    lis.append(f"<li>{self.prov_link(sid, pid, xs[0]['row'], lang)} → {'; '.join(bits)}</li>")
            out.append("<ul>" + "".join(lis[:MAX_ITEMS]) + (more(len(lis) - MAX_ITEMS) if len(lis) > MAX_ITEMS else "") + "</ul>")
        out.append(f'<p><a href="{escape(self.page(sid, lang))}">{escape("The act’s page" if en else "Сторінка акта")}</a></p>')
        return "".join(out)


# ---------------------------------------------------------------- the feeds
def export(out, site, sources, provisions, frameworks, law_events, today, warn=print):
    """Write feeds/acts/<lang>/<source_id>.xml for every act. law_events: scripts/updates.py's events with their
    publication day («published»). Returns (paths, number of entries)."""
    out = Path(out)
    retired = {r["id"]: r for r in csv.DictReader(open(ROOT / "data" / "retired_provisions.csv", encoding="utf-8"))}
    w = Writer(site, sources, provisions, retired, frameworks)
    changes = diff_events(warn)
    by_act = defaultdict(lambda: defaultdict(list))
    for e in changes or []:
        by_act[e["source_id"]][e["day"]].append(e)
    for e in law_events:
        if e["kind"] == "mapped" and changes is not None:
            continue  # the history of the rows says more
        by_act[e["source_id"]][e["published"]].append(e)
    files, entries = [], 0
    for lang in LANGS:
        base = Path("feeds") / "acts" / lang
        (out / base).mkdir(parents=True, exist_ok=True)
        for s in sources:
            sid = s["id"]
            days = sorted(((d, its) for d, its in by_act.get(sid, {}).items() if d < today), reverse=True)
            entries += min(len(days), 60)
            path = (base / f"{sid}.xml").as_posix()
            ref = w.ref(sid, lang)
            xml = digest.atom(
                site=site, lang=lang, feed_path=path, alternate=w.page(sid, lang), packager=PACKAGER, stream="act", days=days,
                title=f"{ref}: {'changes' if lang == 'en' else 'зміни'} — {'Compliant ISMS Kreslenyk' if lang == 'en' else 'Кресленик відповідності СУІБ'}",
                subtitle=("New wordings, provisions and mappings added, changed and removed, legal parameters changed. One entry a day."
                          if lang == "en" else
                          "Нові редакції, додані, змінені й вилучені положення та відповідності, змінені параметри за законом. Один запис на день."),
                entry_title=lambda d, its, sid=sid, lang=lang: w.title(sid, d, its, lang),
                entry_html=lambda d, its, sid=sid, lang=lang: w.html(sid, d, its, lang))
            (out / path).write_text(xml, encoding="utf-8")
            files.append(path)
    return files, entries


def main():
    import mapdata
    import updates
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "_site"
    meta = json.loads((ROOT / "data" / "meta.json").read_text(encoding="utf-8"))
    rd = lambda n: list(csv.DictReader(open(ROOT / "data" / n, encoding="utf-8")))  # noqa: E731
    frameworks = [f for f in rd("frameworks.csv") if f["tier"] == "organisation"]
    provisions, _, _ = mapdata.read_all({f["id"] for f in frameworks})
    pub = digest.Published(meta["site_url"], fetch=False)
    events, _ = updates.events_all()
    for e in events:
        e["published"] = pub.stamp(updates.event_key(e), e["date"])
    files, n = export(out, meta["site_url"], rd("sources.csv"), provisions, frameworks, events, pub.today)
    print(f"{len(files)} act feeds, {n} entries under {out}")


if __name__ == "__main__":
    main()
