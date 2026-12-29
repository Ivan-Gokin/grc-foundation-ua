#!/usr/bin/env python3
"""Build the site into _site/ for GitHub Pages. CI runs it on every push to main and publishes the result.

What it adds to the files kept in the repository (nothing generated is stored in git):
  data/provisions.csv, data/mappings.csv   from the workbooks in mappings/*.xlsx
  data/eli.jsonld                          the register and chains as ELI metadata (JSON-LD):
                                           ELI ontology 1.5 and, for bills and EU proposals, ELI-DL
  data/<name>.xlsx                          one readable workbook for people: register, chains and
                                           mappings with names and texts joined in
  data/sources-ledger.xlsx, corpus-index.csv  the source ledger: where each text in corpus/ came from
  oscal/                                   OSCAL 1.2.3 catalogs and mapping collections (engine/scripts/oscal.py) and a zip of them
  packs/                                   the jurisdiction packs (engine/scripts/packs.py, engine/spec/pack-v0.md) and a zip of them
  laws/, en/laws/, llms.txt, sitemap.xml,  the site without JavaScript and for search engines and AI agents
  robots.txt                               (engine/scripts/static_pages.py); "indexing" in data/meta.json is the switch
  data/review_priority.csv                 how much of each act a person has checked and the order to review the
                                           acts in (engine/scripts/review_priority.py)
  feeds/laws/, feeds/acts/                 Atom feeds of changes: per sector (engine/scripts/updates.py) and per act
                                           (engine/scripts/act_feeds.py)
  data/SHA256SUMS                          the sha256 of every data file (data/, oscal/, packs/), for sha256sum -c;
                                           CI attests it (SECURITY.md). Written last.
Every page gets its Content-Security-Policy (engine/scripts/csp.py), and a published CSV cell that a spreadsheet would run
as a formula stops the build (mapdata.formula_cells, SECURITY.md).

ELI notes: every source is an eli:LegalResource (bills and EU proposals are eli:Work). Official ELIs
(EU acts) are absolute; the project's ELI-pattern identifiers are written relative to the file
("../eli/<country>/..."), so they resolve against the published site. Links that start from a draft are
written as eli-dl:foresees_change_of, except eli-dl:adopts. Titles: eli:title on a LegalExpression in
the official language; this project's translations go to rdfs:label only.

Usage:  python3 engine/scripts/build.py            # then: python3 engine/scripts/serve.py
"""
import csv
import datetime as dt
import hashlib
import html
import io
import json
import os
import re
import shutil
import urllib.parse
import zipfile
from pathlib import Path

import openpyxl
import yaml
from openpyxl.styles import Alignment, Font, PatternFill

import act_feeds
import export_ciso_assistant
import digest
import mapdata
import oscal
import packs
import quality
import review_priority
import reviews
import scenarios
import static_pages
import updates

from paths import CONTENT, CORPUS, COUNTRY, DATA, ENGINE, MAPPINGS, NAME, ROOT, SITE, fill, rules, scenarios_on, scenarios_state, trim, workbooks
OUT = SITE
# what the site takes as it is; data/ is the country's tables and the engine's catalogues in one folder
COPY = [(COUNTRY / "site" / "index.html", "index.html"), (COUNTRY / "site" / "404.html", "404.html"), (ENGINE / "assets", "assets"),
        (COUNTRY / "site" / "config.js", "assets/js/config.js"), (COUNTRY / "site" / "img", "assets/img"), (CONTENT, "content"), (DATA.catalogs, "data"), (DATA.country, "data")]

ELI_PROPS = {"based_on", "amends", "repeals", "transposes", "applies", "ensures_implementation_of",
             "commences", "cites", "related_to"}
DL_PROPS = {"adopts"}
DCT_PROPS = {"replaces"}  # dct:replaces: took over the role of an act that was never formally repealed
IN_FORCE = {"in_force": "eli:InForce-inForce", "repealed": "eli:InForce-notInForce",
            "not_yet_in_force": "eli:InForce-notInForce"}
RULES = rules()
LANG = {"uk": "http://publications.europa.eu/resource/authority/language/UKR",
        "en": "http://publications.europa.eu/resource/authority/language/ENG"}

CONTEXT = {
    "eli": "http://data.europa.eu/eli/ontology#",
    "eli-dl": "http://data.europa.eu/eli/eli-draft-legislation-ontology#",
    "rdfs": "http://www.w3.org/2000/01/rdf-schema#",
    "skos": "http://www.w3.org/2004/02/skos/core#",
    "dct": "http://purl.org/dc/terms/",
    "owl": "http://www.w3.org/2002/07/owl#",
    "xsd": "http://www.w3.org/2001/XMLSchema#",
    "date_document": {"@id": "eli:date_document", "@type": "xsd:date"},
    **{p: {"@id": f"eli:{p}", "@type": "@id"} for p in sorted(ELI_PROPS | {"in_force", "jurisdiction", "type_document",
                                                                          "passed_by", "language", "is_realized_by"})},
    "adopts": {"@id": "eli-dl:adopts", "@type": "@id"},
    "replaces": {"@id": "dct:replaces", "@type": "@id"},
    "foresees_change_of": {"@id": "eli-dl:foresees_change_of", "@type": "@id"},
    "id_local": "eli:id_local",
    "number": "eli:number",
    "title": "eli:title",
    "title_short": "eli:title_short",
    "label": "rdfs:label",
    "seeAlso": {"@id": "rdfs:seeAlso", "@type": "@id"},
    "prefLabel": "skos:prefLabel",
}


