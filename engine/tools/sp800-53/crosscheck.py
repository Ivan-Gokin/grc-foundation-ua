#!/usr/bin/env python3
"""Cross-check of the act → ISO/IEC 27001 and act → NIST CSF mappings through the NIST crosswalks (issues #132, #161).

A provision is mapped to both frameworks directly, never one from the other (docs/BLUEPRINT.md §3.5). NIST publishes two
links that go through SP 800-53: CSF 2.0 → SP 800-53 and SP 800-53 → ISO 27001. Joined, and read backwards as well, they
tell which ISO controls and which CSF subcategories share an SP 800-53 control. So each mapping of a provision can be
compared with the provision's mappings to the other framework:

  supported    NIST links the control to at least one control the provision has in the other framework
  policy_only  it does so only through the «policy and procedures» controls (AC-1, AT-1 …), which link almost everything
  unsupported  no link: a person should look at this row before the others
  no_path      nothing to compare: NIST never links this control to the other framework, or the provision has no
               mapping there

This is a check, not a source: it never adds, changes or approves a mapping. «Unsupported» is not «wrong» (the NIST files
are sparse and have no relationship types) and «supported» is not «right» (both mappings mostly come from one AI).

Inputs: engine/catalogs/sp800-53/map_csf-2.0_sp800-53r5.csv and map_sp800-53r5_iso27001-2022.csv (written by derive.py), <country>/mappings/*.xlsx.
Outputs (sorted, rerunnable):
  <country>/data/sp800-53/crosscheck.csv   the unsupported rows, the most unusual first:
      usual_support  share of this control's other rows that are supported; a high share makes the exception worth a look
      no_overlap     yes when none of the provision's mappings is supported
      has            the provision's controls in the other framework
      nist_expects   the controls NIST links to this one there
      decision       REG-EU-01 when the link comes from ENISA's mapping table; these rows are last
  <country>/data/sp800-53/crosscheck_missing.csv   the reverse check: controls a provision may lack. NIST links a CSF subcategory to
                                 about nine ISO controls, so its links alone suggest far too much. A control is listed
                                 only when NIST links it to one the provision has (not just through «policy and
                                 procedures») and at least USUAL of the other provisions with that one have both:
      usual_pair     that share, the highest one when several controls of the provision suggest it
      via            the provision's controls that suggest it
      act_has        yes when another provision of the same act has the control: then the reader's SoA or profile lacks
                     nothing, and the row only shows how the act's controls are spread; the «no» rows come first
  docs/crosscheck.md             the counts, and the agreement expected by chance

Usage:
  python3 engine/tools/sp800-53/crosscheck.py           write the files and print the counts
  python3 engine/tools/sp800-53/crosscheck.py --check   fail if a file is not what the inputs give
"""
import csv
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
from paths import COUNTRY, DATA, DOCS  # noqa: E402
sys.path.insert(0, str(Path(__file__).resolve().parent))
import mapdata  # noqa: E402
from derive import to_csv  # noqa: E402

D = DATA / "sp800-53"
CSF, ISO = "csf-2.0", "iso27001-2022"
OTHER = {CSF: ISO, ISO: CSF}
NAMES = {CSF: "NIST CSF 2.0", ISO: "ISO/IEC 27001:2022"}
VERDICTS = ["supported", "policy_only", "unsupported", "no_path"]
# links taken from ENISA's mapping table cite this decision; there NIST disagrees with ENISA, not with an AI draft, so
# these rows go last
PUBLISHED = "REG-EU-01"
USUAL = 0.7     # the reverse check: how often two linked controls must go together in the other provisions
MIN_ROWS = 10   # and in how many other provisions at least


