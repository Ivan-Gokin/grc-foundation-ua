# Requirements: how they are kept

What ISMS Kreslenyk is for, written so that it holds for any country. Two things implement the use cases today: the engine, and
the data of Ukraine. The use cases do not depend on either. Three kinds of text, each with its own home and its own
pace of change:

| Text | Where | Changes |
| --- | --- | --- |
| **Use cases**: who comes, what they want to get done, how we know it works | [`use-cases.csv`](use-cases.csv), one row each; to read: [`use-cases.md`](use-cases.md) | rarely; by pull request, agreed by the owner |
| **User stories**: one deliverable slice of a use case | GitHub issues, titled `[UC-B4] …` | often; closed when done, never copied here |
| **Examples**: what a use case looks like with one country's acts | [`examples/`](examples/), a file per country | with that country's data |

The reasoning behind the product (what a pack is, why a row is locked, what a baseline is) is in
[`../CONCEPTS.md`](../CONCEPTS.md). Field-level formats are in [`engine/spec/`](../../engine/spec/).

## Editing

Edit `use-cases.csv` in Excel, LibreOffice or on GitHub, then run `python3 engine/scripts/use_cases.py`. It checks the table and
writes `use-cases.md`. Do not edit `use-cases.md` by hand. In Excel, save as "CSV UTF-8".

| Column | Holds |
| --- | --- |
| `id` | permanent, such as `UC-B4` |
| `group` | Build, Baselines, Review, Study, Maintain or Integrate. The order of rows is the order of priority |
| `title`, `story` | what the user gets done; "As a …, I want …, so that …" |
| `built` | `yes`, `partly` or `no` |
| `agreed` | the date the owner agreed it, or `proposed` |
| `checks` | names from `engine/scripts/check.sh`, or `by hand`, separated by `;` |
| `issues` | issue numbers, separated by `;` |
| `criteria_met`, `criteria_open` | what can be checked and holds, and what does not hold yet; one per line in the cell (Alt+Enter) |

## Rules

1. **No country in the use cases or in `CONCEPTS.md`.** No names of states, regulators, national acts or EU acts. If a use
   case cannot be written without one, it is an example or a pack's data. When the engine and the national data move to
   separate repositories, the use cases go with the engine and `examples/ua.md` goes with the Ukrainian data.
2. **Ids are permanent.** The id of a dropped use case is not used again; it goes to "Declined" below.
3. **Criteria are things you can check**, not intentions. `built = yes` means none is open and at least one check is named.
4. **A pull request that changes what a user can do changes the use case too**, in the same pull request.

CI runs `python3 engine/scripts/use_cases.py --check` through `engine/scripts/check.sh`. It also fails when `use-cases.md` is out of
date. The table replaces the `user-stories.md` and `traceability.yaml` planned in `docs/BLUEPRINT_V2.md` §1.

## Later

Ideas with a place in the backlog, not use cases yet.

| Idea | Serves | Where |
| --- | --- | --- |
| Whole attack campaigns, and the measures that break several paths at once | UC-B4, UC-B6 | #164 |
| Watching acts, drafts and court practice for changes | UC-M2 | #167, #168 |
| Crosswalks to more frameworks and to another country's catalogue | UC-S1, UC-I2 | #165, #190 |
| Testing part of the data in a graph model where a control traces back to the risk that justifies it | UC-B6, UC-I1 | no issue |

## Declined

| Idea | Why | When |
| --- | --- | --- |
| Access for AI assistants through an MCP server (US-3.1 to US-3.3) | Owner's decision; the open files (UC-I1) can be read by any assistant | 2026-12-16, #157 |

## Ids used earlier

The agreed list in #149 and the epics in `docs/BLUEPRINT_V2.md` §7 are covered here as follows.

| Earlier | Here |
| --- | --- |
| А1–А8 | UC-B1 to UC-B8 |
| Г1–Г5 | UC-R1 to UC-R5 |
| В1–В5 | UC-S1 to UC-S5 |
| Б1, Б2 | UC-M1, UC-M2 |
| US-1.1 | UC-B1 |
| US-1.2 | UC-B1, UC-B3, UC-S4 |
| US-1.3 | UC-B7, UC-B8 |
| US-1.4 | UC-B5, UC-B6 |
| US-1.5 | UC-B7, UC-B9 |
| US-2.1, US-2.2 | UC-I2 |
| US-2.3 | UC-B8, UC-S6 |
| US-3.1–US-3.3 | declined |
| US-4.1, US-4.2 | UC-R2, UC-R4 |
| US-5.1 | UC-M2 |
| US-5.2 | no use case: it is how the data is kept sound, see `docs/BLUEPRINT_V2.md` §6 |
| US-5.3 | UC-R5, UC-S5 |
