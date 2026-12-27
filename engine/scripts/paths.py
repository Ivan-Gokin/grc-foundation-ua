"""Where things are. The engine (engine/) holds no country's data; a country is a folder beside it (ua/).

  engine/assets     the site's code and styles          <country>/data      the register: acts, applicability, decisions
  engine/scripts    build and checks                    <country>/mappings  the workbooks with provisions and mappings
  engine/catalogs   frameworks, controls, crosswalks    <country>/corpus    texts of acts
  engine/tools      tools for the catalogues            <country>/site      page shell and settings of the site
                                                        <country>/content, reviews, scenarios, library, tests, tools

The Python scripts take their paths from here; the tests in JavaScript name ua/ themselves. DATA / "x.csv" finds a table in the country's data or in the engine's catalogues:
together they are the site's data/. KRESLENYK_COUNTRY names another country's folder for the checks
and the build.
"""
import os
from pathlib import Path

ENGINE = Path(__file__).resolve().parent.parent
ROOT = ENGINE.parent  # the repository
COUNTRY = ROOT / os.environ.get("KRESLENYK_COUNTRY", "ua")


class Tables:
    """Two folders read as one: a name is looked for in the country's folder, then in the engine's catalogues. A new
    file goes to the country's folder."""

    def __init__(self, country, catalogs):
        self.country, self.catalogs = country, catalogs

    def __truediv__(self, name):
        own, shared = self.country / name, self.catalogs / name
        if own.is_dir() and shared.is_dir():
            return Tables(own, shared)
        return shared if shared.exists() and not own.exists() else own


DATA = Tables(COUNTRY / "data", ENGINE / "catalogs")
MAPPINGS, CORPUS, LIBRARY = COUNTRY / "mappings", COUNTRY / "corpus", COUNTRY / "library"
REVIEWS, SCENARIOS, CONTENT = COUNTRY / "reviews", COUNTRY / "scenarios", COUNTRY / "content"
SITE, DOCS = ROOT / "_site", ROOT / "docs"  # the built site; the project's documents


def once(rel):
    """The places a country's file has had in the repository, newest first: before the engine and the country were
    separate folders (December 2026) it was at the top. For reading the git history."""
    return [f"{COUNTRY.name}/{rel}", rel]
