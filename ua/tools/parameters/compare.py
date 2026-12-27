#!/usr/bin/env python3
"""Comparisons over ua/data/parameters.csv (issue #101), written to docs/parameters-conflicts.md:

  1. the SSSCIP baseline profiles side by side (Orders 409, 419, 843), per NIST SP 800-53 measure, where they differ:
     a different value, or a value in one profile where another has the control without a value or lacks the control
     (whether a profile has the control at all: ua/data/sp800-53/baselines_ua.csv);
  2. conflicts: rows of different acts with the same subject and kind and a different value, whose addressees overlap.
     Overlap is read from the addressee expressions (sectors.csv codes): «direct» when one addressee is the other or a
     narrower case of it (banks within finance), «possible» when one organisation can be both (a bank that is also a CI
     operator), «cross-border» when one act is EU law and the other Ukrainian. The verdict on each pair (a real conflict,
     a different scope, the same duty told twice) is hand-written in ua/tools/parameters/conflicts.yaml; the mappings are not
     edited to resolve anything.

Usage:  python3 ua/tools/parameters/compare.py          write docs/parameters-conflicts.md
        python3 ua/tools/parameters/compare.py --check  exit 1 if the file is out of date
"""
import csv
import sys
from collections import defaultdict
from itertools import combinations
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "engine" / "scripts"))
from paths import DATA, DOCS, ROOT  # noqa: E402
OUT = DOCS / "parameters-conflicts.md"
NOTES = Path(__file__).resolve().parent / "conflicts.yaml"
PROFILES = [("ua-ssscip-409-2025", "open", "№ 409"), ("ua-ssscip-419-2025", "dsk", "№ 419"), ("ua-ssscip-843-2025", "nato", "№ 843")]
# minutes in a unit; a working day is counted as a calendar day (the comparison says «≈» where one is involved)
MINUTES = {"minute": 1, "hour": 60, "day": 1440, "working_day": 1440, "week": 10080, "month": 43200, "year": 525600}
UNIT_UK = {"minute": "хв", "hour": "год", "day": "дн.", "working_day": "роб. дн.", "week": "тижд.", "month": "міс.", "year": "р.",
           "character": "символів", "percent": "%", "attempt": "спроб"}
KIND_UK = {"deadline": "строк", "frequency": "періодичність", "retention": "зберігання", "minimum": "мінімум", "maximum": "максимум"}
VERDICT_UK = {"conflict": "суперечність", "tension": "напруга на практиці", "scope": "різна сфера", "same": "те саме, різними словами",
              "open": "не розібрано"}


def read(name):
    return list(csv.DictReader(open(DATA / name, encoding="utf-8")))


def fmt(r):
    v = r["value"]
    return f"{r['operator'].replace('<=', '≤').replace('>=', '≥').replace('=', '')} {v} {UNIT_UK.get(r['unit'], r['unit'])}".strip()


def act_of(r):
    return r["provision_id"].split(":")[0]


# ---------------------------------------------------------------- addressees
def sector_ancestors():
    parents = {r["id"]: [p for p in r["parent"].split(";") if p] for r in read("sectors.csv")}

    def up(c, seen=None):
        seen = seen if seen is not None else set()
        for p in parents.get(c, []):
            if p not in seen:
                seen.add(p)
                up(p, seen)
        return seen
    return {c: up(c) | {c} for c in parents}


def terms(expr):
    out = []
    for t in filter(None, expr.split(";")):
        parts = t.split("+")
        out.append(({p for p in parts if not p.startswith("!")}, {p[1:] for p in parts if p.startswith("!")}))
    return out or [({"general"}, set())]


def overlap(a, b, anc):
    """direct | possible | cross-border | none, for two addressee expressions."""
    best = "none"
    rank = {"none": 0, "cross-border": 1, "possible": 2, "direct": 3}
    for pa, na in terms(a):
        for pb, nb in terms(b):
            ea = set().union(*(anc.get(c, {c}) for c in pa))
            eb = set().union(*(anc.get(c, {c}) for c in pb))
            if (na & eb) or (nb & ea):
                continue  # one excludes what the other names
            eu_a, eu_b = any(c.startswith("eu-") for c in pa), any(c.startswith("eu-") for c in pb)
            if eu_a != eu_b:
                k = "cross-border"
            elif "general" in pa | pb or pa <= eb or pb <= ea or (pa - {c for c in pa if c.startswith("eu-")}) & eb:
                k = "direct"
            else:
                k = "possible"
            if rank[k] > rank[best]:
                best = k
    return best


