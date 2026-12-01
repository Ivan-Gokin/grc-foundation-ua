"""Risk scenarios (WORK IN PROGRESS): check data/risk-scenarios.yaml and export it for the site and for other tools.

A scenario says who exploits which weakness, in which kind of system, to gain what, and which control objectives
would have prevented or detected it. Likelihood, impact, applicability and priority are left to the reader.
Format and rules: scenarios/README.md.

Outputs (under <out>, normally _site/):
  data/risk-scenarios.json                     everything the site needs, statements composed in both languages
  feeds/scenarios/<lang>/all.xml               Atom feed of all scenarios, newest change first
  feeds/scenarios/<lang>/<system-class>.xml    one Atom feed per system class
  feeds/scenarios/<lang>/scenarios.opml        every feed of that language, for importing into a feed reader
  data/misp/                                   a static MISP feed (manifest.json, hashes.csv, one event per scenario)
  data/ciso-assistant/risk-scenarios.yaml      a CISO Assistant library: a threat per scenario, a reference control
                                               per control objective

Proposals: the site's "Propose a scenario" form sends a JSON file to scenarios/proposals/ through GitHub; the
pull request is the discussion. A maintainer translates an accepted proposal into data/risk-scenarios.yaml.

usage: python3 scripts/scenarios.py export [outdir=_site]           # check, then write the outputs
       python3 scripts/scenarios.py proposals [--author LOGIN] [FILES]  # check proposal files (CI)
"""
import argparse
import csv
import datetime as dt
import hashlib
import io
import json
import re
import sys
import uuid
from pathlib import Path
from xml.sax.saxutils import escape

import yaml

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data" / "risk-scenarios.yaml"
PROPOSALS = ROOT / "scenarios" / "proposals"
PROPOSAL_FORMAT = "grc-foundation-ua/risk-scenario-proposal@1"
LOGIN = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$")
PACKAGER = "grc-foundation-ua"
LIB_URN = f"urn:{PACKAGER}:risk:library:risk-scenarios"
CATEGORIES = {"technical", "process", "policy", "procedure", "physical"}  # CISO Assistant reference_control.category
CSF = {"govern", "identify", "protect", "detect", "respond", "recover"}  # CISO Assistant csf_function
NACE = set("ABCDEFGHIJKLMNOPQRSTU")
MAX_OBJECTIVES = 8
# Titles, statements and events describe what happened, not who did it: groups and malware belong in profiles.
NAMED = re.compile(r"\bUAC-\d|\bAPT ?\d|Sandworm|Fancy Bear|HATVIBE|CHERRYSPY|SmokeLoader|LiteManager|AGEWHEEZE"
                   r"|SHADOWSNIFF|SALATSTEALER|AGINGFLY|Industroyer|CaddyWiper|COVENANT", re.I)
BI = ("title", "exploits", "in", "gain", "event")  # fields every scenario has in both languages
LANGS = ("uk", "en")
WIP = {"uk": "Робота триває", "en": "Work in progress"}


def load(path=SOURCE):
    return yaml.safe_load(Path(path).read_text(encoding="utf-8"))


def iso_ids():
    with open(ROOT / "data" / "controls_iso27001-2022.csv", encoding="utf-8") as f:
        return {r["id"] for r in csv.DictReader(f) if r["level"] == "control"}


