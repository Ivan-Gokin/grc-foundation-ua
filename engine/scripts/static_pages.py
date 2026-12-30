#!/usr/bin/env python3
"""The site without JavaScript: static pages per act, llms.txt, sitemap.xml and robots.txt (issues #94, #95, #96).

engine/scripts/build.py calls write_all() after it has written data/provisions.csv and data/mappings.csv. What it writes:
  laws/index.html, en/laws/index.html       every act in the register, grouped by jurisdiction
  laws/<source_id>/index.html               one page per act: its register entry and its provisions, each provision
  en/laws/<source_id>/index.html            with its controls; each provision has an anchor, so
                                            laws/<source_id>/#<code> is its permanent address (the part of the provision
                                            id after the first ":"); retired provisions keep an anchor with a note
  llms.txt                                  for AI agents: what the data is, how it is modelled, where the files are
Each act page shows how many of its mappings a person has checked (the site's review badge, engine/scripts/review_priority.py)
and links the act's own Atom feed (feeds/acts/<lang>/<source_id>.xml, engine/scripts/act_feeds.py).
  <view>.html, read/, en/                    the site's own pages and texts, readable without JavaScript (engine/scripts/texts.py)
  sitemap.xml, robots.txt                   for search engines, following the indexing switch
and changes index.html and assets/js/config.js in _site/ to follow the switch. Last, it puts the Content-Security-Policy
(engine/scripts/csp.py) into every HTML page in _site/, these and the others the build wrote (index.html, 404.html, tools/).

The switch: "indexing" in data/meta.json. "noindex" (the default, the pre-release state) puts
<meta name="robots" content="noindex, nofollow"> on every page, keeps the preview banner, and writes a robots.txt that
disallows everything, without a Sitemap line. "index" removes the robots meta tag from every page, turns the preview
banner off (preview: false in the published config.js) and writes a robots.txt that allows crawling and names the
sitemap. sitemap.xml is written either way.

Licences: the pages show only what the interactive site already publishes under CC BY 4.0: the register, the
project's own wording of each provision, control identifiers with the project's own ISO/IEC 27001 labels and the NIST
CSF 2.0 names and texts (in the country's language, its official wording only). No act texts and no other translations.

  python3 engine/scripts/static_pages.py --check     # checks an existing _site/ (build.py runs the same check)
"""
import csv
import datetime as dt
import html
import json
import re
import sys
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape

from paths import CORPUS, COUNTRY, DATA, ENGINE, NAME, REPO_URL, SITE, fill, rules, scenarios_on, trim
OUT = SITE
import csp  # noqa: E402
import review_priority  # noqa: E402
import reviews  # noqa: E402
import texts  # noqa: E402
SWITCH_VALUES = ("noindex", "index")
NONE_CTL = "—"
FW_LABEL = {"iso27001-2022": "ISO/IEC 27001:2022", "csf-2.0": "NIST CSF 2.0"}
LEGAL_FORCE = {"in_force": "https://schema.org/InForce", "repealed": "https://schema.org/NotInForce",
               "not_yet_in_force": "https://schema.org/NotInForce"}

