"""Extract the NIST SP 800-53 Rev. 5 control names for data/translations_sp800-53.csv.

Two editions are extracted; the machine translation (edition ai-mt-sp80053-2026-12) is written by hand and kept as is.

  nist-sp800-53r5      English titles of every control and control enhancement, from the official OSCAL catalog
                       (US Government work). Get it first, it is not kept in the repository (10 MB):
                         curl -sSfLo /tmp/sp80053.json https://raw.githubusercontent.com/usnistgov/oscal-content/main/nist.gov/SP800-53/rev5/json/NIST_SP-800-53_rev5_catalog.json
  ua-ndtzi-3.6-006-24  Ukrainian names from section 10 «Каталог заходів захисту» of НД ТЗІ 3.6-006-24
                       (ua/corpus/ua/ndtzi/ua-ndtzi-3.6-006-24.md, a copy of the cip.gov.ua PDF).

usage (from the repository root):
  python3 ua/tools/translations/extract_sp80053.py /tmp/sp80053.json            rewrite the two editions in the CSV
  python3 ua/tools/translations/extract_sp80053.py /tmp/sp80053.json --check    print the report only

Only names are taken, never the control text. For an enhancement only its own name is kept: НД ТЗІ writes
«(1) УПРАВЛІННЯ ОБЛІКОВИМИ ЗАПИСАМИ - АВТОМАТИЗОВАНЕ ...», NIST «Account Management | Automated ...»; the
parent's name before the dash is dropped, as the OSCAL catalog does. НД ТЗІ prints the headings in capitals:
base controls take the sentence-case name of Table 9.1 when it is the same text; other names are put into
sentence case, keeping in capitals only words the document itself writes in capitals in running text
(ІС, DNS, PKI ...), and short Latin abbreviations it does not write in lower case. A control the document marks «[Вилучено ...]» (or «Виключено», «Відкликано») gets withdrawn=yes.
"""
import csv
import json
import pathlib
import re
import sys
from collections import Counter

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[3] / "engine" / "scripts"))
from paths import CORPUS, DATA, ROOT  # noqa: E402
NDTZI = CORPUS / "ua" / "ndtzi" / "ua-ndtzi-3.6-006-24.md"
OUT = DATA / "translations_sp800-53.csv"
ED_EN, ED_UA = "nist-sp800-53r5", "ua-ndtzi-3.6-006-24"
FAMS = "AC AT AU CA CM CP IA IR MA MP PE PL PM PS PT RA SA SC SI SR".split()
# Cyrillic letters the document uses in place of Latin ones in identifiers (АС-2, ІА-5, РЕ-3, СР-9 ...)
LOOK = str.maketrans("АВСЕНІКМОРТХ", "ABCEHIKMOPTX")


def norm(s):
    return re.sub(r"\s+", " ", s).strip()


def catalog(path):
    """[(label, title, withdrawn)] in catalog order."""
    cat = json.load(open(path, encoding="utf-8"))["catalog"]
    out = []

    def walk(c):
        label = next(p["value"] for p in c.get("props", []) if p["name"] == "label" and p.get("class") != "zero-padded")
        wd = any(p["name"] == "status" and p["value"] == "withdrawn" for p in c.get("props", []))
        out.append((label, norm(c["title"]), wd))
        for e in c.get("controls", []):
            walk(e)

    for g in cat["groups"]:
        for c in g["controls"]:
            walk(c)
    return out, cat["metadata"].get("version", "")


def is_caps(s):
    letters = [ch for ch in s if ch.isalpha()]
    return len(letters) >= 2 and s == s.upper()


def fid(s):
    """A control id written with Cyrillic look-alikes -> Latin."""
    return s.translate(LOOK)


