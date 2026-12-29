#!/usr/bin/env python3
"""Court decisions from the open data of the Unified State Register of Court Decisions (ЄДРСР), issues #167 and #168.

The State Judicial Administration publishes the register's metadata on data.gov.ua, one zip a year, CC BY; each row has
a link to the text (doc_url). This script reads those archives, keeps the rows we need and, if asked, gets their texts
by those links. It writes only to the folder it is given, never to the repository.

What is kept:
  case     a decision listed in cases.csv (case number and date)
  verdict  a verdict («Вирок») in a category of Chapter XVI of the Criminal Code (Arts. 361–363-1)
  review   an appeal or cassation decision on the merits in the same categories: a verdict or a «Постанова» of a court
           that is not of first instance. Rulings («Ухвала») are left out: most are procedural

What it does not do: it never asks the register's own site (reyestr.court.gov.ua), which checks visitors to keep out
automatic mass copying. A text is requested only from TEXT_HOST, one at a time with a pause, and the first refusal
(403, 429, a redirect elsewhere, a page instead of a document) ends the run: nothing is retried or worked around.

  python3 ua/tools/caselaw/edrsr.py probe   OUT [--years 2026] [--texts 3]
  python3 ua/tools/caselaw/edrsr.py collect OUT  --years 2019-2026 [--texts 400]

OUT gets selected.csv (metadata and what happened to each text), summary.md and texts/<doc_id>.rtf. The names in the
texts are already replaced by the register («ОСОБА_1»); do not restore them.
"""
import argparse
import csv
import io
import json
import re
import sys
import tempfile
import time
import urllib.error
import urllib.request
import zipfile
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
API = "https://data.gov.ua/api/3/action/package_show?id="
# the register's data set for each year on data.gov.ua
DATASETS = {
    2019: "1c13f2f1-8bc4-41d4-81dc-ea4527fa73de", 2020: "83f1292d-43c9-43b8-8f89-aa2f3d14fd3a",
    2021: "bcffb3ae-8e4f-4443-8058-d525257ab69e", 2022: "42c195b3-b915-4000-934a-7741825d1812",
    2023: "e0f2c66a-f773-442e-afcd-569be6a36c82", 2024: "ediniy-derzhavniy-reestr-sudovih-rishen-za-2024-rik_829",
    2025: "2a95ae17-ed46-42ae-ad66-dd9b7a727bb7", 2026: "16ab7f06-7414-405f-8354-0a492475272d",
}
TEXT_HOST = "od.reyestr.court.gov.ua"
AGENT = "isms-kreslenyk (+https://github.com/isms-kreslenyk/isms-kreslenyk.github.io)"
PAUSE = 2.0  # seconds between texts
MAX_TEXT = 20_000_000
# the chapter's categories, in the classifier before 01.01.2019 («Злочини у сфері …») and after it («Кримінальні
# правопорушення у сфері …»), and its articles by the words their titles share
CYBER = re.compile(r"електронно-обчислювальн|комп.ютерн\w* мереж|інформаційн\w* \(автоматизован|шкідлив\w* програмн", re.I)
# … but not Art. 212-6 of the Code of Administrative Offences, whose title also speaks of automated systems
NOT_CRIME = re.compile(r"копій баз даних", re.I)
KEEP = ["why", "year", "doc_id", "cause_num", "adjudication_date", "court", "instance", "form", "category", "status", "doc_url", "text"]


class Refused(Exception):
    """The site does not give the text to a script: stop."""


def ask(url, timeout=120):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": AGENT}), timeout=timeout)


def archive_url(year):
    """The address of the year's zip, from the portal's catalogue."""
    with ask(API + DATASETS[year]) as r:
        pack = json.load(r)["result"]
    urls = [x["url"] for x in pack["resources"] if urlsplit(x["url"]).path.lower().endswith(".zip")]
    if not urls:
        raise RuntimeError(f"{year}: no zip among the resources of {DATASETS[year]}")
    return urls[0]


