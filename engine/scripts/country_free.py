#!/usr/bin/env python3
"""The engine names no country: not its folder, its acts, its bodies, its documents, nor the project's addresses. Those
belong in <country>/ (engine/scripts/paths.py says where). The words to look for are the country's own (WORDS in its
tools/country.py), so this file names none either.

Usage:  python3 engine/scripts/country_free.py     (exit 1 with the list of places)
"""
import re
import sys

from paths import COUNTRY, ENGINE, META, REPO_URL, rules

SKIP = {"vendor", "fonts", "__pycache__", "nist", "schemas", "examples"}  # other people's files, and the example of another country
KINDS = {".py", ".js", ".sh", ".css", ".csv", ".json", ".svg", ".html"}


def main():
    code = rules().CODE
    places = [rf"(?<![\w/.-]){re.escape(COUNTRY.name)}/(?!\*)", rf"\b{re.escape(code)}-(?=[a-z]+-\d)", re.escape(META["name"]),
              re.escape(REPO_URL.split("//")[1]), re.escape(META["site_url"].split("//")[1].rstrip("/")), rules().WORDS]
    look = re.compile("|".join(f"(?:{p})" for p in places))
    found = files = 0
    for f in sorted(ENGINE.rglob("*")):
        if f.suffix not in KINDS or SKIP & set(f.relative_to(ENGINE).parts):
            continue
        files += 1
        for n, line in enumerate(f.read_text(encoding="utf-8").split("\n"), 1):
            m = look.search(line)
            if m and f.name != "use_cases.py":  # its list of countries is what it looks for, too
                found += 1
                print(f"{f.relative_to(ENGINE.parent)}:{n}: «{m.group(0)}» in: {line.strip()[:140]}")
    print(f"engine: {files} files, {found} places that name the country")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
