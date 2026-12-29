#!/usr/bin/env python3
"""The cards of court decisions, ua/data/case_law.csv (issue #168): every quote is in the decision's text, word for word.

A card says what a court decided, what the losing side lacked and which controls that concerns. It is a layer of its
own: it makes no control mandatory and changes no Statement of Applicability. AI drafts the cards («ai_draft»), so this
check is what stands between a card and an invented quote: a card whose text is not in ua/corpus/ua/court/, or whose
quote, case number or date is not in that text, fails. It cannot tell whether the lesson drawn from the quote is right.

  python3 ua/tools/caselaw/cards.py
"""
import csv
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "engine" / "scripts"))
from paths import CORPUS, DATA  # noqa: E402

MONTHS = "січня лютого березня квітня травня червня липня серпня вересня жовтня листопада грудня".split()
ALLOWED = {
    "quote_by": {"supreme_court", "lower_courts"},  # whose words: the Supreme Court's own, or a finding it only upheld
    "effect": {"confirms", "narrows", "evidence", "open"},
    "weight": {"considered", "parties"},  # a view other courts take into account, or it settles this dispute only
    "later_practice": {"not_checked", "stands", "departed"},
    "status": {"ai_draft", "reviewed"},
}
REQUIRED = ["id", "cause_num", "court", "adjudicated", "scenario", "url", "outcome_uk", "question_uk", "quote", "quote_place", "lesson_uk", "controls"]


def flat(text):
    return re.sub(r"\s+", " ", text.replace("\xa0", " ")).strip()


def rows(path):
    with open(path, encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


def problems(card, text, controls, listed):
    """What is wrong with one card; text is the decision's, or None when it is not in the corpus."""
    out = [f"{f} is empty" for f in REQUIRED if not card[f].strip()]
    out += [f"{f}: '{card[f]}' is not one of {', '.join(sorted(v))}" for f, v in ALLOWED.items() if card[f] not in v]
    if not re.fullmatch(r"ua-court-\d+", card["id"]) or card["url"] != "https://reyestr.court.gov.ua/Review/" + card["id"].rpartition("-")[2]:
        out.append("id is ua-court-<number in the court register>, and url leads to the same number")
    out += [f"unknown control {c}" for c in card["controls"].split(";") if c not in controls]
    if (card["cause_num"], card["adjudicated"]) not in listed:
        out.append("not in cases.csv")
    if card["quote_by"] == "lower_courts" and card["weight"] != "parties":
        out.append("a finding of the lower courts is not a view of the Supreme Court: weight must be 'parties'")
    if text is None:
        return out + ["no text of the decision in the corpus"]
    text = flat(text)
    if flat(card["quote"]) not in text:
        out.append("the quote is not in the decision's text")
    point = re.fullmatch(r"п\. ([\d.]+)", card["quote_place"])
    if point and not re.search(rf"(?<![\d.]){re.escape(point[1])}\. (?:(?!(?<![\d.]){re.escape(following(point[1]))}\. ).)*{re.escape(flat(card['quote']))}", text):
        out.append(f"the quote is not in {card['quote_place']}")
    if card["cause_num"] not in text:
        out.append("the case number is not in the text")
    y, m, d = card["adjudicated"].split("-")
    if not re.search(rf"\b0?{int(d)} {MONTHS[int(m) - 1]} {y}|\b{d}\.{m}\.{y}", text[:1500]):
        out.append("the date is not at the head of the text")
    return out


def following(point):
    """The number of the next point: 79 -> 80, 9.40 -> 9.41."""
    head, _, last = point.rpartition(".")
    return f"{head}.{int(last) + 1}" if head else str(int(last) + 1)


def main():
    cards = rows(DATA / "case_law.csv")
    controls = {r["id"] for r in rows(DATA / "controls_iso27001-2022.csv")}
    listed = {(r["cause_num"], r["adjudication_date"]) for r in rows(Path(__file__).resolve().parent / "cases.csv")}
    files = {r["source_id"]: CORPUS / r["file"] for r in rows(CORPUS / "index.csv") if r["text"] == "published"}
    bad = 0
    for card in cards:
        body = files[card["id"]].read_text(encoding="utf-8").split("---\n", 2)[2] if card["id"] in files else None
        for p in problems(card, body, controls, listed):
            bad += 1
            print(f"ERROR: case_law.csv {card['id']} ({card['cause_num']}): {p}")
    ids = [c["id"] for c in cards]
    if len(set(ids)) != len(ids):
        bad += 1
        print("ERROR: case_law.csv: a decision has two cards")
    print(f"case law: {len(cards)} cards, {bad} errors")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