T = {
    "uk": {
        "site": "Кресленик СУІБ", "site_short": "Кресленик",
        "acts": "Акти", "acts_title": "Акти і їхні положення",
        "acts_lede": "Нормативні джерела Кресленика: для кожного акта — опис, кого він стосується, і його положення, зіставлені із заходами ISO/IEC 27001:2022 і NIST CSF 2.0. Ці сторінки працюють без JavaScript; фільтри за типом організації, експорт і Положення про застосовність — в інтерактивному сайті.",
        "interactive": "Відкрити в інтерактивному сайті", "official": "Офіційний текст", "text_here": "Текст акта в Кресленику",
        "other_lang": "English", "other_lang_code": "en",
        "type": "Вид", "number": "Номер", "adopted": "Дата ухвалення", "status": "Статус", "binding": "Обов'язковість",
        "concerns": "Кого стосується", "entity_types": "Типи суб'єктів", "act_condition": "Умова для всього акта",
        "eu_ways": "Як доходить до організації",
        "eu_way": {"outside": "діє і поза ЄС (екстериторіально)", "contract": "через договір із замовником в ЄС", "establishment": "через установу в ЄС",
                   "carried": "через національне право: вимоги перенесено в акт країни або враховано в ньому"},
        "mapping_scope": "Обсяг зіставлення", "edition": "Звірено з редакцією", "eli": "ELI", "verified": "Перевірено",
        "mandatory": "обов'язковий", "recommended": "рекомендаційний",
        "status_words": {"in_force": "чинний", "repealed": "втратив чинність", "not_yet_in_force": "ще не набрав чинності",
                         "draft": "проєкт", "unknown": "невідомо"},
        "provisions": "Положення", "no_provisions": "Положення цього акта ще не зіставлено із заходами.",
        "prov_hint": "Кожне положення має постійну адресу: {url}#<код>. Код не змінюється, коли змінюються зіставлення.",
        "ai_note": "{ai} з {n} зіставлень цього акта згенеровано ШІ і ще не вичитано людиною (статус «ШІ (не вичитано)»). Звіряйте з текстом акта.",
        "types": {"substantive": "обов'язок", "recommendation": "рекомендація", "delegating": "делегує", "definitional": "визначення"},
        "applies_only": "Стосується лише", "grounds": "Підстава", "param": "Параметр за законом", "coverage": "покриття",
        "grounds_words": {"assumption": "припущення автора", "regulator": "позиція регулятора", "practice": "усталена практика"},
        "rel": {"equal": "збігається із заходом", "subset_of": "вужче за захід", "superset_of": "ширше за захід",
                "intersects_with": "перетинається із заходом", "no_relationship": "не пов'язане"},
        "cov": {"full": "повне", "partial": "часткове", "none": "немає"},
        "review": {"ai_draft": "ШІ (не вичитано)", "draft": "чернетка", "imported": "імпорт", "reviewed": "перевірено"},
        "no_ctl": "немає відповідника в {fw}", "pid": "id", "permalink": "Постійне посилання",
        "and": " і ", "or": " або ", "not": "не ", "except": "крім", "unless": "але стосується, якщо є",
        "retired": "Вилучені положення",
        "retired_hint": "Ці коди більше не використовуються; адреси лишаються, щоб старі посилання вели сюди.",
        "retired_row": "вилучено {date}", "replaced_by": "дивіться", "decision": "рішення",
        "relations": "Зв'язки з іншими актами", "this_act": "цей акт",
        "rel_words": {"based_on": "видано на підставі", "amends": "змінює", "repeals": "скасовує", "transposes": "транспонує",
                      "applies": "узгоджено з", "ensures_implementation_of": "забезпечує виконання", "commences": "вводить у дію",
                      "cites": "посилається на", "related_to": "пов'язаний з", "adopts": "ухвалено за проєктом",
                      "replaces": "фактично замінює"},
        "col_act": "Акт", "col_type": "Вид", "col_status": "Статус", "col_prov": "Положень", "col_map": "Зіставлень",
        "col_rev": "Вичитано", "col_rev_hint": "Зіставлення, які перевірила людина, з усіх зіставлень акта",
        "reviewed": "Вичитано людиною", "reviewed_val": "{r} з {n} зіставлень", "checked_once": "; ще {c} перевірено один раз",
        "disputed": "; {d} обговорюється", "review_it": "Рецензувати цей акт",
        "feed": "Стрічка змін акта (Atom)", "feed_title": "{ref}: зміни",
        "rs": {"reviewed": "перевірено", "checked": "перевірено один раз", "disputed": "обговорюється"},
        "data": "Дані", "data_line": "Для аналізу: {prov} (одне положення — один рядок) і {maps} (зіставлення), з'єднуються за provision_id. Опис полів — у {pkg}; для ШІ-агентів — {llms}.",
        "licence": "Дані — CC BY 4.0, «Кресленик СУІБ», версія даних {ver}. Довідковий матеріал, а не юридична консультація.",
        "preview": "Попередня версія: дані ще перевіряються. Не поширюйте посилання.",
        "preview_tiny": "Попередня версія · не поширюйте посилання",
        "desc_act": "{ref}. Положень, зіставлених із заходами ISO/IEC 27001:2022 і NIST CSF 2.0: {n}.",
        "desc_act0": "{ref} у реєстрі Кресленика СУІБ.",
        "title_act": "{ref}: положення і заходи ISO/IEC 27001, NIST CSF 2.0 — Кресленик СУІБ",
        "title_idx": "Акти і їхні положення — Кресленик СУІБ",
        "locale": "uk_UA",
    },
    "en": {
        "site": "ISMS Kreslenyk", "site_short": "Kreslenyk",
        "acts": "Acts", "acts_title": "Acts and their provisions",
        "acts_lede": "The legal sources in Kreslenyk: for each act, what it is, whom it concerns, and its provisions mapped to ISO/IEC 27001:2022 and NIST CSF 2.0 controls. These pages work without JavaScript; filters by type of organisation, exports and the Statement of Applicability are on the interactive site.",
        "interactive": "Open on the interactive site", "official": "Official text", "text_here": "Text of the act in Kreslenyk",
        "other_lang": "Українською", "other_lang_code": "uk",
        "type": "Type", "number": "Number", "adopted": "Adopted", "status": "Status", "binding": "Binding",
        "concerns": "Concerns", "entity_types": "Entity types", "act_condition": "Condition for the whole act",
        "eu_ways": "How it reaches an organisation",
        "eu_way": {"outside": "applies outside the EU too (extraterritorially)", "contract": "through a contract with a customer in the EU",
                   "establishment": "through an establishment in the EU",
                   "carried": "through national law: the requirements were carried over into the country's act or taken into account in it"},
        "mapping_scope": "What the mapping covers", "edition": "Checked against the edition", "eli": "ELI", "verified": "Verified",
        "mandatory": "mandatory", "recommended": "recommended",
        "status_words": {"in_force": "in force", "repealed": "repealed", "not_yet_in_force": "not yet in force",
                         "draft": "draft", "unknown": "unknown"},
        "provisions": "Provisions", "no_provisions": "The provisions of this act are not mapped to controls yet.",
        "prov_hint": "Each provision has a permanent address: {url}#<code>. The code does not change when the mappings change.",
        "ai_note": "{ai} of the {n} mappings of this act were generated by AI and have not been reviewed by a person yet (status «ШІ (не вичитано)», AI, not reviewed). Check them against the act.",
        "types": {"substantive": "obligation", "recommendation": "recommendation", "delegating": "delegates", "definitional": "definition"},
        "applies_only": "Applies only to", "grounds": "Grounds", "param": "Legal parameter", "coverage": "coverage",
        "grounds_words": {"assumption": "author's assumption", "regulator": "regulator's position", "practice": "established practice"},
        "rel": {"equal": "equal to the control", "subset_of": "narrower than the control", "superset_of": "broader than the control",
                "intersects_with": "overlaps the control", "no_relationship": "not related"},
        "cov": {"full": "full", "partial": "partial", "none": "none"},
        "review": {"ai_draft": "AI, not reviewed", "draft": "draft", "imported": "imported", "reviewed": "reviewed"},
        "no_ctl": "no counterpart in {fw}", "pid": "id", "permalink": "Permanent link",
        "and": " and ", "or": " or ", "not": "not ", "except": "except", "unless": "but applies if also",
        "retired": "Retired provisions",
        "retired_hint": "These codes are no longer used; the addresses stay so that old links lead here.",
        "retired_row": "retired {date}", "replaced_by": "see", "decision": "decision",
        "relations": "Links to other acts", "this_act": "this act",
        "rel_words": {"based_on": "issued under", "amends": "amends", "repeals": "repeals", "transposes": "transposes",
                      "applies": "aligned with", "ensures_implementation_of": "implements", "commences": "brings into force",
                      "cites": "cites", "related_to": "related to", "adopts": "adopted from the bill",
                      "replaces": "in effect replaces"},
        "col_act": "Act", "col_type": "Type", "col_status": "Status", "col_prov": "Provisions", "col_map": "Mappings",
        "col_rev": "Reviewed", "col_rev_hint": "Mappings checked by a person, of all the act's mappings",
        "reviewed": "Checked by a person", "reviewed_val": "{r} of {n} mappings", "checked_once": "; {c} more checked once",
        "disputed": "; {d} under discussion", "review_it": "Review this act",
        "feed": "Feed of this act's changes (Atom)", "feed_title": "{ref}: changes",
        "rs": {"reviewed": "reviewed", "checked": "checked once", "disputed": "under discussion"},
        "data": "Data", "data_line": "For analysis: {prov} (one row per provision) and {maps} (the mappings), joined on provision_id. Fields are described in {pkg}; for AI agents, {llms}.",
        "licence": "Data: CC BY 4.0, “ISMS Kreslenyk”, data version {ver}. A reference, not legal advice.",
        "preview": "Preview: the data is still being reviewed. Please do not share the link.",
        "preview_tiny": "Preview · please do not share the link",
        "desc_act": "{ref}. Provisions mapped to ISO/IEC 27001:2022 and NIST CSF 2.0 controls: {n}.",
        "desc_act0": "{ref} in the register of ISMS Kreslenyk.",
        "title_act": "{ref}: provisions and ISO/IEC 27001, NIST CSF 2.0 controls — ISMS Kreslenyk",
        "title_idx": "Acts and their provisions — ISMS Kreslenyk",
        "locale": "en_GB",
    },
}

esc = lambda s: html.escape(str(s or ""), quote=True)
UK = ' lang="uk"'
FRAG_RE = re.compile(r"[^A-Za-z0-9._:~\-]")


def local_id(pid):
    """The anchor of a provision on its act's page: its id after the first ':' (act-1:np-15 -> np-15)."""
    return pid.split(":", 1)[1] if ":" in pid else pid


def frag(s):
    return FRAG_RE.sub(lambda m: "".join(f"%{b:02X}" for b in m.group(0).encode("utf-8")), s)


def switch_of(meta):
    v = meta.get("indexing", "noindex")
    if v not in SWITCH_VALUES:
        raise SystemExit(f'data/meta.json: "indexing" must be one of {", ".join(SWITCH_VALUES)}, not {v!r}')
    return v


