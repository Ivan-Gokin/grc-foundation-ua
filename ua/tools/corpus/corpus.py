#!/usr/bin/env python3
"""The corpus: texts of the documents in the register, kept in corpus/ next to the data that cites them.

What goes in (ua/corpus/README.md has the rules):
  - only documents that are public AND may be republished, taken from their official source: Ukrainian
    official documents (laws, resolutions, orders, NBU acts, SSSCIP normative documents);
  - not standards (DSTU, ISO, ETSI): they are sold, even when a copy is found online;
  - not NATO or other foreign documents until their reuse terms are checked: the ledger records where the
    copy came from (`text=metadata`), the text stays out;
  - not the SSSCIP standards (СТД, type ssscip_std): free on csi.cip.gov.ua, but the state owns them through
    ДНДІ ТКЗІ (CMU Resolution No. 1424, Procedure item 4), so they are ledger-only like NATO documents;
  - never restricted documents (ДСК, ВСТ, classified);
  - court decisions only for the cards in ua/data/case_law.csv, with people's names replaced («ОСОБА_n»): the court
    register replaces most of them, the rest by hand after `add` (parties, directors, investigators; judges and
    representatives stay), with a line at the head of the text and a note in the ledger. They are not acts of the
    register (sources.csv) and set no requirements.

ua/corpus/index.csv is the ledger: one row per copy we obtained (a document may have several files: the order
and its annexes), with the official URL, where the copy actually came from, when, the edition, the sha256 of
the original file and whether its text is published here. Each published text is corpus/<group>/<id>[.<part>].md:
a YAML header with the same fields, then the plain text. The shared folders (eu/, nato/, intl/: country.txt) have a
ledger of their own beside their texts; the tool finds the right one by the act.

  python3 ua/tools/corpus/corpus.py add ID FILE --url URL [--from URL] [--retrieved YYYY-MM-DD] [--edition ...]
                                        [--part NAME] [--title ...] [--text metadata] [--note ...]
      extract the text of FILE (rada print .html, .docx, .pdf with pdftotext, .doc and .rtf with LibreOffice, .txt)
      and record it; with --text metadata only the ledger row is written
  python3 ua/tools/corpus/corpus.py import ZIP [--apply] [--all]
      read the zip saved by the refresh bookmarklet (ua/tools/corpus/refresh.js, installed from
      <site>/tools/corpus-refresh.html): report which texts changed edition (zakon.rada) or file (cip.gov.ua) and
      which provisions rest on them; --apply re-adds the changed texts (with --all, every text in the zip)
  python3 ua/tools/corpus/corpus.py check       ledger, files and register agree; nothing that must stay out is in
  python3 ua/tools/corpus/corpus.py ledger OUT  the source ledger workbook (build.py calls this)

It is this country's own tool: which kinds of documents may be published, and how its official sites lay out a page.
"""
import argparse
import csv
import datetime as dt
import hashlib
import html
import json
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "engine" / "scripts"))
from paths import CORPUS, DATA, FOLDERS, ROOT, home, workbooks  # noqa: E402
INDEX = CORPUS / "index.csv"  # to read: the ledgers of this country and the shared folders as one; write_index() writes each
FIELDS = ["source_id", "part", "file", "title", "url", "retrieved_from", "retrieved", "edition", "sha256", "format",
          "text", "note"]
# register type -> folder; types that never get text
GROUP = {"law": "ua/law", "presidential_decree": "ua/president", "cmu_resolution": "ua/cmu", "cmu_order": "ua/cmu",
         "nbu_resolution": "ua/nbu", "ssscip_order": "ua/ssscip", "nd_tzi": "ua/ndtzi", "sbu_order": "ua/other",
         "energy_order": "ua/other", "nerc_resolution": "ua/other", "nuclear_order": "ua/other", "health_order": "ua/other",
         "moj_order": "ua/other", "other_order": "ua/other", "ombudsman_order": "ua/other", "nccc_decision": "ua/other",
         "guidance": "ua/other", "ua_bill": "ua/bills", "international_agreement": "intl",
         "nato_policy": "nato", "eu_act": "eu", "eu_proposal": "eu", "ssscip_std": "ua/std", "court_decision": "ua/court"}
