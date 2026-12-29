#!/usr/bin/env python3
"""What the site's pages say without JavaScript: to search engines, to AI agents and to a reader before the data has loaded.

The site draws its pages in the browser. A robot that runs no scripts would get an empty shell, so engine/scripts/static_pages.py
puts into it, page by page, what this module makes from the same texts (<country>/content/):
  /<view>             title and description of its own (<country>/site/pages.json) and the page's text, in the main language;
                      the site replaces it once it has loaded
  read/<text>/        each guide and article at an address of its own (on the site they share /guide and /articles)
  en/                 the start page in English; en/read/<text>/: the same texts, the method and the about page in English
The markdown is rendered by the site's own library (engine/scripts/markdown.js, needs node).
"""
import csv
import html
import json
import re
import shutil
import subprocess

from paths import COUNTRY, ENGINE, scenarios_state, trim

esc = lambda s: html.escape(str(s or ""), quote=True)
PAGES = json.loads(trim((COUNTRY / "site" / "pages.json").read_text(encoding="utf-8")))
SCENARIO_VIEWS = ("risks", "scenarios")
if scenarios_state() != "on":  # the pages that are not there have no text, and the guide to the scenarios is not listed
    PAGES = {k: v for k, v in PAGES.items() if k not in SCENARIO_VIEWS or (k == "scenarios" and scenarios_state() == "preview")}
    PAGES["texts"]["guide"] = [s for s in PAGES["texts"]["guide"] if s != "scenario"]
CONTENT = COUNTRY / "content"
PROSE = ("method", "about", "contribute")  # pages that are one text
SLUGS = [(kind, slug) for kind, slugs in PAGES["texts"].items() for slug in slugs]
WORDS = {
    "uk": {"index": "Посібники і статті", "index_lede": "Тексти Кресленика про СУІБ, ризики, ролі й GRC. Працюють без JavaScript.", "open": "Відкрити на інтерактивному сайті",
           "acts": "Акти і їхні положення", "more": "Інші тексти", "site": "Кресленик", "guide": "Посібники", "articles": "Статті",
           "docs": "Що має містити документ", "scen": "Сценарії"},
    "en": {"index": "Guides and articles", "index_lede": "Kreslenyk's texts on the ISMS, risks, roles and GRC. They work without JavaScript.", "open": "Open on the interactive site",
           "acts": "Acts and their provisions", "more": "More texts", "site": "Kreslenyk", "guide": "Guides", "articles": "Articles",
           "docs": "What a document must contain", "scen": "Scenarios"},
}


def path_of(slug, lang):
    return ("en/" if lang == "en" else "") + f"read/{slug + '/' if slug else ''}"


def sources():
    """name -> (file, language): every text that is shown without JavaScript."""
    out = {f"home.{l}": CONTENT / f"home.{l}.md" for l in ("uk", "en")}
    out["craft.uk"] = CONTENT / "craft" / "who.uk.md"
    for lang in ("uk", "en"):
        out.update({f"{p}.{lang}": CONTENT / f"{p}.{lang}.md" for p in PROSE})
        out.update({f"{slug}.{lang}": CONTENT / kind / f"{slug}.{lang}.md" for kind, slug in SLUGS})
    return out


def render():
    node = shutil.which("node")
    if not node:
        return None
    texts = {name: trim(f.read_text(encoding="utf-8")) for name, f in sources().items()}
    r = subprocess.run([node, str(ENGINE / "scripts" / "markdown.js")], input=json.dumps(texts), capture_output=True, text=True, check=True, encoding="utf-8")
    return json.loads(r.stdout)


def strip(h):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h))).strip()


