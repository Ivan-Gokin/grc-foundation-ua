#!/usr/bin/env python3
"""NIST SP 800-53 Rev. 5 links derived through NIST CSF 2.0 (issue #132; NIST IR 8278r1 §2.3.2, Derived Relationship
Mappings).

Inputs: two official NIST files, kept as downloaded in engine/catalogs/sp800-53/nist/, and the act → CSF / ISO mappings
(<country>/mappings/*.xlsx through engine/scripts/mapdata.py).

  CSF  = Cybersecurity_Framework_v2-0_Concept_Crosswalk_800-53_5_2_0_draft.xlsx   CSF 2.0 -> SP 800-53, release 5.2.0,
         DRAFT; a concept crosswalk: pairs only, no relationship types, strength and comments empty.
  ISO  = sp800-53r5-to-iso-27001-mapping-2022-OLIR-2023-10-12-UPDATED.xlsx           SP 800-53 -> ISO/IEC 27001:2022
         (OLIR); pairs only, no relationship column. Identifiers only are written out, no text.

Outputs (sorted, rerunnable):
  engine/catalogs/sp800-53/map_csf-2.0_sp800-53r5.csv        the CSF -> SP 800-53 bridge, every pair of CSF
  engine/catalogs/sp800-53/map_sp800-53r5_iso27001-2022.csv  SP 800-53 -> ISO 27001 pairs, our ISO ids (7.5.1 -> 7.5)
  <country>/data/sp800-53/derived_sp800-53r5.csv            provision -> SP 800-53, one row per pair:
      relationship  always «related_derived»: the CSF -> SP 800-53 link has no type, and by DRM a derived link takes
                    no type when one of its two links has none (so no subset/superset is inferred);
      via_csf       the CSF subcategories of the provision that lead to the control;
      via_iso       the ISO 27001 ids of the provision that the ISO file also links to the control (triangulation);
      triangulated  yes when both paths (act -> CSF -> SP 800-53 and act -> ISO -> SP 800-53) give the pair: a
                    candidate «primary» link; the rest is what a review of the bridge has to look at.
  Derived links are not mappings: they are not reviewed, do not enter the ISO/CSF SoA and keep the review status of
  nothing. Only links of type ∅ are skipped («—»).

Usage:
  python3 engine/tools/sp800-53/derive.py           write the three files and print counts
  python3 engine/tools/sp800-53/derive.py --check   fail if a file is not what the inputs give
"""
import csv
import io
import re
import sys
from pathlib import Path

import openpyxl

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
from paths import DATA  # noqa: E402
import mapdata  # noqa: E402

D = DATA / "sp800-53"
CSF_FILE = D / "nist" / "Cybersecurity_Framework_v2-0_Concept_Crosswalk_800-53_5_2_0_draft.xlsx"
ISO_FILE = D / "nist" / "sp800-53r5-to-iso-27001-mapping-2022-OLIR-2023-10-12-UPDATED.xlsx"
CSF_SOURCE = "NIST CSF 2.0 Concept Crosswalk to SP 800-53 Release 5.2.0 (draft)"
ISO_SOURCE = "NIST OLIR SP 800-53 Rev. 5 to ISO/IEC 27001:2022 (2023-10-12, updated)"
CSF_ID = re.compile(r"^[A-Z]{2}\.[A-Z]{2}(-\d{2})?$")   # subcategory, or a category (RS.MA)
SP_ID = re.compile(r"^([A-Z]{2})-0*(\d+)(?:\(0*(\d+)\))?$")


def sp_id(raw):
    """«PM-09», «PT-02(01)» -> «PM-9», «PT-2(1)»; a family «PT» stays; None if not a control id."""
    raw = str(raw or "").strip()
    if re.fullmatch(r"[A-Z]{2}", raw):   # a whole family («PT»), as NIST writes it
        return raw
    m = SP_ID.match(raw)
    if not m:
        return None
    return f"{m[1]}-{int(m[2])}" + (f"({int(m[3])})" if m[3] else "")


def read_csf():
    ws = openpyxl.load_workbook(CSF_FILE, read_only=True)["Relationships"]
    pairs, bad = set(), []
    for row in list(ws.iter_rows(values_only=True))[1:]:
        csf, ref = (str(row[0] or "").strip(), row[2])
        if not CSF_ID.match(csf) or ref is None:
            continue
        for part in re.split(r"[\n,;]+", str(ref)):
            if part.strip():
                s = sp_id(part)
                pairs.add((csf, s)) if s else bad.append(f"{csf}: {part.strip()!r}")
    return pairs, bad


