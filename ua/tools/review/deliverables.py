"""Build the review deliverables into <repo>/<outdir>/.
usage: deliverables.py <repo> <workspace> <outdir>   (outdir relative to repo, e.g. docs/review-2026-11)
Writes: changes.csv (row-level diff v0 -> now), responses.md (every ruling, grouped by round and segment),
open-issues.md (AUTHOR rulings not superseded, follow-ups, [ПЕРЕВІРИТИ] markers), decisions.md (ledger copy),
author-decisions.md, log.md (rounds), contract.md.
open-issues.md puts the owner's items first: AUTHOR items, owner questions, follow-ups, [ПЕРЕВІРИТИ] markers, frozen
items; then the rows resting on an interpretation and the human check.
Optional (env, off by default):
  REVIEW_MAJORS=1          also write majors.md: every comment a reviewer raised as MAJOR or the chair ruled MAJOR,
                           with the ruling and the action (the response letter to the major comments)
  REVIEW_OWNER_Q=<prefix>  open-issues.md lists the open rows of data/owner_questions.csv whose id starts with the
                           prefix (e.g. H11-Q) right after the AUTHOR items, and each AUTHOR item names its question
  REVIEW_LEDGER_FROM=<s>   copy decisions.md from the first line that starts with <s> (a workspace ledger that
                           begins with an earlier review's rulings)
  REVIEW_LOG=<path>        publish this file as log.md instead of <workspace>/log.md
  <workspace>/frozen.md    if present, a section of open-issues.md after the [ПЕРЕВІРИТИ] markers (frozen or
                           deferred items)
  <workspace>/human_check.md  if present, replaces the default text of the closing «Перевірка людиною» section
  REVIEW_REDACT=<regex>    on every line of responses.md, majors.md, open-issues.md and decisions.md that matches the
                           regex, replace English text quoted from the source (a quoted span of 3+ Latin words, or an
                           unquoted run of 4+ Latin words with English function words) with «[текст вилучено]»:
                           for sources whose text may not be copied into the repo (e.g. NATO documents)"""
import sys, os, json, glob, re, csv, subprocess, shutil, collections
repo, R = sys.argv[1], sys.argv[2]
PERIOD = os.environ.get("REVIEW_PERIOD", "2026-11")  # shown in the headings
out = f"{repo}/{sys.argv[3] if len(sys.argv) > 3 else 'docs/review'}"
HERE = os.path.dirname(os.path.abspath(__file__))
os.makedirs(out, exist_ok=True)
sys.path.insert(0, HERE); import wbio

# 1. change log
subprocess.run([sys.executable, f"{HERE}/changelog.py", repo, f"{R}/v0", f"{out}/changes.csv"], check=True,
               stdout=open(f"{out}/changes-summary.txt", "w"))

# 2. responses
SEGNAME = {"A1": "Закон 80/94", "A2": "ПКМУ 373 + 736", "A": "Закон 80/94, ПКМУ 373, 736", "B": "Наказ Держспецзв'язку 75",
           "C": "НБУ 95", "C1": "НБУ 95 (перша половина)", "C2": "НБУ 95 (друга половина)", "D": "НБУ 43",
           "D1": "НБУ 43 (перша половина)", "D2": "НБУ 43 (друга половина)", "E": "НБУ 88, 64, 67", "E1": "НБУ 88",
           "E2": "НБУ 64 + 67", "F": "НБУ 178, 4, 99", "F1": "НБУ 178", "F2": "НБУ 4 + 99",
           "E2a": "НБУ 64 (перша половина)", "E2b": "НБУ 64 (друга половина) + НБУ 67",
           "A1a": "Закон 80/94 (ст. 1 – ст. 8 ч. 11)", "A1b": "Закон 80/94 (ст. 8 ч. 12 і далі)", "373a": "ПКМУ 373 (p4–p17-2025)",
           "373b": "ПКМУ 373 (p19–p33)", "736": "ПКМУ 736", "Ba": "Наказ 75 (перша половина)", "Bb": "Наказ 75 (друга половина)",
           "Bb2": "Наказ 75 (друга половина, переклади)", "FU": "наскрізні доповнення", "CC": "усі акти", "CC2A": "ПКМУ 373, Наказ 75", "CC2B": "акти НБУ"}