def check(d, iso=None):
    """Return (errors, warnings) for the scenario file."""
    errors, warnings = [], []
    iso = iso_ids() if iso is None else iso
    E = lambda where, msg: errors.append(f"risk-scenarios.yaml {where}: {msg}")
    meta, lists = d.get("meta") or {}, d.get("lists") or {}
    if meta.get("status") != "wip":
        warnings.append("risk-scenarios.yaml: meta.status is no longer 'wip': remove the work-in-progress marks from the site too")
    for k in ("note_en", "note_uk"):
        if not meta.get(k):
            E("meta", f"{k} is required")
    for name in ("actors", "gains", "affects", "threat_actions", "system_classes"):
        if not lists.get(name):
            E("lists", f"{name} is missing")
        for key, v in (lists.get(name) or {}).items():
            if not (v.get("en") and v.get("uk")):
                E(f"lists.{name}.{key}", "needs en and uk")
    seen, today = set(), dt.date.today()
    for i, s in enumerate(d.get("scenarios") or []):
        sid = s.get("id", f"#{i + 1}")
        w = f"scenario {sid}"
        if not re.fullmatch(r"S\d+", str(sid)):
            E(w, "id must be like S12")
        if sid in seen:
            E(w, "duplicate id")
        seen.add(sid)
        for f in BI:
            for lang in LANGS:
                if not s.get(f"{f}_{lang}"):
                    E(w, f"{f}_{lang} is required")
        for f in ("title", "exploits", "in", "gain", "event"):
            for lang in LANGS:
                m = NAMED.search(str(s.get(f"{f}_{lang}", "")))
                if m:
                    E(w, f"{f}_{lang} names '{m.group(0)}': groups and tools go in profiles, not in the scenario")
        for f, lst in (("actor", "actors"), ("gain", "gains"), ("threat_action", "threat_actions")):
            if s.get(f) not in (lists.get(lst) or {}):
                E(w, f"{f}='{s.get(f)}' is not in lists.{lst}")
        for f, lst in (("affects", "affects"), ("system_classes", "system_classes")):
            vals = s.get(f) or []
            if not vals:
                E(w, f"{f} needs at least one value")
            for v in vals:
                if v not in (lists.get(lst) or {}):
                    E(w, f"{f}: '{v}' is not in lists.{lst}")
        for v in s.get("sectors") or []:
            if v not in NACE:
                E(w, f"sectors: '{v}' is not a NACE section letter (A-U)")
        if not isinstance(s.get("version"), int) or s["version"] < 1:
            E(w, "version must be a whole number from 1")
        for f in ("added", "changed"):
            if not isinstance(s.get(f), dt.date):
                E(w, f"{f} must be a date YYYY-MM-DD")
            elif s[f] > today:
                E(w, f"{f} is in the future")
        if isinstance(s.get("added"), dt.date) and isinstance(s.get("changed"), dt.date) and s["changed"] < s["added"]:
            E(w, "changed is before added")
        hist = s.get("history") or []
        if not hist or max(h.get("version", 0) for h in hist) != s.get("version"):
            E(w, "history needs an entry for the current version")
        for h in hist:
            if not (h.get("en") and h.get("uk") and isinstance(h.get("date"), dt.date)):
                E(w, f"history v{h.get('version')}: needs date, en and uk")
        vulns = s.get("vulnerabilities") or []
        if not vulns:
            E(w, "needs at least one vulnerability condition")
        for v in vulns:
            if not (v.get("en") and v.get("uk")):
                E(w, "every vulnerability needs en and uk")
        objs = s.get("objectives") or []
        if not objs:
            E(w, "needs at least one control objective")
        if len(objs) > MAX_OBJECTIVES:
            E(w, f"{len(objs)} objectives: keep to {MAX_OBJECTIVES}, those that would have prevented or detected this event")
        oids = set()
        for o in objs:
            ow = f"{w} {o.get('id')}"
            if not re.fullmatch(r"CO\d+", str(o.get("id"))) or o.get("id") in oids:
                E(ow, "objective id must be like CO1 and unique in the scenario")
            oids.add(o.get("id"))
            for f in ("en", "uk", "gap_en", "gap_uk"):
                if not o.get(f):
                    E(ow, f"{f} is required")
            if not o.get("iso"):
                E(ow, "needs at least one ISO/IEC 27001 Annex A control")
            for c in o.get("iso") or []:
                if c not in iso:
                    E(ow, f"ISO control '{c}' does not exist in data/controls_iso27001-2022.csv")
            for c in o.get("nist") or []:
                if not re.fullmatch(r"[A-Z]{2}-\d+(\(\d+\))?", str(c)):
                    E(ow, f"NIST SP 800-53 id '{c}' is not like AC-2(12)")
            for c in o.get("cis") or []:
                if not re.fullmatch(r"\d{1,2}\.\d{1,2}", str(c)):
                    E(ow, f"CIS Controls safeguard '{c}' is not like 6.3")
            if o.get("category") not in CATEGORIES:
                E(ow, f"category must be one of {sorted(CATEGORIES)}")
            if o.get("csf") not in CSF:
                E(ow, f"csf must be one of {sorted(CSF)}")
        for t in s.get("attack") or []:
            if not re.fullmatch(r"T\d{4}(\.\d{3})?", str(t)):
                E(w, f"ATT&CK id '{t}' is not like T1566.001")
        srcs = s.get("sources") or []
        if not srcs:
            E(w, "needs at least one source")
        for src in srcs:
            if not str(src.get("url", "")).startswith("https://"):
                E(w, f"source '{src.get('ref')}': url must start with https://")
            if not src.get("ref"):
                E(w, "every source needs ref (the advisory it reports, e.g. CERT-UA#10356)")
            if not re.fullmatch(r"\d{4}-\d{2}", str(src.get("date", ""))):
                E(w, f"source '{src.get('ref')}': date must be YYYY-MM")
    for p in d.get("profiles") or []:
        for sid in p.get("scenarios") or []:
            if sid not in seen:
                E(f"profile {p.get('id')}", f"unknown scenario {sid}")
    profiles = {p.get("id") for p in d.get("profiles") or []}
    for p in d.get("paths") or []:
        if p.get("profile") not in profiles:
            E(f"path {p.get('id')}", f"unknown profile '{p.get('profile')}'")
        if p.get("objective") not in (lists.get("gains") or {}):
            E(f"path {p.get('id')}", f"objective '{p.get('objective')}' is not in lists.gains")
        for sid in re.findall(r"\bS\d+\b", p.get("steps_en", "") + " " + p.get("steps_uk", "")):
            if sid not in seen:
                E(f"path {p.get('id')}", f"steps name unknown scenario {sid}")
    return errors, warnings


