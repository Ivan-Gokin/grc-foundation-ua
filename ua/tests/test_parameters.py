#!/usr/bin/env python3
"""Regression test of the restatement check of ua/tools/parameters/extract.py (issue #145). Law 1591-IX (ч. 2 ст. 66)
restates the NBU deadlines of Regulation 178/2022 («проміжне — протягом 72 годин … рядки ua-nbu-178-2022:el-003, …»)
and is itself outside the scope of parameters.csv. Changing «72 годин» to «48 годин» there must fail the check; the
data as it stands must pass. The edit is made in memory, the workbooks are not touched. If the Law 1591-IX row stops
naming the 178/2022 rows or saying «72 годин», point the test at another restating row."""
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1] / "tools" / "parameters"), str(Path(__file__).resolve().parents[2] / "engine" / "scripts")]
import extract  # noqa: E402

rows, prov, maps = extract.extract()
rows = extract.finish(rows)
ids = set(prov)
problems = []

stale = extract.restatement_check(maps, rows, ids)
if stale:
    problems.append(f"the data as it stands: {len(stale)} restated values differ, first {stale[0]}")

law = [m for m in maps if m["provision_id"] == "ua-law-1591-ix:a66-2" and "72 годин" in (m.get("parameter_uk") or "")]
if not law:
    problems.append("no ua-law-1591-ix:a66-2 link says «72 годин»: point the test at another restating row")
else:
    edited = [dict(m, parameter_uk=m["parameter_uk"].replace("72 годин", "48 годин")) if m in law else m for m in maps]
    hit = extract.restatement_check(edited, rows, ids)
    if len(hit) != len(law) or not all("48 годин" in h[1] and "ua-nbu-178-2022:el-003" in h[2] for h in hit):
        problems.append(f"«72» -> «48» in Law 1591-IX: expected {len(law)} hits, got {hit}")

# the reference reader: a full id, then bare ids of the same act; unknown ids are not taken
cited = extract.cited_provisions("(рядки ua-nbu-178-2022:el-003, el-014, el-999 і el-015)",
                                 {"ua-nbu-178-2022:el-003", "ua-nbu-178-2022:el-014", "ua-nbu-178-2022:el-015"})
if cited != ["ua-nbu-178-2022:el-003", "ua-nbu-178-2022:el-014"]:
    problems.append(f"cited_provisions: {cited}")
# units: «3 доби» restates «72 год»
if not extract._same_time((3, "day"), ("72", "hour")):
    problems.append("3 days should equal 72 hours")

print("parameters restatements: " + ("ok" if not problems else "; ".join(problems)))
sys.exit(1 if problems else 0)