if os.path.exists(f"{R}/segnames.json"):  # this review's segment names (the defaults are those of 2026-11)
    SEGNAME = json.load(open(f"{R}/segnames.json", encoding="utf-8"))
SCOPE = set(json.load(open(f"{R}/scope.json"))) if os.path.exists(f"{R}/scope.json") else None  # acts under review
STAGE = {"sw": "Суцільна звірка умов", "cc": "Фінальна перевірка змінених рядків", "cc2": "Повторна перевірка після фінальної"}
def stage_key(d):
    m = re.fullmatch(r"r(\d+)", d)
    return (0, int(m.group(1))) if m else (1, ["sw", "cc", "cc2"].index(d) if d in ("sw", "cc", "cc2") else 9)
RUL = {"VALID": "прийнято", "CLARIFY": "уточнено", "DOWNGRADE": "знижено до незначного", "INVALID": "відхилено",
       "SETTLED": "вирішено раніше", "AUTHOR": "до рішення автора"}
allr = []
for f in sorted(glob.glob(f"{R}/*/ac_*.jsonl"), key=lambda f: (stage_key(os.path.basename(os.path.dirname(f))), f)):
    rnd = os.path.basename(os.path.dirname(f))
    if not (re.fullmatch(r"r\d+", rnd) or rnd in STAGE):
        continue
    seg = os.path.basename(f)[3:-6]
    for line in open(f, encoding="utf-8"):
        line = line.strip()
        if not line:
            continue
        try:
            r = json.loads(line)
        except Exception:
            continue
        r["_rnd"], r["_seg"] = rnd, seg
        allr.append(r)
with open(f"{out}/responses.md", "w", encoding="utf-8") as fh:
    fh.write(f"# Відповіді на коментарі рецензентів (hostile review, {PERIOD})\n\n"
             "Кожен коментар трьох рецензентів (CISO, GRC-аналітик, регулятор) розглянуто головою секції. "
             "Рішення: прийнято / уточнено / знижено / відхилено / вирішено раніше / до рішення автора. "
             "Ідентифікатори (R<раунд>-<секція>-<номер>) - ті самі, що в примітках до рядків.\n\n")
    cnt = collections.Counter(r.get("ruling") for r in allr)
    fh.write("Разом: " + ", ".join(f"{RUL.get(k, k)} {v}" for k, v in cnt.most_common()) + f" (усього {len(allr)}).\n")
    cur = None
    for r in allr:
        key = (r["_rnd"], r["_seg"])
        if key != cur:
            cur = key
            title = STAGE.get(r['_rnd']) or f"Раунд {r['_rnd'][1:]}"
            fh.write(f"\n## {title}, {SEGNAME.get(r['_seg'], r['_seg'])}\n\n")
        fh.write(f"- **{r.get('rid', '?')}** ({r.get('sev', '')}, {r.get('crit', '')}; {', '.join(r.get('from', []))}) "
                 f"`{r.get('loc', '')[:160]}` — **{RUL.get(r.get('ruling'), r.get('ruling'))}**. "
                 f"{(r.get('rationale') or '').strip()[:700]}"
                 + (f" *Дія:* {(r.get('action') or '').strip()[:500]}" if r.get("action") else "") + "\n")

# 3. open issues
later_text = "\n".join(json.dumps(r, ensure_ascii=False) for r in allr)
AD = next((x for x in (f"{R}/author_decisions.md", f"{R}/dp/author_decisions.md") if os.path.exists(x)), None)
auth_dec = open(AD, encoding="utf-8").read() if AD else ""
author = [r for r in allr if r.get("ruling") == "AUTHOR"]
open_items = []
for r in author:
    rid = r.get("rid", "")
    closed = rid and (rid in auth_dec)
    open_items.append((r, closed))