def about(h, slug="", lang="uk"):
    """(title, one or two sentences) of a text: as pages.json says, else its h1 and its first paragraph, cut at a word."""
    if lang in PAGES.get(slug, {}):
        return tuple(PAGES[slug][lang])
    title = strip(re.search(r"<h1[^>]*>(.*?)</h1>", h, re.S).group(1))
    for p in re.findall(r"<p[^>]*>(.*?)</p>", h, re.S):
        s = re.sub(r"\s+([,.;:!?)])", r"\1", strip(p)).replace("( ", "(")
        if len(s) > 60:
            return title, s if len(s) <= 200 else s[:197].rsplit(" ", 1)[0].rstrip(",;:—– ") + "…"
    return title, title


def links(h, lang, root, views):
    """Addresses inside a text, for a page that stands at root: files and pages of the site from there, guides and articles
    at their own pages, and in English the page of the site opened in English."""
    slugs = {slug for _, slug in SLUGS}

    def fix(m):
        attr, u = m.group(1), html.unescape(m.group(2))
        if re.match(r"[a-z]+:|//|#", u):
            return m.group(0)
        page, _, frag = u.partition("#")
        q = dict(x.split("=", 1) for x in frag.split("&") if "=" in x)
        slug = q.get("c") or q.get("a")
        if page in ("guide", "articles") and slug in slugs:
            at = q.get("at", "")
            return f'{attr}="{root}{path_of(slug, lang)}{"#" + esc(at) if at else ""}"'
        if lang == "en" and page in ("method", "about") and "=" not in frag:
            return f'{attr}="{root}{path_of(page, lang)}{"#" + esc(frag) if frag else ""}"'
        if lang == "en" and (page in views or page in (".", "./", "")):
            frag = "lang=en" + (f"&{frag}" if "=" in frag else f"&at={frag}" if frag else "")
        return f'{attr}="{root}{esc(page)}{"#" + esc(frag) if frag else ""}"'
    return re.sub(r'\b(href|src|srcset)="([^"]*)"', fix, h)


