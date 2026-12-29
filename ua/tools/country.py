"""This country's rules in code: what the engine's scripts need to know about it and cannot read from its tables.
engine/scripts/paths.py loads this module (paths.rules()). A country has to define every name below.

Its rules as data are in data/country.json (what the site reads); its interface strings in site/i18n/.
"""
import csv
import html
import json
import re
import shutil
import sys
import urllib.parse
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "corpus"))
import corpus  # noqa: E402

HERE = Path(__file__).resolve().parent
CODE = "ua"  # the origin of this country's own rows in shared tables (policies.csv), and the start of its act ids
JURISDICTION = "UA"  # its id in jurisdictions.csv
JURISDICTION_IRI = "http://publications.europa.eu/resource/authority/country/UKR"  # for the ELI metadata

# ---- kinds of acts (data/source_types.csv)
APPROX_DATE_TYPES = {"nd_tzi", "dstu", "vst", "nato_policy"}  # adoption date known only to the year
ENGLISH_ORIGINALS = {"nato_policy"}  # not in the country's language, though they count as its own acts
# Owner's decision of 2026-12-03: these kinds of acts are optional for the beta (НД ТЗІ: several transpose NIST
# documents; NATO policies: nice to have; DSTU: transposed ISO standards). They stay in the register and may be
# mapped, but the beta target counts the other acts.
BETA_OPTIONAL_TYPES = {"nd_tzi", "nato_policy", "dstu"}

# ---- sentences for the published files that speak of this country
OWN_LAW = "Законодавство України"  # the readable workbook: acts of the core register
REGISTER_LINE = {"uk": "Нормативні джерела з кібербезпеки для організацій в Україні (усього {n}) і їхні положення (зіставлено із заходами ISO/IEC 27001:2022 і NIST CSF 2.0: {p}).",
                 "en": "{n} cybersecurity legal sources for organisations in Ukraine; {p} provisions mapped to ISO/IEC 27001:2022 and NIST CSF 2.0 controls."}  # the list of acts, for search engines
ELI_NOTE = {"uk": "Ідентифікатори, що не починаються з http://data.europa.eu/eli/, - неофіційні: вони побудовані за шаблоном ELI цим проєктом, бо офіційного ELI в Україні поки немає.",
            "en": "Identifiers that do not start with http://data.europa.eu/eli/ are unofficial: this project builds them on the ELI URI template because Ukraine has no official ELI yet."}
OFFICIAL_TEXTS = {"uk": "Тексти офіційних документів України не є об'єктами авторського права.",
                  "en": "Ukrainian official texts are not subject to copyright."}
ELI_NOTE_WORKBOOK = "ELI, що не починаються з http://data.europa.eu/eli/, неофіційні: їх побудовано за шаблоном ELI в цьому проєкті, бо офіційного ELI в Україні поки немає. Вони відкривають акт у реєстрі на сайті."

# ---- how a text names an act («ПКМУ № 1533», «наказ № 75/2026»): review_priority.py finds who cites whom
# (words before «№», family of the act types it can name); the families are matched against data/sources.csv «type»
KEYWORDS = [
    (r"закон\w*(?:\s+України)?|кодекс\w*(?:\s+України)?", ("law",)),
    (r"ПКМУ|постанов\w*\s+(?:КМУ|Кабінету\s+Міністрів(?:\s+України)?|Уряду)", ("cmu",)),
    (r"РКМУ|розпорядж\w*\s+(?:КМУ|Кабінету\s+Міністрів(?:\s+України)?)", ("cmu_order",)),
    (r"постанов\w*\s+(?:Правління\s+)?(?:НБУ|Національного\s+банку(?:\s+України)?)", ("nbu",)),
    (r"наказ\w*(?:\s+(?:Адміністрації\s+)?Держспецзв\S*|\s+СБУ|\s+Мін\w+)?", ("order",)),
    (r"указ\w*(?:\s+Президента(?:\s+України)?)?", ("decree",)),
    (r"постанов\w*", ("cmu", "nbu")),
]
FAMILY = {"law": "law", "cmu_resolution": "cmu", "cmu_order": "cmu_order", "nbu_resolution": "nbu", "ssscip_order": "order",
          "sbu_order": "order", "moj_order": "order", "ombudsman_order": "order", "other_order": "order",
          "presidential_decree": "decree"}
