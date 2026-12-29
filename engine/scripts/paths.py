"""Where things are. The engine (engine/) holds no country's data and names none; a country is a folder beside it. Which
folder: the first line of country.txt at the top of the repository, or KRESLENYK_COUNTRY for one run.

  engine/assets     the site's code and styles          <country>/data      the register: acts, applicability, decisions
  engine/scripts    build and checks                    <country>/mappings  the workbooks with provisions and mappings
  engine/catalogs   frameworks, controls, crosswalks    <country>/corpus    texts of acts
  engine/tools      tools for the catalogues            <country>/site      page shell, settings, own strings, pictures
                                                        <country>/tools     its tools; tools/country.py holds its rules
                                                        <country>/content, reviews, scenarios, tests

The other lines of country.txt name the shared folders: law that is the same for every country (of a union, an alliance,
treaties). A shared folder holds only <folder>/data (its acts in sources.csv, the links between them in
source_relations.csv, decisions on how to read them), <folder>/mappings and <folder>/corpus, and is read as if it were
part of the country's: DATA / "sources.csv" is the country's rows and theirs in one table. What depends on the country
stays with it: which of these acts concern whom, how they get into its law, the generated tables.

Every script takes its paths from here (the Node ones from paths.js). DATA / "x.csv" finds a table in the country's data
or in the engine's catalogues: together they are the site's data/. A country adds to a catalogue of the engine without
copying it: <country>/data/additions/x.csv holds new rows, or more columns of rows that are there (key: id), and
DATA / "x.csv" is then the two together. <country>/data/third-party/x.csv holds rows of the country's own table x.csv
whose text belongs to someone else: joined the same way when they are there. engine/scripts/country_free.py checks that the engine names no country.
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
_FOLDERS = (ROOT / "country.txt").read_text(encoding="utf-8").split()
COUNTRY = ROOT / (os.environ.get("KRESLENYK_COUNTRY") or _FOLDERS[0])
SHARED = [ROOT / name for name in _FOLDERS[1:]]  # the folders of shared law
FOLDERS = [COUNTRY, *SHARED]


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


def with_third_party(table, rows, target):
    """A country's table with the rows of <country>/data/third-party/: texts whose rights belong to someone else. They
    stand apart so that .gitattributes can keep them out of the archives of releases; without them the table is shorter
    and everything still builds."""
    (head, first), (head2, more) = (f.read_bytes().split(b"\n", 1) for f in (table, rows))
    if head != head2:
        raise SystemExit(f"{rows}: the columns differ from {table.name}")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(head + b"\n" + first + more)
    return target


_joined = None  # a folder for the joined tables, made when the first is asked for


def joined(name):
    """Where the joined copy of a table goes: a folder of this run, removed at the end."""
    global _joined
    if _joined is None:
        _joined = Path(tempfile.mkdtemp(prefix="kreslenyk-"))
        atexit.register(shutil.rmtree, _joined, True)
    return _joined / name


# a joined table keeps the order the one table had; the others are the country's rows and then those of the shared folders
ORDER = {"sources.csv": lambda r: int(r["register_no"]) if r["register_no"].isdigit() else 0,
         "corpus/index.csv": lambda r: (r["source_id"], r["part"])}


def join_folders(parts, name, target):
    """One table out of the same table of several folders: the columns have to be the same."""
    head, rows = None, []
    for part in parts:
        with open(part, encoding="utf-8", newline="") as fh:
            table = csv.DictReader(fh)
            if head is not None and table.fieldnames != head:
                raise SystemExit(f"{part}: the columns differ from {parts[0]}")
            head = table.fieldnames
            rows += list(table)
    if name in ORDER:
        rows.sort(key=ORDER[name])
    target.parent.mkdir(parents=True, exist_ok=True)
    with open(target, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, head, lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    return target


class Tables:
    """Two folders read as one: a name is looked for in the country's folder, then in the engine's catalogues. A new
    file goes to the country's folder. A table that shared folders have too is all of theirs together."""

    def __init__(self, country, catalogs, shared=()):
        self.country, self.catalogs, self.shared = country, catalogs, list(shared)

    def parts(self, name):
        """The files of a table that is kept in several folders: the country's first."""
        return [f for f in (d / name for d in [self.country, *self.shared]) if f.is_file()]

    def __truediv__(self, name):
        own, shared, more = self.country / name, self.catalogs / name, self.country / "additions" / name
        if own.is_dir() and shared.is_dir():
            return Tables(own, shared)
        if any((d / name).is_file() for d in self.shared):
            target = joined(name)
            return target if target.exists() else join_folders(self.parts(name), name, target)
        third = self.country / "third-party" / name
        for base, rows, join in ((shared, more, with_additions), (own, third, with_third_party)):
            if base.is_file() and rows.is_file():
                target = joined(name)
                return target if target.exists() else join(base, rows, target)
        return shared if shared.exists() and not own.exists() else own

    def additions(self):
        """The tables a build has to join: those with additions, with rows of third parties, or with shared folders' rows."""
        return sorted({p.name for d in (self.country / "additions", self.country / "third-party", *self.shared) for p in d.glob("*.csv")})


