#!/usr/bin/env python3
"""Legal parameters as structured data (issue #101): deadlines, frequencies, retention periods, minimums and maximums
read out of the free-text «Параметр за законом» (parameter_uk) of the mapping links into data/parameters.csv.

The free text stays the primary source. A row of parameters.csv is a reading of one fragment of it: the fragment is
kept verbatim (source_fragment_uk), so engine/scripts/validate.py can tell when the parameter text changed under the row.

Scope (overrides.yaml, «scope»), for now:
  - the SSSCIP baseline profiles, Orders 409, 419 and 843: every numeric value of the parameter column of the
    profile (graph 5 of Orders 409/419, graph 3 of Order 843) as the mappings carry it;
  - incident and notification deadlines: CMU 1533 пп. 17, 18, 20; CMU 1471; SSSCIP Orders 410 and 425; DORA Art. 19
    and its RTS on incident reporting (Delegated Regulation 2025/301, Art. 5); NIS2 Art. 23; CRA Art. 14; the NBU acts'
    incident-reporting rows;
  - the sector acts of energy and healthcare: deadlines, frequencies and limits (Ministry of Energy 403 and 338, SNRIU 223,
    NHSU 629, CMU 411, Delegated Regulation 2024/1366).

How it reads (rerunnable; the output is sorted and the ids are stable):
  1. every mapping link in scope (mappings/*.xlsx through engine/scripts/mapdata.py, the rows validate.py reads) has its
     parameter_uk split into clauses at «;»;
  2. regular expressions find the values in a clause: «24 години», «протягом години», «щонайменше щороку»,
     «кожні 90 днів», «12-символьний», «50%» ... and the words before them give the operator and the kind;
  3. for the profiles, the NIST SP 800-53 measure (AC-2 h, IR-6 a) comes from the id written in the clause, else from
     the item letter at its start and the action's own control (read from the corpus text of the profile);
  4. the hand-curated overrides.yaml then sets the subject of each measure, drops what the expressions misread
     (thresholds, quotes of another act), fixes fields and adds what they miss;
  5. one row per distinct value of a provision: when several links of the provision carry the same value, the row
     points to the first link (ISO/IEC 27001 before NIST CSF, in the order of the workbook);
  6. a clause of any link that names rows of the result («рядки ua-nbu-178-2022:el-003, el-014») restates their values:
     each time value it gives must be one of theirs, else the run fails (issue #145: Law 1591-IX restates the NBU
     deadlines and is itself out of scope, so an edit there would not change parameters.csv).

Usage:
  python3 ua/tools/parameters/extract.py           write data/parameters.csv
  python3 ua/tools/parameters/extract.py --raw     print what the expressions alone read (no overrides), to measure them
  python3 ua/tools/parameters/extract.py --corpus  also check every value against the act's text in corpus/
  python3 ua/tools/parameters/extract.py --check   do not write; exit 1 if data/parameters.csv differs (for CI)
  any run exits 1 when a restated value (step 6) differs from the rows it cites

Semantics of a row (also in data/datapackage.json):
  kind       deadline (time allowed to do something after an event) | frequency (the longest interval between two
             repetitions) | retention (how long to keep) | minimum (a lower bound: length, share, waiting period) |
             maximum (an upper bound: lifetime, inactivity period)
  operator   <= (at most: «протягом», «не пізніше», «не більше», «щонайменше щороку» = at least yearly = interval <= 1
             year) | >= (at least: «щонайменше 12 символів», retention) | = (the text gives the value without a bound)
  unit       minute | hour | day | working_day | week | month | year | character | percent | attempt
"""
import argparse
import csv
import hashlib
import io
import re
import sys
from collections import Counter, OrderedDict
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "engine" / "scripts"))
from paths import CORPUS, DATA, ROOT  # noqa: E402
import mapdata  # noqa: E402

OUT = DATA / "parameters.csv"
OVERRIDES = Path(__file__).resolve().parent / "overrides.yaml"
FIELDS = ["id", "provision_id", "framework_id", "control_id", "measure", "kind", "subject", "operator", "value", "unit",
          "addressee", "condition_uk", "source_fragment_uk", "checked"]
KINDS = ["deadline", "frequency", "retention", "minimum", "maximum"]
UNITS = ["minute", "hour", "day", "working_day", "week", "month", "year", "character", "percent", "attempt"]
OPERATORS = ["<=", ">=", "="]
FW_ORDER = {"iso27001-2022": 0, "csf-2.0": 1}

