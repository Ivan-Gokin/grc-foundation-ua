#!/usr/bin/env python3
"""Provisions of the baseline profiles that restate the same SP 800-53 controls but carry different mappings.

usage: python3 ua/tools/review/siblings.py            run from anywhere; reads mappings/*.xlsx, changes nothing

SSSCIP Orders 409, 419 and 843 restate the controls of ND TZI 3.6-006-24, so an action built on the same controls
should be mapped the same way, unless one order's text says more. Prints, for every pair of orders, the controls that the
provision with the narrower (or equal) set of SP 800-53 controls has and the other order lacks. A line is a question,
not an error: the reasons for the differences left are in docs/review-2026-12-24/checks.md.
"""
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "engine" / "scripts"))
import mapdata  # noqa: E402

ACT = re.compile(r"ua-ssscip-(409|419|843)-2025:bp-\d+$")
FRAMEWORKS = ("iso27001-2022", "csf-2.0")


def main():
    provisions, mappings, _ = mapdata.read_all(list(FRAMEWORKS))
    rows, notes, text = defaultdict(set), defaultdict(str), {}
    for p in provisions:
        if ACT.match(p["id"]):
            text[p["id"]] = p["summary_uk"]
            notes[p["id"]] = p["notes"]
    for m in mappings:
        if m["provision_id"] in text:
            notes[m["provision_id"]] += " " + m["notes_uk"]
            if m["control_id"] and m["control_id"] not in mapdata.NONE_CONTROL:
                rows[m["provision_id"], m["framework_id"]].add(m["control_id"])
    base = {}
    for pid, t in notes.items():
        cited = " ".join(re.findall(r"Захо\w+ НД ТЗІ[^:]*:\s*([^.]*)\.", t)).replace(" (", "(")
        base[pid] = set(re.findall(r"[A-Z]{2}-\d+(?:\(\d+\))?", cited))
    n = 0
    for a in sorted(base, key=lambda p: (p.split(":")[0], int(p.rsplit("-", 1)[1]))):
        for act in sorted({p.split(":")[0] for p in base} - {a.split(":")[0]}):
            # every action of the other order that shares a control, if one of them covers all of a's controls
            other = [p for p in base if p.startswith(act + ":") and base[p] & base[a]]
            if not base[a] or not any(base[a] <= base[p] for p in other):
                continue
            for fw in FRAMEWORKS:
                extra = rows[a, fw] - set().union(*(rows[p, fw] for p in other))
                if extra:
                    n += 1
                    print(f"{a[10:]} [{' '.join(sorted(base[a]))[:60]}] has {', '.join(sorted(extra))}; "
                          f"not in {', '.join(p[10:] for p in other)}\n    {text[a][:160]}")
    print(f"{n} differences")


if __name__ == "__main__":
    main()