NO_TEXT_TYPES = {"dstu": "стандарт: тексти стандартів продаються, не публікуємо", "vst": "відомчий стандарт з обмеженим доступом"}
METADATA_ONLY_TYPES = {"nato_policy": "умови повторного поширення документів НАТО не перевірено",
                       "ssscip_std": "стандарт Держспецзв'язку (СТД): права на текст належать державі в особі ДНДІ ТКЗІ — лише облік, текст не публікуємо",
                       "ua_bill": "законопроєкт: ще не акт органу влади, текст не публікуємо; документи — на картці законопроєкту"}
TEXT_VALUES = {"published", "metadata"}
SHEET = {"ua/law": "Закони", "ua/president": "Укази Президента", "ua/cmu": "КМУ", "ua/nbu": "НБУ", "ua/ssscip": "Держспецзв'язку",
         "ua/ndtzi": "НД ТЗІ", "ua/other": "Інші органи", "ua/bills": "Законопроєкти", "intl": "Міжнародні договори",
         "nato": "НАТО", "eu": "ЄС", "ua/std": "Стандарти", "ua/court": "Рішення судів", "other": "Інше"}


def read_index():
    if not INDEX.exists():
        return []
    with INDEX.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def write_index(rows):
    """Every row into the ledger of its act's folder, and into the joined copy this run reads."""
    rows.sort(key=lambda r: (r["source_id"], r["part"]))
    files = {d / "corpus" / "index.csv": [r for r in rows if home(r["source_id"]) == d] for d in FOLDERS}
    for path, own in {**files, INDEX: rows if INDEX not in files else files[INDEX]}.items():
        if not own and not path.exists():
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("w", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, fieldnames=FIELDS, lineterminator="\n")
            w.writeheader()
            w.writerows({k: r.get(k, "") for k in FIELDS} for r in own)


def court_decisions():
    """The decisions the cards of case_law.csv rest on, in the shape of the register's rows."""
    return {r["id"]: {"id": r["id"], "register_no": "", "type": "court_decision", "domain": "", "status": "", "text_access": "public",
                      "title_uk": f"Постанова {r['court']} від {'.'.join(reversed(r['adjudicated'].split('-')))} у справі № {r['cause_num']}",
                      "short_ref_uk": f"№ {r['cause_num']}", "adopted": r["adjudicated"], "url": r["url"], "comment_uk": ""}
            for r in _csv("case_law.csv")}


def register():
    """Every document that may have a row in the ledger: the acts of the register and the court decisions."""
    with (DATA / "sources.csv").open(encoding="utf-8", newline="") as f:
        return {**{r["id"]: r for r in csv.DictReader(f)}, **court_decisions()}


# ---- text extraction -------------------------------------------------------------------------------------

class _Text(HTMLParser):
    BLOCK = {"p", "div", "br", "h1", "h2", "h3", "h4", "li", "tr", "table", "pre"}

    def __init__(self):
        super().__init__()
        self.out, self.skip = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "title"):
            self.skip += 1
        if tag in self.BLOCK:
            self.out.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style", "title"):
            self.skip -= 1
        if tag in self.BLOCK:
            self.out.append("\n")
        elif tag in ("td", "th"):  # EUR-Lex lays out numbered points as table cells: "(a)" | text
            self.out.append(" ")

    def handle_data(self, data):
        if not self.skip:
            self.out.append(data)


def tidy(text):
    text = text.replace("\ufeff", "").replace("\xa0", " ").replace("\r", "")
    text = re.sub(r"[ \t]+", " ", text)
    text = "\n".join(line.strip() for line in text.split("\n"))
    return re.sub(r"\n{3,}", "\n\n", text).strip() + "\n"