# ---------------------------------------------------------------- the expressions
NUM_WORDS = {"один": 1, "одного": 1, "одна": 1, "одну": 1, "два": 2, "двох": 2, "три": 3, "трьох": 3, "чотири": 4,
             "чотирьох": 4, "п'ять": 5, "п'яти": 5, "сім": 7, "семи": 7, "десять": 10, "десяти": 10,
             "п'ятнадцять": 15, "п'ятнадцяти": 15, "тридцять": 30, "тридцяти": 30}
NUM = r"(?P<num>\d+|" + "|".join(sorted((re.escape(w) for w in NUM_WORDS), key=len, reverse=True)) + r")"
UNIT_RE = [  # (unit, pattern after the number); order matters: working days before days
    ("working_day", r"робоч(?:их|ий|ого|і)\s+дн(?:ів|я|і|ень)"),
    ("day", r"(?:календарних\s+)?(?:днів|дні|день|дня|діб|доби|добу)"),
    ("minute", r"(?:хвилин[аиу]?|хв)(?![а-яіїє])"),
    ("hour", r"(?:годин[аиу]?|год)(?![а-яіїє])"),
    ("week", r"тижн(?:ів|і|я|ень)"),
    ("month", r"(?:місяц(?:ів|і|я)|місяць)"),
    ("year", r"(?:рок(?:ів|и|у)|рік)(?![а-яіїє])"),
    ("character", r"(?:-?символьн\w*|символ\w*)"),
]
QTY_RE = re.compile(NUM + r"\s*(?:" + "|".join(f"(?P<{u}>{p})" for u, p in UNIT_RE) + r")", re.I)
PCT_RE = re.compile(r"(?P<num>\d+)\s*%")
# a unit with no number before it: «протягом години», «не пізніше місяця», «щонайменше рік»
BARE_RE = re.compile(r"(?P<lead>протягом|не пізніше(?: ніж)?(?: через)?|через|щонайменше|мінімум)\s+"
                     r"(?:(?P<hour>години|годину)|(?P<month>місяця|місяць)|(?P<year>рік|року)|(?P<day>доби|добу))(?![а-яіїє])", re.I)
# frequencies in words; value, unit
FREQ_WORDS = [
    (r"щорічно|щороку|раз на рік|одного разу на рік|раз на рік", 1, "year"),
    (r"щоквартально|раз на квартал", 3, "month"),
    (r"щомісячно|щомісяця|раз на місяць", 1, "month"),
    (r"щотижня|щотижнево|раз на тиждень", 1, "week"),
    (r"щодня|щоденно|раз на день", 1, "day"),
]
FREQ_RE = re.compile("|".join(f"(?P<f{i}>{p})" for i, (p, _, _) in enumerate(FREQ_WORDS)), re.I)
EVERY_RE = re.compile(r"кожн(?:і|ого|ий)\s*$", re.I)
AT_LEAST_RE = re.compile(r"(щонайменше|мінімум|не рідше|принаймні|як мінімум)\s*$", re.I)
AT_MOST_RE = re.compile(r"(не більше(?: ніж)?(?: за)?|не пізніше(?: ніж)?(?: через)?|протягом|упродовж|до|не перевищує|що не перевищує|"
                        r"через період, що не перевищує|через)\s*$", re.I)
# a number that sets a threshold of an event, not a deadline: «понад 30 хв», «двічі за 6 місяців»
THRESHOLD_RE = re.compile(r"(понад|більше ніж|менш ніж|менше ніж|двічі за|за календарний|триває понад)\s*(протягом\s+понад\s+)?$", re.I)
CTL_RE = re.compile(r"(?<![\w-])([A-ZАВСЕНІКМОРТХ]{2}-\d+(?:\(\d+\))?)(?![\w(])")
HOMOGLYPHS = str.maketrans("АВСЕНІКМОРТХ", "ABCEHIKMOPTX")
# item letters right after a control id: «AC-2 h.1–h.3», «IR-6 a.», «CM-7(1) a.», «SI-3 c.1», «AC-1 c.1., c.2.»
ITEM_AFTER_RE = re.compile(r"^\s*(?P<item>[a-z](?:\.\d+)?\.?(?:\s*(?:[–,-]|і)\s*[a-z]?\.?\d*\.?)*)(?![a-zа-я])")
# item letters at the start of a clause (Order 409 writes «h.1–h.3 (…): 24 години», «j (…): мінімум щоквартально»)
ITEM_START_RE = re.compile(r"^\s*(?P<item>[a-z](?:\.\d+)?(?:\s*[–,]\s*[a-z]?\.?\d*)*)[\.\)]?\s*(?=[(:—–-]|\d-?(?:й|ий) параметр|$)")