def download(url, target):
    with ask(url, timeout=600) as r, open(target, "wb") as out:
        while chunk := r.read(1 << 20):
            out.write(chunk)
    return target.stat().st_size


def table(zf, stem):
    """Rows of the archive's table whose file name starts with stem, as dicts; the delimiter is read from the header."""
    name = next((n for n in zf.namelist() if Path(n).name.lower().startswith(stem) and n.lower().endswith((".csv", ".tsv", ".txt"))), None)
    if not name:
        raise RuntimeError(f"no {stem}* table in the archive: {', '.join(zf.namelist())}")
    with zf.open(name) as raw:
        fh = io.TextIOWrapper(raw, encoding="utf-8-sig", errors="replace", newline="")
        head = fh.readline()
        delimiter = max("\t;,", key=head.count)
        fields = [f.strip().strip('"').lower() for f in head.rstrip("\r\n").split(delimiter)]
        yield from csv.DictReader(fh, fieldnames=fields, delimiter=delimiter, restval="")


def lookup(zf, stem, code):
    return {r[code]: r for r in table(zf, stem)}


def read_cases(path=HERE / "cases.csv"):
    with open(path, encoding="utf-8", newline="") as fh:
        return {(r["cause_num"], r["adjudication_date"]) for r in csv.DictReader(fh)}


def select(zf, year, cases):
    """The rows of one year's archive we need."""
    categories = {k: r.get("name", "") for k, r in lookup(zf, "cause_categor", "category_code").items()}
    forms = {k: r.get("name", "") for k, r in lookup(zf, "judgment_form", "judgment_code").items()}
    courts = lookup(zf, "courts", "court_code")
    instances = {k: r.get("name", "") for k, r in lookup(zf, "instances", "instance_code").items()}
    cyber = {k for k, name in categories.items() if CYBER.search(name) and not NOT_CRIME.search(name)}
    if not cyber:
        raise RuntimeError(f"{year}: no category of Chapter XVI found among {len(categories)}")
    total = 0
    for r in table(zf, "documents"):
        total += 1
        date = r["adjudication_date"][:10]
        form = forms.get(r["judgment_code"], r["judgment_code"])
        court = courts.get(r["court_code"], {})
        instance = instances.get(court.get("instance_code", ""), "")
        why = ""
        if (r["cause_num"], date) in cases:
            why = "case"
        elif r["category_code"] in cyber:
            if form.lower() == "вирок":
                why = "verdict"
            elif form.lower() == "постанова" and instance and "перша" not in instance.lower():
                why = "review"
        if why:
            yield {"why": why, "year": year, "doc_id": r["doc_id"], "cause_num": r["cause_num"], "adjudication_date": date,
                   "court": court.get("name", r["court_code"]), "instance": instance, "form": form,
                   "category": categories.get(r["category_code"], r["category_code"]), "status": r.get("status", ""),
                   "doc_url": r["doc_url"], "text": ""}
    print(f"{year}: {total} rows read, {len(cyber)} categories of Chapter XVI", flush=True)


def get_text(url):
    """The document's bytes; None when the register has no text at this address; Refused when it is not given to us."""
    if urlsplit(url).hostname != TEXT_HOST:
        raise Refused(f"the link leads to {urlsplit(url).hostname}, not to {TEXT_HOST}")
    try:
        with ask(url) as r:
            if urlsplit(r.geturl()).hostname != TEXT_HOST:
                raise Refused(f"redirected to {urlsplit(r.geturl()).hostname}")
            body = r.read(MAX_TEXT)
    except urllib.error.HTTPError as e:
        if e.code in (404, 410):
            return None
        raise Refused(f"HTTP {e.code}") from e
    except OSError as e:  # no connection, a time-out
        raise Refused(f"no answer: {e}") from e
    if not body.lstrip().startswith(b"{\\rtf"):
        raise Refused("a page instead of a document")
    return body