def from_html(raw):
    """zakon.rada.gov.ua print pages (see from_rada_html); otherwise the whole document text (EUR-Lex TXT/HTML)."""
    if "Постійна адреса".encode() in raw:
        return from_rada_html(raw)
    p = _Text()
    p.feed(raw.decode("utf-8", "replace"))
    text = tidy(html.unescape("".join(p.out)))
    # EUR-Lex puts a point's label and its text in separate table cells: "(a)\n\ntext" -> "(a) text"
    return re.sub(r"(?m)^(\([a-z0-9]{1,5}\)|\d{1,3}\.|—|–)\n+(?=\S)", r"\1 ", text), ""


def from_rada_html(raw):
    """zakon.rada.gov.ua print page: from the issuing body's heading to before «Постійна адреса»; the edition line."""
    p = _Text()
    p.feed(raw.decode("utf-8", "replace"))
    t = tidy(html.unescape("".join(p.out)))
    ed = re.search(r"Редакція від (\d\d\.\d\d\.\d{4})(?:, підстава\s*[-—]\s*(\S+))?", t)
    edition = f"ред. {ed.group(1)}" + (f", підстава — {ed.group(2)}" if ed and ed.group(2) else "") if ed else ""
    lines = t.split("\n")
    start = next((i for i, l in enumerate(lines) if re.fullmatch(r"(ЗАКОН УКРАЇНИ|КАБІНЕТ МІНІСТРІВ УКРАЇНИ|УКАЗ ПРЕЗИДЕНТА УКРАЇНИ|"
                                                                r"НАЦІОНАЛЬНИЙ БАНК УКРАЇНИ|ПРАВЛІННЯ НАЦІОНАЛЬНОГО БАНКУ УКРАЇНИ|"
                                                                r"[А-ЯІЇЄҐ'’ ,]{12,}|УГОДА.*|КОНВЕНЦІЯ.*)", l.strip())), 0)
    end = next((i for i, l in enumerate(lines) if l.startswith("Постійна адреса")), len(lines))
    return tidy("\n".join(lines[start:end])), edition


def from_docx(raw):
    W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
    with zipfile.ZipFile(__import__("io").BytesIO(raw)) as z:
        root = ET.fromstring(z.read("word/document.xml"))
    paras = []
    for p in root.iter(W + "p"):
        s = "".join(e.text or ("\t" if e.tag == W + "tab" else "") for e in p.iter() if e.tag in (W + "t", W + "tab"))
        if s.strip():
            paras.append(s)
    return tidy("\n".join(paras))


def from_pdf(path, ocr=False):
    if not shutil.which("pdftotext"):
        sys.exit("pdftotext (poppler-utils) is needed for PDF files")
    if not ocr:
        return tidy(subprocess.run(["pdftotext", "-layout", str(path), "-"], check=True, capture_output=True).stdout.decode("utf-8", "replace"))
    # a scan: render the pages and recognise them (tesseract with the ukr model; TESSDATA_PREFIX may point to it)
    if not (shutil.which("pdftoppm") and shutil.which("tesseract")):
        sys.exit("--ocr needs pdftoppm and tesseract with the ukr language model")
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["pdftoppm", "-r", "300", "-gray", "-png", str(path), f"{tmp}/p"], check=True, capture_output=True)
        pages = []
        for img in sorted(Path(tmp).glob("p*.png")):
            pages.append(subprocess.run(["tesseract", str(img), "-", "-l", "ukr+eng", "--psm", "4"], check=True,
                                        capture_output=True).stdout.decode("utf-8", "replace"))
        return tidy("\n\n".join(pages))


def from_doc(path):
    office = shutil.which("soffice") or shutil.which("libreoffice")
    if not office:
        sys.exit("LibreOffice is needed for .doc and .rtf files")
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([office, "--headless", "--convert-to", "txt:Text (encoded):UTF8", "--outdir", tmp, str(path)],
                       check=True, capture_output=True, timeout=300)
        out = next(Path(tmp).glob("*.txt"))
        return tidy(out.read_text(encoding="utf-8", errors="replace"))