def norm_item(item):
    """«h.1–h.3» and «h.1, h.2» -> «h»; «a.1.» -> «a.1»; «d., f.» -> «d, f»; «c.1., c.2.» -> «c»."""
    item = item.strip().rstrip(".").strip()
    parts = [p.strip().rstrip(".") for p in re.split(r"\s*(?:[–,]|\sі\s)\s*", item) if p.strip().rstrip(".")]
    if not parts:
        return ""
    letters = []
    for p in parts:
        m = re.match(r"^([a-z])?\.?(\d+)?$", p)
        if not m:
            return parts[0]
        letters.append(m.group(1) or (letters[-1] if letters else ""))
    if len(parts) == 1:
        return parts[0]
    uniq = list(OrderedDict.fromkeys(x for x in letters if x))
    return ", ".join(uniq)


def split_clauses(text):
    """Split a parameter at «;» outside brackets."""
    out, depth, cur = [], 0, ""
    for i, ch in enumerate(text):
        depth = max(0, depth + {"(": 1, ")": -1, "[": 1, "]": -1}.get(ch, 0))
        if ch == ";" and depth == 0:
            out.append(cur.strip())
            cur = ""
        else:
            cur += ch
    out.append(cur.strip())
    return [c for c in out if c]


def find_values(clause):
    """Every value the expressions read in a clause: dicts with start, end, value, unit, lead (text before), freq."""
    found = []
    for m in QTY_RE.finditer(clause):
        unit = next(u for u, _ in UNIT_RE if m.group(u))
        n = m.group("num")
        found.append({"start": m.start(), "end": m.end(), "value": int(n) if n.isdigit() else NUM_WORDS[n.lower()], "unit": unit})
    for m in PCT_RE.finditer(clause):
        found.append({"start": m.start(), "end": m.end(), "value": int(m.group("num")), "unit": "percent"})
    for m in BARE_RE.finditer(clause):
        unit = next(u for u in ("hour", "month", "year", "day") if m.group(u))
        found.append({"start": m.start(), "end": m.end(), "value": 1, "unit": unit, "lead_word": m.group("lead").lower()})
    for m in FREQ_RE.finditer(clause):
        i = next(int(k[1:]) for k, v in m.groupdict().items() if v)
        _, v, u = FREQ_WORDS[i]
        found.append({"start": m.start(), "end": m.end(), "value": v, "unit": u, "freq": True})
    # «кожні 90 днів»: a quantity after «кожні» is a frequency
    for f in found:
        if not f.get("freq") and EVERY_RE.search(clause[:f["start"]]):
            f["freq"] = True
    # drop overlaps (a bare unit inside a quantity, «раз на рік» inside a longer match): keep the earliest, longest
    found.sort(key=lambda f: (f["start"], -(f["end"] - f["start"])))
    out, last_end = [], -1
    for f in found:
        if f["start"] >= last_end:
            out.append(f)
            last_end = f["end"]
    for f in out:
        f["before"] = clause[max(0, f["start"] - 60):f["start"]]
    return out


def classify(clause, f):
    """kind and operator of one value, from its unit and the words around it."""
    before, low = f["before"].lower(), clause.lower()
    if f["unit"] in ("character", "percent"):
        return "minimum", ">="
    if f.get("freq"):
        return "frequency", "<=" if AT_LEAST_RE.search(before) or "щонайменше" in before[-25:] or "мінімум" in before[-25:] else "="
    if re.search(r"зберіган|зберігати", low):
        return "retention", ">="
    if re.search(r"повторного використання", low):
        return "minimum", ">="
    if re.search(r"бездіяльн|неактивн|не перевищує|для паролів", low[: f["start"] + 40]):
        return "maximum", "<="
    return "deadline", "<="


def _top_level(text, pattern):
    """Ends of the matches of pattern in text that are outside brackets."""
    out, depth = [], 0
    marks = {m.start(): m.end() for m in re.finditer(pattern, text)}
    for i, ch in enumerate(text):
        if i in marks and depth == 0:
            out.append((i, marks[i]))
        depth += {"(": 1, ")": -1}.get(ch, 0)
        depth = max(depth, 0)
    return out


