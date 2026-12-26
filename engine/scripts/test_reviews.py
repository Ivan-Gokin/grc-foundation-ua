#!/usr/bin/env python3
"""Regression test of `reviews.py ops` on a fixed review file (ua/tests/reviews/sample.csv): one link confirmed by two
reviewers, one called wrong with a proposed control, one «missing». Checks the ops it writes and that apply_ops
accepts them (dry run). The three links are real rows of mappings/ (Law 2075-IX Art. 8): if they change, the
verdicts become stale and the test says so; point the sample at other rows then."""
import json, subprocess, sys, tempfile
from pathlib import Path
from paths import COUNTRY, ENGINE, ROOT
with tempfile.TemporaryDirectory() as d:
    out = Path(d) / "ops.jsonl"
    r = subprocess.run([sys.executable, str(ENGINE / "engine/scripts/reviews.py"), "ops", "--dir", str(COUNTRY / "ua/tests/reviews"), "--out", str(out)],
                       cwd=ROOT, capture_output=True, text=True)
    ops = [json.loads(x) for x in out.read_text().splitlines() if x.strip()]
    kinds = [o["op"] for o in ops]
    problems = []
    if kinds != ["set_link", "add_link", "del_link"]:
        problems.append(f"ops {kinds}")
    if ops and ops[0]["set"] != {"review_status": "reviewed", "reviewed_by": "alice-r;bob-r"}:
        problems.append(f"set_link {ops[0]['set']}")
    if "1 to decide by hand" not in r.stderr:
        problems.append("the «missing» verdict is not listed for a person")
    a = subprocess.run([sys.executable, str(COUNTRY / "ua/tools/review/apply_ops.py"), str(ROOT), str(out), "--dry"], cwd=ROOT, capture_output=True, text=True)
    if "errors 0" not in a.stdout:
        problems.append("apply_ops: " + a.stdout.strip())
print("reviews ops: " + ("ok" if not problems else "; ".join(problems)))
sys.exit(1 if problems else 0)