OQ = os.environ.get("REVIEW_OWNER_Q")
oq_rows = []
if OQ:
    oq_rows = [q for q in csv.DictReader(open(wbio.table(repo, "owner_questions.csv"), encoding="utf-8"))
               if q["id"].startswith(OQ) and q["status"] == "open"]
def oq_of(rid):
    return [q["id"] for q in oq_rows if rid and re.search(rf"(^|[ ;]){re.escape(rid)}($|[ ;])", q["refs"])]
data = wbio.load(repo)
markers = []
for w in data.values():
    for p in w["provisions"]:
        if SCOPE and p["source_id"] not in SCOPE:
            continue
        for f in ("notes", "summary_uk"):
            for m in re.finditer(r"\[ПЕРЕВІРИТИ[^\]]*\]", p.get(f) or ""):
                markers.append((p["id"], "положення", m.group(0)))
    for fw, rr in w["links"].items():
        for r in rr:
            if SCOPE and r["provision_id"].split(":")[0] not in SCOPE:
                continue
            for f in ("notes_uk", "parameter_uk"):
                for m in re.finditer(r"\[ПЕРЕВІРИТИ[^\]]*\]", r.get(f) or ""):
                    markers.append((r["provision_id"], f"{fw} {r['control_id'] or '—'}", m.group(0)))
seen = set(); um = []
for x in markers:
    if (x[0], x[2]) in seen:
        continue
    seen.add((x[0], x[2])); um.append(x)
grounds = collections.Counter()
for w in data.values():
    for p in w["provisions"]:
        if p.get("grounds") not in (None, "", "text"): grounds[p["grounds"]] += 1
    for rr in w["links"].values():
        for r in rr:
            if r.get("grounds") not in (None, "", "text"): grounds[r["grounds"]] += 1
sec = iter(range(1, 20))
with open(f"{out}/open-issues.md", "w", encoding="utf-8") as fh:
    fh.write(f"# Відкриті питання після рецензії ({PERIOD})\n\n")
    fh.write(f"## {next(sec)}. Питання до автора, які рецензія не могла вирішити\n\n")
    for r, closed in open_items:
        if closed:
            continue
        q = oq_of(r.get("rid"))
        fh.write(f"- **{r.get('rid')}** `{r.get('loc', '')[:140]}`: {(r.get('action') or r.get('rationale') or '').strip()[:600]}"
                 + (f" → питання власнику {', '.join(q)}" if q else "") + "\n")
    if OQ:
        fh.write(f"\n## {next(sec)}. Відкриті питання власнику ({len(oq_rows)}; data/owner_questions.csv, id {OQ}…)\n\n"
                 "Власник відповідає в data/owner_questions.csv (status, decision_uk, decided); після відповіді рядки, названі в питанні, виправляють, а позначки [ПЕРЕВІРИТИ] знімають.\n\n")
        for q in oq_rows:
            fh.write(f"- **{q['id']}** ({q['kind']}; `{q['act']}`" + (f" {q['provisions']}" if q['provisions'] else "") + f"): {q['question_uk']}"
                     + (f" *Підстава:* {q['basis_uk']}" if q['basis_uk'] else "") + (f" *Звідки:* {q['refs']}" if q['refs'] else "") + "\n")
    fu = f"{R}/r6/followups.md"
    if os.path.exists(fu):
        fh.write(f"\n## {next(sec)}. Наскрізні питання, виявлені в раунді 6\n\n" + open(fu, encoding="utf-8").read() + "\n")
    fu7 = f"{R}/r7/followups.md"
    if os.path.exists(fu7):
        fh.write(f"\n## {next(sec)}. Наскрізні питання, виявлені в раунді 7\n\n" + open(fu7, encoding="utf-8").read() + "\n")
    fu8 = f"{R}/r8/followups.md"
    if os.path.exists(fu8):
        fh.write(f"\n## {next(sec)}. Наскрізні питання, виявлені в раунді 8\n\n" + open(fu8, encoding="utf-8").read() + "\n")
    np_ = f"{R}/next_phase.md"
    if os.path.exists(np_):
        fh.write(f"\n## {next(sec)}. Наступна фаза (ПКМУ 1533, 1799, 1281, 518, 205)\n\n" + open(np_, encoding="utf-8").read() + "\n")
    fh.write(f"\n## {next(sec)}. Позначки [ПЕРЕВІРИТИ] у даних ({len(um)})\n\n")
    for pid, where, m in um:
        fh.write(f"- `{pid}` ({where}): {m[:300]}\n")
    fz = f"{R}/frozen.md"
    if os.path.exists(fz):
        fh.write(f"\n## {next(sec)}. " + open(fz, encoding="utf-8").read().strip() + "\n")
    fh.write(f"\n## {next(sec)}. Рядки, що спираються на тлумачення (поле «Підстава»)\n\n"
             + ", ".join(f"{k}: {v}" for k, v in sorted(grounds.items())) +
             ". Тлумачення записані один раз у data/decisions.csv; рядки посилаються на них у стовпці «Рішення». Коли регулятор опублікує позицію, додайте її як рішення виду regulator і замініть посилання.\n")
    hc = f"{R}/human_check.md"
    fh.write(f"\n## {next(sec)}. Перевірка людиною\n\n" + (open(hc, encoding="utf-8").read().strip() + "\n" if os.path.exists(hc) else
             "Усі зіставлення, змінені або додані ШІ, мають статус «ШІ (не вичитано)». "
             "Вибірка з 50 рядків для юриста: `lawyer-sample.xlsx`.\n"))