def fragment(clause, f, prev_end=0, limit=170):
    """The verbatim piece of the clause a value was read from. The first value of a short clause: the clause up to the
    value. Otherwise from the label of the value: the words before its « — » («поточний звіт — протягом 72 годин»)."""
    end = f["end"]
    if not prev_end and end <= limit:
        return clause[:end].strip(" ,;")
    region = clause[prev_end:f["start"]]
    dashes = _top_level(region, r" — ")
    if dashes:
        d = dashes[-1][0]
        bounds = _top_level(region[:d], r"(: |, |; |\) )")
        start = prev_end + (bounds[-1][1] if bounds else 0)
    else:
        bounds = _top_level(region, r"(: |, |; )")
        start = prev_end + (bounds[0][1] if bounds else 0)
    if end - start > limit:
        cut = end - limit
        bounds = [m.end() for m in re.finditer(r"(: | — |, |\(|; )", clause[:f["start"]]) if m.end() >= cut]
        start = bounds[0] if bounds else cut
    return clause[start:end].strip(" ,;")


def unique_fragment(text, clause, f, frag):
    """Widen a fragment to the left, boundary by boundary, until it occurs once in the whole parameter text, so that
    a reader (and an override) can tell «раннє попередження … 24 год» about a vulnerability from the same words about
    an incident."""
    start = clause.rfind(frag, 0, f["end"])
    while text.count(frag) > 1 and start > 0:
        prev = [m.end() for m in re.finditer(r"(: | — |, |\(|; )", clause[:max(0, start - 1)])]
        start = prev[-1] if prev else 0
        frag = clause[start:f["end"]].strip(" ,;")
    return frag


# ---------------------------------------------------------------- profiles: the control of each action
def profile_actions(source_id):
    """{action number: [SP 800-53 ids]} from the corpus text of a baseline profile (the table, item by item)."""
    rows = [r for r in csv.DictReader(open(CORPUS / "index.csv", encoding="utf-8")) if r["source_id"] == source_id and r["file"]]
    text = ""
    for r in rows:
        t = (CORPUS / r["file"]).read_text(encoding="utf-8")
        if CTL_RE.search(t):
            text += t
    actions, cur, expect = {}, None, 1
    for line in text.splitlines():
        m = re.match(r"^(\d+)\.\s", line)
        if m and int(m.group(1)) == expect:
            cur, expect = expect, expect + 1
            actions[cur] = []
        if cur is not None:
            actions[cur] += [x.translate(HOMOGLYPHS) for x in CTL_RE.findall(line)]
    return actions


# an item letter standing alone before a value: «(c.)», «(a.3)», «d) …», «b. — …», «c.1 1-ий параметр», «): a. 2-ий …»
BARE_ITEM_RE = re.compile(r"(?:^|\(|:\s|;\s|\s)([a-z](?:\.\d+)?)(?:\.|\))?(?=\s*(?:\)|—|–|,|\d-?(?:й|ий|ій)|\s[а-яіїєґА-ЯІЇЄҐ(«])|\s*$)")