def read(path):
    with open(path, encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


# data/applicability.csv, «confidence»: the same words as conf_* in engine/assets/js/i18n
CONFIDENCE = {"uk": {"low": "низька впевненість", "potential": "можливо застосовний"},
              "en": {"low": "low confidence", "potential": "potentially applicable"}}


class Ctx:
    """Everything the pages need, loaded once from data/ and the generated provisions and mappings."""

    def __init__(self, out, meta, provisions, mappings, share=None):
        d = DATA
        self.out, self.meta = out, meta
        self.site = meta["site_url"].rstrip("/") + "/"
        self.index = switch_of(meta) == "index"
        self.sources = sorted(read(d / "sources.csv"), key=lambda s: int(s["register_no"] or 0))
        self.src = {s["id"]: s for s in self.sources}
        self.types = {r["id"]: r for r in read(d / "source_types.csv")}
        self.sectors = {r["id"]: r for r in read(d / "sectors.csv")}
        self.juris = {r["id"]: r for r in read(d / "jurisdictions.csv")}
        self.country = json.loads((d / "country.json").read_text(encoding="utf-8"))
        self.appl = {}
        for a in read(d / "applicability.csv"):
            self.appl.setdefault(a["source_id"], []).append(a)
        self.rel_out, self.rel_in = {}, {}
        for r in read(d / "source_relations.csv"):
            self.rel_out.setdefault(r["source_id"], []).append(r)
            self.rel_in.setdefault(r["related_id"], []).append(r)
        self.frameworks = [f for f in read(d / "frameworks.csv") if f["tier"] == "organisation"]
        self.fw_order = {f["id"]: i for i, f in enumerate(self.frameworks)}
        self.controls = {f["id"]: {c["id"]: c for c in read(d / f["controls_file"])} for f in self.frameworks}
        self.retired = {}
        for r in read(d / "retired_provisions.csv"):
            self.retired.setdefault(r["id"].split(":", 1)[0], []).append(r)
        self.provs = {}
        for p in provisions:
            self.provs.setdefault(p["source_id"], []).append(p)
        self.maps = {}
        for m in mappings:
            self.maps.setdefault(m["provision_id"], []).append(m)
        self.texts = {r["source_id"] for r in read(CORPUS / "index.csv") if r["text"] == "published" and r["file"]}
        self.n_prov, self.n_map = len(provisions), len(mappings)
        self.n_ai = sum(m["review_status"] == "ai_draft" for m in mappings)
        # the review state of each mapping and the share of each act, as the site's review badge counts them
        self.states = review_priority.review_states(mappings, reviews.read_log())
        self.share = share if share is not None else review_priority.act_review(provisions, mappings, self.states)

    # ------------------------------------------------------------ words
    def L(self, row, base, lang):
        """The field in the page's language, or the Ukrainian one marked as such: (text, is_fallback)."""
        v = row.get(f"{base}_{lang}", "")
        if v or lang == "uk":
            return v, False
        return row.get(f"{base}_uk", ""), bool(row.get(f"{base}_uk"))

    def Lh(self, row, base, lang):
        v, fb = self.L(row, base, lang)
        return f'<span lang="uk">{esc(v)}</span>' if fb else esc(v)

    def ref(self, s, lang):
        return s.get(f"short_ref_{lang}") or s.get("short_ref_uk") or s.get(f"title_{lang}") or s["title_uk"] or s["id"]

    def sector(self, sid, lang):
        return self.sectors.get(sid, {}).get(f"label_{lang}") or sid

    def applies(self, expr, lang):
        """applies_to in words: ';' = any of, '+' = and, '!' = not."""
        t = T[lang]

        def part(x):
            return (t["not"] if x.startswith("!") else "") + self.sector(x.lstrip("!"), lang)
        return t["or"].join(t["and"].join(part(x) for x in term.split("+")) for term in expr.split(";") if term)

    def appl_tags(self, sid, lang):
        t, tags = T[lang], []
        for a in self.appl.get(sid, []):
            tag = t["and"].join([self.sector(a["sector_id"], lang)] + [self.sector(x, lang) for x in a["requires"].split(";") if x])
            exc = [self.sector(x, lang) for x in a["except"].split(";") if x]
            unl = [self.sector(x, lang) for x in a["unless"].split(";") if x]
            if exc:
                tag += f" ({t['except']}: {', '.join(exc)}" + (f"; {t['unless']}: {', '.join(unl)}" if unl else "") + ")"
            if a.get("confidence"):
                tag += f" ({CONFIDENCE[lang][a['confidence']]})"
            tags.append(tag)
        return tags

    def eu_ways(self, s):
        """How an EU act reaches the country's organisations: the rule of engine.js (euWays), and «carried» when an act of
        the country transposes it or was aligned with it."""
        if s["scope"] != "reference":
            return []
        by_code, got = self.country.get("eu_ways", {}), set()
        for a in self.appl.get(s["id"], []):
            for x in [a["sector_id"]] + a["requires"].split(";"):
                if self.sectors.get(x, {}).get("group") == "eu":
                    got.add(by_code.get(x, "outside"))
        if any(r["relation"] in ("transposes", "applies") and self.src.get(r["source_id"], {}).get("scope") == "core"
               and self.src[r["source_id"]]["status"] != "repealed" for r in self.rel_in.get(s["id"], [])):
            got.add("carried")
        return [w for w in ("outside", "contract", "establishment", "carried") if w in got]

    def control_name(self, fw, c, lang):
        if fw == "csf-2.0" and c.get("level") == "subcategory":
            if lang == "uk" and c.get("text_uk") and not c.get("text_uk_source", "").startswith("std-"):
                return c["text_uk"]
            return c.get("text_en", "")
        return c.get(f"name_{lang}") or c.get("name_en", "")

    # ------------------------------------------------------------ addresses
    def act_path(self, sid, lang):
        return ("en/" if lang == "en" else "") + f"laws/{sid}/"

    def feed_path(self, sid, lang):
        return f"feeds/acts/{lang}/{sid}.xml"

    def idx_path(self, lang):
        return ("en/" if lang == "en" else "") + "laws/"

    def spa(self, root, route, lang, **q):
        qs = "&".join(f"{k}={frag_q(v)}" for k, v in q.items())
        return f"{root}{route}#lang={lang}" + (f"&{qs}" if qs else "")

    def last_change(self, sid):
        dates = [m["date"] for p in self.provs.get(sid, []) for m in self.maps.get(p["id"], []) if m.get("date")]
        s = self.src[sid]
        dates += [x for x in (s.get("last_verified", ""),) if re.match(r"\d{4}-\d{2}-\d{2}$", x)]
        return max(dates) if dates else self.meta.get("date", "")


def frag_q(v):
    return re.sub(r"[^A-Za-z0-9._~\-]", lambda m: "".join(f"%{b:02X}" for b in m.group(0).encode("utf-8")), str(v))


# ---------------------------------------------------------------- page frame
def head(cx, lang, title, desc, path, root, alt_paths, ld, og_type="website", feeds=()):
    canon = cx.site + path
    alts = "".join(f'\n<link rel="alternate" hreflang="{l}" href="{esc(cx.site + p)}">' for l, p in alt_paths.items())
    if alt_paths:
        alts += f'\n<link rel="alternate" hreflang="x-default" href="{esc(cx.site + alt_paths["uk"])}">'
    robots = "" if cx.index else '\n<meta name="robots" content="noindex, nofollow">'
    other = "en" if lang == "uk" else "uk"
    feed_links = "".join(f'<link rel="alternate" type="application/atom+xml" title="{esc(ft)}" href="{esc(h)}">\n' for ft, h in feeds)
    return f"""<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">{robots}
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{esc(canon)}">{alts}
<meta property="og:type" content="{og_type}">
<meta property="og:site_name" content="{esc(T[lang]['site'])}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{esc(canon)}">
<meta property="og:locale" content="{T[lang]['locale']}">
<meta property="og:locale:alternate" content="{T[other]['locale']}">
<meta property="og:image" content="{esc(cx.site)}assets/img/share.{lang}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{root}assets/favicon.svg" type="image/svg+xml">
{feed_links}<link rel="alternate" type="application/atom+xml" title="{esc(T[lang]['site'])}: {'зміни в актах' if lang == 'uk' else 'changes in the acts'}" href="{root}feeds/laws/{lang}/all.xml">
<link rel="stylesheet" href="{root}assets/css/fonts.css">
<link rel="stylesheet" href="{root}assets/css/site.css">
<link rel="stylesheet" href="{root}assets/css/static.css">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")}</script>
</head>
<body class="static">
<a class="skip" href="#main">{'Перейти до змісту' if lang == 'uk' else 'Skip to content'}</a>
"""


def frame(cx, lang, root, other_href, crumbs, body):
    t = T[lang]
    banner = "" if cx.index else (f'<div class="preview-banner" title="{esc(t["preview"])}"><span class="pv-full">{esc(t["preview"])}</span>'
                                  f'<span class="pv-tiny">{esc(t["preview_tiny"])}</span></div>\n')
    data = t["data_line"].format(prov=f'<a href="{root}data/provisions.csv">provisions.csv</a>',
                                 maps=f'<a href="{root}data/mappings.csv">mappings.csv</a>',
                                 pkg=f'<a href="{root}data/datapackage.json">datapackage.json</a>',
                                 llms=f'<a href="{root}llms.txt">llms.txt</a>')
    return f"""{banner}<header class="static-header"><a class="static-brand" href="{root}{'en/' if lang == 'en' else ''}">{esc(t['site'])}</a>
<nav aria-label="{esc(t['site_short'])}"><a href="{root}{cx.idx_path(lang)}">{esc(t['acts'])}</a> <a href="{root}{texts.path_of('', lang)}">{esc(texts.WORDS[lang]['guide'])}</a> <a href="{esc(other_href)}" hreflang="{t['other_lang_code']}" lang="{t['other_lang_code']}">{esc(t['other_lang'])}</a></nav></header>
<main id="main" class="page static-page">
<p class="crumbs">{crumbs}</p>
{body}
</main>
<footer class="site-footer"><p>{data}</p><p>{esc(t['licence'].format(ver=cx.meta.get('version', '')))}</p></footer>
</body>
</html>
"""


# ---------------------------------------------------------------- one act
def act_ld(cx, s, lang, path):
    canon = cx.site + path
    t = T[lang]
    official = "en" if s["scope"] == "reference" or s["type"] in rules().ENGLISH_ORIGINALS else "uk"
    leg = {"@type": "Legislation", "@id": canon + "#x-act", "name": s.get(f"title_{official}") or s.get("title_uk") or cx.ref(s, official),
           "alternateName": cx.ref(s, lang), "inLanguage": official,
           "legislationType": cx.types.get(s["type"], {}).get(f"label_{lang}", s["type"])}
    if s["number"]:
        leg["legislationIdentifier"] = s["number"]
    if s["adopted"] and not (s["type"] in rules().APPROX_DATE_TYPES and s["adopted"].endswith("-01-01")):
        leg["legislationDate"] = s["adopted"]
    if s["status"] in LEGAL_FORCE:
        leg["legislationLegalForce"] = LEGAL_FORCE[s["status"]]
    j = cx.juris.get(s["jurisdiction"], {})
    if j:
        leg["legislationJurisdiction"] = j.get("label_en", s["jurisdiction"])
    issuer = cx.types.get(s["type"], {}).get(f"issuer_{lang}")
    if issuer:
        leg["legislationPassedBy"] = {"@type": "Organization", "name": issuer}
    if s["url"]:
        leg["url"] = s["url"]
    eli = s["eli"] if s["eli"].startswith("http") else cx.site + s["eli"]
    leg["sameAs"] = [eli]
    desc, _ = cx.L(s, "description", lang)
    if desc:
        leg["description"] = desc
    parts = [{"@type": "Legislation", "@id": canon + "#" + frag(local_id(p["id"])), "name": cx.L(p, "ref", lang)[0] or p["ref_uk"],
              "identifier": p["id"]} for p in cx.provs.get(s["id"], [])]
    if parts:
        leg["hasPart"] = parts
    page = {"@type": "WebPage", "@id": canon, "url": canon, "name": t["title_act"].format(ref=cx.ref(s, lang)), "inLanguage": lang,
            "about": {"@id": canon + "#x-act"}, "isPartOf": {"@type": "WebSite", "@id": cx.site + "#website", "name": t["site"], "url": cx.site},
            "license": "https://creativecommons.org/licenses/by/4.0/", "dateModified": cx.last_change(s["id"]),
            "breadcrumb": {"@type": "BreadcrumbList", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": t["site_short"], "item": cx.site},
                {"@type": "ListItem", "position": 2, "name": t["acts"], "item": cx.site + cx.idx_path(lang)},
                {"@type": "ListItem", "position": 3, "name": cx.ref(s, lang), "item": canon}]}}
    return {"@context": "https://schema.org", "@graph": [page, leg]}