def read(name):
    with open(name, encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


def shell_body(view, texts, out, root=""):
    """The text of one page of the site in the main language, for the inside of <main>; None: the page has nothing to say
    without its data."""
    if view not in PAGES:
        return None
    title, desc = PAGES[view]["uk"]
    w = WORDS["uk"]
    if view == "home":
        return f'<article class="home" id="home-text">{texts["home.uk"]}</article>'
    if view in PROSE:
        return f'<article class="guide"><div class="prose">{texts[view + ".uk"]}</div></article>'
    more = ""
    if view == "craft":
        return f'<article class="craft"><div class="prose"><h1>{esc(title)}</h1><p>{esc(desc)}</p>{texts["craft.uk"].replace("<h1", "<h2").replace("</h1>", "</h2>")}</div></article>'
    if view in ("guide", "articles"):
        more = "<ul>" + "".join(f'<li><a href="{path_of(s, "uk")}">{esc(about(texts[s + ".uk"], s)[0])}</a>. {esc(about(texts[s + ".uk"], s)[1])}</li>' for k, s in SLUGS if k == view) + "</ul>"
    elif view == "checklist":
        items = read(out / "data" / "doc_checklists.csv")
        for d in sorted(read(out / "data" / "documents.csv"), key=lambda d: int(d["sort"])):
            own = sorted((i for i in items if i["doc_id"] == d["id"]), key=lambda i: int(i["sort"]))
            more += f'<h2>{esc(d["name_uk"])}</h2><p>{esc(d["description_uk"])}</p><ul>' + "".join(f'<li>{esc(i["element_uk"])}</li>' for i in own) + "</ul>"
    elif view in SCENARIO_VIEWS and scenarios_state() == "preview":
        d = json.loads((out / "data" / "scenario-preview.json").read_text(encoding="utf-8"))
        more = f'<h2>{esc(d["example"]["title_uk"])}</h2><p>{esc(d["example"]["statement_uk"])}</p><ul class="wip">' + "".join(f'<li>{esc(s["title_uk"])}</li>' for s in d["titles"] if s["id"] != d["example"]["id"]) + "</ul>"
    elif view in SCENARIO_VIEWS:
        d = json.loads((out / "data" / "risk-scenarios.json").read_text(encoding="utf-8"))
        more = "<ul>" + "".join(f'<li><a href="scenarios#id={esc(s["id"])}"><b>{esc(s["title_uk"])}</b></a>. {esc(s["statement_uk"])}</li>' for s in d["scenarios"]) + "</ul>"
    if view in ("sources", "controls", "parameters", "subscribe"):
        more = f'<p><a href="laws/">{esc(w["acts"])}</a></p>'
    return f'<article class="page prose"><h1>{esc(title)}</h1><p class="lead-sm">{esc(desc)}</p>{more}</article>'


def other_texts(texts, lang, root, but=""):
    """The list of all the texts, by kind."""
    out = ""
    for kind in PAGES["texts"]:
        lis = "".join(f'<li><a href="{root}{path_of(s, lang)}">{esc(about(texts[f"{s}.{lang}"], s, lang)[0])}</a></li>' for k, s in SLUGS if k == kind and s != but)
        out += f"<h3>{esc(WORDS[lang][kind])}</h3><ul>{lis}</ul>"
    return out


def changed(name):
    """The day a text last changed, from the history of the repository; empty without one."""
    r = subprocess.run(["git", "-C", str(COUNTRY), "log", "-1", "--format=%cs", "--", str(sources()[name])], capture_output=True, text=True)
    return r.stdout.strip()


def creator():
    return json.loads((COUNTRY / "site" / "dataset.json").read_text(encoding="utf-8"))["creator"]


def listed():
    """The pages of read/ and en/ for the sitemap: (path, language, {language: path}, day changed)."""
    out = [("en/", "en", {"uk": "", "en": "en/"}, changed("home.en"))]
    for lang in ("uk", "en"):
        out.append((path_of("", lang), lang, {l: path_of("", l) for l in ("uk", "en")}, ""))
        out += [(path_of(s, lang), lang, {l: path_of(s, l) for l in ("uk", "en")}, changed(f"{s}.{lang}")) for _, s in SLUGS]
    return out + [(path_of(p, "en"), "en", {"uk": p, "en": path_of(p, "en")}, changed(f"{p}.en")) for p in ("method", "about")]


def pages(texts, views):
    """The texts as pages: (path, language, slug, title, description, body, {language: path}, day changed)."""
    out = []
    for lang in ("uk", "en"):
        w = WORDS[lang]
        root = "../" * path_of("", lang).count("/")
        alt = {l: path_of("", l) for l in ("uk", "en")}
        out.append((path_of("", lang), lang, "", w["index"], w["index_lede"], f'<h1>{esc(w["index"])}</h1><p class="lede">{esc(w["index_lede"])}</p>' + other_texts(texts, lang, root).replace("h3>", "h2>"), alt, ""))
        own = [(k, s) for k, s in SLUGS] + ([("page", "method"), ("page", "about")] if lang == "en" else [])
        for kind, slug in own:
            path = path_of(slug, lang)
            root = "../" * path.count("/")
            h = links(texts[f"{slug}.{lang}"], lang, root, views)
            title, desc = about(texts[f"{slug}.{lang}"], slug, lang)
            spa = f"{root}{slug}#lang={lang}" if kind == "page" else f"{root}{kind}#lang={lang}&{'c' if kind == 'guide' else 'a'}={slug}"
            body = (f'<div class="prose">{h}</div><p class="static-actions"><a class="btn btn-primary" href="{esc(spa)}">{esc(w["open"])}</a></p>'
                    f'<h2>{esc(w["more"])}</h2>' + other_texts(texts, lang, root, slug))
            alt = {"uk": slug if kind == "page" else path_of(slug, "uk"), "en": path_of(slug, "en")}
            out.append((path, lang, slug, title, desc, body, alt, changed(f"{slug}.{lang}")))
    return out