def measure_for(clause, f, carried, primary):
    """SP 800-53 measure(s) a value belongs to: ([«AC-2 h», …], (id, item) to carry to the next clause).
    carried: (id, item) of the clause before; primary: the action's own control (from the corpus text)."""
    ids = [(m.start(), m.end(), m.group(1).translate(HOMOGLYPHS)) for m in CTL_RE.finditer(clause)]

    def item_after(pos_end):
        it = ITEM_AFTER_RE.match(clause[pos_end:pos_end + 25])
        return (norm_item(it.group("item")), pos_end + it.end()) if it else ("", pos_end)

    def done(cid, item, kind_freq=True):
        if re.match(r"^[A-Z]{2}-1$", cid) and f.get("freq") and (not item or item.startswith("c")):
            item = "c"  # policy and procedures: «c.1, c.2» (review and update of the policy and of the procedures)
        return f"{cid} {item}".strip()

    # an id in brackets right after the value: «щонайменше раз на рік (AT-2 a.1.)»
    if re.match(r"^\s*\((?:[A-ZА-Я]{2}-)", clause[f["end"]:f["end"] + 8]):
        nxt = [x for x in ids if x[0] >= f["end"]][:1]
        if nxt:
            it = item_after(nxt[0][1])[0]
            return [done(nxt[0][2], it)], (nxt[0][2], it)
    before = [x for x in ids if x[1] <= f["start"]]
    # a list of policy ids sharing one value: «AT-1, AU-1 — щонайменше раз на рік», «щороку для AC-1, AT-1, …»
    trailing = [x for x in ids if x[0] >= f["end"]] if re.match(r"^\s*для\s", clause[f["end"]:f["end"] + 6]) else []
    if len(trailing) >= 2 and all(x[2].endswith("-1") for x in trailing):
        return [f"{x[2]} c" for x in trailing], (trailing[-1][2], "c")
    pol = [x for x in before if re.match(r"^[A-Z]{2}-1$", x[2])]
    if len(pol) >= 2 and len(pol) == len(before):
        return [f"{x[2]} c" for x in pol], (pol[-1][2], "c")
    if before:
        s, e, cid = before[-1]
        item, region_start = item_after(e)
    else:
        cid, item = carried if carried and carried[0] else (primary, "")
        region_start = 0
        if not cid:
            return [""], carried
        # Order 409 opens a clause with the item: «h.1–h.3 (…): 24 години», «d, f (…): щонайменше щороку»
        st = ITEM_START_RE.match(clause)
        if st:
            item, region_start = norm_item(st.group("item")), st.end()
    bare = [m for m in BARE_ITEM_RE.finditer(clause[region_start:f["start"]])]
    if bare:
        item = norm_item(bare[-1].group(1))
    return [done(cid, item)], (cid, item)


# ---------------------------------------------------------------- applicability: who a provision binds
def act_addressees():
    out = {}
    for a in csv.DictReader(open(DATA / "applicability.csv", encoding="utf-8")):
        pos = sorted([a["sector_id"]] + [x for x in (a.get("requires") or "").split(";") if x])
        neg = sorted("!" + x for x in (a.get("except") or "").split(";") if x)
        out.setdefault(a["source_id"], []).append("+".join(pos + neg))
    return {k: ";".join(sorted(set(v))) for k, v in out.items()}


def in_scope(pid, scope):
    return any(pid == p or pid.startswith(p if p.endswith((":", "-")) or ":" in p else p + ":") for p in scope)


def stable_id(r, taken):
    key = "|".join([r["provision_id"], r["measure"], r["kind"], r["subject"], r["condition_uk"]])
    base = "prm-" + hashlib.sha1(key.encode("utf-8")).hexdigest()[:10]
    rid, n = base, 2
    while rid in taken:
        rid, n = f"{base}-{n}", n + 1
    taken.add(rid)
    return rid


def matches(entry, row):
    if entry.get("provision") and not (row["provision_id"] == entry["provision"]
                                       or (entry["provision"].endswith("*") and row["provision_id"].startswith(entry["provision"][:-1]))):
        return False
    if entry.get("fragment") and entry["fragment"] not in row["source_fragment_uk"]:
        return False
    if entry.get("control") is not None and entry["control"] != row.get("control_id"):
        return False
    for k in ("measure", "unit", "kind"):
        if entry.get(k) is not None and str(entry[k]) != str(row[k]):
            return False
    if entry.get("value") is not None and float(entry["value"]) != float(row["value"]):
        return False
    return True