# ---------------------------------------------------------------- 1. profiles
def profile_rows(rows):
    base = {r["id"]: r for r in read("sp800-53/baselines_ua.csv")}
    by = defaultdict(lambda: defaultdict(list))
    for r in rows:
        for sid, col, _ in PROFILES:
            if act_of(r) == sid and r["measure"]:
                by[(r["measure"], r["kind"])][col].append(r)
    out = []
    for (meas, kind), cols in by.items():
        cid = meas.split(" ")[0]
        cells, sigs = {}, set()
        for sid, col, _ in PROFILES:
            rs = sorted(cols.get(col, []), key=lambda r: float(r["value"]) * MINUTES.get(r["unit"], 1))
            sig = tuple((r["value"], r["unit"], r["operator"]) for r in rs)
            if rs:
                cells[col] = "; ".join(fmt(r) + (f" ({r['condition_uk']})" if r["condition_uk"] and len(rs) > 1 else "") for r in rs)
            else:
                cells[col] = "є захід, значення не задано" if base.get(cid, {}).get(col) == "yes" else "заходу немає в профілі"
            sigs.add(sig if rs else cells[col])
        if len(sigs) > 1:
            subj = next(r["subject"] for c in cols.values() for r in c)
            values_differ = len({s for s in sigs if isinstance(s, tuple)}) > 1 or any(
                isinstance(s, str) and s.startswith("є захід") for s in sigs)
            out.append({"measure": meas, "kind": kind, "subject": subj, "cells": cells, "values_differ": values_differ})
    out.sort(key=lambda x: (not x["values_differ"], x["measure"]))
    return out


# ---------------------------------------------------------------- 2. conflicts
PROFILE_IDS = {p[0] for p in PROFILES}


def conflicts(rows):
    """Pairs of (acts, value) with the same subject and kind and different values, from different acts whose
    addressees overlap. The three profiles carry the same values, so a side of a pair can name several of them."""
    anc = sector_ancestors()
    groups = defaultdict(list)
    for r in rows:
        if r["unit"] in MINUTES:
            groups[(r["subject"], r["kind"])].append(r)
    rank = {"cross-border": 1, "possible": 2, "direct": 3}
    merged = {}
    for (subj, kind), rs in groups.items():
        for a, b in combinations(rs, 2):
            if act_of(a) == act_of(b) or {act_of(a), act_of(b)} <= PROFILE_IDS:
                continue  # one act, or two profiles (section 1 compares those)
            va = float(a["value"]) * MINUTES[a["unit"]]
            vb = float(b["value"]) * MINUTES[b["unit"]]
            if va == vb:
                continue
            ov = overlap(a["addressee"], b["addressee"], anc)
            if ov == "none":
                continue
            if va > vb:
                a, b, va, vb = b, a, vb, va
            side = lambda r: ("profiles" if act_of(r) in PROFILE_IDS else act_of(r), r["value"], r["unit"])  # noqa: E731
            key = (subj, kind, side(a), side(b))
            cur = merged.setdefault(key, {"subject": subj, "kind": kind, "a": a, "b": b, "acts_a": set(), "acts_b": set(),
                                          "ratio": vb / va, "overlap": ov, "approx": "working_day" in (a["unit"], b["unit"])})
            cur["acts_a"].add(act_of(a))
            cur["acts_b"].add(act_of(b))
            cur.setdefault("rows_a", {})[a["id"]] = a
            cur.setdefault("rows_b", {})[b["id"]] = b
            if rank[ov] > rank[cur["overlap"]]:
                cur["overlap"], cur["a"], cur["b"] = ov, a, b
    out = list(merged.values())
    order = {"direct": 0, "possible": 1, "cross-border": 2}
    out.sort(key=lambda p: (order[p["overlap"]], -p["ratio"], p["subject"], sorted(p["acts_a"]), sorted(p["acts_b"])))
    return out


def note_for(notes, p):
    """The hand-written verdict on a pair: same subject, the acts of one side among «a», of the other among «b»."""
    for n in notes:
        if n["subject"] != p["subject"]:
            continue
        na, nb = set(n["a"]), set(n["b"])
        if not ((p["acts_a"] <= na and p["acts_b"] <= nb) or (p["acts_a"] <= nb and p["acts_b"] <= na)):
            continue
        if "values" in n and set(map(str, n["values"])) != {f"{p['a']['value']} {p['a']['unit']}", f"{p['b']['value']} {p['b']['unit']}"}:
            continue
        return n
    return None