def iri(eli):
    return eli if eli.startswith("http") else "../" + eli


def lang_values(row, base):
    return [{"@value": row[f"{base}_{l}"], "@language": l} for l in ("uk", "en") if row.get(f"{base}_{l}")]


def eli_document(meta, sources, types, relations):
    """The register and its chains as ELI metadata (JSON-LD), see docs/BLUEPRINT.md 3.1 and 3.4."""
    by_id = {s["id"]: s for s in sources}
    links = {}
    for r in relations:
        src = by_id[r["source_id"]]
        prop = r["relation"]
        if src["status"] == "draft" and prop not in DL_PROPS | DCT_PROPS:
            prop = "foresees_change_of"
        links.setdefault(r["source_id"], {}).setdefault(prop, []).append(iri(by_id[r["related_id"]]["eli"]))

    graph = [{
        "@id": "",
        "@type": "dct:Dataset",
        "dct:title": [{"@value": "Реєстр нормативних джерел Кресленика СУІБ", "@language": "uk"},
                      {"@value": "ISMS Kreslenyk: register of legal sources", "@language": "en"}],
        "dct:conformsTo": [{"@id": "http://data.europa.eu/eli/ontology"}, {"@id": "http://data.europa.eu/eli/eli-draft-legislation-ontology"}],
        "owl:versionInfo": meta.get("version", ""),
        "dct:modified": {"@value": meta.get("date", ""), "@type": "xsd:date"},
        "rdfs:comment": [{"@value": RULES.ELI_NOTE["uk"], "@language": "uk"},
                         {"@value": RULES.ELI_NOTE["en"], "@language": "en"}],
    }]
    for t in sorted(types):
        graph.append({"@id": f"#type-{t}", "@type": "skos:Concept", "prefLabel": lang_values(types[t], "label")})
        if types[t].get("issuer_uk"):
            graph.append({"@id": f"#issuer-{t}", "@type": "dct:Agent", "label": lang_values(types[t], "issuer")})

    for s in sorted(sources, key=lambda x: x["eli"]):
        draft = s["status"] == "draft"
        node = {
            "@id": iri(s["eli"]),
            "@type": "eli:Work" if draft else "eli:LegalResource",
            "id_local": s["id"],
            "type_document": f"#type-{s['type']}",
        }
        if s["number"]:
            node["number"] = s["number"]
        if s["adopted"] and not (s["type"] in RULES.APPROX_DATE_TYPES and s["adopted"].endswith("-01-01")):
            node["date_document"] = s["adopted"]
        if s["status"] in IN_FORCE:
            node["in_force"] = IN_FORCE[s["status"]]
        if s["id"].startswith(RULES.CODE + "-"):
            node["jurisdiction"] = RULES.JURISDICTION_IRI
        if types.get(s["type"], {}).get("issuer_uk"):
            node["passed_by"] = f"#issuer-{s['type']}"
        official = "en" if s["scope"] == "reference" or s["type"] in RULES.ENGLISH_ORIGINALS else "uk"
        if not s["eli"].startswith("http"):  # EUR-Lex publishes the official expressions of EU acts itself
            title = s[f"title_{official}"] or s[f"short_ref_{official}"]
            expr = {"@id": f"{iri(s['eli'])}/{'ukr' if official == 'uk' else 'eng'}", "@type": "eli:LegalExpression",
                    "language": LANG[official], "title": {"@value": title, "@language": official}}
            if s[f"short_ref_{official}"] and s[f"short_ref_{official}"] != title:
                expr["title_short"] = {"@value": s[f"short_ref_{official}"], "@language": official}
            node["is_realized_by"] = [expr]
        node["label"] = lang_values(s, "title") or lang_values(s, "short_ref")
        if s["url"]:
            node["seeAlso"] = s["url"]
        for prop, targets in sorted(links.get(s["id"], {}).items()):
            node[prop] = sorted(targets)
        graph.append(node)
    return {"@context": CONTEXT, "@graph": graph}


# ---------------------------------------------------------------- readable workbook
REL_UK = {"equal": "= збігається із заходом", "subset_of": "⊂ вужче за захід", "superset_of": "⊃ ширше за захід",
          "intersects_with": "∩ перетинається із заходом", "no_relationship": "∅ немає відповідника"}
LINK_UK = {"based_on": "видано на підставі", "amends": "змінює", "repeals": "скасовує", "transposes": "транспонує",
           "applies": "узгоджено з", "ensures_implementation_of": "забезпечує виконання", "commences": "вводить у дію",
           "cites": "посилається на", "related_to": "пов'язаний з", "adopts": "ухвалено за проєктом",
           "replaces": "фактично замінює"}
STATUS_UK = {"in_force": "чинний", "repealed": "втратив чинність", "not_yet_in_force": "ще не чинний", "draft": "проєкт",
             "unknown": "невідомо"}
REVIEW_UK = {"ai_draft": "ШІ, не вичитано", "draft": "чернетка", "imported": "імпорт", "reviewed": "перевірено"}
COV_UK = {"full": "повне", "partial": "часткове", "none": "немає"}


def applies_uk(a, sectors):
    """applies_to in words: ';' = any of, '+' = and, '!' = not."""
    def part(x):
        neg = x.startswith("!")
        sid = x[1:] if neg else x
        return ("не " if neg else "") + sectors.get(sid, {}).get("label_uk", sid)
    return "; ".join(" і ".join(part(x) for x in term.split("+")) for term in a.split(";") if term)