def mapping_li(cx, m, lang, root):
    """One link of a provision: the control, the relationship, the grounds and the review badge (as on the site)."""
    t = T[lang]
    fw = FW_LABEL.get(m["framework_id"], m["framework_id"])
    ctl = cx.controls.get(m["framework_id"], {}).get(m["control_id"], {})
    href = cx.spa(root, "mapping", lang, id=m["provision_id"], fw=m["framework_id"], c=m["control_id"] or NONE_CTL)
    if m["control_id"]:
        name = cx.control_name(m["framework_id"], ctl, lang) if ctl else ""
        name_lang = ' lang="en"' if lang == "uk" and m["framework_id"] == "csf-2.0" and ctl.get("level") == "subcategory" and not ctl.get("text_uk") else ""
        head_ = f'{esc(fw)} <a href="{esc(href)}"><b>{esc(m["control_id"])}</b></a> <span{name_lang}>{esc(name)}</span>'
        rel = f' — {esc(t["rel"].get(m["relationship"], m["relationship"]))}, {t["coverage"]} {esc(t["cov"].get(m["coverage"], m["coverage"]))}'
    else:
        head_ = f'<a href="{esc(href)}">{esc(t["no_ctl"].format(fw=fw))}</a>'
        rel = ""
    g = m.get("grounds", "")
    grounds = f'. {esc(t["grounds"])}: {esc(t["grounds_words"].get(g, g))}' if g and g != "text" else ""
    rs = cx.states.get((m["provision_id"], m["framework_id"], m["control_id"] or NONE_CTL), "")
    st = m["review_status"]
    badge = (f'<span class="badge rs-{rs}">{esc(t["rs"][rs])}</span>' if rs else
             f'<span class="badge sp-st-{esc(st)}">{esc(t["review"].get(st, st))}</span>')
    return f'<li>{head_}{rel}{grounds} {badge}</li>'