def extract(path, ocr=False):
    raw = path.read_bytes()
    ext = path.suffix.lower()
    if ext in (".html", ".htm"):
        return (*from_html(raw), "html")
    if ext == ".docx":
        return from_docx(raw), "", "docx"
    if ext == ".pdf":
        return from_pdf(path, ocr), "", "pdf"
    if ext in (".doc", ".rtf"):
        return from_doc(path), "", ext[1:]
    if ext == ".txt":
        return tidy(raw.decode("utf-8", "replace")), "", "txt"
    sys.exit(f"unsupported file type: {path.name}")


# ---- add / check / ledger --------------------------------------------------------------------------------

def yaml_str(v):
    return '"' + str(v).replace("\\", "\\\\").replace('"', '\\"') + '"'


def add(a):
    reg = register()
    if a.id not in reg:
        sys.exit(f"{a.id}: not in data/sources.csv of any folder")
    src = reg[a.id]
    text_mode = a.text or ("metadata" if src["type"] in METADATA_ONLY_TYPES else "published")
    if not a.file and text_mode != "metadata":
        sys.exit(f"{a.id}: a file is needed unless --text metadata")
    path = Path(a.file) if a.file else None
    sha = hashlib.sha256(path.read_bytes()).hexdigest() if path else ""  # a ledger-only row may record a source without a copy
    if src["type"] in NO_TEXT_TYPES or src["text_access"] != "public":
        sys.exit(f"{a.id}: {NO_TEXT_TYPES.get(src['type'], 'access ' + src['text_access'])} — not added")
    group = GROUP.get(src["type"], "other")
    part = a.part or ""
    rel = ""
    edition = a.edition or ""
    fmt = path.suffix.lower().lstrip(".") if path else ""
    if text_mode == "published":
        text, ed_found, fmt = extract(path, a.ocr)
        edition = edition or ed_found
        if len(text) < 200:
            sys.exit(f"{a.id}: extracted only {len(text)} characters (scanned PDF or script-loaded page?)")
        rel = f"{group}/{a.id}{'.' + part if part else ''}.md"
        head = {"source_id": a.id, "part": part, "title": a.title or src["title_uk"] or src["short_ref_uk"], "url": a.url,
                "retrieved_from": a.from_ or a.url, "retrieved": a.retrieved, "edition": edition, "sha256": sha, "format": fmt}
        out = CORPUS.place(rel, home(a.id))
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text("---\n" + "".join(f"{k}: {yaml_str(v)}\n" for k, v in head.items()) + "---\n\n" + text, encoding="utf-8")
    rows = [r for r in read_index() if not (r["source_id"] == a.id and r["part"] == part)]
    rows.append({"source_id": a.id, "part": part, "file": rel, "title": a.title or src["title_uk"] or src["short_ref_uk"],
                 "url": a.url, "retrieved_from": a.from_ or a.url, "retrieved": a.retrieved, "edition": edition, "sha256": sha,
                 "format": fmt, "text": text_mode, "note": a.note or METADATA_ONLY_TYPES.get(src["type"], "") if text_mode == "metadata"
                 else a.note or ("скан: текст розпізнано OCR, можливі помилки розпізнавання" if a.ocr else "")})
    write_index(rows)
    print(f"{a.id}{'/' + part if part else ''}: {text_mode}{' -> ' + (CORPUS / rel).relative_to(ROOT).as_posix() if rel else ''}")