# 4. response letter to the major comments (optional)
if os.environ.get("REVIEW_MAJORS"):
    revsev = {}
    def raised_major(r):
        who = []
        for ref in r.get("from", []):
            persona, _, n = ref.partition("#")
            key = (r["_rnd"], r["_seg"], persona)
            if key not in revsev:
                fp = f"{R}/{r['_rnd']}/rev_{r['_seg']}_{persona}.jsonl"
                lines = [l for l in open(fp, encoding="utf-8") if l.strip()] if os.path.exists(fp) else []
                revsev[key] = [json.loads(l).get("sev") for l in lines]
            if n.isdigit() and 0 < int(n) <= len(revsev[key]) and revsev[key][int(n) - 1] == "MAJOR":
                who.append(persona)
        return list(dict.fromkeys(who))
    maj = [(r, raised_major(r)) for r in allr]
    maj = [(r, w) for r, w in maj if w or r.get("sev") == "MAJOR"]
    valid = lambda r: r.get("sev") == "MAJOR" and r.get("ruling") in ("VALID", "CLARIFY")
    with open(f"{out}/majors.md", "w", encoding="utf-8") as fh:
        fh.write(f"# Лист-відповідь на суттєві зауваження (hostile review, {PERIOD})\n\n"
                 "Кожне зауваження, яке рецензент подав як суттєве (MAJOR) або голова секції визнав суттєвим, з рішенням голови і дією. "
                 "«Дійсне суттєве» — рішення прийнято чи уточнено і рівень MAJOR після рішення голови; лише такі рахуються для зупинки. "
                 "Повний перелік усіх рішень — responses.md.\n\n")
        per = collections.OrderedDict()
        for r, w in maj:
            per.setdefault(r["_rnd"], [0, 0])[0] += 1
            per[r["_rnd"]][1] += valid(r)
        fh.write("| Раунд | Суттєвих (подано чи визнано) | Дійсних суттєвих |\n|---|---|---|\n")
        for k, (a, b) in per.items():
            fh.write(f"| {STAGE.get(k) or k[1:]} | {a} | {b} |\n")
        cur = None
        for r, w in maj:
            key = (r["_rnd"], r["_seg"])
            if key != cur:
                cur = key
                title = STAGE.get(r['_rnd']) or f"Раунд {r['_rnd'][1:]}"
                fh.write(f"\n## {title}, {SEGNAME.get(r['_seg'], r['_seg'])}\n\n")
            raised = f"подав як MAJOR: {', '.join(w)}" if w else "MAJOR за рішенням голови"
            fh.write(f"- **{r.get('rid', '?')}** ({r.get('crit', '')}; {raised}; рівень після рішення: {r.get('sev', '')}) "
                     f"`{r.get('loc', '')[:160]}` — **{RUL.get(r.get('ruling'), r.get('ruling'))}**. "
                     f"{(r.get('rationale') or '').strip()[:700]}"
                     + (f" *Дія:* {(r.get('action') or '').strip()[:500]}" if r.get("action") else "") + "\n")
    print(f"majors {len(maj)}; valid {sum(valid(r) for r, _ in maj)}")