def rows_of(path):
    with open(path, encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


def crosswalk():
    """{framework: {control: {control of the other framework: the SP 800-53 controls they share}}}, both directions."""
    by_sp = defaultdict(lambda: (set(), set()))
    for r in rows_of(D / "map_csf-2.0_sp800-53r5.csv"):
        by_sp[r["sp800_53_id"]][0].add(r["csf_id"])
    for r in rows_of(D / "map_sp800-53r5_iso27001-2022.csv"):
        by_sp[r["sp800_53_id"]][1].add(r["iso_id"])
    links = {CSF: defaultdict(lambda: defaultdict(set)), ISO: defaultdict(lambda: defaultdict(set))}
    for sp, (csfs, isos) in by_sp.items():
        for c in csfs:
            for i in isos:
                links[CSF][c][i].add(sp)
                links[ISO][i][c].add(sp)
    return links


def verdict(linked, others):
    """linked: {control of the other framework: shared SP 800-53 controls}; others: what the provision has there."""
    if not linked or not others:
        return "no_path"
    shared = set().union(*(linked.get(o, set()) for o in others))
    if not shared:
        return "unsupported"
    return "policy_only" if all(s.endswith("-1") for s in shared) else "supported"


def compute():
    links = crosswalk()
    frameworks = [r["id"] for r in rows_of(DATA / "frameworks.csv")]
    provisions, mappings, errors = mapdata.read_all(frameworks)
    if errors:
        sys.exit("mappings: " + "; ".join(errors[:5]))
    enisa = {(m["provision_id"], m["framework_id"], m["control_id"]) for m in mappings if PUBLISHED in m["decisions"]}
    prov = defaultdict(lambda: {CSF: set(), ISO: set()})
    for m in mappings:
        if m["framework_id"] in OTHER and m["control_id"] not in mapdata.NONE_CONTROL and m["relationship"] != "no_relationship":
            prov[m["provision_id"]][m["framework_id"]].add(m["control_id"])
    out = [(p, fw, c, verdict(links[fw].get(c), prov[p][OTHER[fw]])) for p in sorted(prov) for fw in (ISO, CSF) for c in sorted(prov[p][fw])]
    return links, prov, out, {p["id"]: p["source_id"] for p in provisions}, enisa


def chance(links, prov, out, fw):
    """Share of the checkable rows that would be supported if each were set against the controls of every provision in turn."""
    sides = Counter(frozenset(v[OTHER[fw]]) for v in prov.values() if v[OTHER[fw]])
    total = sum(sides.values())
    hit = {}
    for _, f, c, v in out:
        if f == fw and v != "no_path" and c not in hit:
            hit[c] = sum(n for s, n in sides.items() if verdict(links[fw][c], s) == "supported") / total
    rows = [hit[c] for _, f, c, v in out if f == fw and v != "no_path"]
    return sum(rows) / len(rows)


def queue(links, prov, out, enisa):
    seen, good, per_prov = Counter(), Counter(), defaultdict(set)
    for p, fw, c, v in out:
        if v != "no_path":
            seen[fw, c] += 1
            good[fw, c] += v != "unsupported"
            per_prov[p].add(v)
    rows = []
    for p, fw, c, v in out:
        if v != "unsupported":
            continue
        # this row is left out; one imaginary supported and one unsupported row keep a control with few rows off the top
        usual = (good[fw, c] + 1) / (seen[fw, c] - 1 + 2)
        rows.append((p, fw, c, f"{usual:.2f}", "yes" if per_prov[p] == {"unsupported"} else "no",
                     " ".join(sorted(prov[p][OTHER[fw]])), " ".join(sorted(links[fw][c])), PUBLISHED if (p, fw, c) in enisa else ""))
    rows.sort(key=lambda r: (r[7] != "", -float(r[3]), r[4] != "yes", r[0], r[1], r[2]))
    return rows


def missing(links, prov, act, enisa):
    """(rows, candidates): the controls the reverse check finds absent, and {framework: [present, all]} candidates."""
    both = {p: v for p, v in prov.items() if v[CSF] and v[ISO]}
    from_enisa = {p for p, _, _ in enisa}
    in_act = {(act[p], fw, c) for p, v in prov.items() for fw in v for c in v[fw]}
    rows, seen = [], {ISO: [0, 0], CSF: [0, 0]}
    for fw in (CSF, ISO):
        have, pair = Counter(), Counter()
        for v in both.values():
            for c in v[fw]:
                have[c] += 1
                pair.update((c, o) for o in v[OTHER[fw]])
        for p, v in both.items():
            found = {}
            for c in v[fw]:
                if have[c] - 1 < MIN_ROWS:
                    continue
                for o, shared in links[fw].get(c, {}).items():
                    share = (pair[c, o] - (o in v[OTHER[fw]])) / (have[c] - 1)
                    if share >= USUAL and not all(x.endswith("-1") for x in shared):
                        found.setdefault(o, []).append((share, c))
            for o, via in found.items():
                present = o in v[OTHER[fw]]
                seen[OTHER[fw]][0] += present
                seen[OTHER[fw]][1] += 1
                if not present:
                    rows.append((p, OTHER[fw], o, f"{max(via)[0]:.2f}", " ".join(sorted(c for _, c in via)),
                                 "yes" if (act[p], OTHER[fw], o) in in_act else "no",
                                 PUBLISHED if p in from_enisa else ""))
    rows.sort(key=lambda r: (r[6] != "", r[5] == "yes", -float(r[3]), r[0], r[1], r[2]))
    return rows, seen


def report(links, prov, out, act, enisa, rows, absent, seen):
    refs = {r["id"]: r["short_ref_uk"] for r in rows_of(DATA / "sources.csv")}
    n = {fw: Counter(v for _, f, _, v in out if f == fw) for fw in (ISO, CSF)}
    pct = lambda a, b: f"{100 * a / b:.0f}%"
    t = ["# Перехресна перевірка зіставлень через кросволки NIST", "",
         "_Згенеровано `engine/tools/sp800-53/crosscheck.py`. Не редагуйте вручну: змініть зіставлення і запустіть скрипт знову._", "",
         "Кожне положення зіставлено з ISO/IEC 27001 і NIST CSF 2.0 окремо. NIST публікує два зв'язки через SP 800-53: "
         "CSF 2.0 → SP 800-53 і SP 800-53 → ISO 27001. Якщо з'єднати їх і прочитати в обидва боки, видно, які заходи ISO і "
         "підкатегорії CSF мають спільний захід SP 800-53. Так зіставлення положення з одним фреймворком перевіряє "
         "зіставлення з іншим.", "",
         "**Це підказка, з чого почати вичитку, а не оцінка правильності.** «Без опори» не означає «помилка»: файли NIST "
         "неповні й не мають типів відношень. «З опорою» не означає «правильно»: обидва зіставлення здебільшого чернетки "
         "одного ШІ, і він міг знати ті самі таблиці NIST. "
         "Перевірка нічого не змінює і нічого не блокує.", "",
         "## Підсумок", "",
         "| | " + " | ".join(NAMES[fw] for fw in (ISO, CSF)) + " |", "|---|---:|---:|"]
    label = {"supported": "З опорою: NIST пов'язує захід з іншим зіставленням цього положення",
             "policy_only": "Лише через заходи «політика та процедури» (AC-1, AT-1…): слабка опора",
             "unsupported": "Без опори: переглянути першими",
             "no_path": "Немає з чим порівняти: NIST не пов'язує цей захід з іншим фреймворком або положення там не зіставлено"}
    t += [f"| {label[v]} | " + " | ".join(str(n[fw][v]) for fw in (ISO, CSF)) + " |" for v in VERDICTS]
    share = {fw: (n[fw]["supported"], sum(n[fw].values()) - n[fw]["no_path"]) for fw in (ISO, CSF)}
    t += ["| **Частка з опорою серед тих, які можна порівняти** | " + " | ".join(f"**{pct(*share[fw])}**" for fw in (ISO, CSF)) + " |",
          "| Стільки збіглося б випадково | " + " | ".join(f"{100 * chance(links, prov, out, fw):.0f}%" for fw in (ISO, CSF)) + " |", "",
          "Випадковий рівень — це частка, яку дала б та сама перевірка, якби зіставлення кожного положення порівнювали із "
          "зіставленнями довільного іншого положення.", "",
          f"Положень, у яких жодне зіставлення не має опори: {len({r[0] for r in rows if r[4] == 'yes'})}.", "",
          "## Черга на вичитку", "",
          f"`{COUNTRY.name}/data/sp800-53/crosscheck.csv`: {len(rows)} рядків без опори. Угорі ті, де розбіжність найнезвичніша: цей захід в "
          "інших положеннях зазвичай має опору (`usual_support`). Стовпець `has` — що положення має в іншому фреймворку, "
          "`nist_expects` — чого очікував би NIST.", "",
          "Рядки з `decision` стоять у кінці. Їхні зв'язки взято з таблиці ENISA за рішенням укладача (REG-EU-01), "
          "тож тут розходяться NIST і ENISA, а не NIST і чернетка ШІ.", "",
          "## Зворотна перевірка: чого може бракувати", "",
          f"`{COUNTRY.name}/data/sp800-53/crosscheck_missing.csv`: {len(absent)} заходів, яких положення не має, хоча їх варто було б очікувати. "
          f"З них {sum(r[5] == 'yes' for r in absent)} має інше положення того самого акта (`act_has` = yes): для читача це не "
          f"прогалина. Решту, {sum(r[5] == 'no' for r in absent)}, не має весь акт; ці рядки вгорі, з них і починати. "
          "Самих зв'язків NIST для цього замало: одна підкатегорія CSF веде приблизно до дев'яти заходів ISO. Тому рядок "
          "потрапляє сюди, лише якщо NIST пов'язує цей захід із тим, який положення вже має (`via`), і щонайменше "
          f"{USUAL:.0%} інших положень із `via` мають обидва (`usual_pair`).", "",
          "Серед таких очікуваних заходів у зіставленнях уже є "
          + " і ".join(f"{pct(*seen[fw])} для {NAMES[fw]}" for fw in (ISO, CSF)) + ". Решта — винятки: часто виправдані, бо "
          "положення вужче за звичайне, а інколи справді пропущені. Додавати захід можна, лише якщо цього вимагає текст акта.", "",
          "## Акти з найбільшою часткою рядків без опори", "",
          "Акти, у яких можна порівняти щонайменше 30 зіставлень.", "", "| Акт | Без опори | Усього | Частка |", "|---|---:|---:|---:|"]
    total, bad = Counter(), Counter()
    from_enisa = {act[p] for p, _, _ in enisa}
    for p, _, _, v in out:
        if v != "no_path":
            total[act[p]] += 1
            bad[act[p]] += v == "unsupported"
    top = sorted((s for s in total if total[s] >= 30), key=lambda s: (-bad[s] / total[s], s))[:10]
    t += [f"| {refs[s]}{" (зв'язки з таблиці ENISA)" if s in from_enisa else ""} | {bad[s]} | {total[s]} | {pct(bad[s], total[s])} |" for s in top]
    return "\n".join(t) + "\n"


def main(check):
    links, prov, out, act, enisa = compute()
    rows = queue(links, prov, out, enisa)
    absent, seen = missing(links, prov, act, enisa)
    files = {D / "crosscheck.csv": to_csv(["provision_id", "framework_id", "control_id", "usual_support", "no_overlap", "has",
                                           "nist_expects", "decision"], rows),
             DOCS / "crosscheck.md": report(links, prov, out, act, enisa, rows, absent, seen),
             D / "crosscheck_missing.csv": to_csv(["provision_id", "framework_id", "control_id", "usual_pair", "via", "act_has", "decision"], absent)}
    stale = [p for p, text in files.items() if not p.exists() or p.read_text(encoding="utf-8") != text]
    if check:
        if stale:
            sys.exit("out of date (run python3 engine/tools/sp800-53/crosscheck.py): " + ", ".join(p.name for p in stale))
        return
    for p in stale:
        p.write_text(files[p], encoding="utf-8")
    for fw in (ISO, CSF):
        n = Counter(v for _, f, _, v in out if f == fw)
        print(f"{NAMES[fw]}: " + ", ".join(f"{v} {n[v]}" for v in VERDICTS)
              + f"; reverse: {seen[fw][1] - seen[fw][0]} of {seen[fw][1]} expected controls are absent")
    print("written: " + (", ".join(p.name for p in stale) or "nothing changed"))


if __name__ == "__main__":
    main("--check" in sys.argv[1:])