def render(rows):
    sources = {r["id"]: r for r in read("sources.csv")}
    def ref(sid):
        s = sources.get(sid)
        if not s:
            return sid
        short = s["short_ref_uk"]
        return short.split(" (")[0] if short.startswith(("NIS2", "DORA", "Cyber")) else short.split(" від ")[0]

    def refs(acts):
        if len(acts) > 1 and set(acts) <= PROFILE_IDS:
            return "Накази Держспецзв’язку № " + ", ".join(a.split("-")[2] for a in sorted(acts)) + " (профілі)"
        # natural order of the ids; a number and a word never compare («eu-reg-del-2025-301» against «eu-reg-2024-2847»)
        return ", ".join(ref(a) for a in sorted(acts, key=lambda a: [(0, int(x), "") if x.isdigit() else (1, 0, x) for x in a.split("-")]))
    notes = (yaml.safe_load(NOTES.read_text(encoding="utf-8")) or {}).get("pairs", []) if NOTES.exists() else []
    prof = profile_rows(rows)
    conf = conflicts(rows)
    L = ["# Параметри за законом: розбіжності профілів і суперечності строків",
         "",
         "_Згенеровано `ua/tools/parameters/compare.py` з `ua/data/parameters.csv`; пояснення до пар — `ua/tools/parameters/conflicts.yaml`. "
         "Не редагуйте вручну: змініть дані чи пояснення і запустіть скрипт знову._",
         "",
         "Таблиця `ua/data/parameters.csv` — це машинне прочитання стовпця «Параметр за законом» (issue #101). Першоджерелом "
         "лишається вільний текст параметра і текст акта. Усі рядки мають позначку `checked = AI`: їх перевірено вибірково, "
         "людина їх ще не вичитала. Зіставлення через ці висновки не змінюються.",
         "",
         f"Рядків: {len(rows)}. Профілі: {sum(1 for r in rows if act_of(r) in {p[0] for p in PROFILES})}; "
         f"строки звітування та повідомлення: {sum(1 for r in rows if act_of(r) not in {p[0] for p in PROFILES})}.",
         "",
         "## 1. Профілі № 409, № 419 і № 843: де значення різняться",
         "",
         "Для кожного заходу NIST SP 800-53, який має числове значення хоча б в одному профілі. «Заходу немає в профілі» — "
         "захід не входить до профілю (`ua/data/sp800-53/baselines_ua.csv`); «є захід, значення не задано» — захід є, але "
         "профіль не встановлює числа, і його визначає організація.",
         "",
         "| Захід | Що вимірюється | Вид | № 409 (відкрита, конфіденційна) | № 419 (службова) | № 843 (NATO RESTRICTED) |",
         "|---|---|---|---|---|---|"]
    for p in prof:
        c = p["cells"]
        L.append(f"| {p['measure']} | {p['subject']} | {KIND_UK[p['kind']]} | {c['open']} | {c['dsk']} | {c['nato']} |")
    same = len({(r["measure"], r["kind"]) for r in rows if act_of(r) in {x[0] for x in PROFILES} and r["measure"]}) - len(prof)
    L += ["",
          f"Решта {same} заходів мають однакові значення в усіх профілях, де вони є. Різні числа, або число лише в частині "
          f"профілів, що мають захід: {', '.join(p['measure'] for p in prof if p['values_differ']) or 'немає'}. Інші рядки "
          "таблиці — заходи, яких у профілі немає.",
          "",
          "## 2. Суперечності строків між актами",
          "",
          "Пари рядків різних актів з однаковими «що вимірюється» і видом, але різними значеннями, адресати яких можуть "
          "збігатися. Перетин адресатів: **прямий** — той самий адресат або вужчий випадок того самого (банки у фінансовому "
          "секторі); **можливий** — одна організація може належати до обох (банк, що є оператором КІ); **транскордонний** — "
          "акт ЄС і акт України, спільний адресат лише організація з установою в ЄС. «≈» — порівняння робочих і календарних днів.",
          "",
          "Висновок: **суперечність** — для того самого адресата, того самого повідомлення й того самого одержувача акти "
          "вимагають різного; **напруга на практиці** — обов'язки різні, але один робить інший важко здійсненним; **різна "
          "сфера** — різні одержувачі, події або адресати; **те саме, різними словами** — один акт повторює строк іншого.",
          "",
          "| # | Що вимірюється | Акт А | Значення А | Акт Б | Значення Б | Перетин | Висновок |",
          "|---|---|---|---|---|---|---|---|"]
    ov_uk = {"direct": "прямий", "possible": "можливий", "cross-border": "транскордонний"}
    explained = []
    for i, p in enumerate(conf, 1):
        n = note_for(notes, p)
        verdict = VERDICT_UK[n["verdict"]] if n else VERDICT_UK["open"]
        a, b = p["a"], p["b"]
        L.append(f"| {i} | {p['subject']} | {refs(p['acts_a'])} | {fmt(a)}{' ≈' if p['approx'] else ''} | {refs(p['acts_b'])} | {fmt(b)} | "
                 f"{ov_uk[p['overlap']]} | {verdict} |")
        if n:
            explained.append((i, p, n))
    L += ["", "### Пояснення", ""]
    seen = {}
    for i, p, n in explained:
        nid = id(n)
        first = nid not in seen
        seen.setdefault(nid, i)
        a, b = p["a"], p["b"]
        if first:
            L.append(f"**{i}. {p['subject']}: {refs(p['acts_a'])} ({fmt(a)}) і {refs(p['acts_b'])} ({fmt(b)}).** "
                     f"{VERDICT_UK[n['verdict']].capitalize()}. {n['note_uk'].strip()}")
            L.append("")
            row = lambda r: f"`{r['id']}` ({r['provision_id']}: {r['condition_uk'] or r['subject']})"  # noqa: E731
            L.append("Рядки: " + "; ".join(row(r) for r in sorted(p["rows_a"].values(), key=lambda r: r["provision_id"]))
                     + " — і " + "; ".join(row(r) for r in sorted(p["rows_b"].values(), key=lambda r: r["provision_id"])) + ".")
            L.append("")
        else:
            L.append(f"**{i}. {refs(p['acts_a'])} ({fmt(a)}) і {refs(p['acts_b'])} ({fmt(b)}).** Те саме пояснення, що й до № {seen[nid]}.")
            L.append("")
    # where the acts agree: the same subject, kind and value in two or more acts (outside the profiles)
    agree = defaultdict(set)
    for r in rows:
        if act_of(r) not in PROFILE_IDS:
            agree[(r["subject"], r["kind"], r["value"], r["unit"])].add(act_of(r))
    lines = [(k, acts) for k, acts in agree.items() if len(acts) >= 2]
    if lines:
        L += ["### Де акти збігаються", "",
              "Те саме значення для того самого «що вимірюється» у двох і більше актах (поза профілями).", ""]
        for (subj, kind, v, u), acts in sorted(lines, key=lambda x: (x[0][0], float(x[0][2]) * MINUTES.get(x[0][3], 1))):
            L.append(f"- {subj}: {v} {UNIT_UK.get(u, u)} — {refs(acts)}")
        extra = (yaml.safe_load(NOTES.read_text(encoding="utf-8")) or {}).get("agreements_note_uk") if NOTES.exists() else ""
        if extra:
            L += ["", extra.strip()]
        L.append("")
    open_n = sum(1 for p in conf if not note_for(notes, p))
    if open_n:
        L += [f"Без пояснення: {open_n} пар (позначені «не розібрано»); їх варто розібрати людині.", ""]
    L += ["## Як оновити", "",
          "```", "python3 ua/tools/parameters/extract.py      # ua/data/parameters.csv із «Параметра за законом»",
          "python3 ua/tools/parameters/compare.py      # цей файл", "python3 engine/scripts/validate.py              # перевірка", "```", "",
          "CI (`.github/workflows/site.yml`) запускає обидва скрипти з `--check`: якщо `ua/data/parameters.csv` чи цей файл "
          "застаріли, перевірка не проходить.", ""]
    return "\n".join(L)


def main():
    rows = read("parameters.csv")
    text = render(rows)
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding="utf-8") != text:
            raise SystemExit("docs/parameters-conflicts.md is out of date: run python3 ua/tools/parameters/compare.py")
        print("docs/parameters-conflicts.md is up to date")
        return
    OUT.write_text(text, encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