def ndtzi(text):
    lines = text.split("\n")
    # Table 9.1: sentence-case names of the base controls
    t91 = {}
    i0 = next(i for i, l in enumerate(lines) if l.startswith("Таблиця 9.1"))
    i1 = next(i for i, l in enumerate(lines) if re.match(r"^10 Каталог заходів захисту", l))
    for l in lines[i0:i1]:
        m = re.match(r"^([A-ZА-ЯІ]{2})-(\d+) (.+)$", l.strip())
        if m:
            t91[f"{fid(m.group(1))}-{m.group(2)}"] = norm(m.group(3))
    end = next(i for i, l in enumerate(lines) if l.strip() == "Додаток А" and i > i1)
    body = [l.strip() for l in lines[i1:end]]
    # how the document writes each word in running text: capitals kept only for words it writes in capitals there
    seen = Counter()
    for l in body:
        if is_caps(l):
            continue
        for w in re.findall(r"[\w’'-]+", l):
            if any(ch.isalpha() for ch in w):
                seen[(w.lower(), w.isupper() and len(w) > 1)] += 1

    def sentence(caps):
        words = re.split(r"(\s+|[-—–/«»(),.:;\"])", caps)
        out = []
        for w in words:
            if not w or not any(ch.isalpha() for ch in w):
                out.append(w)
                continue
            k = w.lower()
            short_latin = re.fullmatch(r"[A-Z]", w) or (re.fullmatch(r"[A-Z]{2,5}", w) and seen[(k, False)] <= seen[(k, True)])  # PIV-I, IDS
            out.append(w if short_latin or seen[(k, True)] > seen[(k, False)] else k)
        s = "".join(out)
        i = next((j for j, ch in enumerate(s) if ch.isalpha()), 0)
        return s[:i] + s[i].upper() + s[i + 1:]

    names, wd, notes = {}, {}, []
    parent = None  # (id, caps name)
    i = 0
    base_re = re.compile(r"^([A-ZА-ЯІ]{2})-(\d+)\s*([А-ЯІЇЄҐ][А-ЯІЇЄҐ’'].*)$")  # «CM-10ОБМЕЖЕННЯ ...»: the space is sometimes lost
    enh_re = re.compile(r"^\((\d+)\)\s+(.+)$")
    while i < len(body):
        l = body[i]
        mb, me = base_re.match(l), enh_re.match(l)
        head = None
        if mb and fid(mb.group(1)) in FAMS and is_caps(mb.group(3)):
            cid, head = f"{fid(mb.group(1))}-{mb.group(2)}", mb.group(3)
        elif me and parent and is_caps(me.group(2)):
            cid, head = f"{parent[0]}({me.group(1)})", me.group(2)
        if head is None:
            i += 1
            continue
        parts = [head]
        j = i + 1
        while j < len(body) and (is_caps(body[j]) or re.fullmatch(r"\d{1,3}", body[j])) and not base_re.match(body[j]) and not enh_re.match(body[j]):
            if not re.fullmatch(r"\d{1,3}", body[j]):
                parts.append(body[j])
            j += 1
        caps = norm(" ".join(parts))
        nxt = next((b for b in body[j:j + 6] if b and not re.fullmatch(r"\d{1,3}", b)), "")
        withdrawn = bool(re.match(r"^\[?(Вилучено|Виключено|Відкликано)", nxt))
        if "(" not in cid:
            parent = (cid, caps)
            t = t91.get(cid)
            name = t if t and t.lower().replace("’", "'") == caps.lower().replace("’", "'") else sentence(caps)
            if t and name != t:
                notes.append(f"{cid}: heading «{caps}» differs from Table 9.1 «{t}»")
        else:
            pc = parent[1]
            own = None
            for sep in (" - ", " – ", " — ", "- ", " -", "-"):
                if caps.startswith(pc + sep):
                    own = caps[len(pc + sep):]
                    break
            if own is None:
                m = re.match(r"^(.*?)\s*[-–—]\s+(.+)$", caps) or re.match(r"^(.*?)\s+[-–—]\s*(.+)$", caps)
                own = m.group(2) if m else caps
                if not m:  # the heading has only the enhancement's own name
                    notes.append(f"{cid}: no parent name before «{caps}»")
            name = sentence(own)
        if cid in names:
            notes.append(f"{cid}: heading seen twice; kept the first")
        else:
            names[cid], wd[cid] = name, withdrawn
        i = j
    return names, wd, notes


def main():
    cat_path = sys.argv[1]
    check = "--check" in sys.argv[2:]
    cat, version = catalog(cat_path)
    ids = [c[0] for c in cat]
    ua, ua_wd, notes = ndtzi(NDTZI.read_text(encoding="utf-8"))
    extra = [k for k in ua if k not in set(ids)]
    miss = [k for k in ids if k not in ua]
    print(f"OSCAL catalog {version}: {len(cat)} controls and enhancements, {sum(c[2] for c in cat)} withdrawn")
    print(f"НД ТЗІ 3.6-006-24: {len(ua)} names, {sum(ua_wd.values())} withdrawn; lacks {len(miss)}: {' '.join(miss)}")
    if extra:
        print("not in the catalog:", " ".join(extra))
    wd_diff = [k for k, _, w in cat if k in ua and ua_wd[k] != w]
    if wd_diff:
        print("withdrawn in one edition only:", " ".join(wd_diff))
    for n in notes:
        print("note:", n)
    if check:
        return
    keep = []
    if OUT.exists():
        keep = [r for r in csv.DictReader(open(OUT, encoding="utf-8")) if r["edition"] not in (ED_EN, ED_UA)]
    order = {k: n for n, k in enumerate(ids)}
    rows = [{"edition": ED_EN, "id": k, "name": t, "withdrawn": "yes" if w else ""} for k, t, w in cat]
    rows += [{"edition": ED_UA, "id": k, "name": ua[k], "withdrawn": "yes" if ua_wd[k] else ""} for k in ids if k in ua]
    rows += keep
    eds = {ED_EN: 0, ED_UA: 1}
    rows.sort(key=lambda r: (order.get(r["id"], 1e9), eds.get(r["edition"], 2), r["edition"]))
    with open(OUT, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["edition", "id", "name", "withdrawn"], lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {len(rows)} rows to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
