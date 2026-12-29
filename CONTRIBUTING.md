# Як долучитися / Contributing

Повний порядок супроводу: [docs/BLUEPRINT.uk.md](docs/BLUEPRINT.uk.md), розділ 4.
Full procedure: [docs/BLUEPRINT.md](docs/BLUEPRINT.md), section 4.

## Коротко / In short

0. **Рецензія зіставлень** не потребує Excel чи терміналу: на сайті «Як долучитися → Рецензувати зіставлення» оберіть акт, позначте рядки й надішліть рецензію через GitHub (її засвідчує ваш логін як автора PR). Сайт відкриє GitHub із готовим файлом у `ua/reviews/` (формат: [ua/reviews/README.md](ua/reviews/README.md)).
   **Reviewing mappings** needs no Excel or terminal: on the site, How to contribute → Review mappings, pick an act, mark the rows and send the review through GitHub (it is attributed to you as the pull request author). The site opens GitHub with the file for `ua/reviews/` ready (format: [ua/reviews/README.md](ua/reviews/README.md)).

1. Одна зміна - один pull request: новий акт, зміна статусу, нові положення або зіставлення.
   One change per pull request: a new act, a status change, new provisions or mappings.
2. **Зіставлення** редагуйте в Excel у `ua/mappings/*.xlsx`: аркуш «Вимоги» і аркуш стандарту (`iso27001-2022`, `csf-2.0`). Підказки - у примітках до заголовків, значення - у випадних списках. Без терміналу: на GitHub відкрийте файл → «Download raw file», змініть, завантажте з тією самою назвою («Add file → Upload files») і зробіть commit; помилки покаже вкладка Actions. Поруч із кожною книгою лежить її читабельна копія `ua/mappings/<книга>.csv`: її оновлює CI, вручну не редагуйте; у pull request саме в ній видно, які рядки змінилися.
   Edit **mappings** in Excel in `ua/mappings/*.xlsx`: the «Вимоги» sheet and the framework sheet. The header notes explain each column; fixed values come from drop-down lists. Without a terminal: on GitHub open the file → "Download raw file", edit it, upload it under the same name ("Add file → Upload files") and commit; the Actions tab shows any errors. Next to each workbook is its readable copy, `ua/mappings/<workbook>.csv`: CI updates it, do not edit it; in a pull request it shows which rows changed.
3. **Решту даних** редагуйте в CSV у `ua/data/` (UTF-8 без BOM; в Excel - лише через імпорт з UTF-8). Ідентифікатори і `eli` постійні. Новий акт отримує наступний вільний `register_no`; акти ЄС - `scope=reference`; зв'язки в `source_relations.csv` - властивості ELI (`based_on`, `amends`, `repeals`, `transposes`...).
   Акти ЄС, НАТО й міжнародні договори лежать в окремих папках `eu/`, `nato/`, `intl/`, влаштованих так само: `data/`, `mappings/`, `corpus/`. Кого акт стосується, записано там само (`data/applicability.csv`) словами, придатними для будь-якої країни; що він означає для України — в `ua/data/additions/`, як потрапляє в українське право — в `ua/data/`.
   Edit **everything else** in the CSV files in `ua/data/` (UTF-8, no BOM). IDs and `eli` are permanent. A new act takes the next free `register_no`; EU acts get `scope=reference`; links in `source_relations.csv` are ELI properties.
   EU acts, NATO documents and treaties stand in folders of their own, `eu/`, `nato/` and `intl/`, laid out the same way: `data/`, `mappings/`, `corpus/`. Whom an act concerns is there too (`data/applicability.csv`), in words that fit any country; what it means for Ukraine is in `ua/data/additions/`, how it gets into Ukrainian law in `ua/data/`.