def grounds_uk(m, p):
    """What the row rests on: the mapping's own grounds, else its provision's; empty for the act text."""
    g = m.get("grounds") if m.get("grounds") not in ("", "text") else p.get("grounds", "")
    return "" if g in ("", "text") else mapdata.GROUNDS.get(g, g)
HEAD = PatternFill("solid", fgColor="E8E9F6")


def _sheet(wb, title, header, rows, widths):
    ws = wb.create_sheet(title)
    ws.append(header)
    for r in rows:
        ws.append(r)
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[openpyxl.utils.get_column_letter(i)].width = w
    for c in ws[1]:
        c.font, c.fill = Font(bold=True), HEAD
    for row in ws.iter_rows(min_row=1):
        for c in row:
            c.alignment = Alignment(wrap_text=True, vertical="top")
    ws.freeze_panes = "B2"
    ws.auto_filter.ref = ws.dimensions


def readable_workbook(path, meta, sources, types, sectors, appl, relations, provisions, mappings, frameworks, controls, decisions=()):
    src = {s["id"]: s for s in sources}
    ref = lambda s: s["short_ref_uk"] or s["title_uk"] or s["id"]
    site = meta.get("site_url", "")
    eli = lambda s: s["eli"] if s["eli"].startswith("http") else site + s["eli"]  # full IRI on the published site
    tags = {}
    for a in appl:
        label = sectors[a["sector_id"]]["label_uk"]
        reqs = [sectors[x]["label_uk"] for x in (a.get("requires") or "").split(";") if x in sectors]
        tag = " + ".join([label] + reqs)
        exc = [sectors[x]["label_uk"] for x in (a.get("except") or "").split(";") if x in sectors]
        unl = [sectors[x]["label_uk"] for x in (a.get("unless") or "").split(";") if x in sectors]
        if exc:
            tag += f" (крім: {', '.join(exc)}" + (f"; але стосується, якщо є: {', '.join(unl)}" if unl else "") + ")"
        if a.get("decisions"):
            tag += f" [{a['decisions']}]"
        tags.setdefault(a["source_id"], []).append(tag)
    wb = openpyxl.Workbook()
    about = wb.active
    about.title = "Про файл"
    ai = sum(m["review_status"] == "ai_draft" for m in mappings)
    lines = [
        ["Кресленик СУІБ: реєстр, ланцюги та зіставлення / ISMS Kreslenyk"],
        [f"Версія даних {meta.get('version', '')} від {meta.get('date', '')}. Згенеровано {dt.date.today().isoformat()}. Сайт: {meta.get('site_url', '')}"],
        [],
        [f"Увага: {ai} зіставлень згенеровано ШІ і ще не вичитано людиною (статус «ШІ, не вичитано»). Звіряйте з текстом акта."],
        ["Стовпець «Підстава»: порожньо - так каже текст акта; «припущення автора», «позиція регулятора» чи «усталена практика» - рядок спирається на тлумачення, пояснення з датою в Примітці або Застереженні."],
        ["Це довідковий матеріал, а не юридична консультація. / A reference, not legal advice."],
        [],
        ["Аркуші:"],
        ["Реєстр - нормативні джерела з описом, статусом, типами суб'єктів і ідентифікатором ELI."],
        ["Ланцюги - зв'язки між актами (властивості онтології ELI) з правовою підставою."],
    ] + [[f"{fw['name']} {fw['version']} - заходи стандарту і положення актів, що їх вимагають (NIST IR 8477); «—» - вимога без відповідника."] for fw in frameworks] + [
        [],
        [RULES.ELI_NOTE_WORKBOOK],
        ["Ліцензія даних: CC BY 4.0. Тексти ISO/IEC 27001 не відтворено: лише ідентифікатори та власні короткі назви."],
        ["Машинні дані: CSV (UTF-8) і eli.jsonld у тій самій теці data/, опис стовпців у datapackage.json."],
    ]
    for l in lines:
        about.append(l)
    about.column_dimensions["A"].width = 120
    about["A1"].font = Font(bold=True, size=13)

    _sheet(wb, "Реєстр",
           ["№", "Перелік", "Вид", "Акт", "Назва", "Дата ухвалення", "Статус", "Обов'язковість", "Опис", "Кого стосується",
            "Типи суб'єктів", "ELI", "Офіційний текст", "Перевірено", "Звірена редакція", "Умова для всього акта", "id"],
           [[int(s["register_no"]), RULES.OWN_LAW if s["scope"] == "core" else "Довідково: право ЄС", types[s["type"]]["label_uk"],
             ref(s), s["title_uk"], s["adopted"], STATUS_UK.get(s["status"], s["status"]),
             "обов'язковий" if s["binding"] == "mandatory" else "рекомендаційний", s["description_uk"], s["concerns_uk"],
             "; ".join(tags.get(s["id"], [])), eli(s), s["url"], s["last_verified"], s.get("checked_edition", ""),
             s.get("act_condition_uk", ""), s["id"]] for s in sorted(sources, key=lambda s: int(s["register_no"]))],
           [6, 14, 18, 28, 50, 12, 12, 14, 60, 40, 30, 34, 30, 11, 30, 40, 22])
    _sheet(wb, "Ланцюги",
           ["Акт", "Зв'язок", "Властивість ELI", "Пов'язаний акт", "Правова підстава", "Де знайдено", "Достовірність", "ELI акта", "ELI пов'язаного"],
           [[ref(src[r["source_id"]]) + (" (проєкт)" if src[r["source_id"]]["status"] == "draft" else ""),
             LINK_UK.get(r["relation"], r["relation"]) + (" (за проєктом)" if src[r["source_id"]]["status"] == "draft" and r["relation"] != "adopts" else ""),
             {"adopts": "eli-dl:", "replaces": "dct:"}.get(r["relation"], "eli:") + r["relation"], ref(src[r["related_id"]]), r["basis_uk"], r["source_url"],
             {"high": "висока", "medium": "середня"}.get(r["confidence"], r["confidence"]), eli(src[r["source_id"]]), eli(src[r["related_id"]])]
            for r in relations],
           [32, 22, 26, 32, 60, 30, 12, 34, 34])
    dec = {d["id"]: d for d in decisions}
    DEC_STATUS_UK = {"decided": "рішення власника", "proposed": "пропозиція, чекає підтвердження"}
    _sheet(wb, "Рішення",
           ["Ідентифікатор", "Вид", "Статус", "Дата", "Рішення", "Decision (EN)", "Рядків"],
           [[d["id"], mapdata.GROUNDS.get(d["kind"], d["kind"]), DEC_STATUS_UK.get(d["status"], d["status"]), d["date"],
             d["statement_uk"], d["statement_en"],
             sum(d["id"] in mapdata.split_ids(r.get("decisions", "")) for r in provisions + mappings + list(appl))]
            for d in decisions],
           [14, 18, 22, 11, 80, 80, 8])
    cited = lambda *rows: "\n".join(f"{i}: {dec[i]['statement_uk']}" for i in dict.fromkeys(
        x for r in rows for x in mapdata.split_ids(r.get("decisions", ""))) if i in dec)
    prov = {p["id"]: p for p in provisions}
    for fw in frameworks:
        ctl = controls[fw["id"]]
        name = lambda c: (c.get("text_uk") or c.get("name_uk") or c.get("name_en", "")) if fw["id"] == "csf-2.0" else (c.get("name_uk") or c.get("name_en", ""))
        rows = []
        order = {c["id"]: i for i, c in enumerate(sorted(ctl.values(), key=lambda c: float(c["sort"] or 0)))}
        for m in sorted([m for m in mappings if m["framework_id"] == fw["id"]], key=lambda m: (order.get(m["control_id"], 10**6), m["provision_id"])):
            p = prov[m["provision_id"]]
            s = src[p["source_id"]]
            c = ctl.get(m["control_id"], {})
            rows.append([m["control_id"] or "—", name(c) if c else "немає відповідника", ref(s), p["ref_uk"], p["summary_uk"],
                         REL_UK.get(m["relationship"], m["relationship"]), COV_UK.get(m["coverage"], m["coverage"]), m["parameter_uk"],
                         grounds_uk(m, p), cited(m, p), policy_names(m.get("policies", "")), m["notes_uk"], p["notes"],
                         applies_uk(p["applies_to"], sectors), p.get("act_condition_uk", ""),
                         REVIEW_UK.get(m["review_status"], m["review_status"]), m["mapped_by"], m["reviewed_by"], m["date"], eli(s)])
        _sheet(wb, {"iso27001-2022": "ISO 27001", "csf-2.0": "NIST CSF 2.0"}.get(fw["id"], fw["id"])[:31],
               ["Захід", "Назва заходу", "Акт", "Пункт", "Вимога", "Відношення", "Покриття", "Параметр за законом", "Підстава",
                "Рішення", "Куди внести", "Примітка", "Застереження", "Стосується лише", "Умова акта", "Статус", "Хто зіставив", "Хто перевірив",
                "Дата", "ELI акта"],
               rows, [9, 40, 28, 24, 60, 22, 10, 24, 16, 50, 34, 50, 34, 24, 34, 15, 22, 16, 11, 34])
    wb.save(path)