def extract(raw=False):
    ov = yaml.safe_load(OVERRIDES.read_text(encoding="utf-8")) if OVERRIDES.exists() else {}
    scope_prof = ov["scope"]["profiles"]
    scope_inc = ov["scope"]["incidents"]
    fws = {r["id"] for r in csv.DictReader(open(DATA / "frameworks.csv", encoding="utf-8")) if r["tier"] == "organisation"}
    provs, maps, errs = mapdata.read_all(fws)
    if errs:
        raise SystemExit("mappings/*.xlsx have errors, run engine/scripts/validate.py first:\n" + "\n".join(errs[:10]))
    prov = {p["id"]: p for p in provs}
    act_addr = act_addressees()
    actions = {s: profile_actions(s) for s in scope_prof}
    links = sorted((m for m in maps if m.get("parameter_uk") and (in_scope(m["provision_id"], scope_prof) or in_scope(m["provision_id"], scope_inc))),
                   key=lambda m: (m["provision_id"], FW_ORDER.get(m["framework_id"], 9)))
    rows = []
    for m in links:
        pid = m["provision_id"]
        sid = prov[pid]["source_id"]
        is_prof = sid in scope_prof
        primary = ""
        if is_prof:
            n = re.match(r"^bp-(\d+)$", pid.split(":", 1)[1])
            primary = (actions[sid].get(int(n.group(1))) or [""])[0] if n else ""
        carried = None
        for clause in split_clauses(m["parameter_uk"]):
            prev_end = 0
            for f in find_values(clause):
                if THRESHOLD_RE.search(f["before"]):
                    continue
                # «щонайменше щотижня (сім днів)»: the same value restated in brackets
                if prev_end and re.fullmatch(r"\s*\(", clause[prev_end:f["start"]]):
                    continue
                kind, op = classify(clause, f)
                frag = unique_fragment(m["parameter_uk"], clause, f, fragment(clause, f, prev_end))
                prev_end = f["end"]
                # in the incident acts only time limits count: percentages and counts there are thresholds of an incident
                if not is_prof and (kind not in ("deadline", "frequency") or f["unit"] in ("character", "percent")):
                    continue
                measures, carried_new = (measure_for(clause, f, carried, primary) if is_prof else ([""], None))
                if is_prof and carried_new:
                    carried = carried_new
                for meas in measures:
                    rows.append({
                        "provision_id": pid, "framework_id": m["framework_id"], "control_id": m["control_id"],
                        "measure": meas, "kind": kind, "subject": "", "operator": op, "value": f["value"], "unit": f["unit"],
                        "addressee": prov[pid].get("applies_to") or act_addr.get(sid, ""), "condition_uk": "",
                        "source_fragment_uk": frag, "checked": "AI", "_auto": True,
                    })
            # the id written last in a clause carries on to the next («(AC-2(3)), коли: …; d) … 90 днів»)
            if is_prof:
                ids = list(CTL_RE.finditer(clause))
                if ids and (not carried or ids[-1].group(1).translate(HOMOGLYPHS) != carried[0]):
                    last = ids[-1]
                    it = ITEM_AFTER_RE.match(clause[last.end():last.end() + 25])
                    carried = (last.group(1).translate(HOMOGLYPHS), norm_item(it.group("item")) if it else "")
    if raw:
        return rows, prov, maps
    # ---- overrides
    subjects = ov.get("measures") or {}
    families = ov.get("policy_families") or {}
    for r in rows:
        meas = r["measure"]
        pol = re.match(r"^([A-Z]{2})-1 c$", meas)
        r["subject"] = (subjects.get(f"{meas}|{r['unit']}") or subjects.get(meas)
                        or (f"перегляд політики й процедур {families[pol.group(1)]}" if pol and pol.group(1) in families else ""))
    for e in ov.get("drop") or []:
        rows = [r for r in rows if not matches(e, r)]
    for e in ov.get("fix") or []:
        hit = [r for r in rows if matches(e, r)]
        if not hit:
            print(f"warning: override fix matches nothing: {e}", file=sys.stderr)
        for r in hit:
            for k, v in (e.get("set") or {}).items():
                r[k] = v
    for e in ov.get("add") or []:
        r = {k: "" for k in FIELDS}
        r.update({k: v for k, v in e.items()})
        r.setdefault("checked", "AI")
        r["checked"] = r["checked"] or "AI"
        if not r.get("addressee"):
            p = prov.get(r["provision_id"])
            r["addressee"] = (p.get("applies_to") if p else "") or act_addr.get(r["provision_id"].split(":")[0], "")
        rows.append(r)
    # one row per distinct value of a provision
    out, seen = [], set()
    for r in rows:
        k = (r["provision_id"], r["measure"], r["kind"], r["subject"], r["operator"], float(r["value"]), r["unit"], r["condition_uk"])
        if k in seen:
            continue
        seen.add(k)
        out.append(r)
    return out, prov, maps


def finish(rows):
    for r in rows:
        v = float(r["value"])
        r["value"] = str(int(v)) if v == int(v) else str(v)
    rows.sort(key=lambda r: (r["provision_id"].split(":")[0], _natkey(r["provision_id"]), r["measure"], r["kind"], r["subject"],
                             r["condition_uk"], float(r["value"])))
    taken = set()
    for r in rows:
        r["id"] = stable_id(r, taken)
    return rows


def _natkey(s):
    return [int(x) if x.isdigit() else x for x in re.split(r"(\d+)", s)]