for name in ("decisions.md", "log.md", "contract.md"):
    shutil.copy(os.environ.get("REVIEW_LOG", f"{R}/log.md") if name == "log.md" else f"{R}/{name}", f"{out}/{name}")
LF = os.environ.get("REVIEW_LEDGER_FROM")
if LF:
    led = open(f"{R}/decisions.md", encoding="utf-8").read().split("\n")
    i = next(i for i, l in enumerate(led) if l.startswith(LF))
    open(f"{out}/decisions.md", "w", encoding="utf-8").write("\n".join(led[i:]))
if AD and not SCOPE: shutil.copy(AD, f"{out}/author-decisions.md")
RX = os.environ.get("REVIEW_REDACT")
if RX:
    RED = "[текст вилучено]"
    FUNC = re.compile(r"\b(the|of|and|shall|should|by|to|be|in|for|with|are|is|or|on|that|may|which|has|have|been|at|as|an|a|its|their|where|when|not|from|into|than|any|all|each|such)\b", re.I)
    quoted = re.compile(r"([«\"“])([^«»\"“”\n]{1,600}?)([»\"”])")
    TOK = r"\(?[A-Za-z][A-Za-z'’\-/]*[,.;:)]?"
    run = re.compile(rf"(?<![\w/%.\-]){TOK}(?:\s+{TOK}){{3,}}")
    OWN = {"ciso", "grc", "reg", "all", "grounds", "assumption", "decisions", "regulator", "text", "parameter", "notes",
           "set", "link", "prov", "op", "ops", "append", "del", "add", "uk", "en", "summary", "ref", "applies", "to"}
    def lower_words(t):  # source words, not the review's own field and persona names
        return [w for w in re.findall(r"\b[a-z][a-z'’\-]+\b", t) if w not in OWN]
    def red_line(line):
        def q(m):
            body = m.group(2)
            lw = re.findall(r"[A-Za-z]{2,}", body)
            cyr = len(re.findall(r"[А-Яа-яІіЇїЄєҐґ]", body))
            if len(lw) >= 3 and sum(map(len, lw)) > 2 * cyr and len(lower_words(body)) >= 2:
                return f"{m.group(1)}{RED}{m.group(3)}"
            return m.group(0)
        line = quoted.sub(q, line)
        return run.sub(lambda m: RED if FUNC.search(m.group(0)) or len(lower_words(m.group(0))) >= 3 else m.group(0), line)
    n = 0
    for name in ("responses.md", "majors.md", "open-issues.md", "decisions.md"):
        fp = f"{out}/{name}"
        if not os.path.exists(fp):
            continue
        lines = open(fp, encoding="utf-8").read().split("\n")
        new = [red_line(l) if re.search(RX, l) else l for l in lines]
        n += sum(a != b for a, b in zip(lines, new))
        open(fp, "w", encoding="utf-8").write("\n".join(new))
    print(f"redacted lines {n}")
print(f"responses {len(allr)}; open AUTHOR {sum(1 for _, c in open_items if not c)}; markers {len(um)}; grounds {dict(grounds)}")