# ---------------------------------------------------------------- build
def read_csv(name):
    with open(DATA / name, encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


def write_csv(path, fields, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=fields, lineterminator="\n", extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


def join_country():
    """The country's part laid over the engine's in the copy that is published: its interface strings and styles at the
    end of the engine's files, its additions in the shared tables, the project's addresses where a file asks for them."""
    own = COUNTRY / "site"
    for part, whole in [*((own / "i18n" / f"{l}.js", f"js/i18n/{l}.js") for l in ("uk", "en")), (own / "country.css", "css/site.css")]:
        if part.exists():
            with open(OUT / "assets" / whole, "a", encoding="utf-8") as fh:
                fh.write(part.read_text(encoding="utf-8"))
    for part in ("additions", "third-party"):
        shutil.rmtree(OUT / "data" / part, ignore_errors=True)
    for name in DATA.additions():
        shutil.copyfile(DATA / name, OUT / "data" / name)
    cfg = OUT / "assets" / "js" / "config.js"
    c = cfg.read_text(encoding="utf-8")
    if not re.search(r"\bscenarios:\s*true", c):
        raise SystemExit("<country>/site/config.js: no scenarios setting to follow the switch in data/meta.json")
    cfg.write_text(re.sub(r"\bscenarios:\s*true", "scenarios: " + {"on": "true", "preview": '"preview"', "off": "false"}[scenarios_state()], c, count=1), encoding="utf-8")
    for f in [OUT / "index.html", *(OUT / "content").rglob("*.md"), *(OUT / "assets" / "js" / "i18n").glob("*.js")]:
        f.write_text(trim(f.read_text(encoding="utf-8")), encoding="utf-8")
    for page in ("index.html", "404.html", "assets/js/config.js"):
        f = OUT / page
        f.write_text(fill(f.read_text(encoding="utf-8")), encoding="utf-8")


def bust_cache(page):
    """Add ?v=<content hash> to the page's own scripts and stylesheets, so a browser that cached the previous
    version (GitHub Pages lets browsers keep files for 10 minutes) fetches the new ones as soon as it gets the page.
    The site's modules (assets/js/site/) import each other, so they all carry one version, the hash of the whole set, in
    the page and in their imports: two versions of one module would run twice. The page also names every module, so the
    browser fetches them at once instead of one import after another."""
    modules = sorted((OUT / "assets" / "js" / "site").glob("*.js"))
    whole = hashlib.sha256(b"".join(f.read_bytes() for f in modules)).hexdigest()[:10]
    for f in modules:
        f.write_text(re.sub(r'(from "\./[\w-]+\.js)"', rf'\1?v={whole}"', f.read_text(encoding="utf-8")), encoding="utf-8")
    text = page.read_text(encoding="utf-8")

    def stamp(m):
        f = OUT / m.group(2)
        v = whole if f in modules else hashlib.sha256(f.read_bytes()).hexdigest()[:10] if f.exists() else ""
        return f'{m.group(1)}="{m.group(2)}?v={v}"' if v else m.group(0)
    text = re.sub(r'(src|href)="(assets/[^"?]+\.(?:js|css))"', stamp, text)
    preload = "".join(f'  <link rel="modulepreload" href="assets/js/site/{f.name}?v={whole}">\n' for f in modules)
    page.write_text(text.replace("</head>", preload + "</head>", 1), encoding="utf-8")


# What the site loads (data/site/*.json): the public tables as they are, packed into four files by when a page needs them.
# start: every page; rest: the register, the systems and the other tables off the main path; words: the provisions' own
# words; notes: the mappings' texts, each distinct text once. The words and notes are most of the weight.
SITE_START = ["sources.csv", "source_types.csv", "sectors.csv", "sector_groups.csv", "applicability.csv", "source_relations.csv",
              "provisions.csv", "mappings.csv", "frameworks.csv", "controls_iso27001-2022.csv", "controls_csf-2.0.csv",
              "sp800-53/profiles.csv", "policies.csv", "csf_policies.csv", "questionnaire.csv", "topics.csv", "control_topics.csv",
              "decisions.csv", "parameters.csv", "documents.csv", "reviews.csv", "approximation.csv"]
SITE_REST = ["sp800-53/baselines_ua.csv", "sp800-53/map_csf-2.0_sp800-53r5.csv", "sp800-53/map_sp800-53r5_iso27001-2022.csv",
             "chains.csv", "chain_steps.csv", "actors.csv", "actor_relations.csv", "actor_acts.csv", "approximation.csv",
             "corpus-index.csv", "review_sample.csv", "doc_checklists.csv"]
# long columns of the start tables: they come with the rest and are joined to their rows by id
SITE_LONG = {"sources.csv": ["comment_uk", "checked_edition", "concerns_uk", "concerns_en", "act_condition_uk", "act_condition_en",
                             "mapping_scope_uk", "mapping_scope_en"],
             "decisions.csv": ["statement_uk", "statement_en"]}
WORDS = ["summary_uk", "summary_en", "notes"]
MAP_TEXTS = ["parameter_uk", "notes_uk"]


def site_bundles(meta):
    """Write data/site/*.json and name the first one in the page, so the browser fetches it together with the scripts.
    One version, the hash of all four, goes into their addresses: a page never mixes the data of two releases."""
    data = OUT / "data"

    def table(name, drop=(), keep=None):
        with open(data / name, encoding="utf-8-sig", newline="") as fh:
            rows = list(csv.DictReader(fh))
        cols = [c for c in (keep or (rows[0] if rows else [])) if c not in drop]
        return {"cols": cols, "rows": [[r[c] for c in cols] for r in rows]}
    drop = {**SITE_LONG, "mappings.csv": MAP_TEXTS, "approximation.csv": ["assessment_uk", "assessment_en"],  # whole in rest
            "provisions.csv": [*WORDS, "act_condition_uk", "act_condition_en", "checked_edition"]}  # act-level fields: from sources.csv
    texts, notes = {"": 0}, []
    for pid, fw, ctl, *own in table("mappings.csv", keep=["provision_id", "framework_id", "control_id", *MAP_TEXTS])["rows"]:
        if any(own):  # the key is the site's linkKey (core.js)
            notes.append([f"{pid}|{fw}|{ctl or '—'}", *(texts.setdefault(x, len(texts)) for x in own)])
    bundles = {
        "start": {"tables": {n: table(n, drop.get(n, ())) for n in SITE_START}, "meta": meta,
                  "country": json.loads((data / "country.json").read_text(encoding="utf-8"))},
        "rest": {"tables": {n: table(n) for n in SITE_REST}, "long": {n: table(n, keep=["id", *cols]) for n, cols in SITE_LONG.items()},
                 "package": json.loads((data / "datapackage.json").read_text(encoding="utf-8"))},
        "words": table("provisions.csv", keep=["id", *WORDS]),
        "notes": {"texts": list(texts), "rows": notes},
    }
    (data / "site").mkdir(exist_ok=True)
    blobs = {n: json.dumps(b, ensure_ascii=False, separators=(",", ":")).encode("utf-8") for n, b in bundles.items()}
    for n, blob in blobs.items():
        (data / "site" / f"{n}.json").write_bytes(blob)
    v = hashlib.sha256(b"".join(blobs.values())).hexdigest()[:10]
    page = OUT / "index.html"
    tag = f'  <link rel="preload" as="fetch" crossorigin id="site-data" href="data/site/start.json?v={v}">\n'
    page.write_text(page.read_text(encoding="utf-8").replace("</head>", tag + "</head>", 1), encoding="utf-8")


_POLICIES = {}


def policy_names(ids, lang="uk"):
    """«Куди внести» in words: ids from data/policies.csv -> names, '; '-separated."""
    if not _POLICIES:
        _POLICIES.update({r["id"]: r for r in read_csv("policies.csv")})
    return "; ".join(_POLICIES[i][f"name_{lang}"] if i in _POLICIES else i for i in mapdata.split_ids(ids))


TYPE_UK = {"substantive": "обов'язок", "recommendation": "рекомендація", "delegating": "делегує", "definitional": "визначення"}
READABLE_HEADER = ["Акт", "Пункт", "Вимога", "Стандарт", "Захід", "Назва заходу", "Відношення", "Параметр за законом",
                   "Куди внести", "Примітка", "Рішення", "Статус", "Тип", "Стосується лише", "Застереження", "Обґрунтування",
                   "Хто зіставив", "Хто перевірив", "Дата", "Пункт (EN)", "Вимога (EN)", "id"]


def readable_text(provs, sources, sectors, mappings, frameworks, controls):
    """A readable copy of one workbook: a row per provision, then a row per link under it, act and control names joined in.
    Committed next to the workbook, so a pull request shows which rows changed."""
    src = {s["id"]: s for s in sources}
    fw_name = {f["id"]: f"{f['name']} {f['version']}" for f in frameworks}
    fw_order = {f["id"]: i for i, f in enumerate(frameworks)}
    links = {}
    for i, m in enumerate(mappings):
        links.setdefault(m["provision_id"], []).append((fw_order.get(m["framework_id"], 99), i, m))
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(READABLE_HEADER)
    for p in provs:
        act = src.get(p["source_id"], {}).get("short_ref_uk", p["source_id"])
        w.writerow([act, p["ref_uk"], p["summary_uk"]] + [""] * 7 + [p.get("decisions", ""), "",
                   TYPE_UK.get(p["provision_type"], p["provision_type"]), applies_uk(p["applies_to"], sectors), p["notes"],
                   "", "", "", "", p.get("ref_en", ""), p.get("summary_en", ""), p["id"]])
        for _, _, m in sorted(links.get(p["id"], []), key=lambda x: x[:2]):
            c = controls.get(m["framework_id"], {}).get(m["control_id"], {})
            w.writerow([act, p["ref_uk"], "", fw_name.get(m["framework_id"], m["framework_id"]), m["control_id"] or "—",
                        (c.get("name_uk") or c.get("name_en", "")) if c else "", REL_UK.get(m["relationship"], m["relationship"]),
                        m["parameter_uk"], policy_names(m.get("policies", "")), m["notes_uk"], m.get("decisions", ""),
                        REVIEW_UK.get(m["review_status"], m["review_status"]), "", "", "", m["rationale"], m["mapped_by"],
                        m["reviewed_by"], m["date"], "", "", p["id"]])
    return "\ufeff" + buf.getvalue()  # BOM: Excel then opens the Cyrillic correctly


def readable_copies(sources, sectors, provisions, mappings, frameworks, controls):
    """{mappings/<workbook>.csv, beside its workbook: text} for every workbook."""
    out, files = {}, workbooks()
    for wb in dict.fromkeys(p["_where"].split(" / ")[0] for p in provisions):
        provs = [p for p in provisions if p["_where"].split(" / ")[0] == wb]
        ids = {p["id"] for p in provs}
        path = files[wb].with_suffix(".csv")
        out[path] = readable_text(provs, sources, sectors, [m for m in mappings if m["provision_id"] in ids], frameworks, controls)
    return out


def write_readable(*args):
    for path, text in readable_copies(*args).items():
        if not path.exists() or path.read_text(encoding="utf-8") != text:
            path.write_text(text, encoding="utf-8")
            print(f"updated {path.relative_to(ROOT)}")


SUMS_DIRS = ("data", "oscal", "packs")  # every file a reader downloads as data


def write_sums(out):
    """data/SHA256SUMS: the sha256 of every file in data/, oscal/ and packs/ (but itself), in sha256sum's format with
    paths from the site's root, sorted by path: `cd _site && sha256sum -c data/SHA256SUMS` checks them. The release
    workflow attests this file (.github/workflows/site.yml), so a download can be traced to this repository's build."""
    target = out / "data" / "SHA256SUMS"
    files = sorted((f for d in SUMS_DIRS if (out / d).is_dir() for f in (out / d).rglob("*") if f.is_file() and f != target),
                   key=lambda f: f.relative_to(out).as_posix())
    bad = [f for f in files if re.search(r"[\\\n\r]", f.relative_to(out).as_posix())]
    if bad:  # sha256sum escapes such names, which sha256sum -c on another system may not read back
        raise SystemExit(f"a published file name has a backslash or a line break: {bad[0]}")
    lines = "".join(f"{hashlib.sha256(f.read_bytes()).hexdigest()}  {f.relative_to(out).as_posix()}\n" for f in files)
    target.write_bytes(lines.encode("utf-8"))
    return len(files)


def write_ca_index(folder):
    """data/ciso-assistant/index.json: every library with its urn, version, kind, dependencies and the note on what
    changed in that version (<country>/mappings/ciso-assistant-versions.json), for engine/scripts/ciso_assistant_sync.py."""
    state = json.loads((MAPPINGS / "ciso-assistant-versions.json").read_text(encoding="utf-8"))
    order = {"framework": 0, "risk": 1, "mapping": 2}
    libs = []
    for f in sorted(folder.glob("*.yaml")):
        y = yaml.safe_load(f.read_text(encoding="utf-8"))
        objs = y.get("objects") or {}
        kind = "framework" if "framework" in objs else "mapping" if "requirement_mapping_sets" in objs or "requirement_mapping_set" in objs else "risk"
        st = state.get(y["urn"], {})
        libs.append({"file": f.name, "urn": y["urn"], "version": int(y["version"]), "locale": y.get("locale", "uk"),
                     "kind": kind, "ref_id": y.get("ref_id", ""), "name": y.get("name", ""),
                     "name_en": ((y.get("translations") or {}).get("en") or {}).get("name", ""),
                     "dependencies": y.get("dependencies") or [],
                     "note_uk": st.get("note_uk", ""), "note_en": st.get("note_en", ""),
                     "removals": st.get("removals", []),
                     "sha256": hashlib.sha256(f.read_bytes()).hexdigest()})
    libs.sort(key=lambda x: (order[x["kind"]], x["ref_id"]))
    index = {"format": f"{NAME}/ciso-assistant-index@1", "generated": dt.date.today().isoformat(), "libraries": libs}
    (folder / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return index


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    for src, name in COPY:
        if src.is_dir():
            shutil.copytree(src, OUT / name, dirs_exist_ok=True)
        else:
            shutil.copy2(src, OUT / name)

    join_country()
    bust_cache(OUT / "index.html")
    meta = json.loads((DATA / "meta.json").read_text(encoding="utf-8"))
    sources, relations = read_csv("sources.csv"), read_csv("source_relations.csv")
    types = {r["id"]: r for r in read_csv("source_types.csv")}
    sectors = {r["id"]: r for r in read_csv("sectors.csv")}
    frameworks = [f for f in read_csv("frameworks.csv") if f["tier"] == "organisation"]
    controls = {f["id"]: {c["id"]: c for c in read_csv(f["controls_file"])} for f in frameworks}

    provisions, mappings, errors = mapdata.read_all({f["id"] for f in frameworks})
    if errors:
        raise SystemExit("mappings/*.xlsx have errors, run engine/scripts/validate.py:\n" + "\n".join(errors[:20]))
    for r in provisions + mappings:  # machine files spell the default out
        r["grounds"] = r.get("grounds") or "text"
    by_src = {s["id"]: s for s in sources}
    for p in provisions:  # conditions and the checked edition are kept once per act, copied to every row here
        s = by_src.get(p["source_id"], {})
        for f in ("act_condition_uk", "act_condition_en", "checked_edition"):
            p[f] = s.get(f, "")
    write_readable(sources, sectors, provisions, mappings, frameworks, controls)
    write_csv(OUT / "data" / "provisions.csv", mapdata.PROVISION_FIELDS, provisions)
    write_csv(OUT / "data" / "mappings.csv", mapdata.MAPPING_FIELDS, mappings)
    # reviews attributed to the pull request author (reviews/*.csv), one file for the site: each mapping's status, history and the reviewers it credits
    review_log = reviews.read_log()
    write_csv(OUT / "data" / "reviews.csv", reviews.FIELDS + ["file"], review_log)
    # how much of each act a person has checked (the site's review badge) and the order to review the acts in
    share = review_priority.act_review(provisions, mappings, review_priority.review_states(mappings, review_log))
    priority = review_priority.priority(sources, provisions, mappings, share)
    write_csv(OUT / "data" / "review_priority.csv", review_priority.FIELDS, priority)

    doc = eli_document(meta, sources, types, relations)
    (OUT / "data" / "eli.jsonld").write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    readable_workbook(OUT / "data" / f"{NAME}.xlsx", meta, sources, types, sectors, read_csv("applicability.csv"),
                      relations, provisions, mappings, frameworks, controls, read_csv("decisions.csv"))

    # what only this country's site has: the source ledger, the tool that looks for new editions
    ledger_rows = RULES.build(OUT, meta["site_url"])
    # the texts themselves, for the site's text page and the paragraph shown beside each mapping
    published = 0
    for r in csv.DictReader(open(CORPUS / "index.csv", encoding="utf-8")):
        if r["text"] == "published" and r["file"]:
            dst = OUT / "corpus" / r["file"]
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(CORPUS / r["file"], dst)
            published += 1

    # CISO Assistant libraries (YAML), one framework and one mapping library per act, plus a zip of all of them
    files = export_ciso_assistant.export(OUT / "data", meta, sources, types, sectors, provisions, mappings,
                                         read_csv("applicability.csv"), read_csv("decisions.csv"), read_csv("policies.csv"),
                                         state_path=export_ciso_assistant.STATE)
    with zipfile.ZipFile(OUT / "data" / "ciso-assistant-libraries.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for f in files:
            z.write(OUT / "data" / "ciso-assistant" / f, f)
    # risk scenarios (work in progress): site JSON, Atom feeds, a static MISP feed and a CISO Assistant library
    # data quality figures for the site's «Стан даних» (engine/scripts/quality.py), with one row per release
    q = quality.compute()
    q["history"] = quality.history()
    (OUT / "data" / "quality.json").write_text(json.dumps(q, ensure_ascii=False, indent=1), encoding="utf-8")
    sc = scenarios.load()
    sc_err, _ = scenarios.check(sc)
    if sc_err:
        raise SystemExit("data/risk-scenarios.yaml has errors, run engine/scripts/validate.py:\n" + "\n".join(sc_err[:20]))
    # publication dates of every update, carried from the live site: the feeds and the «Оновлення» page group by them
    pub = digest.Published(meta["site_url"], warn=lambda m: print("warning:", m), fetch=os.environ.get("GRC_FETCH_PUBLISHED", "1") != "0")
    # switched off, they are checked and keep their publication dates, and nothing of theirs is published
    sc_events = scenarios.scenario_events(sc, pub)
    if scenarios_on():
        scenarios.export(OUT, sc, meta["site_url"], pub)
    else:
        for f in [OUT / "data" / "risk-scenarios.yaml", *(OUT / "content").glob("craft/scenarios.*.md"), *(OUT / "content").glob("craft/landscape.*.md"), *(OUT / "content").glob("guide/scenario.*.md")]:
            f.unlink(missing_ok=True)
        if scenarios_state() == "preview":
            (OUT / "data" / "scenario-preview.json").write_text(json.dumps(scenarios.preview(sc, meta.get("scenarios_example")), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    # the manifest the CISO Assistant sync script reads (engine/scripts/ciso_assistant_sync.py, docs/CISO_ASSISTANT_SYNC.md)
    ca_index = write_ca_index(OUT / "data" / "ciso-assistant")
    sync = (ENGINE / "scripts" / "ciso_assistant_sync.py").read_text(encoding="utf-8")
    (OUT / "data" / "ciso-assistant" / "ciso_assistant_sync.py").write_text(fill(sync), encoding="utf-8")
    # what changed in the register and the mappings: data/updates.json and the laws feeds (git history: fetch-depth 0)
    up_files, up_events = updates.export(OUT, meta["site_url"], warn=lambda m: print("warning:", m), pub=pub,
                                         extra_events=sc_events if scenarios_on() else [])
    up_files.append(pub.save(OUT))
    # one feed per act: new wordings, provisions and mappings added, changed and removed, parameters changed
    act_files, act_entries = act_feeds.export(OUT, meta["site_url"], sources, provisions, frameworks, up_events, pub.today,
                                              warn=lambda m: print("warning:", m))
    if scenarios_on():
        with zipfile.ZipFile(OUT / "data" / "ciso-assistant-libraries.zip", "a", zipfile.ZIP_DEFLATED) as z:
            z.write(OUT / "data" / "ciso-assistant" / "risk-scenarios.yaml", "risk-scenarios.yaml")
    # jurisdiction packs in the exchange format (engine/spec/pack-v0.md), checked to rebuild the working tables exactly
    pk = packs.emit(OUT / "data", OUT / "packs", meta.get("version", ""), meta["site_url"])
    pk_err = packs.check(OUT / "data", OUT / "packs")
    if pk_err:
        raise SystemExit("the packs do not rebuild the working tables (engine/scripts/packs.py):\n" + "\n".join(pk_err))
    with zipfile.ZipFile(OUT / "packs" / "kreslenyk-packs.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted((OUT / "packs").rglob("*")):
            if f.is_file() and f.suffix != ".zip":
                z.write(f, f.relative_to(OUT / "packs"))
    # OSCAL 1.2.3: requirements as a catalog, frameworks as catalogs, mappings as mapping collections (engine/scripts/oscal.py);
    # an additional export, validated by engine/scripts/test_oscal.js
    oscal_files = oscal.export(OUT / "data", OUT / "oscal", meta.get("version", ""))
    with zipfile.ZipFile(OUT / "oscal" / "kreslenyk-oscal.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for f in oscal_files:
            z.write(OUT / "oscal" / f, f)
    site_bundles(meta)
    # the site without JavaScript: a page per act with an anchor per provision, llms.txt, sitemap.xml, robots.txt, and the
    # indexing switch ("indexing" in data/meta.json) applied to every page (engine/scripts/static_pages.py)
    n_pages = static_pages.write_all(OUT, meta, provisions, mappings, share=share)
    st_err = static_pages.check(OUT)
    if st_err:
        raise SystemExit("the static pages are incomplete (engine/scripts/static_pages.py):\n" + "\n".join(st_err[:20]))
    print(f"static pages: {n_pages} ({static_pages.switch_of(meta)}), every provision anchored, sitemap complete, every page with its Content-Security-Policy")
    # a published CSV cell that Excel or LibreOffice would run as a formula (=, +, -, @ first): reword it at its source
    formulas = mapdata.formula_cells(sorted(OUT.rglob("*.csv")), OUT)
    if formulas:
        raise SystemExit("cells a spreadsheet would read as a formula (SECURITY.md; reword them, or start a review "
                         "comment with '):\n" + "\n".join(formulas[:20]))
    n_sums = write_sums(OUT)
    print(f"data/SHA256SUMS: {n_sums} files")
    print(f"built {OUT.relative_to(ROOT)}/: {len(provisions)} provisions, {len(mappings)} mappings, {len(sources)} sources ({ledger_rows} ledger rows, {published} texts), {len(sc['scenarios'])} risk scenarios ({scenarios_state()}), {len(up_events)} register updates, {len(act_files)} act feeds ({act_entries} entries)")


if __name__ == "__main__":
    main()