def write(rows, path=OUT):
    buf = io.StringIO()
    w = csv.DictWriter(buf, FIELDS, extrasaction="ignore", lineterminator="\n")
    w.writeheader()
    w.writerows(rows)
    return buf.getvalue()


# ---------------------------------------------------------------- restatements (issue #145)
# A parameter of one link may restate the values of another act's provision and name its rows: «… проміжне — протягом
# 72 годин … (п. 19-2 …; рядки ua-nbu-178-2022:el-003, el-014, el-015)». The restating link is often out of scope (Law
# 1591-IX cites NBU Regulation 178/2022), so its values never reach parameters.csv; an edit there («72» -> «48») would
# pass unnoticed. Each such clause is read here and its time values must be among those of the rows it names.
REF_RE = re.compile(r"(?<![\w-])((?:ua|eu|nato|int)-[a-z0-9-]+):([a-z0-9][a-z0-9.()-]*[a-z0-9)])")
REF_MORE_RE = re.compile(r"\s*(?:,|\bі\b|\bта\b)\s*([a-z0-9][a-z0-9.()-]*[a-z0-9)])")
TIME_MINUTES = {"minute": 1, "hour": 60, "day": 1440, "week": 10080, "month": 43200, "year": 525600}


def cited_provisions(clause, prov_ids):
    """The provision ids a clause names: «src:pid», and bare ids after it in the same list («…:el-003, el-014»)."""
    out = []
    for m in REF_RE.finditer(clause):
        src = m.group(1)
        if f"{src}:{m.group(2)}" in prov_ids:
            out.append(f"{src}:{m.group(2)}")
        pos = m.end()
        while (more := REF_MORE_RE.match(clause, pos)) and f"{src}:{more.group(1)}" in prov_ids:
            out.append(f"{src}:{more.group(1)}")
            pos = more.end()
    return list(OrderedDict.fromkeys(out))


def _same_time(a, b):
    if a[1] == b[1]:
        return float(a[0]) == float(b[0])
    if a[1] in TIME_MINUTES and b[1] in TIME_MINUTES:
        return float(a[0]) * TIME_MINUTES[a[1]] == float(b[0]) * TIME_MINUTES[b[1]]
    return False


def restatement_check(maps, rows, prov_ids):
    """Clauses that name rows of parameters.csv and give a time value none of those rows has. Returns a list of
    (link label, clause value, cited provisions, their values)."""
    values = {}
    for r in rows:
        values.setdefault(r["provision_id"], set()).add((r["value"], r["unit"]))
    out = []
    for m in maps:
        for clause in split_clauses(m.get("parameter_uk") or ""):
            cited = [p for p in cited_provisions(clause, prov_ids) if p != m["provision_id"] and p in values]
            if not cited:
                continue
            known = set().union(*(values[p] for p in cited))
            for f in find_values(clause):
                if f["unit"] not in TIME_MINUTES and f["unit"] != "working_day" or THRESHOLD_RE.search(f["before"]):
                    continue
                if not any(_same_time((f["value"], f["unit"]), k) for k in known):
                    label = f"{m['provision_id']} → {m['framework_id']} {m['control_id']}"
                    out.append((label, clause[max(0, f["start"] - 40):f["end"]].strip(), cited, sorted(known)))
    return out


# ---------------------------------------------------------------- corpus check
# English number words, for the EU texts («within four hours»)
EN_WORDS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "ten": 10, "fourteen": 14, "thirty": 30}
CORPUS_UNIT = {
    "hour": [r"{n}\s*(годин|год)", r"{n}\s*hours?", r"{e}\s+hours?", r"протягом години", r"within an hour"],
    "minute": [r"{n}\s*(хвилин|хв)", r"{n}\s*minutes?"],
    "day": [r"{n}\s*(днів|дні|день|діб|доби|календарних)", r"{n}\s*days?"],
    "working_day": [r"{n}\s*робоч", r"{w}\s*робоч", r"{n}\s*working days?", r"{n}\s*business days?"],
    "week": [r"щотижня", r"тижн", r"weekly"],
    "month": [r"{n}\s*місяц", r"протягом місяця", r"через місяць", r"щоквартально", r"щомісяця", r"one month", r"{n}\s*months?"],
    "year": [r"{n}\s*(рік|роки|років)", r"щороку|щорічно|раз на рік", r"щонайменше рік", r"{n}\s*years?"],
    "character": [r"{n}\s*-?символ"],
    "percent": [r"{n}\s*%"],
}


