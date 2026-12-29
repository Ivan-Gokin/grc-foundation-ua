# Акти ЄС / EU acts

Акти ЄС і пропозиції Комісії, однакові для будь-якої країни.

- `data/sources.csv` — реєстр актів; `data/source_relations.csv` — зв'язки між ними; `data/applicability.csv` — кого вони стосуються; `data/sectors.csv` — коди ринку ЄС (`eu-…`); `data/decisions.csv` — тлумачення, на які спираються рядки.
- `mappings/eu-law.xlsx` — положення і їх зіставлення з ISO/IEC 27001 і NIST CSF 2.0. Правлять книгу; `.csv` поруч — її читабельна копія, яку пише збірка.
- `corpus/` — тексти з EUR-Lex англійською (© Європейський Союз) і облік, звідки взято кожен. Автентичний лише текст Офіційного вісника ЄС.

Папка не залежить від жодної країни: її рядки посилаються лише на каталоги двигуна й спільні папки. Що акт означає для української організації, додає `ua/data/additions/`; як він потрапляє в українське право — `ua/data/source_relations.csv`, `chains.csv`, `approximation.csv`.

Зіставлення за замовчуванням готує ШІ; людина їх ще не вичитала.

---

EU acts and Commission proposals, the same for any country: the register, the links between acts, whom they concern, the EU market codes and the decisions (`data/`), provisions and mappings (`mappings/eu-law.xlsx`; the `.csv` is a generated copy) and texts from EUR-Lex with their ledger (`corpus/`, © European Union; only the Official Journal text is authentic). The folder depends on no country: its rows point only at the engine's catalogues and the shared folders. What an act means for a Ukrainian organisation is added in `ua/data/additions/`; how it gets into Ukrainian law is in `ua/data/`. By default, AI drafts the mappings; no person has reviewed them yet.