def statement(s, lists, lang):
    """The scenario in one sentence: who exploits what, where, to gain what, affecting which property."""
    actor = lists["actors"][s["actor"]][lang]
    aff = [lists["affects"][a][lang] for a in s["affects"]]
    if lang == "en":
        aff_t = aff[0] if len(aff) == 1 else ", ".join(aff[:-1]) + " and " + aff[-1]
        return f"{actor} exploits {s['exploits_en']} {s['in_en']} to gain {s['gain_en']}, affecting {aff_t}."
    aff_t = aff[0] if len(aff) == 1 else ", ".join(aff[:-1]) + " і " + aff[-1]
    # a participial or relative clause inside the weakness closes with a comma before the place
    what = s["exploits_uk"] + ("," if "," in s["exploits_uk"] else "")
    return f"{actor} використовує {what} {s['in_uk']}, щоб здобути {s['gain_uk']}. Під загрозою {aff_t}."


def iso_date(d):
    return d.isoformat() if isinstance(d, dt.date) else str(d)


def site_data(d):
    """The JSON the site reads: the source file with dates as strings and statements composed."""
    lists = d["lists"]
    out = json.loads(json.dumps(d, default=iso_date, ensure_ascii=False))
    for s in out["scenarios"]:
        src = next(x for x in d["scenarios"] if x["id"] == s["id"])
        s["statement_en"], s["statement_uk"] = statement(src, lists, "en"), statement(src, lists, "uk")
        s["profiles"] = [p["id"] for p in d.get("profiles") or [] if s["id"] in (p.get("scenarios") or [])]
    out["generated"] = dt.date.today().isoformat()
    return out


# ---------- Atom feeds ----------

def page_url(site, sid=None):
    return site.rstrip("/") + "/#/scenarios" + (f"?id={sid}" if sid else "")