def import_zip(a):
    """The refresh bookmarklet's zip: manifest.json and the fetched files. Report first; change corpus/ only with --apply."""
    zf = zipfile.ZipFile(a.zip)
    man = json.loads(zf.read("manifest.json"))
    if man.get("tool") != "kreslenyk-corpus-refresh":
        sys.exit(f"{a.zip}: not a corpus refresh zip (manifest.json tool={man.get('tool')!r})")
    index = {(r["source_id"], r["part"]): r for r in read_index()}
    reg = register()
    # how many provisions of the mapping workbooks rest on each act (their readable copies, mappings/*.csv)
    provs = {}
    for f in (w.with_suffix(".csv") for w in workbooks().values()):
        with open(f, encoding="utf-8-sig", newline="") as fh:
            for pid in {r.get("id", "") for r in csv.DictReader(fh)} - {""}:
                provs[pid.split(":")[0]] = provs.get(pid.split(":")[0], 0) + 1
    tmp = Path(tempfile.mkdtemp(prefix="corpus-import-"))
    counts = {"changed": 0, "same": 0, "error": 0}
    todo = []
    print(f"{a.zip}: {man['host']}, {man['created'][:10]}, {len(man['items'])} texts checked ({man['mode']} saved)")
    for it in man["items"]:
        key = (it["source_id"], it.get("part") or "")
        row = index.get(key)
        label = it["source_id"] + (f"/{key[1]}" if key[1] else "")
        st = it.get("status", "error")
        if not row:
            print(f"  ?  {label}: not in ua/corpus/index.csv, skipped")
            continue
        if st == "error":
            counts["error"] += 1
            print(f"  !  {label}: {it.get('error', 'error')}")
            continue
        # re-read the edition here with the same extraction corpus.py uses, rather than trust the browser's
        path = None
        if it.get("file"):
            path = tmp / it["file"]
            path.write_bytes(zf.read(it["file"]))
            if path.suffix == ".html":
                _, ed = from_html(path.read_bytes())
                it["edition_now"] = ed
                st = "same" if ed == row["edition"] else "changed"
        counts[st] += 1
        if st == "changed":
            src = reg.get(it["source_id"], {})
            what = (f"{row['edition'] or '—'} -> {it.get('edition_now') or '—'}" if "edition_now" in it
                    else f"file changed (sha256 {row['sha256'][:12]} -> {it.get('sha256_now', '')[:12]})")
            checked = src.get("checked_edition", "")
            print(f"  *  {label}: {what}; {provs.get(it['source_id'], 0)} provisions rest on it"
                  + (f"; mappings checked against: {checked}" if checked else ""))
        if path and (st == "changed" or a.all):
            todo.append((it, row, path))
    print(f"changed {counts['changed']}, unchanged {counts['same']}, errors {counts['error']}")
    if not a.apply:
        if todo:
            print(f"run again with --apply to update {len(todo)} texts in corpus/; then re-check the mappings of the changed acts "
                  "and their checked_edition in ua/data/sources.csv")
        return 0
    for it, row, path in todo:
        add(argparse.Namespace(id=it["source_id"], file=str(path), url=row["url"], from_=row["retrieved_from"],
                               retrieved=it.get("fetched") or dt.date.today().isoformat(), edition=None, part=row["part"],
                               title=row["title"], text=None, note=row["note"] or None, ocr="OCR" in (row["note"] or "")))
    print(f"updated {len(todo)} texts; review the diff (git diff ua/corpus/) and the mappings of the changed acts")
    return 0