def act_page(cx, s, lang):
    t = T[lang]
    sid = s["id"]
    path = cx.act_path(sid, lang)
    root = "../../" if lang == "uk" else "../../../"
    other = "en" if lang == "uk" else "uk"
    uk_text = lambda v: (f'<span lang="uk">{esc(v)}</span>' if lang == "en" else esc(v)) if v else ""
    provs = cx.provs.get(sid, [])
    maps = [m for p in provs for m in cx.maps.get(p["id"], [])]
    ref = cx.ref(s, lang)
    title, title_fb = cx.L(s, "title", lang)
    desc_text, _ = cx.L(s, "description", lang)
    meta_desc = (t["desc_act"].format(ref=ref, n=len(provs)) if provs else t["desc_act0"].format(ref=ref)) + " " + desc_text
    meta_desc = meta_desc if len(meta_desc) <= 300 else meta_desc[:297].rsplit(" ", 1)[0] + "…"

    facts = []
    fact = lambda k, v: facts.append(f"<dt>{esc(t[k])}</dt><dd>{v}</dd>") if v else None
    fact("type", esc(cx.types.get(s["type"], {}).get(f"label_{lang}", s["type"])))
    fact("number", esc(s["number"]))
    fact("adopted", esc(s["adopted"]) if not (s["type"] in rules().APPROX_DATE_TYPES and s["adopted"].endswith("-01-01")) else esc(s["adopted"][:4]))
    fact("status", esc(t["status_words"].get(s["status"], s["status"])))
    fact("binding", esc(t.get(s["binding"], s["binding"])))
    fact("concerns", cx.Lh(s, "concerns", lang))
    fact("entity_types", esc("; ".join(cx.appl_tags(sid, lang))))
    fact("eu_ways", esc("; ".join(t["eu_way"][w] for w in cx.eu_ways(s))))
    fact("act_condition", cx.Lh(s, "act_condition", lang))
    fact("mapping_scope", cx.Lh(s, "mapping_scope", lang))
    fact("edition", uk_text(s.get("checked_edition", "")))
    eli = s["eli"] if s["eli"].startswith("http") else cx.site + s["eli"]
    fact("eli", f'<a href="{esc(eli)}">{esc(eli)}</a>')
    fact("verified", esc(s.get("last_verified", "")))
    rv = cx.share.get(sid)
    if rv:
        val = t["reviewed_val"].format(r=rv["reviewed"], n=rv["mappings"])
        val += t["checked_once"].format(c=rv["checked_once"]) if rv["checked_once"] else ""
        val += t["disputed"].format(d=rv["disputed"]) if rv["disputed"] else ""
        fact("reviewed", f'{esc(val)} · <a href="{esc(cx.spa(root, "review", lang, step="pick", act=sid))}">{esc(t["review_it"])}</a>')

    links = [f'<a class="btn btn-primary" href="{esc(cx.spa(root, "sources", lang, act=sid))}">{esc(t["interactive"])}</a>']
    if s["url"]:
        links.append(f'<a href="{esc(s["url"])}" rel="noopener">{esc(t["official"])} ↗</a>')
    if sid in cx.texts:
        links.append(f'<a href="{esc(cx.spa(root, "text", lang, id=sid))}">{esc(t["text_here"])}</a>')
    links.append(f'<a class="feed-link" href="{root}{cx.feed_path(sid, lang)}" type="application/atom+xml">{esc(t["feed"])}</a>')

    rels = []
    for r in cx.rel_out.get(sid, []):
        o = cx.src.get(r["related_id"])
        if o:
            rels.append(f'<li>{esc(t["rel_words"].get(r["relation"], r["relation"]))} <a href="../{esc(o["id"])}/">{esc(cx.ref(o, lang))}</a></li>')
    for r in cx.rel_in.get(sid, []):
        o = cx.src.get(r["source_id"])
        if o:
            rels.append(f'<li><a href="../{esc(o["id"])}/">{esc(cx.ref(o, lang))}</a> {esc(t["rel_words"].get(r["relation"], r["relation"]))} {esc(t["this_act"])}</li>')

    secs = []
    for p in provs:
        lid = local_id(p["id"])
        pref = cx.Lh(p, "ref", lang) or esc(p["ref_uk"])
        summ = cx.Lh(p, "summary", lang)
        bits = [f'{esc(t["pid"])}: <code>{esc(p["id"])}</code>']
        if p.get("applies_to"):
            bits.append(f'{esc(t["applies_only"])}: {esc(cx.applies(p["applies_to"], lang))}')
        g = p.get("grounds", "")
        if g and g != "text":
            bits.append(f'{esc(t["grounds"])}: {esc(t["grounds_words"].get(g, g))}')
        ms = sorted(cx.maps.get(p["id"], []), key=lambda m: (cx.fw_order.get(m["framework_id"], 9),
                                                               float(cx.controls.get(m["framework_id"], {}).get(m["control_id"], {}).get("sort") or 1e9)))
        # the value the law sets, once per distinct value with the controls it goes with (most repeat across links)
        params = {}
        for m in ms:
            if m.get("parameter_uk"):
                params.setdefault(m["parameter_uk"], []).append(m["control_id"] or NONE_CTL)
        par = "".join(f'<p class="sp-param"><b>{esc(t["param"])}</b> ({esc(", ".join(dict.fromkeys(c)))}): {uk_text(v)}</p>'
                      for v, c in params.items())
        typ = t["types"].get(p["provision_type"], p["provision_type"])
        secs.append(f'<section class="sp" id="{esc(lid)}"><h3><a class="sp-ref" href="#{frag(lid)}" title="{esc(t["permalink"])}">{pref}</a> <span class="badge">{esc(typ)}</span></h3>'
                    + (f'<p class="sp-text">{summ}</p>' if summ else "")
                    + f'<p class="hint">{" · ".join(bits)}</p>' + par
                    + (f'<ul class="sp-maps">{"".join(mapping_li(cx, m, lang, root) for m in ms)}</ul>' if ms else "")
                    + "</section>")
    retired = []
    for r in cx.retired.get(sid, []):
        lid = local_id(r["id"])
        repl = ", ".join((f'<a href="#{frag(local_id(x))}">{esc(local_id(x))}</a>' if x.split(":", 1)[0] == sid else
                          f'<a href="../{esc(x.split(":", 1)[0])}/#{frag(local_id(x))}">{esc(x)}</a>') for x in r["replaced_by"].split(";") if x)
        retired.append(f'<li id="{esc(lid)}"><code>{esc(r["id"])}</code>: {esc(t["retired_row"].format(date=r["retired"]))}'
                       + (f' ({esc(t["decision"])} {esc(r["decision"])})' if r.get("decision") else "")
                       + (f', {uk_text(r["note_uk"])}' if r.get("note_uk") else "")
                       + (f'; {esc(t["replaced_by"])} {repl}' if repl else "") + "</li>")

    ai = sum(m["review_status"] == "ai_draft" for m in maps)
    body = [f'<h1>{esc(ref)}</h1>']
    if title and title != ref:
        body.append(f'<p class="lede"{UK if title_fb else ""}>{esc(title)}</p>')
    body.append(f'<p class="static-actions">{" ".join(links)}</p>')
    if desc_text:
        body.append(f'<p>{cx.Lh(s, "description", lang)}</p>')
    body.append(f'<dl class="static-facts">{"".join(facts)}</dl>')
    if rels:
        body.append(f'<h2 id="x-relations">{esc(t["relations"])}</h2><ul class="static-rels">{"".join(rels)}</ul>')
    body.append(f'<h2 id="x-provisions">{esc(t["provisions"])} ({len(provs)})</h2>')
    if provs:
        body.append(f'<p class="hint">{esc(t["prov_hint"].format(url=cx.site + path))}</p>')
        if ai:
            body.append(f'<p class="notice">{esc(t["ai_note"].format(ai=ai, n=len(maps)))}</p>')
        body.extend(secs)
    else:
        body.append(f'<p>{esc(t["no_provisions"])}</p>')
    if retired:
        body.append(f'<h2 id="x-retired">{esc(t["retired"])}</h2><p class="hint">{esc(t["retired_hint"])}</p><ul class="sp-retired">{"".join(retired)}</ul>')
    crumbs = f'<a href="{home_of(root, lang)}">{esc(t["site_short"])}</a> › <a href="../">{esc(t["acts"])}</a> › {esc(ref)}'
    other_href = root + cx.act_path(sid, other)
    alt = {"uk": cx.act_path(sid, "uk"), "en": cx.act_path(sid, "en")}
    page = head(cx, lang, t["title_act"].format(ref=ref), meta_desc, path, root, alt, act_ld(cx, s, lang, path), "article",
                feeds=[(t["feed_title"].format(ref=ref), root + cx.feed_path(sid, lang))])
    return path, page + frame(cx, lang, root, other_href, crumbs, "\n".join(body))