MENTION = re.compile(r"(?i)(?<![\w-])(" + "|".join(f"(?P<k{i}>{k})" for i, (k, _) in enumerate(KEYWORDS))
                     + r")(?:\s+від\s+\d{1,2}\.\d{2}\.\d{4}(?:\s*р\.)?)?\s*№\s*(?P<num>[0-9][0-9A-Za-zА-Яа-яІіЇїЄєҐґ./\-–]*)")

# ---- words the engine must not contain (engine/scripts/country_free.py): the country, its bodies, documents and sites
WORDS = (r"\bUkraine\b|Україн[аиіуо]|Держспецзв|\bSSSCIP\b|\bНБУ\b|\bNBU\b|\bКМУ\b|\bПКМУ\b|\bCMU\b|\bСБУ\b|\bНКЦК\b|НД ТЗІ|ND TZI"
         r"|\bДСТУ\b|\bСТД\b|\bДСК\b|\bДІР\b|CERT-UA|zakon\.rada|cip\.gov\.ua|\bnd_tzi\b|\bdstu\b|\bssscip|\bcmu_|\bnbu_")


CSIRT = "CERT-UA"  # whose advisories the risk scenarios are counted by


def own_copy(url):
    """Does this address serve the act's official text with a line that names its edition?"""
    return url.startswith("https://zakon.rada")


def build(out, site_url):
    """The files only this country's site has: the source ledger (data/sources-ledger.xlsx, corpus-index.csv) and the
    tool that asks the official sites whether a text in corpus/ has changed. Returns the number of ledger rows."""
    rows = corpus.ledger(out / "data" / "sources-ledger.xlsx")
    shutil.copy2(corpus.INDEX, out / "data" / "corpus-index.csv")
    refresh_tool(out, site_url)
    return rows


def refresh_tool(out, site_url):
    """data/corpus-refresh.json (the texts in corpus/ that zakon.rada or cip.gov.ua serve, with the edition and sha256
    on record) and tools/corpus-refresh.html, the page that installs ua/tools/corpus/refresh.js as a bookmarklet."""
    items = []
    for r in csv.DictReader(open(corpus.INDEX, encoding="utf-8")):
        u = r["retrieved_from"]
        if r["text"] != "published" or " " in u:  # "<url> (…)": a file the owner supplied, nothing to fetch again
            continue
        if re.match(r"https://zakon\.rada\.gov\.ua/(laws|rada)/show/", u):
            u = u if u.rstrip("/").endswith("/print") else u.rstrip("/") + "/print"
        elif not u.startswith("https://cip.gov.ua/services/cm/api/attachment/download"):
            continue
        items.append({"source_id": r["source_id"], "part": r["part"], "url": u, "edition": r["edition"], "sha256": r["sha256"],
                      "format": r["format"], "retrieved": r["retrieved"]})
    gen = max((i["retrieved"] for i in items), default="")
    listing = {"generated": date.today().isoformat(), "corpus_retrieved": gen, "items": items}
    (out / "data" / "corpus-refresh.json").write_text(json.dumps(listing, ensure_ascii=False, indent=1), encoding="utf-8")
    code = (HERE / "corpus" / "refresh.js").read_text(encoding="utf-8")
    code = code.replace("__SITE__", site_url.rstrip("/") + "/").replace("__LIST__", json.dumps(listing, ensure_ascii=False, separators=(",", ":")))
    code = re.sub(r"(?s)^/\*.*?\*/\s*", "", code)  # the header comment stays in the source only
    href = "javascript:" + urllib.parse.quote(code, safe="")
    page = (HERE / "corpus" / "install.html").read_text(encoding="utf-8")
    page = page.replace("__HREF__", html.escape(href, quote=True)).replace("__N__", str(len(items))).replace("__DATE__", listing["generated"])
    (out / "tools").mkdir(exist_ok=True)
    (out / "tools" / "corpus-refresh.html").write_text(page, encoding="utf-8")
