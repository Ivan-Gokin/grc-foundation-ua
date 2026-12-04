"""Daily digests: the register's updates gathered by the day they were published, for the site and the Atom feeds.

Every update (a new act, a new wording, a repeal, new or reviewed mappings, a new scenario or a new version of one)
gets the date it was first PUBLISHED, in Kyiv time, not the date written in the data: rows mapped on 3 December and
merged on 5 December are news of 5 December. The site keeps that date in data/updates-published.json (event key ->
date). Each build reads the file from the live site, carries every known date forward and gives new events today's
date, so a day's digest never changes once the day is over.

The feeds carry one entry per COMPLETED day: everything published that day, in one notification. The site's
«Оновлення» page shows today too, still filling up. CI builds every night after midnight in Kyiv (the schedule in
.github/workflows/site.yml), so a day's entry appears even when nothing is pushed the next day.

Without the live file (a local build, the first deployment, the site unreachable) an event keeps the date written in
the data, so nothing old is announced as new.
"""
import datetime as dt
import json
import urllib.request
from xml.sax.saxutils import escape
from zoneinfo import ZoneInfo

KYIV = ZoneInfo("Europe/Kyiv")
STATE = "data/updates-published.json"
MONTHS_UK = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"]
MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def today():
    return dt.datetime.now(KYIV).date().isoformat()


def day_label(day, lang):
    d = dt.date.fromisoformat(day)
    return f"{d.day} {MONTHS_UK[d.month - 1]} {d.year}" if lang == "uk" else f"{d.day} {MONTHS_EN[d.month - 1]} {d.year}"


def day_end(day):
    """The end of a day in Kyiv, as an Atom date-time with its UTC offset."""
    d = dt.date.fromisoformat(day)
    return dt.datetime(d.year, d.month, d.day, 23, 59, 59, tzinfo=KYIV).isoformat()


class Published:
    """Publication dates of events, carried from build to build through the live site."""

    def __init__(self, site, warn=print, fetch=True):
        self.today = today()
        self.known = None
        if fetch and site:
            url = site.rstrip("/") + "/" + STATE
            try:
                with urllib.request.urlopen(url, timeout=15) as r:
                    self.known = json.loads(r.read().decode("utf-8"))
            except Exception as e:  # noqa: BLE001 - any failure means: no carried dates
                warn(f"digest: no publication dates from {url} ({e}); events keep the dates in the data")
        self.dates = dict(self.known or {})

    def stamp(self, key, data_date):
        """The publication date of an event: as published before, else today (or the data's date with no live file)."""
        if key not in self.dates:
            self.dates[key] = self.today if self.known is not None else min(str(data_date)[:10], self.today)
        return self.dates[key]

    def save(self, out):
        p = out / STATE
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(dict(sorted(self.dates.items())), ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
        return STATE


def completed_days(items, current):
    """{day: [items]} for the days before `current`, newest first."""
    days = {}
    for it in items:
        if it["published"] < current:
            days.setdefault(it["published"], []).append(it)
    return sorted(days.items(), reverse=True)


def atom(*, site, lang, title, feed_path, alternate, packager, stream, days, entry_title, entry_html, max_days=60, subtitle=""):
    """An Atom feed with one entry per day. entry_title(day, items) and entry_html(day, items) write the entry."""
    base = site.rstrip("/")
    days = days[:max_days]
    updated = day_end(days[0][0]) if days else "2026-12-01T00:00:00+02:00"
    name = feed_path.rsplit("/", 1)[-1][:-4]
    x = ['<?xml version="1.0" encoding="utf-8"?>', f'<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="{lang}">',
         f"<title>{escape(title)}</title>", f'<link rel="self" href="{escape(base + "/" + feed_path)}"/>',
         f'<link rel="alternate" href="{escape(alternate)}"/>', f"<id>urn:{packager}:feed:{feed_path}</id>",
         f"<updated>{updated}</updated>",
         f"<author><name>{'ISMS Compliance Kreslenyk' if lang == 'en' else 'Кресленик відповідності СУІБ'}</name></author>"]
    if subtitle:
        x.append(f"<subtitle>{escape(subtitle)}</subtitle>")
    for day, items in days:
        x += ["<entry>", f"<title>{escape(entry_title(day, items))}</title>",
              f'<link rel="alternate" href="{escape(alternate)}"/>',
              f"<id>urn:{packager}:{stream}:{lang}:{name}:{day}</id>",
              f"<published>{day_end(day)}</published>", f"<updated>{day_end(day)}</updated>",
              f'<content type="html">{escape(entry_html(day, items))}</content>', "</entry>"]
    x.append("</feed>")
    return "\n".join(x) + "\n"
