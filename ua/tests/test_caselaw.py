#!/usr/bin/env python3
"""Offline test of ua/tools/caselaw/edrsr.py on a small archive made here in the layout of the register's open data:
which rows are kept, that texts come only from the open-data host, and that the first refusal ends the run."""
import io
import sys
import tempfile
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools" / "caselaw"))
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
                                ["11", "Зловживання владою або службовим становищем"], ["12", "Поділ спільного майна"]),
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
                         ]]),
}
buf = io.BytesIO()
with zipfile.ZipFile(buf, "w") as z:
    for name, text in files.items():
        z.writestr(name, text)

cases = edrsr.read_cases()
expect("cases.csv", len(cases), 9)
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

print("case law from open data: " + ("ok" if not problems else "; ".join(problems)))
sys.exit(1 if problems else 0)