def entry_html(s, lists, lang):
    L = lambda en, uk: en if lang == "en" else uk
    rows = [f"<p><strong>{escape(WIP[lang])}.</strong> {escape(L('AI draft, not reviewed yet.', 'Чернетка ШІ, ще не перевірена.'))}</p>",
            f"<p>{escape(statement(s, lists, lang))}</p>",
            f"<p>{escape(s['event_' + lang])}</p>",
            f"<p><strong>{escape(L('Control objectives', 'Цілі контролю'))}</strong></p><ul>"]
    for o in s["objectives"]:
        rows.append(f"<li>{escape(o['id'])}: {escape(o[lang])} (ISO/IEC 27001 {escape(', '.join(o['iso']))})</li>")
    rows.append("</ul>")
    h = s["history"][-1] if s.get("history") else None
    if h:
        rows.append(f"<p>{escape(L('Version', 'Версія'))} {s['version']}: {escape(h[lang])}</p>")
    rows.append("<p>" + escape(L("Sources", "Джерела")) + ": " + "; ".join(
        f'<a href="{escape(x["url"])}">{escape(x["ref"])}</a>' for x in s["sources"]) + "</p>")
    return "".join(rows)


def atom(site, lang, title, feed_path, scenarios, lists):
    stamp = lambda s: f"{iso_date(s['changed'])}T00:00:00Z"
    items = sorted(scenarios, key=lambda s: (iso_date(s["changed"]), int(s["id"][1:])), reverse=True)
    updated = stamp(items[0]) if items else "2026-12-01T00:00:00Z"
    feed_url = site.rstrip("/") + "/" + feed_path
    x = ['<?xml version="1.0" encoding="utf-8"?>',
         f'<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="{lang}">',
         f"<title>{escape(title)}</title>",
         f'<link rel="self" href="{escape(feed_url)}"/>',
         f'<link rel="alternate" href="{escape(page_url(site))}"/>',
         f"<id>urn:{PACKAGER}:feed:{feed_path}</id>",
         f"<updated>{updated}</updated>",
         f"<author><name>{'ISMS Compliance Blueprint' if lang == 'en' else 'Кресленик відповідності СУІБ'}</name></author>",
         f"<subtitle>{escape(WIP[lang])}</subtitle>"]
    for s in items:
        x += ["<entry>",
              f"<title>[{escape(WIP[lang])}] {s['id']} v{s['version']}: {escape(s['title_' + lang])}</title>",
              f'<link rel="alternate" href="{escape(page_url(site, s["id"]))}"/>',
              f"<id>urn:{PACKAGER}:scenario:{s['id']}</id>",
              f"<published>{iso_date(s['added'])}T00:00:00Z</published>",
              f"<updated>{stamp(s)}</updated>",
              f"<summary>{escape(statement(s, lists, lang))}</summary>",
              f'<content type="html">{escape(entry_html(s, lists, lang))}</content>']
        x += [f'<category term="{c}" label="{escape(lists["system_classes"][c][lang])}"/>' for c in s["system_classes"]]
        x.append("</entry>")
    x.append("</feed>")
    return "\n".join(x) + "\n"


def write_feeds(out, d, site):
    lists, files = d["lists"], []
    for lang in LANGS:
        base = Path("feeds") / "scenarios" / lang
        (out / base).mkdir(parents=True, exist_ok=True)
        head = "Risk scenarios" if lang == "en" else "Сценарії ризиків"
        feeds = [("all", f"{head} ({WIP[lang].lower()})", d["scenarios"])]
        for c, v in lists["system_classes"].items():
            feeds.append((c, f"{head}: {v[lang]} ({WIP[lang].lower()})",
                          [s for s in d["scenarios"] if c in s["system_classes"]]))
        outline = []
        for name, title, items in feeds:
            path = (base / f"{name}.xml").as_posix()
            (out / path).write_text(atom(site, lang, title, path, items, lists), encoding="utf-8")
            files.append(path)
            outline.append(f'<outline type="rss" text="{escape(title)}" title="{escape(title)}" '
                           f'xmlUrl="{escape(site.rstrip("/") + "/" + path)}" htmlUrl="{escape(page_url(site))}"/>')
        opml = ['<?xml version="1.0" encoding="utf-8"?>', '<opml version="2.0">',
                f"<head><title>{escape(head)}</title></head>", "<body>", *outline, "</body>", "</opml>"]
        (out / base / "scenarios.opml").write_text("\n".join(opml) + "\n", encoding="utf-8")
        files.append((base / "scenarios.opml").as_posix())
    return files


