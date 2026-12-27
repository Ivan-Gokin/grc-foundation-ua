#!/usr/bin/env python3
"""Validate the published data package with Frictionless: column types, allowed values, primary keys and foreign keys
of every CSV table described in _site/data/datapackage.json (issue #186).

    pip install frictionless==5.21.0
    python3 engine/scripts/build.py && python3 engine/scripts/check_package.py [_site/data]

Non-tabular resources (the Excel workbook, eli.jsonld, the CISO Assistant zip) are skipped. Exits 1 on any error.
"""
import collections
import json
import os
import sys
import tempfile
from pathlib import Path

import frictionless

data = Path(sys.argv[1] if len(sys.argv) > 1 else "_site/data").resolve()
pkg = json.loads((data / "datapackage.json").read_text(encoding="utf-8"))
pkg["resources"] = [r for r in pkg["resources"] if r.get("path", "").endswith(".csv")]

# Frictionless resolves resource paths against the descriptor's folder and refuses absolute paths
fd, tmp = tempfile.mkstemp(suffix=".json", dir=data)
try:
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(pkg, f, ensure_ascii=False)
    report = frictionless.Package(tmp).validate()
finally:
    os.unlink(tmp)

bad = [t for t in report.tasks if not t.valid]
for t in bad:
    kinds = collections.Counter(e.type for e in t.errors)
    print(f"{t.name}: {dict(kinds)}")
    for e in t.errors[:5]:
        print(f"  {e.message[:300]}")
print(f"data package: {len(report.tasks)} tables, {len(bad)} with errors")
sys.exit(1 if bad else 0)