class Corpus:
    """The texts of acts. The ledger (index.csv) and the site give a text's path with its folder first: in the ledger
    of a shared folder "x/act.md" is x/corpus/act.md; every other path is as it stands in the country's corpus/."""

    def __truediv__(self, rel):
        if str(rel) == "index.csv":
            parts = [f for f in (d / "corpus" / "index.csv" for d in FOLDERS) if f.is_file()]
            if len(parts) < 2:
                return COUNTRY / "corpus" / "index.csv"
            target = joined("corpus/index.csv")
            return target if target.exists() else join_folders(parts, "corpus/index.csv", target)
        first, _, rest = str(rel).partition("/")
        own = next((d for d in SHARED if d.name == first and rest), None)
        return own / "corpus" / rest if own else COUNTRY / "corpus" / rel

    def texts(self):
        """{path as the ledger gives it: file} of every text there is."""
        out = {f.relative_to(COUNTRY / "corpus").as_posix(): f for f in (COUNTRY / "corpus").rglob("*.md")}
        for d in SHARED:
            out.update({f"{d.name}/{f.relative_to(d / 'corpus').as_posix()}": f for f in (d / "corpus").rglob("*.md")})
        return {rel: f for rel, f in out.items() if f.name != "README.md"}


def workbooks():
    """The mapping workbooks of the country and the shared folders, by name (a name is used once)."""
    files = {}
    for d in FOLDERS:
        for f in (d / "mappings").glob("*.xlsx"):
            if f.name.startswith("~$"):  # Excel lock file
                continue
            if f.name in files:
                raise SystemExit(f"two workbooks are called {f.name}: {files[f.name].parent} and {f.parent}")
            files[f.name] = f
    return dict(sorted(files.items()))


def home(source_id):
    """The folder an act belongs to: where its row in sources.csv is."""
    if not _homes:
        for d in FOLDERS:
            if (d / "data" / "sources.csv").is_file():
                with open(d / "data" / "sources.csv", encoding="utf-8", newline="") as fh:
                    _homes.update({r["id"]: d for r in csv.DictReader(fh)})
    return _homes.get(source_id, COUNTRY)


_homes = {}
DATA = Tables(COUNTRY / "data", ENGINE / "catalogs", [d / "data" for d in SHARED])
MAPPINGS, CORPUS = COUNTRY / "mappings", Corpus()  # MAPPINGS: the country's own; all the workbooks are workbooks()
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


def kept(rel):
    """All the places a table has rows in, now or before: once() and the shared folders. Their rows were in the
    country's file until the end of December 2026, so a history has to be read over all of them together."""
    return [*once(rel), *(f"{d.name}/{rel}" for d in SHARED)]


if __name__ == "__main__":  # for shell scripts: python3 engine/scripts/paths.py -> the country's folder
    print(COUNTRY.name)


def scenarios_state():
    """The switch for the risk scenarios, a part that may be work in progress: "scenarios" in <country>/data/meta.json.
    "on": all of it; "preview": one scenario as an example ("scenarios_example"), the rest as titles in grey, and none
    of the feeds, files and choices that rest on them; "off": nothing."""
    v = json.loads((DATA / "meta.json").read_text(encoding="utf-8")).get("scenarios", "on")
    if v not in ("on", "preview", "off"):
        raise SystemExit(f'data/meta.json: "scenarios" must be "on", "preview" or "off", not {v!r}')
    return v


def scenarios_on():
    return scenarios_state() == "on"


def trim(text, state=None):
    """A text of the site with its marked parts settled: {scen}…{/scen} is for a site with the risk scenarios,
    {noscen}…{/noscen} for one without, {wip}…{/wip} for one that shows them as work in progress (with {noscen}).
    A line that held nothing else goes with its mark."""
    keep = {"on": ("scen",), "preview": ("noscen", "wip"), "off": ("noscen",)}[state or scenarios_state()]
    for drop in {"scen", "noscen", "wip"} - set(keep):
        text = re.sub(r"(?m)^\{%s\}[^\n]*\{/%s\}\n" % (drop, drop), "", text)
        text = re.sub(r"\{%s\}.*?\{/%s\}" % (drop, drop), "", text, flags=re.S)
    return re.sub(r"\{/?(%s)\}" % "|".join(keep), "", text)