# ---------------------------------------------------------------- the list of acts
def index_page(cx, lang):
    t = T[lang]
    path = cx.idx_path(lang)
    root = "../" if lang == "uk" else "../../"
    groups = []
    for j in ["UA", "EU", "INT", "NATO"] + sorted({s["jurisdiction"] for s in cx.sources} - {"UA", "EU", "INT", "NATO"}):
        rows = [s for s in cx.sources if s["jurisdiction"] == j]
        if not rows:
            continue
        trs = []
        for s in rows:
            provs = cx.provs.get(s["id"], [])
            nm = sum(len(cx.maps.get(p["id"], [])) for p in provs)
            rv = cx.share.get(s["id"])
            rev = f'{rv["reviewed"]}/{rv["mappings"]}' if rv else ""
            title, fb = cx.L(s, "title", lang)
            ref = cx.ref(s, lang)
            trs.append(f'<tr><th scope="row"><a href="{esc(s["id"])}/">{esc(ref)}</a>'
                       + (f'<span class="src-title"{UK if fb else ""}>{esc(title)}</span>' if title and title != ref else "")
                       + f'</th><td>{esc(cx.types.get(s["type"], {}).get(f"label_{lang}", s["type"]))}</td>'
                       + f'<td>{esc(t["status_words"].get(s["status"], s["status"]))}</td><td class="num">{len(provs) or ""}</td><td class="num">{nm or ""}</td><td class="num">{rev}</td></tr>')
        label = cx.juris.get(j, {}).get(f"label_{lang}", j)
        groups.append(f'<h2 id="x-{esc(j.lower())}">{esc(label)} ({len(rows)})</h2><div class="table-wrap"><table class="static-acts"><thead><tr>'
                      f'<th scope="col">{esc(t["col_act"])}</th><th scope="col">{esc(t["col_type"])}</th><th scope="col">{esc(t["col_status"])}</th>'
                      f'<th scope="col" class="num">{esc(t["col_prov"])}</th><th scope="col" class="num">{esc(t["col_map"])}</th><th scope="col" class="num" title="{esc(t["col_rev_hint"])}">{esc(t["col_rev"])}</th></tr></thead><tbody>{"".join(trs)}</tbody></table></div>')
    body = (f'<h1>{esc(t["acts_title"])}</h1><p class="lede">{esc(t["acts_lede"])}</p>'
            f'<p class="static-actions"><a class="btn btn-primary" href="{esc(cx.spa(root, "sources", lang))}">{esc(t["interactive"])}</a></p>'
            + "".join(groups))
    canon = cx.site + path
    desc = rules().REGISTER_LINE[lang].format(n=len(cx.sources), p=cx.n_prov)
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "@id": canon, "url": canon, "name": t["title_idx"], "description": desc, "inLanguage": lang,
         "isPartOf": {"@type": "WebSite", "@id": cx.site + "#website", "name": t["site"], "url": cx.site},
         "about": {"@id": cx.site + "#dataset"}, "license": "https://creativecommons.org/licenses/by/4.0/",
         "hasPart": [{"@id": cx.site + cx.act_path(s["id"], lang)} for s in cx.sources]},
    ]}
    crumbs = f'<a href="{home_of(root, lang)}">{esc(t["site_short"])}</a> › {esc(t["acts"])}'
    other = "en" if lang == "uk" else "uk"
    other_href = root + cx.idx_path(other)
    alt = {"uk": cx.idx_path("uk"), "en": cx.idx_path("en")}
    return path, head(cx, lang, t["title_idx"], desc, path, root, alt, ld) + frame(cx, lang, root, other_href, crumbs, body)


# ---------------------------------------------------------------- the dataset (schema.org), for the home page
DOWNLOADS = [
    ("data/provisions.csv", "text/csv", "provisions.csv: one row per provision (requirement) of an act"),
    ("data/mappings.csv", "text/csv", "mappings.csv: one row per provision-to-control link (NIST IR 8477), join on provision_id"),
    ("data/sources.csv", "text/csv", "sources.csv: the register of legal sources"),
    ("data/applicability.csv", "text/csv", "applicability.csv: which entity types each act concerns"),
    ("data/datapackage.json", "application/json", "Frictionless Data Package: the schema of every table"),
    ("data/" + NAME + ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "One readable workbook: register, chains and mappings"),
    ("data/eli.jsonld", "application/ld+json", "The register as ELI metadata (JSON-LD)"),
    ("oscal/kreslenyk-oscal.zip", "application/zip", "OSCAL 1.2.3 catalogs and mapping collections"),
    ("packs/kreslenyk-packs.zip", "application/zip", "Jurisdiction packs (exchange format, engine/spec/pack-v0.md)"),
    ("data/ciso-assistant-libraries.zip", "application/zip", "CISO Assistant libraries (YAML)"),
]


def dataset_ld(cx):
    own = json.loads((COUNTRY / "site" / "dataset.json").read_text(encoding="utf-8"))
    figures = {"sources": len(cx.sources), "provisions": cx.n_prov, "mappings": cx.n_map}
    return {
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "WebSite", "@id": cx.site + "#website", "url": cx.site, "name": T["uk"]["site"], "alternateName": T["en"]["site"],
             "inLanguage": ["uk", "en"]},
            {"@type": "Dataset", "@id": cx.site + "#dataset", "url": cx.site,
             "name": own["name"], "alternateName": [T["uk"]["site"], T["en"]["site"]],
             "description": re.sub(r"\{(\w+)\}", lambda m: str(figures[m.group(1)]), own["description"]),
             "version": cx.meta.get("version", ""), "dateModified": cx.meta.get("date", ""),
             "license": "https://creativecommons.org/licenses/by/4.0/", "isAccessibleForFree": True,
             "inLanguage": ["uk", "en"], "spatialCoverage": {"@type": "Place", "name": own["place"]},
             "keywords": own["keywords"], "creator": own["creator"], "sameAs": REPO_URL, "isBasedOn": REPO_URL,
             "subjectOf": [{"@type": "WebPage", "url": cx.site + "laws/"}, {"@type": "DigitalDocument", "url": cx.site + "llms.txt"}],
             "distribution": [{"@type": "DataDownload", "contentUrl": cx.site + p, "encodingFormat": f, "name": n} for p, f, n in DOWNLOADS]},
        ],
    }


# ---------------------------------------------------------------- llms.txt
def llms_txt(cx):
    """The data explained for AI agents: the country's text (site/llms.txt) with the figures of this build."""
    s = cx.site
    pre = ("" if cx.index else
           "\n**Pre-release / попередня версія.** The data is still being reviewed; the site is closed to search engines. "
           "Дані ще перевіряються; сайт закрито від пошукових систем.\n")
    values = {"site": s, "pre": pre, "version": cx.meta.get("version", ""), "date": cx.meta.get("date", ""), "sources": len(cx.sources),
              "acts": sum(1 for sid in cx.provs), "provisions": cx.n_prov, "mappings": cx.n_map, "ai": cx.n_ai}
    text = trim(fill((COUNTRY / "site" / "llms.txt").read_text(encoding="utf-8")))
    return re.sub(r"\{(" + "|".join(values) + r")\}", lambda m: str(values[m.group(1)]), text)


# ---------------------------------------------------------------- sitemap and robots
SITEMAPS = ("sitemap.xml", "sitemap-pages.xml")


def sitemap(cx, pages):
    """pages: [(path, lastmod, {lang: path})]. The other language of a page is named in the page's own head (hreflang), not
    here: with the xhtml links a browser showed the file as one run of text."""
    items = []
    for path, lastmod, _ in pages:
        items.append(f"  <url>\n    <loc>{xml_escape(cx.site + path)}</loc>" + (f"\n    <lastmod>{lastmod}</lastmod>" if lastmod else "") + "\n  </url>")
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(items) + "\n</urlset>\n")


def robots(cx):
    if not cx.index:
        return ("# Pre-release: the site is closed to crawlers. To open it, set \"indexing\": \"index\" in data/meta.json.\n"
                "User-agent: *\nDisallow: /\n")
    return (f"# Open to everyone, search engines and AI agents alike. For an agent: {cx.site}llms.txt says what is here and\n"
            f"# where the data is; pages that need no JavaScript are under laws/ and read/ (English: en/).\nUser-agent: *\nAllow: /\n\n"
            + "".join(f"Sitemap: {cx.site}{name}\n" for name in SITEMAPS))


