#!/usr/bin/env python3
"""Offline test of ua/tools/caselaw/edrsr.py on a small archive made here in the layout of the register's open data:
which rows are kept, that texts come only from the open-data host, and that the first refusal ends the run. Then the
check of the cards (cards.py) on a card made here: it has to notice an invented quote, a wrong point, case or date."""
import io
import sys
import tempfile
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools" / "caselaw"))
import cards  # noqa: E402
import edrsr  # noqa: E402

problems = []


def expect(name, got, want):
    if got != want:
        problems.append(f"{name}: expected {want!r}, got {got!r}")


def tsv(head, *rows):
    return "\n".join("\t".join(f'"{c}"' for c in r) for r in ([head] + list(rows))) + "\n"


HOST = "http://od.reyestr.court.gov.ua/files/1/"
files = {
    "cause_categories.csv": tsv(["category_code", "name"],
                                ["10", "Несанкціоновані дії з інформацією, яка оброблюється в електронно-обчислювальних машинах (комп'ютерах)"],
                                ["11", "Зловживання владою або службовим становищем"], ["12", "Поділ спільного майна"],
                                ["13", "Здійснення незаконного доступу до інформації в інформаційних (автоматизованих) системах, незаконне "
                                       "виготовлення чи розповсюдження копій баз даних інформаційних (автоматизованих) систем"]),
    "judgment_forms.csv": tsv(["judgment_code", "name"], ["1", "Вирок"], ["2", "Постанова"], ["5", "Ухвала"]),
    "instances.csv": tsv(["instance_code", "name"], ["1", "Касаційна"], ["2", "Апеляційна"], ["3", "Перша"]),
    "courts.csv": tsv(["court_code", "name", "instance_code", "region_code"], ["985", "Касаційний кримінальний суд", "1", "0"], ["100", "Районний суд", "3", "1"]),
    "documents.csv": tsv(["doc_id", "court_code", "judgment_code", "justice_kind", "category_code", "cause_num", "adjudication_date", "receipt_date", "judge", "doc_url", "status", "date_publ"],
                         *[[i, court, form, "2", cat, case, date + " 00:00:00+02", "", "", url, "1", ""] for i, court, form, cat, case, date, url in [
                             ("1", "100", "1", "10", "1/1/25", "2025-03-01", HOST + "a.rtf"),      # verdict
                             ("2", "100", "5", "10", "1/2/25", "2025-03-01", HOST + "b.rtf"),      # ruling: no
                             ("3", "985", "2", "10", "1/3/25", "2025-03-02", HOST + "c.rtf"),      # review
                             ("4", "100", "2", "10", "1/4/25", "2025-03-02", HOST + "d.rtf"),      # first instance «Постанова»: no
                             ("5", "100", "1", "11", "1/5/25", "2025-03-02", HOST + "e.rtf"),      # Art. 364: no
                             ("6", "985", "2", "12", "490/7829/23", "2025-07-02", HOST + "f.rtf"),  # listed case
                             ("7", "985", "5", "12", "490/7829/23", "2025-05-02", HOST + "g.rtf"),  # the case, another date: no
                             ("8", "985", "2", "13", "1/8/25", "2025-03-02", HOST + "h.rtf"),      # an administrative offence: no
                         ]]),
}
buf = io.BytesIO()
with zipfile.ZipFile(buf, "w") as z:
    for name, text in files.items():
        z.writestr(name, text)

cases = edrsr.read_cases()
expect("cases.csv", len(cases), 13)
with zipfile.ZipFile(buf) as z:
    rows = list(edrsr.select(z, 2025, cases))
expect("kept", [(r["doc_id"], r["why"]) for r in rows], [("1", "verdict"), ("3", "review"), ("6", "case")])


class Answer(io.BytesIO):
    def __init__(self, body, url):
        super().__init__(body)
        self.url = url

    def geturl(self):
        return self.url


def answering(pages):
    asked = []

    def ask(url, timeout=0):
        asked.append(url)
        return Answer(*pages(url))
    edrsr.ask = ask
    return asked


with tempfile.TemporaryDirectory() as tmp:
    out = Path(tmp)
    asked = answering(lambda url: (b"{\\rtf1 text}", url))
    expect("all given", edrsr.fetch(rows, out, 10, pause=0), "")
    expect("the listed case first", asked, [HOST + "f.rtf", HOST + "c.rtf", HOST + "a.rtf"])
    expect("files", sorted(p.name for p in (out / "texts").iterdir()), ["1.rtf", "3.rtf", "6.rtf"])
    for name, pages in {"a page": lambda url: (b"<html>check</html>", url),
                        "a redirect": lambda url: (b"{\\rtf1 x}", "https://reyestr.court.gov.ua/Review/1")}.items():
        asked = answering(pages)
        stopped = edrsr.fetch(rows, out, 10, pause=0)
        expect(f"{name} ends the run", (bool(stopped), len(asked)), (True, 1))
    asked = answering(lambda url: (b"{\\rtf1 x}", url))
    other = [dict(rows[0], doc_url="https://reyestr.court.gov.ua/Review/1")]
    expect("the register's own site is not asked", (bool(edrsr.fetch(other, out, 1, pause=0)), asked), (True, []))

text = "ПОСТАНОВА\n01 березня 2025 року\nсправа № 1/2/25\n9.1. Перше.\n9.2. Суд\nвважає копію доказом. 9.3. Третє."
good = {"id": "ua-court-7", "cause_num": "1/2/25", "court": "ВП ВС", "adjudicated": "2025-03-01", "scenario": "1",
        "url": "https://reyestr.court.gov.ua/Review/7", "outcome_uk": "x", "question_uk": "x", "quote": "Суд вважає копію доказом",
        "quote_place": "п. 9.2", "quote_by": "supreme_court", "missing_uk": "", "lesson_uk": "x", "controls": "A.5.28",
        "effect": "confirms", "weight": "considered", "later_practice": "not_checked", "status": "ai_draft"}


def wrong(change, body=text):
    card = {**good, **change}
    return len(cards.problems(card, body, {"A.5.28"}, {("1/2/25", "2025-03-01"), ("1/2/26", "2025-03-01"), ("1/2/25", "2025-03-02")}))


expect("a good card", wrong({}), 0)
for name, change in {"an invented quote": {"quote": "Суд не вважає копію доказом", "quote_place": "без нумерації"}, "another point": {"quote_place": "п. 9.1"},
                     "a later point": {"quote_place": "п. 9.3"}, "another case": {"cause_num": "1/2/26"}, "another date": {"adjudicated": "2025-03-02"},
                     "an unknown control": {"controls": "A.9.99"}, "a lower court's finding as a view": {"quote_by": "lower_courts"}}.items():
    expect(name, wrong(change), 1)
expect("no text", wrong({}, None), 1)

print("case law from open data: " + ("ok" if not problems else "; ".join(problems)))
sys.exit(1 if problems else 0)
