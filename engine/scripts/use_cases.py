#!/usr/bin/env python3
"""Check docs/requirements/use-cases.csv and write the page people read, use-cases.md (docs/requirements/README.md).

Usage:  python3 engine/scripts/use_cases.py            check the table and write use-cases.md
        python3 engine/scripts/use_cases.py --check    write nothing; fail when use-cases.md is out of date
"""
import csv
import re
import sys
from pathlib import Path

from paths import COUNTRY, DOCS, ENGINE, ROOT
DIR = DOCS / "requirements"
TABLE, PAGE, CONCEPTS = DIR / "use-cases.csv", DIR / "use-cases.md", DOCS / "CONCEPTS.md"
COLUMNS = ["id", "group", "title", "story", "built", "agreed", "checks", "issues", "criteria_met", "criteria_open"]
GROUPS = {
    "Build": "someone building an information security management system (ISMS) from nothing: a security lead, an outside adviser, a small team",
    "Baselines": "a small organisation, or whoever offers it a ready set of measures",
    "Review": "a lawyer or practitioner who confirms or disputes what the data says",
    "Study": "a researcher, student, policy analyst or foreign partner who starts from the act, not the ISMS",
    "Maintain": "an organisation that already has an ISMS",
    "Integrate": "someone who builds on the data: a GRC engineer, a tool author, a team preparing another country",
}
# A name of a country, a regulator or an act belongs in examples/. Extend when a pack is added.
NATIONAL = re.compile(
    r"\b(Ukrain\w*|German\w*|Netherlands|Dutch|United States|USA|US|America\w*|European Union|EU|NATO"
    r"|SSSCIP|NBU|CERT-UA|CMU|ND TZI|BSI|FTC|CISA|HIPAA|GDPR|NIS ?2|DORA|CRA)\b"
    r"|Украї|Держспецзв|НБУ|КМУ|НД ТЗІ|СТД")


def known_checks():
    text = (ENGINE / "scripts/check.sh").read_text(encoding="utf-8")
    block = text.split("<<'LIST'\n", 1)[1].split("\nLIST\n", 1)[0] + "\n" + (COUNTRY / "tests" / "checks.txt").read_text(encoding="utf-8")
    return {line.split("|", 1)[0] for line in block.splitlines() if line and not line.startswith("#")} | {"by hand"}


def lines(cell):
    return [x.strip() for x in cell.splitlines() if x.strip()]


def items(cell):
    return [x.strip() for x in cell.split(";") if x.strip()]


def check(rows):
    errors, seen, checks = [], set(), known_checks()
    for r in rows:
        uid = r["id"]
        err = lambda text: errors.append(f"{uid or '(no id)'}: {text}")
        if not re.fullmatch(r"UC-[A-Z]\d+", uid):
            err("the id must look like UC-B1")
        if uid in seen:
            err("the id is used twice")
        seen.add(uid)
        if r["group"] not in GROUPS:
            err(f"group «{r['group']}» is not one of {', '.join(GROUPS)}")
        if not r["title"] or not r["story"]:
            err("title and story must be filled in")
        if r["built"] not in ("yes", "partly", "no"):
            err("built is yes, partly or no")
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}|proposed", r["agreed"]):
            err("agreed is a date such as 2026-12-22, or proposed")
        for c in items(r["checks"]):
            if c not in checks:
                err(f"«{c}» is not a check in engine/scripts/check.sh or the country's tests/checks.txt")
        if not all(i.isdigit() for i in items(r["issues"])):
            err("issues are numbers separated by ;")
        met, still_open = lines(r["criteria_met"]), lines(r["criteria_open"])
        if not met + still_open:
            err("no criteria")
        if r["built"] == "yes" and (still_open or not items(r["checks"])):
            err("built, so it needs a check and no open criterion")
        if r["built"] == "partly" and not still_open:
            err("partly built, so criteria_open must say what is missing")
        for m in NATIONAL.finditer(" ".join(r[c] for c in COLUMNS)):
            err(f"«{m.group(0)}» belongs in docs/requirements/examples/")
    for i, line in enumerate(CONCEPTS.read_text(encoding="utf-8").splitlines(), 1):
        errors += [f"docs/CONCEPTS.md:{i}: «{m.group(0)}» belongs in docs/requirements/examples/" for m in NATIONAL.finditer(line)]
    for path in [CONCEPTS, DIR / "README.md", *sorted((DIR / "examples").glob("*.md"))]:
        for ref in sorted(set(re.findall(r"UC-[A-Z]\d+", path.read_text(encoding="utf-8"))) - seen):
            errors.append(f"{path.relative_to(ROOT)}: {ref} is not in use-cases.csv")
    return errors


def page(rows):
    out = ["<!-- Built from use-cases.csv by engine/scripts/use_cases.py. Do not edit by hand. -->", "", "# Use cases", "",
           "What users get done with ISMS Kreslenyk, in any legal system. Today the engine and the data of one country implement "
           "the use cases, and \"Built\" describes that. An **act** is any source of a binding rule, not only a law.", "",
           "To change a use case, edit [`use-cases.csv`](use-cases.csv); see [`README.md`](README.md). The ideas behind the "
           "words are in [`../CONCEPTS.md`](../CONCEPTS.md), and real acts in [`examples/`](examples/).", "",
           "| | Use case | Built | Issues |", "| --- | --- | --- | --- |"]
    issues = lambda r: ", ".join(f"[#{i}](../../../../issues/{i})" for i in items(r["issues"]))
    for r in rows:
        out.append(f"| [{r['id']}](#{r['id'].lower()}) | {r['title']} | {r['built']} | {issues(r)} |")
    for g, who in GROUPS.items():
        part = [r for r in rows if r["group"] == g]
        if part:
            out += ["", f"## {g}", "", f"For {who}."]
        for r in part:
            state = [f"Built: {r['built']}", "proposed" if r["agreed"] == "proposed" else f"agreed {r['agreed']}"]
            state += [f"checks: {', '.join(items(r['checks']))}"] if r["checks"] else []
            state += [f"issues: {issues(r)}"] if r["issues"] else []
            out += ["", f"<a id=\"{r['id'].lower()}\"></a>", "", f"### {r['id']} {r['title']}", "", " · ".join(state), "", r["story"], ""]
            out += [f"- [x] {c}" for c in lines(r["criteria_met"])] + [f"- [ ] {c}" for c in lines(r["criteria_open"])]
    return "\n".join(out) + "\n"


def main():
    with open(TABLE, encoding="utf-8-sig", newline="") as fh:
        reader = csv.DictReader(fh)
        rows = [{k: (v or "").strip() for k, v in r.items() if k} for r in reader]
        if reader.fieldnames != COLUMNS:
            print(f"ERROR use-cases.csv: the columns must be {', '.join(COLUMNS)}")
            return 1
    errors = check(rows)
    text = page(rows)
    if not errors and "--check" in sys.argv and (not PAGE.exists() or PAGE.read_text(encoding="utf-8") != text):
        errors = ["docs/requirements/use-cases.md is out of date: run python3 engine/scripts/use_cases.py"]
    for e in errors:
        print("ERROR " + e)
    if errors:
        return 1
    if "--check" not in sys.argv:
        PAGE.write_text(text, encoding="utf-8")
    n = lambda b: sum(r["built"] == b for r in rows)
    print(f"use cases: {len(rows)} (built {n('yes')}, partly {n('partly')}, no {n('no')})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