# ---------------------------------------------------------------- the switch on the SPA
def views():
    """The pages of the site: VIEWS in engine/assets/js/site/core.js."""
    return re.findall(r'"([a-z]+)"', re.search(r"export const VIEWS = \[([^\]]*)\]", (ENGINE / "assets/js/site/core.js").read_text(encoding="utf-8")).group(1))


# pages that show nothing without what stands after «#», and the page of the home address: not in the sitemap
NOT_LISTED = {"home", "mapping", "text", "review", "inbox"} | ({"risks"} if scenarios_on() else set(texts.SCENARIO_VIEWS))  # an old address of a part switched off still opens the site


def apply_switch(cx):
    """The site's own pages from the one shell, index.html: each with its address, title, description and text
    (engine/scripts/texts.py), so a link or a reload opens it at once and a robot has something to read; what the reader
    chose stays after «#» (engine/assets/js/site/route.js). The robots meta tag goes when indexing is on.
    config.js: preview follows the switch."""
    page = cx.out / "index.html"
    shell = page.read_text(encoding="utf-8")
    ld = json.dumps(dataset_ld(cx), ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    if "<!-- build:head -->" not in shell:
        raise SystemExit("index.html: the <!-- build:head --> marker is missing (engine/scripts/static_pages.py)")
    if cx.index:
        shell = re.sub(r'\s*<!--[^>]*robots[^>]*-->', "", shell)
        shell = re.sub(r'\s*<meta name="robots"[^>]*>', "", shell)
    html_of = texts.render()
    if html_of is None:
        if cx.index:
            raise SystemExit("node is missing: the pages would have no text for search engines (engine/scripts/texts.py)")
        print("node is missing: the pages have no text without JavaScript")
    main = re.compile(r'(<main id="app"[^>]*>).*?(</main>)', re.S)

    def own(view):
        url = cx.site + ("" if view == "home" else view)
        tags = f'<link rel="canonical" href="{esc(url)}">\n  <meta property="og:url" content="{esc(url)}">'
        en = {"home": "en/", **{v: texts.path_of(v, "en") for v in ("method", "about")}, "guide": texts.path_of("", "en")}.get(view)
        if en and html_of:
            tags += "".join(f'\n  <link rel="alternate" hreflang="{l}" href="{esc(u)}">' for l, u in (("uk", url), ("en", cx.site + en), ("x-default", url)))
        if view == "home":
            tags += f'\n  <script type="application/ld+json">{ld}</script>'
        if view in NOT_LISTED and view != "home" and cx.index:
            tags += '\n  <meta name="robots" content="noindex">'  # empty without what stands after «#»
        text = shell.replace("<!-- build:head -->", tags)
        if view in texts.PAGES:
            title, desc = texts.PAGES[view]["uk"]
            text = re.sub(r"<title>.*?</title>", lambda m: f"<title>{esc(title)}</title>", text)
            text = re.sub(r'(<meta (?:name="description"|property="og:description") content=")[^"]*', lambda m: m.group(1) + esc(desc), text)
            text = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m.group(1) + esc(title), text)
        body = texts.shell_body(view, html_of, cx.out) if html_of else None
        if body:
            text = main.sub(lambda m: m.group(1).replace("<main ", '<main data-ready="uk" ') + texts.links(body, "uk", "", views()) + m.group(2), text)
        return text
    for v in views():
        (cx.out / f"{v}.html").write_text(own(v), encoding="utf-8")
    page.write_text(own("home"), encoding="utf-8")
    if html_of:
        text_pages(cx, html_of)
    cfg = cx.out / "assets" / "js" / "config.js"
    c = cfg.read_text(encoding="utf-8")
    c2 = re.sub(r"\bpreview:\s*(true|false)", f"preview: {'false' if cx.index else 'true'}", c, count=1)
    if c2 == c and f"preview: {'false' if cx.index else 'true'}" not in c:
        raise SystemExit("<country>/site/config.js: no preview setting to follow the indexing switch")
    cfg.write_text(c2, encoding="utf-8")


def home_of(root, lang):
    return root + ("en/" if lang == "en" else "")


def text_pages(cx, html_of):
    """read/ and en/: the guides and articles, and the start page in English."""
    for path, lang, slug, title, desc, body, alt, day in texts.pages(html_of, views()):
        t, w = T[lang], texts.WORDS[lang]
        root = "../" * path.count("/")
        canon = cx.site + path
        node = {"@type": "TechArticle" if slug else "CollectionPage", "@id": canon, "url": canon, "headline" if slug else "name": title,
                "description": desc, "inLanguage": lang, "isPartOf": {"@type": "WebSite", "@id": cx.site + "#website", "name": t["site"], "url": cx.site},
                "license": "https://creativecommons.org/licenses/by/4.0/"}
        if slug:
            node["author"] = texts.creator()
            node["image"] = f"{cx.site}assets/img/share.{lang}.png"
            if day:
                node["dateModified"] = day
        crumbs = f'<a href="{home_of(root, lang)}">{esc(w["site"])}</a> › ' + (f'<a href="{root}{texts.path_of("", lang)}">{esc(w["index"])}</a> › {esc(title)}' if slug else esc(w["index"]))
        other = "en" if lang == "uk" else "uk"
        write_page(cx, path, head(cx, lang, f"{title} — {T[lang]['site']}", desc, path, root, alt, {"@context": "https://schema.org", **node}, "article" if slug else "website")
                   + frame(cx, lang, root, root + alt[other], crumbs, body))
    title, desc = texts.PAGES["home"]["en"]
    ld = {"@context": "https://schema.org", "@type": "WebPage", "@id": cx.site + "en/", "url": cx.site + "en/", "name": title, "description": desc, "inLanguage": "en",
          "isPartOf": {"@type": "WebSite", "@id": cx.site + "#website", "url": cx.site}, "about": {"@id": cx.site + "#dataset"}}
    body = re.sub(r'<(\w+) id="home-[\w-]+"[^>]*></\1>', "", f'<article class="home">{texts.links(html_of["home.en"], "en", "../", views())}</article>')  # without the figures the site counts itself
    write_page(cx, "en/", head(cx, "en", title, desc, "en/", "../", {"uk": "", "en": "en/"}, ld).replace('<body class="static">', '<body class="static static-home">')
               + frame(cx, "en", "../", "../", esc(T["en"]["site"]), body))


def write_page(cx, path, text):
    (cx.out / path).mkdir(parents=True, exist_ok=True)
    (cx.out / path / "index.html").write_text(text, encoding="utf-8")


def write_all(out, meta, provisions, mappings, share=None):
    """Writes the pages, llms.txt, sitemap.xml and robots.txt into out (_site/); returns the number of pages.
    share: engine/scripts/review_priority.act_review() (computed here when not given)."""
    cx = Ctx(out, meta, provisions, mappings, share)
    pages = []
    for lang in ("uk", "en"):
        path, text = index_page(cx, lang)
        (out / path).mkdir(parents=True, exist_ok=True)
        (out / path / "index.html").write_text(text, encoding="utf-8")
        for s in cx.sources:
            path, text = act_page(cx, s, lang)
            (out / path).mkdir(parents=True, exist_ok=True)
            (out / path / "index.html").write_text(text, encoding="utf-8")
    entries = [("", meta.get("date", ""), {})]
    entries += [(v, meta.get("date", ""), {}) for v in views() if v not in NOT_LISTED]
    entries.append((cx.idx_path("uk"), meta.get("date", ""), {"uk": cx.idx_path("uk"), "en": cx.idx_path("en")}))
    entries.append((cx.idx_path("en"), meta.get("date", ""), {"uk": cx.idx_path("uk"), "en": cx.idx_path("en")}))
    for s in cx.sources:
        alts = {"uk": cx.act_path(s["id"], "uk"), "en": cx.act_path(s["id"], "en")}
        for lang in ("uk", "en"):
            entries.append((cx.act_path(s["id"], lang), cx.last_change(s["id"]), alts))
    apply_switch(cx)
    for path, lang, alts, day in texts.listed():
        if (out / path / "index.html").exists():
            entries.append((path, day or meta.get("date", ""), alts))
    # the same list under a second name: Google Search Console can keep "Couldn't fetch" for sitemap.xml on *.github.io
    # addresses though the file opens; a name it has not tried yet is the only thing a site can change there
    for name in SITEMAPS:
        (out / name).write_text(sitemap(cx, entries), encoding="utf-8")
    (out / "robots.txt").write_text(robots(cx), encoding="utf-8")
    (out / "llms.txt").write_text(llms_txt(cx), encoding="utf-8")
    apply_csp(out)
    return 2 + 2 * len(cx.sources)


