#!/usr/bin/env python3
"""The picture on the start page: what the acts ask for goes through a mincer and comes out as one list, the ISMS.

Flat and schematic, in the project's own colours, once for the day theme and once for the night one. The
requirements are real ones, shortened from ua/mappings; the list is the topics of engine/catalogs/topics.csv. The letters
are outlines, because a picture cannot load the site's fonts.

Usage:  python3 ua/tools/hero.py        writes ua/site/img/hero.{uk,en}[.small].{day,night}.svg (small: for a phone)
Run it by hand after a topic is renamed. Needs fonttools and brotli.
"""
import csv
import glob
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "engine" / "scripts"))
from paths import COUNTRY, ENGINE  # noqa: E402

# colours by theme, from the tokens of engine/assets/css/site.css; TICK is the check mark on each colour of the series
THEMES = {
    "night": dict(INK="#e4ecf5", MUTED="#a9a4c8", ACCENT="#7cc4f0", TILE="#1f2549", SURFACE="#141932", LINE="#59609a", DEEP="#0c0f22", LABEL="#a79fd8",
                  LEMON="#d6e04a", PLATE="#0c0f22", SERIES=["#4a9ad6", "#3fb5a6", "#d6e04a", "#8c7ecf"], TICK=["#0c0f22"] * 4),
    "day": dict(INK="#121c2b", MUTED="#4a5868", ACCENT="#1f5c8f", TILE="#ffffff", SURFACE="#ffffff", LINE="#8fa3b8", DEEP="#121c2b", LABEL="#4a3c86",
                LEMON="#d6e04a", PLATE="#dde8f2", SERIES=["#1f5c8f", "#1e7f75", "#aab41c", "#6a5bb0"], TICK=["#ffffff", "#ffffff", "#121c2b", "#ffffff"]),
}
SLIPS = {  # the act and the place in it, what it asks for
    "uk": [("GDPR, ст. 33", "повідомити за 72 години"), ("Закон 80/94, ст. 8", "резервні копії"), ("НБУ 64, п. 290-6", "оцінка ризику щороку"),
           ("КМУ 518, п. 9", "регулярне навчання"), ("Наказ 75, PR.DS-11", "тестувати резервні копії"), ("GDPR, ст. 32", "шифрування"),
           ("НБУ 143, п. 20", "багатофакторний вхід")],
    "en": [("GDPR, Art. 33", "notify within 72 hours"), ("Law 80/94, Art. 8", "backups"), ("NBU 64, item 290-6", "yearly risk assessment"),
           ("CMU 518, item 9", "regular training"), ("Order 75, PR.DS-11", "test the backups"), ("GDPR, Art. 32", "encryption"),
           ("NBU 143, item 20", "multi-factor sign-in")],
}
WORDS = {"uk": ("СУІБ", "{} тем", "і ще {}"), "en": ("ISMS", "{} topics", "and {} more")}
n1 = lambda v: f"{v:.1f}".rstrip("0").rstrip(".")


class Face:
    """A font as outlines: each letter is drawn once and used by reference."""
    def __init__(self, pattern, prefix, weight=None):
        self.fonts = [TTFont(f) for f in sorted(glob.glob(str(ENGINE / "assets" / "fonts" / pattern)))]
        if weight:
            self.fonts = [instancer.instantiateVariableFont(f, {a.axisTag: weight if a.axisTag == "wght" else a.minValue if a.axisTag == "wdth" else a.defaultValue for a in f["fvar"].axes}) for f in self.fonts]
        self.prefix, self.used = prefix, {}

    def find(self, ch):
        return next((f, f.getBestCmap()[ord(ch)]) for f in self.fonts if ord(ch) in f.getBestCmap())

    def width(self, text, size):
        return sum(f["hmtx"][g][0] / f["head"].unitsPerEm for f, g in map(self.find, text)) * size

    def text(self, text, x, y, size):
        out = ""
        for ch in text:
            f, g = self.find(ch)
            em = f["head"].unitsPerEm
            if ch != " ":
                if ch not in self.used:
                    pen = SVGPathPen(f.getGlyphSet(), ntos=lambda v: str(round(v)))
                    f.getGlyphSet()[g].draw(pen)
                    self.used[ch] = (f"{self.prefix}{len(self.used)}", pen.getCommands())
                k = size / em
                out += f'<use href="#{self.used[ch][0]}" transform="matrix({k:.4f} 0 0 {-k:.4f} {n1(x)} {n1(y)})"/>'
            x += f["hmtx"][g][0] / em * size
        return out

    def defs(self):
        return "".join(f'<path id="{i}" d="{d}"/>' for i, d in self.used.values())