# ---------- MISP static feed ----------

def write_misp(out, d, site):
    """A static MISP feed (the format MISP's "Feeds" fetch: manifest.json, hashes.csv, <uuid>.json).
    MISP has no standard object for a risk scenario yet, so each scenario is an event of plain attributes:
    the statement, the event, each vulnerability and objective as text, the sources as links."""
    lists = d["lists"]
    ns = uuid.uuid5(uuid.NAMESPACE_URL, site)
    org = {"name": "grc-foundation-ua", "uuid": str(uuid.uuid5(ns, "org"))}
    base = out / "data" / "misp"
    base.mkdir(parents=True, exist_ok=True)
    manifest, hashes = {}, []
    for s in d["scenarios"]:
        ev_uuid = str(uuid.uuid5(ns, f"scenario/{s['id']}"))
        ts = str(int(dt.datetime.combine(s["changed"], dt.time(), dt.timezone.utc).timestamp()))
        tags = [{"name": "tlp:clear", "colour": "#ffffff"},
                {"name": 'workflow:state="draft"', "colour": "#b0b0b0"},
                {"name": f'{PACKAGER}:status="work-in-progress"', "colour": "#e0a100"}]
        tags += [{"name": f'{PACKAGER}:system-class="{c}"', "colour": "#3b6ea5"} for c in s["system_classes"]]
        tags.append({"name": f'{PACKAGER}:gain="{s["gain"]}"', "colour": "#3b6ea5"})
        attrs = []

        def add(kind, category, value, comment):
            a_uuid = str(uuid.uuid5(uuid.UUID(ev_uuid), f"{kind}|{comment}|{value}"))
            attrs.append({"uuid": a_uuid, "type": kind, "category": category, "value": value, "comment": comment,
                          "to_ids": False, "distribution": "5", "timestamp": ts})
            hashes.append((hashlib.md5(value.encode("utf-8")).hexdigest(), ev_uuid))

        add("text", "Other", statement(s, lists, "en"), "risk scenario statement (en)")
        add("text", "Other", statement(s, lists, "uk"), "risk scenario statement (uk)")
        add("text", "Other", s["event_en"], "how it unfolded (en)")
        for v in s["vulnerabilities"]:
            add("text", "Other", v["en"], "vulnerability condition")
        for o in s["objectives"]:
            cross = f"ISO/IEC 27001:2022 {', '.join(o['iso'])}"
            if o.get("nist"):
                cross += f"; NIST SP 800-53 {', '.join(o['nist'])}"
            if o.get("cis"):
                cross += f"; CIS Controls v8.1 {', '.join(o['cis'])}"
            add("text", "Other", f"{o['id']}: {o['en']} ({cross})", "control objective")
        for t in s.get("attack") or []:
            add("text", "Other", t, "MITRE ATT&CK technique")
        for x in s["sources"]:
            add("link", "External analysis", x["url"], f"source: {x['ref']}")
        add("link", "External analysis", page_url(site, s["id"]), "scenario page")
        info = f"[WIP] Risk scenario {s['id']} v{s['version']}: {s['title_en']}"
        event = {"uuid": ev_uuid, "info": info, "date": iso_date(s["added"]), "timestamp": ts,
                 "publish_timestamp": ts, "published": True, "analysis": "1", "threat_level_id": "4",
                 "distribution": "3", "Orgc": org, "Tag": tags, "Attribute": attrs}
        (base / f"{ev_uuid}.json").write_text(json.dumps({"Event": event}, ensure_ascii=False, indent=1) + "\n",
                                              encoding="utf-8")
        manifest[ev_uuid] = {"info": info, "Orgc": org, "analysis": "1", "threat_level_id": "4", "timestamp": ts,
                             "date": iso_date(s["added"]), "Tag": tags}
    (base / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    buf = io.StringIO()
    csv.writer(buf, lineterminator="\n").writerows(hashes)
    (base / "hashes.csv").write_text(buf.getvalue(), encoding="utf-8")
    return ["data/misp/manifest.json", "data/misp/hashes.csv"] + [f"data/misp/{u}.json" for u in manifest]


# ---------- CISO Assistant library ----------

def ca_library(d, site):
    """A CISO Assistant library: a threat per scenario and a reference control per control objective.
    Threats are what a CISO Assistant risk assessment import links scenarios to (by ref_id S1, S2, ...)."""
    lists, meta = d["lists"], d["meta"]
    latest = max(s["changed"] for s in d["scenarios"])
    version = int(latest.strftime("%Y%m%d")) * 100 + int(meta.get("library_version", 1)) - 1
    threats, controls = [], []
    for s in d["scenarios"]:
        def ann(lang):
            L = lambda en, uk: en if lang == "en" else uk
            parts = [f"{WIP[lang]}. " + L("AI draft, not reviewed yet.", "Чернетка ШІ, ще не перевірена."),
                     L("How it unfolded: ", "Як це відбувалося: ") + s["event_" + lang],
                     L("Vulnerability conditions: ", "Умови вразливості: ") + "; ".join(v[lang] for v in s["vulnerabilities"]),
                     L("System classes: ", "Класи систем: ") + ", ".join(lists["system_classes"][c][lang] for c in s["system_classes"]),
                     L("Sources: ", "Джерела: ") + "; ".join(f"{x['ref']} ({x['url']})" for x in s["sources"]),
                     L("Scenario page: ", "Сторінка сценарію: ") + page_url(site, s["id"])]
            return "\n".join(parts)
        threats.append({
            "urn": f"urn:{PACKAGER}:risk:threat:risk-scenarios:{s['id'].lower()}",
            "ref_id": s["id"], "name": s["title_uk"], "description": statement(s, lists, "uk"), "annotation": ann("uk"),
            "translations": {"en": {"name": s["title_en"], "description": statement(s, lists, "en"), "annotation": ann("en")}}})
        for o in s["objectives"]:
            cross = "ISO/IEC 27001:2022 " + ", ".join(o["iso"])
            if o.get("nist"):
                cross += "; NIST SP 800-53 " + ", ".join(o["nist"])
            if o.get("cis"):
                cross += "; CIS Controls v8.1 " + ", ".join(o["cis"])
            controls.append({
                "urn": f"urn:{PACKAGER}:risk:reference_control:risk-scenarios:{s['id'].lower()}-{o['id'].lower()}",
                "ref_id": f"{s['id']}-{o['id']}", "name": o["uk"], "category": o["category"], "csf_function": o["csf"],
                "description": f"Прогалина, яку закриває: {o['gap_uk']}.",
                "annotation": f"{cross}. Сценарій {s['id']}: {s['title_uk']}.",
                "translations": {"en": {"name": o["en"], "description": f"Gap it closes: {o['gap_en']}.",
                                        "annotation": f"{cross}. Scenario {s['id']}: {s['title_en']}."}}})
    return {
        "convert_library_version": "v2",
        "urn": LIB_URN, "locale": "uk", "ref_id": "grc-foundation-ua-risk-scenarios",
        "name": "Сценарії ризиків (робота триває)",
        "description": "Робота триває. " + meta["note_uk"] + " Кожен сценарій - загроза (ref_id S1, S2, ...), кожна ціль контролю - "
                       "референтний контроль (S1-CO1, ...). Імовірність і вплив оцінює сама організація.",
        "copyright": "Кресленик відповідності СУІБ, CC BY 4.0.",
        "version": version, "publication_date": latest.isoformat(),
        "provider": "Кресленик відповідності СУІБ", "packager": PACKAGER,
        "translations": {"en": {"name": "Risk scenarios (work in progress)",
                                "description": "Work in progress. " + meta["note_en"] + " Each scenario is a threat (ref_id S1, S2, ...), each "
                                "control objective a reference control (S1-CO1, ...). Likelihood and impact are yours to rate."}},
        "objects": {"threats": threats, "reference_controls": controls},
    }


def export(out, d, site):
    """Write every output under out (normally _site); return the written paths relative to out."""
    out = Path(out)
    (out / "data").mkdir(parents=True, exist_ok=True)
    (out / "data" / "risk-scenarios.json").write_text(json.dumps(site_data(d), ensure_ascii=False, indent=1) + "\n",
                                                      encoding="utf-8")
    files = ["data/risk-scenarios.json"] + write_feeds(out, d, site) + write_misp(out, d, site)
    (out / "data" / "ciso-assistant").mkdir(parents=True, exist_ok=True)
    (out / "data" / "ciso-assistant" / "risk-scenarios.yaml").write_text(
        yaml.safe_dump(ca_library(d, site), allow_unicode=True, sort_keys=False, width=110), encoding="utf-8")
    return files + ["data/ciso-assistant/risk-scenarios.yaml"]


def check_proposal(path, d, author=None):
    """Errors in one proposal file (scenarios/proposals/*.json)."""
    name, errs = Path(path).name, []
    try:
        x = json.loads(Path(path).read_text(encoding="utf-8"))
    except (ValueError, UnicodeDecodeError) as e:
        return [f"{name}: not valid JSON ({e})"]
    lists = d["lists"]
    E = errs.append
    if x.get("format") != PROPOSAL_FORMAT:
        E(f"{name}: format must be {PROPOSAL_FORMAT}")
    if not LOGIN.match(str(x.get("proposed_by", ""))):
        E(f"{name}: proposed_by must be a GitHub login")
    elif author and x["proposed_by"].lower() != author.lower():
        E(f"{name}: signed by «{x['proposed_by']}», but the pull request author is «{author}»")
    for f in ("title", "exploits", "in", "gain_text", "event"):
        if not str(x.get(f, "")).strip():
            E(f"{name}: «{f}» is empty")
    for f, lst in (("actor", "actors"), ("gain", "gains"), ("threat_action", "threat_actions")):
        if x.get(f) and x[f] not in lists[lst]:
            E(f"{name}: {f} «{x[f]}» is not in the lists")
    for f, lst in (("system_classes", "system_classes"), ("affects", "affects")):
        if not x.get(f):
            E(f"{name}: «{f}» needs at least one value")
        for v in x.get(f) or []:
            if v not in lists[lst]:
                E(f"{name}: {f} «{v}» is not in the lists")
    objs = x.get("objectives") or []
    if not objs or len(objs) > MAX_OBJECTIVES:
        E(f"{name}: give 1 to {MAX_OBJECTIVES} control objectives")
    iso = iso_ids()
    for o in objs:
        for c in o.get("iso") or []:
            if c not in iso:
                E(f"{name}: ISO control «{c}» does not exist")
    if not any(str(src.get("url", "")).startswith("https://") for src in x.get("sources") or []):
        E(f"{name}: needs a source link (https://)")
    return errs


def main():
    ap = argparse.ArgumentParser(description="Risk scenarios (work in progress): check and export.")
    sub = ap.add_subparsers(dest="cmd")
    e = sub.add_parser("export", help="check data/risk-scenarios.yaml and write the outputs")
    e.add_argument("outdir", nargs="?", default=str(ROOT / "_site"))
    pr = sub.add_parser("proposals", help="check proposal files")
    pr.add_argument("--author", help="GitHub login of the pull request author: every file must be signed by it")
    pr.add_argument("files", nargs="*", help="default: every scenarios/proposals/*.json")
    a = ap.parse_args()
    d = load()
    if a.cmd == "proposals":
        files = a.files or sorted(str(f) for f in PROPOSALS.glob("*.json"))
        errs = [x for f in files for x in check_proposal(f, d, a.author)]
        for x in errs:
            print(f"::error::{x}")
        print(f"{len(files)} proposals, {len(errs)} errors")
        sys.exit(1 if errs else 0)
    out = Path(a.outdir if a.cmd == "export" else ROOT / "_site")
    errors, warnings = check(d)
    for w in warnings:
        print("warning:", w)
    if errors:
        raise SystemExit("\n".join(errors))
    site = json.loads((ROOT / "data" / "meta.json").read_text(encoding="utf-8"))["site_url"]
    files = export(out, d, site)
    print(f"wrote {len(files)} files under {out}")


if __name__ == "__main__":
    main()