def fetch(rows, out, limit, pause=PAUSE):
    """Gets up to `limit` texts, the listed cases first; returns why it stopped early, or an empty string."""
    folder = out / "texts"
    folder.mkdir(parents=True, exist_ok=True)
    order = {"case": 0, "review": 1, "verdict": 2}
    queue = [r for r in sorted(rows, key=lambda r: (order[r["why"]], r["adjudication_date"])) if r["doc_url"]]
    for n, r in enumerate(queue[:limit]):
        if n:
            time.sleep(pause)
        try:
            body = get_text(r["doc_url"])
        except Refused as e:
            r["text"] = f"refused: {e}"
            return str(e)
        r["text"] = "absent" if body is None else "saved"
        if body is not None:
            (folder / f"{int(r['doc_id'])}.rtf").write_bytes(body)
    return ""


def years(text):
    first, _, last = text.partition("-")
    span = range(int(first), int(last or first) + 1)
    if not span or any(y not in DATASETS for y in span):
        raise argparse.ArgumentTypeError(f"years from {min(DATASETS)} to {max(DATASETS)}")
    return list(span)


def summary(mode, span, rows, failed, stopped, cases):
    found = {(r["cause_num"], r["adjudication_date"]) for r in rows if r["why"] == "case"}
    texts = Counter(r["text"].split(":")[0] or "not asked" for r in rows)
    lines = [f"## ЄДРСР, відкриті дані: {mode}, {span[0]}–{span[-1]}", "", "| Рік | Справи з переліку | Вироки | Апеляція і касація |", "|---|---|---|---|"]
    for y in span:
        n = Counter(r["why"] for r in rows if r["year"] == y)
        lines.append(f"| {y} | {failed[y]} | | |" if y in failed else f"| {y} | {n['case']} | {n['verdict']} | {n['review']} |")
    lines += ["", f"Тексти: отримано {texts['saved']}, немає за посиланням {texts['absent']}, не запитували {texts['not asked']}."]
    if stopped:
        lines += ["", f"**Зупинено на першій відмові:** {stopped}. Повторів не було."]
    if missing := sorted(cases - found):
        lines += ["", "Не знайдено серед цих років: " + ", ".join(f"{c} ({d})" for c, d in missing) + "."]
    return "\n".join(lines) + "\n"


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("mode", choices=["probe", "collect"])
    p.add_argument("out", type=Path)
    p.add_argument("--years", type=years, default=[2026])
    p.add_argument("--texts", type=int, help="how many texts to ask for (probe: 3, collect: 400)")
    a = p.parse_args()
    limit = a.texts if a.texts is not None else {"probe": 3, "collect": 400}[a.mode]
    if a.mode == "probe":
        limit = min(limit, 5)
    a.out.mkdir(parents=True, exist_ok=True)
    cases, rows, failed = read_cases(), [], {}
    for year in a.years:
        with tempfile.TemporaryDirectory() as tmp:
            try:
                url = archive_url(year)
                size = download(url, Path(tmp) / "a.zip")
                print(f"{year}: {url}, {size / 1e6:.0f} MB", flush=True)
                with zipfile.ZipFile(Path(tmp) / "a.zip") as zf:
                    rows += select(zf, year, cases)
            except (OSError, RuntimeError, KeyError, ValueError, zipfile.BadZipFile) as e:
                failed[year] = f"не прочитано: {type(e).__name__}"
                print(f"{year}: {type(e).__name__}: {e}", file=sys.stderr, flush=True)
    stopped = fetch(rows, a.out, limit) if limit > 0 else ""
    with open(a.out / "selected.csv", "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, KEEP, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    report = summary(a.mode, a.years, rows, failed, stopped, cases)
    (a.out / "summary.md").write_text(report, encoding="utf-8")
    print(report)
    return 1 if failed or stopped or not rows else 0


if __name__ == "__main__":
    sys.exit(main())