4. Нове зіставлення має статус «чернетка», згенероване ШІ - «ШІ (не вичитано)». «Перевірено» ставить друга людина і вписує себе в «Хто перевірив».
   New mappings are drafts, AI-generated ones «ШІ (не вичитано)». A second person sets «перевірено» and fills in «Хто перевірив».
   Якщо рядок спирається на тлумачення, а не прямо на текст акта, запишіть тлумачення один раз у `ua/data/decisions.csv` (ідентифікатор, вид, статус, дата, текст) і впишіть його ідентифікатор у стовпець «Рішення» кожного такого рядка.
   If a row rests on an interpretation rather than the act text, write it once in `ua/data/decisions.csv` (id, kind, status, date, text) and put its id in the «Рішення» column of every such row.
5. Не вставляйте текст ISO: лише ідентифікатори та власні формулювання.
   Do not paste ISO text: identifiers and your own wording only.

Якщо у вас немає права запису, GitHub зробить вашу копію репозиторію (fork), а зміну оформить як pull request. Читабельні копії `ua/mappings/*.csv` у ньому можуть лишитися старими: перевірка лише попередить про це, а після злиття CI оновить їх сам.
If you have no write access, GitHub makes your copy of the repository (a fork) and turns the change into a pull request. The readable copies `ua/mappings/*.csv` in it may stay out of date: the check only warns, and CI updates them after the merge.

Перевірка запускається автоматично; локально (Python 3.12+, Node.js 18+) / The check runs automatically; locally (Python 3.12+, Node.js 18+):

```
pip install openpyxl pyyaml
python3 engine/scripts/validate.py --stats
python3 engine/scripts/build.py && python3 engine/scripts/serve.py   # http://localhost:8000
node engine/scripts/test_soa.js
```

Важить рядок `0 errors`. Попередження (зараз їх близько 27) — відомі відкриті питання, зокрема рішення, що чекають на власника; нове попередження після вашої зміни варто прочитати.
What matters is `0 errors`. The warnings (about 27 now) are known open items, such as decisions awaiting the owner; read any new warning your change adds.

`test_soa.js` порівнює положення про застосовність шести контрольних профілів з еталоном `ua/tests/golden/soa.json`. Якщо ваша зміна даних має змінити SoA (нове зіставлення, нова застосовність), запустіть `node engine/scripts/test_soa.js --update` і закомітьте еталон: його diff у pull request показує, що зміна дає читачам. Зміна схеми чи коду еталона не змінює.
`test_soa.js` compares the SoA of six control profiles with `ua/tests/golden/soa.json`. If your data change is meant to change the SoA (a new mapping, new applicability), run `node engine/scripts/test_soa.js --update` and commit the file: its diff in the pull request shows what the change does for readers. A change of schema or code leaves it unchanged.

Є шаблони issue для нового чи зміненого акта та для помилки в зіставленні.
There are issue templates for a new or changed act and for a wrong mapping.

## Нові коди типів суб'єктів / New sector codes

Коди, спільні для будь-якої країни, лежать в `engine/catalogs/sectors.csv`, коди ЄС і НАТО — в `eu/data/` і `nato/data/`, українські коди й українські пояснення до спільних — в `ua/data/additions/sectors.csv`. Новий код додає лише власник і лише тоді, коли його окремо називають щонайменше два акти і поєднанням наявних кодів (`public-sector+state-secrets`) його не виразити. Код належить до одного виміру (група в `sector_groups.csv`). Якщо код має з'явитися в анкеті кроку 1, додайте відповідь у `ua/data/questionnaire.csv`.
Codes any country can use are in `engine/catalogs/sectors.csv`, those of the EU and NATO in `eu/data/` and `nato/data/`, Ukrainian codes and the Ukrainian wording of shared ones in `ua/data/additions/sectors.csv`. A new code is added only by the owner, and only when at least two acts name it separately and no combination of existing codes expresses it. A code belongs to one dimension (its group in `sector_groups.csv`). To offer it in the step-1 questionnaire, add an answer to `ua/data/questionnaire.csv`.