def apply_csp(out):
    """The Content-Security-Policy in every page of out (engine/scripts/csp.py): written last, after every page is final."""
    for page in sorted(out.rglob("*.html")):
        text = page.read_text(encoding="utf-8")
        new = csp.apply(text)
        if new != text:
            page.write_text(new, encoding="utf-8")


# ---------------------------------------------------------------- check
def check(out=OUT):
    """Every provision of data/provisions.csv and every retired code has its anchor on its act's page (both languages);
    sitemap.xml lists every act page; the pages follow the switch; every act has its Atom feed (feeds/acts/), well-formed,
    and its page links it; every HTML page carries the Content-Security-Policy. Returns a list of errors."""
    errors = []
    meta = json.loads((out / "data" / "meta.json").read_text(encoding="utf-8"))
    site = meta["site_url"].rstrip("/") + "/"
    index = switch_of(meta) == "index"
    provs = read(out / "data" / "provisions.csv")
    sources = read(out / "data" / "sources.csv")
    retired = read(out / "data" / "retired_provisions.csv")
    ids_cache = {}

    def ids_on(path):
        if path not in ids_cache:
            f = out / path / "index.html"
            ids = [html.unescape(x) for x in re.findall(r'\sid="([^"]+)"', f.read_text(encoding="utf-8"))] if f.exists() else None
            if ids and len(ids) != len(set(ids)):
                errors.append(f"{path}index.html: the same anchor twice: {sorted({x for x in ids if ids.count(x) > 1})[:5]}")
            ids_cache[path] = set(ids) if ids is not None else None
        return ids_cache[path]
    for lang in ("uk", "en"):
        pre = "en/" if lang == "en" else ""
        for p in provs:
            ids = ids_on(f"{pre}laws/{p['source_id']}/")
            if ids is None:
                errors.append(f"{pre}laws/{p['source_id']}/index.html: missing (provision {p['id']})")
            elif local_id(p["id"]) not in ids:
                errors.append(f"{pre}laws/{p['source_id']}/index.html: no anchor #{local_id(p['id'])} for provision {p['id']}")
        for r in retired:
            ids = ids_on(f"{pre}laws/{r['id'].split(':', 1)[0]}/")
            if ids is not None and local_id(r["id"]) not in ids:
                errors.append(f"{pre}laws/{r['id'].split(':', 1)[0]}/index.html: no anchor for retired provision {r['id']}")
    sm = (out / "sitemap.xml").read_text(encoding="utf-8") if (out / "sitemap.xml").exists() else ""
    locs = set(re.findall(r"<loc>([^<]+)</loc>", sm))
    for s in sources:
        for pre in ("", "en/"):
            if f"{site}{pre}laws/{s['id']}/" not in locs:
                errors.append(f"sitemap.xml: no entry for {pre}laws/{s['id']}/")
    for v in views():
        if not (out / f"{v}.html").exists():
            errors.append(f"{v}.html: missing")
    for p in (f"{site}laws/", f"{site}en/laws/", site, *(f"{site}{v}" for v in views() if v not in NOT_LISTED)):
        if p not in locs:
            errors.append(f"sitemap.xml: no entry for {p}")
    rb = (out / "robots.txt").read_text(encoding="utf-8") if (out / "robots.txt").exists() else ""
    if index and ("Sitemap:" not in rb or re.search(r"(?m)^Disallow: /\s*$", rb)):
        errors.append("robots.txt: indexing is on, but it does not allow crawling with a Sitemap line")
    if not index and not re.search(r"(?m)^Disallow: /\s*$", rb):
        errors.append("robots.txt: indexing is off, but it does not disallow crawling")
    if index:  # a robot that runs no scripts finds a title of its own and a text on every page it may list
        titles = {}
        for v in views():
            text = (out / f"{v}.html").read_text(encoding="utf-8")
            if v in NOT_LISTED and v != "home":
                if 'content="noindex"' not in text:
                    errors.append(f"{v}.html: nothing to show without an address after #, but not marked noindex")
                continue
            titles.setdefault(re.search(r"<title>(.*?)</title>", text).group(1), []).append(v)
            if len(re.sub(r"<[^>]+>", "", re.search(r"<main.*?</main>", text, re.S).group(0)).split()) < 20:
                errors.append(f"{v}.html: no text without JavaScript")
        errors += [f"the same title on {', '.join(vs)}" for vs in titles.values() if len(vs) > 1]
        errors += [f"{p}index.html: missing" for p, *_ in texts.listed() if not (out / p / "index.html").exists()]
    for f in [out / "index.html", *(out / f"{v}.html" for v in views() if v == "home" or v not in NOT_LISTED), out / "laws" / "index.html", out / "en" / "laws" / "index.html"]:
        has = 'name="robots"' in f.read_text(encoding="utf-8")
        if has == index:
            errors.append(f"{f.relative_to(out)}: robots meta tag {'present' if has else 'missing'} with indexing {'on' if index else 'off'}")
    if not (out / "llms.txt").exists():
        errors.append("llms.txt: missing")
    # every page carries the current Content-Security-Policy, with the hashes of its own inline blocks (engine/scripts/csp.py)
    for page in sorted(out.rglob("*.html")):
        err = csp.check_page(page.read_text(encoding="utf-8"))
        if err:
            errors.append(f"{page.relative_to(out)}: {err}")
    # every act has its feed in both languages, well-formed Atom, and its page names it
    import xml.etree.ElementTree as ET
    atom = "{http://www.w3.org/2005/Atom}"
    for s in sources:
        for lang in ("uk", "en"):
            rel = f"feeds/acts/{lang}/{s['id']}.xml"
            f = out / rel
            if not f.exists():
                errors.append(f"{rel}: missing")
                continue
            try:
                root = ET.parse(f).getroot()
            except ET.ParseError as e:
                errors.append(f"{rel}: not well-formed XML ({e})")
                continue
            if root.tag != atom + "feed" or root.find(atom + "id") is None or root.find(atom + "updated") is None or root.find(atom + "title") is None:
                errors.append(f"{rel}: not an Atom feed (feed with id, title and updated)")
            for e in root.findall(atom + "entry"):
                if e.find(atom + "id") is None or e.find(atom + "updated") is None or e.find(atom + "title") is None:
                    errors.append(f"{rel}: an entry without id, title or updated")
                    break
            page = out / ("en/" if lang == "en" else "") / "laws" / s["id"] / "index.html"
            if page.exists() and f'feeds/acts/{lang}/{s["id"]}.xml"' not in page.read_text(encoding="utf-8"):
                errors.append(f"{page.relative_to(out)}: does not link its feed {rel}")
    return errors


if __name__ == "__main__":
    if "--check" in sys.argv:
        errs = check()
        print("\n".join(errs) if errs else "static pages: every provision has its anchor, the sitemap lists every act page, every act has its Atom feed, every page its Content-Security-Policy")
        sys.exit(1 if errs else 0)
    print(__doc__)