def draw(lang, small, theme):
    globals().update(THEMES[theme])
    sans, bold = Face("ibm-plex-sans*500*", "a"), Face("ibm-plex-sans*600*", "b")
    display = Face("tektur*standard*", "t", 600)
    topics = [t[f"name_{lang}"] for t in sorted(csv.DictReader(open(ENGINE / "catalogs" / "topics.csv", encoding="utf-8")), key=lambda t: int(t["sort"]))]
    name, count, more = WORDS[lang]
    w, h = (360, 424) if small else (588, 484)
    shown = topics[:9] if small else topics
    # the list
    lx, ly, lw, row, head, size = (164, 102, 194, 27, 34, 11.2) if small else (376, 6, 211, 26.6, 38, 12)
    rows = [ly + head + 8 + row * (i + .5) for i in range(len(shown) + (1 if small else 0))]
    lh = rows[-1] + row / 2 + 6 - ly
    # the mincer: hopper, barrel, ring, foot; ox, oy is the middle of the barrel's left end
    k, ox, oy = (.5, 36, 290) if small else (1, 84, 336)
    X, Y = lambda v: n1(ox + v * k), lambda v: n1(oy + v * k)
    out = ""

    def slip(ref, ask, x, y, turn, color):
        a, b = (9.4, 10.6) if small else (10.2, 11.8)
        sw, sh, c = max(sans.width(ref, a), bold.width(ask, b)) + 24, 34 if small else 38, 7
        return (f'<g transform="translate({n1(x)} {n1(y)}) rotate({turn})"><path d="M{n1(-sw / 2)} {-sh / 2}h{n1(sw - c)}l{c} {c}v{sh - c}h{n1(c - sw)}l{-c} {-c}Z" '
                f'fill="{TILE}" stroke="{LINE}" stroke-width="1.2"/><path d="M{n1(-sw / 2 + 2.5)} {-sh / 2 + 1}v{sh - c - 3}" stroke="{color}" stroke-width="4"/>'
                f'<g fill="{MUTED}">{sans.text(ref, -sw / 2 + 13, -3.5, a)}</g><g fill="{INK}">{bold.text(ask, -sw / 2 + 13, 11, b)}</g></g>')
    place = ([(84, 24, -4), (254, 24, 4), (74, 70, 3), (232, 68, -3), None, None, (80, 206, -5)] if small else
             [(86, 28, -4), (232, 26, 4), (78, 82, 4), (222, 80, -4), (88, 138, -4), (230, 134, 5), (158, 188, -6)])
    chosen = [(s, p, SERIES[i % 4]) for i, (s, p) in enumerate(zip(SLIPS[lang], place)) if p]
    out += "".join(slip(*s, *p, color) for s, p, color in chosen)
    # the ground, as on a drawing
    ground = 126
    out += f'<path d="M{X(-66)} {Y(ground)}H{X(238)}" stroke="{LABEL}" stroke-width="1.4"/>' + "".join(f'<path d="M{X(v)} {Y(ground)}l{n1(-9 * k)} {n1(9 * k)}" stroke="{LABEL}" stroke-width="1" opacity=".6"/>' for v in range(-54, 239, 18))
    solid = f'fill="{TILE}" stroke="{ACCENT}" stroke-width="2" stroke-linejoin="round"'
    # crank
    out += f'<path d="M{X(0)} {Y(-7)}H{X(-34)}V{Y(7)}H{X(0)}Z" {solid}/><path d="M{X(-46)} {Y(0)}V{Y(70)}" stroke="{ACCENT}" stroke-width="{n1(9 * k)}"/><circle cx="{X(-46)}" cy="{Y(0)}" r="{n1(11 * k)}" {solid}/><path d="M{X(-72)} {Y(62)}H{X(-24)}V{Y(80)}H{X(-72)}Z" {solid}/>'
    # foot, hopper, barrel with its screw
    out += f'<path d="M{X(58)} {Y(48)}L{X(46)} {Y(106)}H{X(122)}L{X(110)} {Y(48)}Z" {solid}/><path d="M{X(22)} {Y(106)}H{X(146)}V{Y(ground)}H{X(22)}Z" {solid}/>'
    out += f'<path d="M{X(-14)} {Y(-128)}H{X(182)}L{X(116)} {Y(-46)}H{X(52)}Z" {solid}/><path d="M{X(-20)} {Y(-134)}H{X(188)}V{Y(-122)}H{X(-20)}Z" fill="{ACCENT}"/>'
    out += f'<path d="M{X(0)} {Y(-48)}H{X(166)}V{Y(48)}H{X(0)}Z" {solid}/>'
    screw = "".join(f'M{X(v)} {Y(-34)}L{X(v + 16)} {Y(34)}' for v in range(14, 146, 22))
    out += f'<path d="M{X(0)} {Y(0)}H{X(166)}" stroke="{ACCENT}" stroke-width="1.4"/><path d="{screw}" stroke="{ACCENT}" stroke-width="{n1(5 * k)}" stroke-linecap="round" opacity=".55"/>'
    # what goes in
    for v in (52, 84, 116):
        out += f'<path d="M{X(v)} {Y(-110)}V{Y(-74)}m{n1(-5 * k)} {n1(-6 * k)}l{n1(5 * k)} {n1(6 * k)}l{n1(5 * k)} {n1(-6 * k)}" stroke="{LABEL}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
    # ring and plate
    px = ox + 208 * k
    out += f'<path d="M{X(166)} {Y(-60)}H{X(198)}V{Y(60)}H{X(166)}Z" fill="{LEMON}"/>' + "".join(f'<path d="M{X(166)} {Y(v)}H{X(198)}" stroke="{DEEP}" stroke-width="1.2" opacity=".5"/>' for v in range(-45, 46, 15))
    out += f'<path d="M{X(198)} {Y(-52)}H{X(208)}V{Y(52)}H{X(198)}Z" fill="{PLATE}" stroke="{ACCENT}" stroke-width="2"/>'
    # one strand for each topic, laid like wires on a drawing: straight runs and cut corners, no two crossing
    n, mid = len(rows), (oy)
    step = 88 * k / (n - 1)
    ys = [mid - 44 * k + step * i for i in range(n)]
    up = [i for i in range(n) if rows[i] < ys[i]]
    lanes = {i: j for j, i in enumerate(up)}
    lanes.update({i: j for j, i in enumerate(reversed([i for i in range(n) if i not in lanes]))})
    gap = (lx - 6 - px - 8) / max(len(up), n - len(up))
    for i in range(n):
        x, a, b, color = px + 7 + gap * lanes[i], ys[i], rows[i], SERIES[i % 4]
        c = min(5, abs(b - a) / 2) * (1 if b > a else -1)
        color = MUTED if small and i == n - 1 else color
        out += f'<path d="M{n1(px)} {n1(a)}H{n1(x - abs(c))}L{n1(x)} {n1(a + c)}V{n1(b - c)}L{n1(x + abs(c))} {n1(b)}H{lx + 12}" stroke="{color}" stroke-width="{2 if small else 2.6}" fill="none" stroke-linejoin="round"/>'
    # the sheet
    c = 12
    sheet = (f'<path d="M{lx} {ly}h{lw - c}l{c} {c}V{n1(ly + lh)}H{lx + c}l{-c} {-c}Z" fill="{SURFACE}" stroke="{ACCENT}" stroke-width="2" stroke-linejoin="round"/>'
             f'<path d="M{lx} {ly + head}H{lx + lw}" stroke="{ACCENT}" stroke-width="2"/><g fill="{INK}">{display.text(name, lx + 13, ly + head - 12, 18 if small else 21)}</g>')
    tag = count.format(len(topics))
    sheet += f'<g fill="{MUTED}">{sans.text(tag, lx + lw - 16 - sans.width(tag, size), ly + head - 13, size)}</g>'
    marks = ""
    for i, y in enumerate(rows):
        if small and i == n - 1:
            marks += f'<g fill="{MUTED}">{sans.text(more.format(len(topics) - len(shown)), lx + 32, y + 4, size)}</g>'
            continue
        color, dark = SERIES[i % 4], TICK[i % 4]
        marks += f'<path d="M{lx + 9} {n1(y - 7)}h14v14h-14Z" fill="{color}"/><path d="M{lx + 12.4} {n1(y)}l2.9 3 4.8-6" stroke="{dark}" stroke-width="2" fill="none"/><g fill="{INK}">{bold.text(shown[i], lx + 32, y + 4.2, size)}</g>'
    cut = out.index(f'<path d="M{n1(px)} {n1(ys[0])}H')  # the sheet lies under the ends of the strands
    out = out[:cut] + sheet + out[cut:] + marks
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}"><defs>{sans.defs()}{bold.defs()}{display.defs()}</defs>{out}</svg>\n'
    (COUNTRY / "site" / "img" / f"hero.{lang}{'.small' if small else ''}.{theme}.svg").write_text(svg, encoding="utf-8")
    return len(svg), max(bold.width(t, size) for t in shown) + 32 - lw, lh + ly - h


if __name__ == "__main__":
    for lang in ("uk", "en"):
        for small in (False, True):
            for theme in THEMES:
                print(lang, "small" if small else "large", theme, *draw(lang, small, theme))