def check():
    reg = register()
    rows = read_index()
    errors = []
    seen = set()
    for r in rows:
        key = (r["source_id"], r["part"])
        where = f"{home(r['source_id']).name}/corpus/index.csv {r['source_id']}"
        if key in seen:
            errors.append(f"{where}: duplicate part {r['part']!r}")
        seen.add(key)
        src = reg.get(r["source_id"])
        if not src:
            errors.append(f"{where}: not in data/sources.csv")
            continue
        if r["text"] not in TEXT_VALUES:
            errors.append(f"{where}: text must be one of {sorted(TEXT_VALUES)}")
        if not re.fullmatch(r"[0-9a-f]{64}", r["sha256"]) and not (r["text"] == "metadata" and not r["format"] and not r["sha256"]):
            errors.append(f"{where}: sha256 of the original is missing (only a ledger-only row without a copy may leave it and format empty)")
        if not re.fullmatch(r"\d{4}-\d\d-\d\d", r["retrieved"]):
            errors.append(f"{where}: retrieved date YYYY-MM-DD is missing")
        if not r["url"].startswith("http") or not r["retrieved_from"].startswith("http"):
            errors.append(f"{where}: url and retrieved_from must be web addresses")
        if r["text"] == "published":
            if src["type"] in NO_TEXT_TYPES or src["type"] in METADATA_ONLY_TYPES:
                errors.append(f"{where}: {src['type']} texts are not published ({NO_TEXT_TYPES.get(src['type']) or METADATA_ONLY_TYPES[src['type']]})")
            if src["text_access"] != "public":
                errors.append(f"{where}: text_access is {src['text_access']}, the text must stay out")
            f = CORPUS.place(r["file"], home(r["source_id"]))
            if not r["file"] or not f.exists():
                errors.append(f"{where}: file {r['file']!r} is missing")
            elif f'source_id: "{r["source_id"]}"' not in f.read_text(encoding="utf-8")[:2000]:
                errors.append(f"{where}: {r['file']} header does not name {r['source_id']}")
        elif r["file"]:
            errors.append(f"{where}: a metadata-only row has no file")
    listed = {r["file"] for r in rows if r["file"]}
    for rel, f in CORPUS.texts().items():
        if rel not in listed:
            errors.append(f"{f.relative_to(ROOT).as_posix()}: not in the index.csv of its folder")
    for e in errors:
        print("ERROR:", e)
    print(f"corpus: {len(rows)} ledger rows, {len(listed)} texts, {len(errors)} errors")
    return 1 if errors else 0


