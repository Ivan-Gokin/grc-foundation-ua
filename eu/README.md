# Акти ЄС / EU acts

Акти ЄС і пропозиції Комісії, однакові для будь-якої країни.

- `data/sources.csv` — реєстр актів; `data/source_relations.csv` — зв'язки між ними; `data/decisions.csv` — тлумачення, на які спираються зіставлення.
- `mappings/eu-law.xlsx` — положення і їх зіставлення з ISO/IEC 27001 і NIST CSF 2.0. Правлять книгу; `.csv` поруч — її читабельна копія, яку пише збірка.
- `corpus/` — тексти з EUR-Lex англійською (© Європейський Союз) і облік, звідки взято кожен. Автентичний лише текст Офіційного вісника ЄС.

Чого тут немає: кого з українських організацій акт стосується (`ua/data/applicability.csv`) і як він потрапляє в українське право (`ua/data/source_relations.csv`, `chains.csv`, `approximation.csv`). Стовпець «Стосується лише» в книзі поки що спирається на коди з `ua/data/sectors.csv`.

Зіставлення за замовчуванням готує ШІ; людина їх ще не вичитала.

---

EU acts and Commission proposals, the same for any country: the register and the links between acts (`data/`), provisions and mappings (`mappings/eu-law.xlsx`; the `.csv` is a generated copy) and texts from EUR-Lex with their ledger (`corpus/`, © European Union; only the Official Journal text is authentic). Whom an act concerns in Ukraine and how it gets into Ukrainian law is in `ua/data/`. «Стосується лише» in the workbook still uses the codes of `ua/data/sectors.csv`. By default, AI drafts the mappings; no person has reviewed them yet.
