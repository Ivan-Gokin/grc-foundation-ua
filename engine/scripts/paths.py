"""Where things are. The engine (engine/) holds no country's data and names none; a country is a folder beside it. Which
folder: the one line of country.txt at the top of the repository, or KRESLENYK_COUNTRY for one run.

  engine/assets     the site's code and styles          <country>/data      the register: acts, applicability, decisions
  engine/scripts    build and checks                    <country>/mappings  the workbooks with provisions and mappings
  engine/catalogs   frameworks, controls, crosswalks    <country>/corpus    texts of acts
  engine/tools      tools for the catalogues            <country>/site      page shell, settings, own strings, pictures
                                                        <country>/tools     its tools; tools/country.py holds its rules
                                                        <country>/content, reviews, scenarios, library, tests

Every script takes its paths from here (the Node ones from paths.js). DATA / "x.csv" finds a table in the country's data
or in the engine's catalogues: together they are the site's data/. A country adds to a catalogue of the engine without
copying it: <country>/data/additions/x.csv holds new rows, or more columns of rows that are there (key: id), and
DATA / "x.csv" is then the two together. engine/scripts/country_free.py checks that the engine names no country.
"""
import atexit
import csv
import json
import os
import re
import shutil
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

ENGINE = Path(__file__).resolve().parent.parent
ROOT = ENGINE.parent  # the repository
COUNTRY = ROOT / (os.environ.get("KRESLENYK_COUNTRY") or (ROOT / "country.txt").read_text(encoding="utf-8").strip())


def with_additions(catalog, additions, target):
    """The engine's table with the country's additions, written to target: more columns at the end, more rows after."""
    with open(catalog, encoding="utf-8", newline="") as fh:
        base = csv.DictReader(fh)
        rows, fields = list(base), list(base.fieldnames)
    with open(additions, encoding="utf-8", newline="") as fh:
        more = csv.DictReader(fh)
        fields += [f for f in more.fieldnames if f not in fields]
        by_id = {r["id"]: r for r in rows}
        for r in more:
            if r["id"] in by_id:
                by_id[r["id"]].update({k: v for k, v in r.items() if v})
            else:
                rows.append(r)
    target.parent.mkdir(parents=True, exist_ok=True)
    with open(target, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fields, restval="", lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    return target


class Tables:
    """Two folders read as one: a name is looked for in the country's folder, then in the engine's catalogues. A new
    file goes to the country's folder."""
    joined = None  # a folder for the tables with additions, made when the first is asked for

    def __init__(self, country, catalogs):
        self.country, self.catalogs = country, catalogs

    def __truediv__(self, name):
        own, shared, more = self.country / name, self.catalogs / name, self.country / "additions" / name
        if own.is_dir() and shared.is_dir():
            return Tables(own, shared)
        if shared.is_file() and more.is_file():
            if Tables.joined is None:
                Tables.joined = Path(tempfile.mkdtemp(prefix="kreslenyk-"))
                atexit.register(shutil.rmtree, Tables.joined, True)
            target = Tables.joined / name
            return target if target.exists() else with_additions(shared, more, target)
        return shared if shared.exists() and not own.exists() else own

    def additions(self):
        return sorted(p.name for p in (self.country / "additions").glob("*.csv"))


DATA = Tables(COUNTRY / "data", ENGINE / "catalogs")
MAPPINGS, CORPUS, LIBRARY = COUNTRY / "mappings", COUNTRY / "corpus", COUNTRY / "library"
REVIEWS, SCENARIOS, CONTENT = COUNTRY / "reviews", COUNTRY / "scenarios", COUNTRY / "content"
SITE, DOCS = ROOT / "_site", ROOT / "docs"  # the built site; the project's documents

# what the project is called and where it lives, from the country's meta.json: the only place that says it
META = json.loads((COUNTRY / "data" / "meta.json").read_text(encoding="utf-8"))
NAME, SITE_URL, REPO_URL = META["name"], META["site_url"], META["repo_url"]


def fill(text):
    """The project's addresses in a file that is published: __SITE__, __REPO__ (the address on GitHub), __OWNER_REPO__
    __NAME__ and __BASE__ (the path of the site on its host, "/" or "/name/")."""
    for mark, value in (("__SITE__", SITE_URL), ("__REPO__", REPO_URL), ("__OWNER_REPO__", REPO_URL.split("github.com/")[-1]),
                        ("__NAME__", NAME), ("__BASE__", urlsplit(SITE_URL).path or "/")):
        text = text.replace(mark, value)
    return text


def rules():
    """The country's own rules in code: <country>/tools/country.py (what it has to hold is said there)."""
    if str(COUNTRY / "tools") not in sys.path:
        sys.path.insert(0, str(COUNTRY / "tools"))
    import country
    return country


def once(rel):
    """The places a country's file has had in the repository, newest first: before the engine and the country were
    separate folders (December 2026) it was at the top. For reading the git history."""
    return [f"{COUNTRY.name}/{rel}", rel]


if __name__ == "__main__":  # for shell scripts: python3 engine/scripts/paths.py -> the country's folder
    print(COUNTRY.name)


def scenarios_on():
    """The switch for the risk scenarios, a part that may be work in progress: "scenarios" in <country>/data/meta.json."""
    v = json.loads((DATA / "meta.json").read_text(encoding="utf-8")).get("scenarios", "on")
    if v not in ("on", "off"):
        raise SystemExit(f'data/meta.json: "scenarios" must be "on" or "off", not {v!r}')
    return v == "on"


def trim(text, on=None):
    """A text of the site with its marked parts settled: {scen}…{/scen} is for a site with the risk scenarios,
    {noscen}…{/noscen} for one without. A line that held nothing else goes with its mark."""
    keep, drop = ("scen", "noscen") if (scenarios_on() if on is None else on) else ("noscen", "scen")
    text = re.sub(r"(?m)^\{%s\}[^\n]*\{/%s\}\n" % (drop, drop), "", text)
    text = re.sub(r"\{%s\}.*?\{/%s\}" % (drop, drop), "", text, flags=re.S)
    return re.sub(r"\{/?%s\}" % keep, "", text)