def _csv(name):
    with (DATA / name).open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def ledger(out):
    """The source ledger, laid out like the owner's list of acts: every register entry, what it is, to whom it
    applies, where its text comes from and whether the project holds it. One sheet for all, one per document group."""
    import openpyxl
    from openpyxl.styles import Alignment, Font, PatternFill
    reg = list(register().values())
    types = {"court_decision": {"label_uk": "Рішення суду"}, **{t["id"]: t for t in _csv("source_types.csv")}}
    sectors = {t["id"]: t["label_uk"] for t in _csv("sectors.csv")}
    applies = {}
    for a in _csv("applicability.csv"):
        label = sectors.get(a["sector_id"], a["sector_id"]) + (f" (крім: {sectors.get(a['except'], a['except'])})" if a.get("except") else "")
        applies.setdefault(a["source_id"], []).append(label)
    copies = {}
    for r in read_index():
        copies.setdefault(r["source_id"], []).append(r)
    head = ["№", "ID", "Джерело вимог", "Тип документа", "Категорія", "Застосовність", "Дата прийняття", "Статус",
            "Доступ до тексту", "Офіційне посилання", "Звідки взято текст", "Редакція", "Отримано", "SHA-256 оригіналу",
            "Текст у проєкті", "Коментар"]
    widths = [6, 24, 56, 22, 14, 30, 12, 11, 12, 38, 38, 24, 11, 18, 34, 36]
    sheets = {"Усі джерела": []}
    order = lambda s: (int(s["register_no"]) if s["register_no"].isdigit() else 9999, s["id"])
    for s in sorted(reg, key=order):
        for c in copies.get(s["id"]) or [{}]:
            if s["type"] in NO_TEXT_TYPES:
                held = "ні — " + NO_TEXT_TYPES[s["type"]]
            elif s["text_access"] != "public":
                held = "ні — обмежений доступ"
            elif not c:
                held = "ще не зібрано"
            elif c["text"] == "metadata":
                held = "лише облік — " + (c["note"] or METADATA_ONLY_TYPES.get(s["type"], ""))
            else:
                held = "corpus/" + c["file"]
            line = [int(s["register_no"]) if s["register_no"].isdigit() else s["register_no"],
                    s["id"] + (f" · {c['part']}" if c.get("part") else ""), s["title_uk"] or s["short_ref_uk"],
                    types.get(s["type"], {}).get("label_uk", s["type"]), s["domain"], "; ".join(applies.get(s["id"], [])),
                    s["adopted"], s["status"], s["text_access"], c.get("url") or s["url"], c.get("retrieved_from", ""),
                    c.get("edition") or s.get("checked_edition", ""), c.get("retrieved", ""), (c.get("sha256") or "")[:16],
                    held, c.get("note") if c.get("text") == "published" else s.get("comment_uk", "")]
            sheets["Усі джерела"].append(line)
            sheets.setdefault(SHEET[GROUP.get(s["type"], "other")] if s["type"] not in NO_TEXT_TYPES else "Стандарти", []).append(line)
    wb = openpyxl.Workbook()
    about = wb.active
    about.title = "Про облік"
    for line in ["Облік джерел Кресленика",
                 f"Сформовано {dt.date.today().isoformat()} з ua/data/sources.csv (реєстр) і ua/corpus/index.csv (звідки взято тексти).",
                 "«Офіційне посилання» — де документ опубліковано офіційно. «Звідки взято текст» — звідки саме отримано копію, з якої витягнуто текст "
                 "(для документів НАТО це сайти національних органів безпеки й командувань НАТО, бо nato.int публікує не все).",
                 "«SHA-256 оригіналу» — перші 16 знаків хешу файлу, з якого витягнуто текст: за ним можна перевірити, що копія та сама.",
                 "«Текст у проєкті» — шлях до тексту в репозиторії. У проєкті лише тексти, публічно й законно доступні з офіційних джерел. "
                 "Стандартів (ДСТУ, ISO, ВСТ) і документів з обмеженим доступом немає. Документи НАТО — лише облік, доки не перевірено умови їх повторного поширення.",
                 "Далі — аркуш з усіма джерелами й аркуші за групами документів (закони, КМУ, НБУ, Держспецзв'язку, НД ТЗІ, НАТО, ЄС, стандарти тощо).",
                 "Правила й порядок додавання: ua/corpus/README.md. Таблицю генерує ua/tools/corpus/corpus.py ledger; редагуються ua/data/sources.csv і ua/corpus/index.csv."]:
        about.append([line])
    about["A1"].font = Font(bold=True, size=13)
    about.column_dimensions["A"].width = 140
    for row in about.iter_rows():
        for c in row:
            c.alignment = Alignment(wrap_text=True, vertical="top")
    fill = PatternFill("solid", fgColor="E8E9F6")
    for title, lines in sheets.items():
        ws = wb.create_sheet(title[:31])
        ws.append(head)
        for line in lines:
            ws.append(line)
        for i, w in enumerate(widths, start=1):
            ws.column_dimensions[openpyxl.utils.get_column_letter(i)].width = w
        for c in ws[1]:
            c.font, c.fill = Font(bold=True), fill
        for row in ws.iter_rows(min_row=2):
            for c in row:
                c.alignment = Alignment(wrap_text=True, vertical="top")
        ws.freeze_panes = "C2"
        ws.auto_filter.ref = ws.dimensions
    wb.save(out)
    return len(sheets["Усі джерела"])


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("add")
    p.add_argument("id")
    p.add_argument("file", nargs="?", help="the original file; may be left out for a ledger-only row with no copy")
    p.add_argument("--url", required=True)
    p.add_argument("--from", dest="from_")
    p.add_argument("--retrieved", default=dt.date.today().isoformat())
    p.add_argument("--edition")
    p.add_argument("--part")
    p.add_argument("--title")
    p.add_argument("--text", choices=sorted(TEXT_VALUES))
    p.add_argument("--note")
    p.add_argument("--ocr", action="store_true", help="the PDF is a scan: recognise its text (tesseract, ukr+eng)")
    p = sub.add_parser("import")
    p.add_argument("zip")
    p.add_argument("--apply", action="store_true", help="update corpus/ (default: report only)")
    p.add_argument("--all", action="store_true", help="with --apply: re-add every text in the zip, not only the changed ones")
    sub.add_parser("check")
    p = sub.add_parser("ledger")
    p.add_argument("out")
    a = ap.parse_args(argv)
    if a.cmd == "add":
        add(a)
        return 0
    if a.cmd == "import":
        return import_zip(a)
    if a.cmd == "check":
        return check()
    print(f"ledger: {ledger(a.out)} rows -> {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