def read_iso(iso_ids):
    wb = openpyxl.load_workbook(ISO_FILE, read_only=True)
    pairs, bad = set(), []
    for ws in wb.worksheets:
        if ws.title == "Definitions":
            continue
        for row in list(ws.iter_rows(values_only=True))[1:]:
            s, ref = sp_id(row[0]), str(row[3] or "").strip()
            if not s or not ref:
                continue
            for part in re.split(r"[\n,;]+", ref):
                iso = part.strip().rstrip(".")
                while iso and iso not in iso_ids and "." in iso:   # clause 7.5.1 -> 7.5 (our ids stop at 7.5)
                    iso = iso.rsplit(".", 1)[0]
                if iso in iso_ids:
                    pairs.add((s, iso))
                elif part.strip():
                    bad.append(f"{s}: {part.strip()!r}")
    return pairs, bad


def sort_key(sid):
    m = SP_ID.match(sid)
    return (m[1], int(m[2]), int(m[3] or 0)) if m else (sid, 0, 0)


def to_csv(header, rows):
    out = io.StringIO()
    w = csv.writer(out, lineterminator="\n")
    w.writerow(header)
    w.writerows(rows)
    return out.getvalue()


def main(check):
    iso_ids = {r["id"] for r in csv.DictReader(open(DATA / "controls_iso27001-2022.csv", encoding="utf-8"))}
    csf_pairs, bad_csf = read_csf()
    iso_pairs, bad_iso = read_iso(iso_ids)
    if bad_csf:
        sys.exit("unread CSF crosswalk cells: " + "; ".join(bad_csf[:10]))

    old = {(r["csf_id"], r["sp800_53_id"]) for r in csv.DictReader(open(D / "map_csf-2.0_sp800-53r5.csv", encoding="utf-8"))}
    bridge = sorted(csf_pairs, key=lambda p: (p[0], sort_key(p[1])))
    files = {
        "map_csf-2.0_sp800-53r5.csv": to_csv(["csf_id", "sp800_53_id", "relationship", "source"],
                                             [(c, s, "", CSF_SOURCE) for c, s in bridge]),
        "map_sp800-53r5_iso27001-2022.csv": to_csv(["sp800_53_id", "iso_id", "source"],
                                                   [(s, i, ISO_SOURCE) for s, i in sorted(iso_pairs, key=lambda p: (sort_key(p[0]), p[1]))]),
    }

    by_csf, by_iso = {}, {}
    for c, s in csf_pairs:
        by_csf.setdefault(c, set()).add(s)
    for s, i in iso_pairs:
        by_iso.setdefault(i, set()).add(s)

    fws = [r["id"] for r in csv.DictReader(open(DATA / "frameworks.csv", encoding="utf-8"))]
    _, links, errors = mapdata.read_all(fws)
    if errors:
        sys.exit("mappings: " + "; ".join(errors[:5]))
    prov_csf, prov_iso = {}, {}
    for m in links:
        if m["control_id"] in mapdata.NONE_CONTROL or m["relationship"] == "no_relationship":
            continue
        target = prov_csf if m["framework_id"] == "csf-2.0" else prov_iso if m["framework_id"] == "iso27001-2022" else None
        if target is not None:
            target.setdefault(m["provision_id"], set()).add(m["control_id"])

    rows = []
    for pid in sorted(prov_csf):
        derived = {}
        for c in prov_csf[pid]:
            for s in by_csf.get(c, ()):
                derived.setdefault(s, set()).add(c)
        for s in sorted(derived, key=sort_key):
            via_iso = sorted(i for i in prov_iso.get(pid, ()) if s in by_iso.get(i, ()))
            rows.append((pid, s, "related_derived", " ".join(sorted(derived[s])), " ".join(via_iso),
                         "yes" if via_iso else "no"))
    files["derived_sp800-53r5.csv"] = to_csv(
        ["provision_id", "sp800_53_id", "relationship", "via_csf", "via_iso", "triangulated"], rows)

    stale = [n for n, text in files.items() if not (D / n).exists() or (D / n).read_text(encoding="utf-8") != text]
    if check:
        if stale:
            sys.exit("out of date (run python3 engine/tools/sp800-53/derive.py): " + ", ".join(stale))
        return
    for n in stale:
        (D / n).write_text(files[n], encoding="utf-8")
    tri = sum(r[5] == "yes" for r in rows)
    print(f"bridge: {len(bridge)} pairs ({len(csf_pairs - old)} new: "
          f"{', '.join(f'{c}->{s}' for c, s in sorted(csf_pairs - old))}; {len(old - csf_pairs)} gone)")
    print(f"SP 800-53 -> ISO: {len(iso_pairs)} pairs ({len(bad_iso)} cells not an ISO id)")
    print(f"derived: {len(rows)} pairs for {len(prov_csf)} provisions; triangulated {tri} ({tri / max(len(rows), 1):.0%})")
    print("written: " + (", ".join(stale) or "nothing changed"))


if __name__ == "__main__":
    main("--check" in sys.argv[1:])