def corpus_text(source_id):
    rows = [r for r in csv.DictReader(open(CORPUS / "index.csv", encoding="utf-8")) if r["source_id"] == source_id and r["file"]]
    return "\n".join((CORPUS / r["file"]).read_text(encoding="utf-8") for r in rows if (CORPUS / r["file"]).exists())


def corpus_check(rows):
    """Is each value written in the act's own text? The number with its unit somewhere in the text (exact), or the
    number followed by its unit within 80 characters (loose: the PDF tables of the profiles interleave the columns).
    A row whose value the parameter quotes from another act names that act in «_corpus» (overrides.yaml)."""
    cache, exact, loose, miss, nocorp = {}, 0, [], [], 0
    for r in rows:
        sid = r.get("_corpus") or r["provision_id"].split(":")[0]
        if sid not in cache:
            cache[sid] = re.sub(r"\s+", " ", corpus_text(sid)).replace("’", "'")
        text = cache[sid]
        if not text:
            nocorp += 1
            continue
        n = r["value"]
        words = [w for w, v in NUM_WORDS.items() if str(v) == n] or ["@@"]
        en = [w for w, v in EN_WORDS.items() if str(v) == n] or ["@@"]
        tpl = [p.replace("{w}", "(?:" + "|".join(map(re.escape, words)) + ")").replace("{e}", r"\b(?:" + "|".join(en) + ")")
               for p in CORPUS_UNIT.get(r["unit"], [])]
        num = r"(?<!\d)" + re.escape(n)
        pats = [p.replace("{n}", num) for p in tpl]
        apart = [p.replace("{n}\\s*", num + r"[^\d]{0,80}?") for p in tpl if p.startswith("{n}\\s*")]
        if any(re.search(p, text, re.I) for p in pats):
            exact += 1
        elif any(re.search(p, text, re.I) for p in apart):
            loose.append(r)
        else:
            miss.append(r)
    return exact, loose, miss, nocorp


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", action="store_true")
    ap.add_argument("--corpus", action="store_true")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    rows, prov, maps = extract(raw=a.raw)
    if a.raw:
        for r in rows:
            print(f"{r['provision_id']}\t{r['measure']}\t{r['kind']}\t{r['operator']}\t{r['value']}\t{r['unit']}\t{r['source_fragment_uk']}")
        print(f"{len(rows)} raw readings", file=sys.stderr)
        return
    rows = finish(rows)
    for r in rows:
        if not r["subject"]:
            print(f"warning: no subject for {r['provision_id']} {r['measure']} «{r['source_fragment_uk']}»", file=sys.stderr)
    text = write(rows)
    if a.check:
        cur = OUT.read_text(encoding="utf-8") if OUT.exists() else ""
        if cur != text:
            raise SystemExit("data/parameters.csv is out of date: run python3 ua/tools/parameters/extract.py")
        print("data/parameters.csv is up to date")
    else:
        OUT.write_text(text, encoding="utf-8")
        print(f"wrote {OUT.relative_to(ROOT)}: {len(rows)} rows")
    by = Counter((r["provision_id"].split(":")[0], r["kind"]) for r in rows)
    for (s, k), n in sorted(by.items()):
        print(f"  {s:24} {k:10} {n}")
    stale = restatement_check(maps, rows, set(prov))
    for label, said, cited, known in stale:
        have = ", ".join(f"{v} {u}" for v, u in known)
        print(f"error: {label}: «{said}» names {', '.join(cited)}, whose values are {have} "
              "(edit the parameter of one side so they agree, or drop the row reference)", file=sys.stderr)
    if a.corpus:
        exact, loose, miss, nocorp = corpus_check(rows)
        print(f"corpus check: of {len(rows) - nocorp} values with a corpus text, {exact} found as written, {len(loose)} found "
              f"with the number and the unit apart (PDF layout), {len(miss)} not found; {nocorp} rows have no corpus text")
        for r in loose:
            print(f"  apart: {r['provision_id']} {r['measure']} {r['value']} {r['unit']}")
        for r in miss:
            print(f"  not found: {r['provision_id']} {r['measure']} {r['value']} {r['unit']} «{r['source_fragment_uk']}»")
    if stale:
        raise SystemExit(f"{len(stale)} restated value(s) differ from the rows they cite")


if __name__ == "__main__":
    main()
