# Корпус текстів і облік джерел

Тут лежать тексти документів з реєстру (`ua/data/sources.csv`), з яких складено зіставлення, і облік того, звідки кожен текст узято. Мета — щоб за кожним рядком у `ua/mappings/*.xlsx` можна було відкрити саме ту редакцію, яку читали, і перевірити, що копія та сама.

[English below](#text-corpus-and-source-ledger)

## Що тут є

- `index.csv` — облік: один рядок на кожну отриману копію (документ може мати кілька файлів: наказ і додатки до нього).
- `ua/<група>/<id>[.<частина>].md` — тексти українських актів: заголовок YAML з тими самими полями, далі текст.
  Групи: `law` (закони), `president` (укази), `cmu` (постанови й розпорядження КМУ), `nbu` (НБУ), `ssscip` (накази Держспецзв'язку), `ndtzi` (НД ТЗІ), `other` (інші органи), `bills` (законопроєкти), `court` (рішення судів).
- `ua/<група>/<id>.docx` — робочі копії у Word для НД ТЗІ 3.6-006-24 і наказів № 409/2025, № 419/2025 та № 843/2025 (базові профілі). Таблиці, стовпці яких загубилися під час витягування з PDF, у них відновлено, а в НД ТЗІ є й рисунки. НД ТЗІ та накази № 409 і № 419 звірено з оригінальними PDF, sha256 яких записано в обліку; № 843 — лише з витягнутим текстом. Явні описки в шифрах заходів НД ТЗІ виправлено (наприклад, «CM 10» → «CM-10»). Це не офіційне видання: для цитування беріть оригінал за посиланням в обліку. `ua/tools/corpus/corpus.py` їх не створює і не перевіряє, тож після нової редакції документа їх треба оновити окремо.
- `intl/corpus/` у корені репозиторію — міжнародні договори України в офіційному українському тексті з zakon.rada.gov.ua.
- `eu/corpus/` — акти ЄС і пропозиції Комісії англійською з EUR-Lex: текст, опублікований в Офіційному віснику (`.oj`, або без частини), а для актів зі змінами — ще й поточна зведена редакція (`.consolidated`). Автентичний лише текст Офіційного вісника; зведена редакція — довідкова.
- `nato/corpus/` — лише облік документів НАТО, без текстів.
- У кожної з цих трьох папок свій `index.csv`; `corpus.py` і сайт читають їх разом з українським. У стовпці `file` шлях починається з назви папки: `eu/eu-reg-2016-679.md` — це `eu/corpus/eu-reg-2016-679.md`.
- Таблиця обліку для людей (`sources-ledger.xlsx`, у формі переліку власника) і `corpus-index.csv` генеруються під час збирання сайту і лежать у `_site/data/`. Редагуються лише `ua/data/sources.csv` і `ua/corpus/index.csv`.

## Що сюди можна класти

Лише тексти, які публічно **і** законно доступні з офіційних джерел:

| Що | Чи публікуємо текст | Чому |
|---|---|---|
| Закони, укази, постанови й розпорядження КМУ, постанови НБУ, накази органів, НД ТЗІ, офіційні переклади міжнародних договорів | так | офіційні документи законодавчого й адміністративного характеру та їх офіційні переклади не є об'єктами авторського права (ст. 434 Цивільного кодексу України). Джерело — zakon.rada.gov.ua (офіційний вебпортал парламенту), cip.gov.ua, bank.gov.ua |
| Акти ЄС і пропозиції Комісії (EUR-Lex) | так | повторне використання дозволено з посиланням на джерело (рішення Комісії 2011/833/EU): джерело — `retrieved_from` в обліку; автентичний лише текст в Офіційному віснику ЄС |
| Рішення судів, на які спирається картка в `ua/data/case_law.csv` | так | офіційні документи судового характеру; закон дозволяє поширювати їх в електронній формі (ч. 2 ст. 2 Закону «Про доступ до судових рішень»). Джерело — відкриті дані ЄДРСР. Люди у справі для карток не потрібні: імена, які реєстр приховав («ОСОБА_1»), не відновлюємо, а ті, які він залишив відкритими (сторони, підприємці, директори, слідчі, свідки), замінюємо так само перед тим, як додати текст, і пишемо про це на його початку та в `note`. Суддів і представників сторін не змінюємо. Повних текстів вироків місцевих судів не зберігаємо |
| Документи НАТО (навіть несекретні й опубліковані) | **ні, лише облік** | умов їх повторного поширення не знайдено; копії часто лежать на сайтах національних органів безпеки, а не на nato.int. Облік фіксує, звідки саме взято копію |
| Стандарти Держспецзв'язку (СТД, тип `ssscip_std`) | **ні, лише облік** | безкоштовно доступні на csi.cip.gov.ua, але право власності на них належить державі в особі органу стандартизації — ДНДІ ТКЗІ (ПКМУ № 1424, Порядок п. 4); облік фіксує хеш отриманого PDF і посилання на каталог |
| Законопроєкти | **ні, лише облік** | законопроєкт ще не є актом органу влади, тож виняток зі ст. 434 ЦК на нього не поширюється; облік веде на картку законопроєкту на itd.rada.gov.ua, без копії й хешу |
| Стандарти: ДСТУ, ISO/IEC, ВСТ | **ні** | тексти стандартів продаються, навіть якщо копію можна знайти в мережі; ВСТ мають обмежений доступ |
| Документи «ДСК», таємні, з обмеженим доступом (`text_access` ≠ `public`) | **ні** | — |

`ua/tools/corpus/corpus.py check` (запускається в CI) не пропустить текст стандарту, документа НАТО чи документа з обмеженим доступом, файл без рядка в обліку і рядок без хешу, дати чи адреси.

## Поля обліку (`index.csv`)

| Поле | Що означає |
|---|---|
| `source_id` | id з `ua/data/sources.csv`; для рішення суду — з `ua/data/case_law.csv` |
| `part` | частина, якщо файлів кілька: id вкладення на cip.gov.ua, номер постанови НБУ, що змінює положення |
| `file` | шлях до тексту в `ua/corpus/` (порожньо для «лише облік») |
| `title` | назва |
| `url` | офіційне посилання на документ |
| `retrieved_from` | звідки саме отримано файл, з якого витягнуто текст (друкована версія на zakon.rada, вкладення на cip.gov.ua, сайт національного органу для документів НАТО) |
| `retrieved` | дата отримання, РРРР-ММ-ДД |
| `edition` | редакція: для zakon.rada — «ред. ДД.ММ.РРРР, підстава — …» зі сторінки |
| `sha256` | хеш оригінального файлу; оригінали в репозиторії не зберігаються, хеш дає змогу перевірити, що інша копія та сама. Порожній лише в рядку «лише облік» без копії (законопроєкти) |
| `format` | формат оригіналу: html, docx, pdf, doc, rtf, txt |
| `text` | `published` — текст у корпусі; `metadata` — лише облік |
| `note` | примітка: чому лише облік, розбіжність редакцій тощо |

## Як додати або оновити текст

```bash
# сторінка друку з zakon.rada.gov.ua, збережена браузером
python3 ua/tools/corpus/corpus.py add ua-cmu-943-2020 943-2020-п.html \
    --url https://zakon.rada.gov.ua/laws/show/943-2020-п \
    --from https://zakon.rada.gov.ua/laws/show/943-2020-п/print
# вкладення наказу на cip.gov.ua (кілька файлів — з --part)
python3 ua/tools/corpus/corpus.py add ua-ssscip-627-2024 77017-dodatok.docx --part 77017 \
    --url https://cip.gov.ua/ua/news/... --from "https://cip.gov.ua/services/cm/api/attachment/download?id=77017"
# документ НАТО: лише облік
python3 ua/tools/corpus/corpus.py add nato-c-m-2002-49-rev1 C-M2002-49.pdf --text metadata \
    --url https://... --from https://www.nbf.hu/docs/C-M(2002)49-REV1.pdf
python3 ua/tools/corpus/corpus.py check
```

`add` витягує текст (сторінка друку zakon.rada — від назви органу до «Постійна адреса»; сторінка EUR-Lex; docx; pdf через `pdftotext`, а скан — з `--ocr` через tesseract з українською моделлю, і такий текст позначається в обліку як розпізнаний; doc через LibreOffice), сам знаходить редакцію на сторінці zakon.rada, рахує хеш і перезаписує рядок цього документа (і частини) в обліку. Нова редакція — новий коміт: історія git показує, що змінилося в тексті. Документ має бути в реєстрі до того, як його текст потрапить сюди.

Сайти zakon.rada.gov.ua, cip.gov.ua і bank.gov.ua не віддають сторінки скриптам, тож файли зберігаються браузером, а потім передаються в `add`.

## Як перевірити, чи не змінилися тексти

Закладка «Кресленик: оновити корпус» (встановлюється зі сторінки `<сайт>/tools/corpus-refresh.html`, код — `ua/tools/corpus/refresh.js`) працює у вашому браузері на zakon.rada.gov.ua або cip.gov.ua: бере перелік текстів (`data/corpus-refresh.json` на сайті, або вбудований у закладку), по одному з паузою 5–9 с завантажує ті, що віддає цей сайт, і порівнює з обліком: сторінки друку zakon.rada — за рядком «Редакція від…», файли cip.gov.ua — за хешем. Змінені (або всі) файли разом із `manifest.json` вона зберігає в zip. На сторінці перевірки чи блокування закладка зупиняється й нічого не обходить.

```bash
python3 ua/tools/corpus/corpus.py import kreslenyk-refresh-zakon-2026-12-20.zip           # що змінилося і скільки положень на цьому стоїть
python3 ua/tools/corpus/corpus.py import kreslenyk-refresh-zakon-2026-12-20.zip --apply   # оновити тексти в ua/corpus/
```

Після `--apply` перегляньте `git diff ua/corpus/`, звірте зіставлення змінених актів з новою редакцією і оновіть їх `checked_edition` у `ua/data/sources.csv`.

## Інша країна

Проєкт для іншої юрисдикції замінює `ua/data/` (реєстр), `ua/mappings/` і `ua/corpus/`; `engine/scripts/` і сайт працюють як є. Групи тек — у `GROUP` в `ua/tools/corpus/corpus.py` (тип документа з `source_types.csv` → тека), правила «лише облік» і «без тексту» — у `METADATA_ONLY_TYPES` і `NO_TEXT_TYPES`. Перевірте, які документи у вашій країні не охороняються авторським правом, і запишіть це в таблицю вище.

---

# Text corpus and source ledger

The texts of the register's documents that the mappings were made from, and a ledger of where each text came from, so that every row in `ua/mappings/*.xlsx` can be traced to the edition that was read and the copy can be checked.

- `index.csv` is the ledger: one row per copy obtained (an order and its annexes are several rows).
- `ua/<group>/<id>[.<part>].md` holds the Ukrainian texts, with a YAML header carrying the ledger fields.
- `eu/corpus/`, `intl/corpus/` and `nato/corpus/` at the top of the repository hold the EU texts, the official Ukrainian texts of international agreements, and the ledger of NATO documents (no texts). Each has its own `index.csv`, read together with this one; a path in `file` starts with the folder: `eu/eu-reg-2016-679.md` is `eu/corpus/eu-reg-2016-679.md`.
- `ua/<group>/<id>.docx` holds working copies in Word of NDTZI 3.6-006-24 and Orders No. 409/2025, 419/2025 and 843/2025 (the baseline profiles), with the table columns that were lost in the PDF extraction restored and, for the NDTZI, the figures. The NDTZI and Orders 409 and 419 were checked against the original PDFs whose sha256 is in the ledger; Order 843 only against the extracted text. Obvious typos in the NDTZI's control codes are corrected (for example "CM 10" → "CM-10"). They are not an official edition: quote the original linked in the ledger. `ua/tools/corpus/corpus.py` neither makes nor checks them, so a new edition of a document means updating them separately.
- The build writes a human-readable ledger, `_site/data/sources-ledger.xlsx` (laid out like the owner's list of acts, one sheet per document group), and `_site/data/corpus-index.csv`. Only `ua/data/sources.csv` and `ua/corpus/index.csv` are edited.

**What may go in:** only texts that are public and may lawfully be republished, from official sources. Ukrainian laws, decrees, resolutions, NBU acts, orders, NDTZI and official translations of treaties are official documents and are not subject to copyright (Civil Code of Ukraine, Art. 434). EU acts and Commission proposals (in English, from EUR-Lex: the Official Journal text and, for amended acts, the current consolidated version) may be reused with acknowledgement (Commission Decision 2011/833/EU); only the Official Journal text is authentic. **Court decisions** go in only for the cards in `ua/data/case_law.csv`, from the open data of the court register, without the names of people: those the register has replaced («ОСОБА_1») are not restored, those it left open are replaced the same way, with a note at the head of the text; judges and representatives stay. **NATO documents are ledger-only** (`text=metadata`): no reuse terms were found, and copies often come from national security authorities' sites rather than nato.int; the ledger records which. **SSSCIP standards (СТД) are ledger-only too:** they are free on csi.cip.gov.ua, but the state owns them through ДНДІ ТКЗІ (CMU Resolution No. 1424, Procedure item 4). **Standards (DSTU, ISO/IEC, VST) and restricted documents never go in.** Bills are ledger-only too, pointing to their card on itd.rada.gov.ua without a copy: a bill is not yet an act of a state body. `ua/tools/corpus/corpus.py check` enforces this in CI.

**Adding a text:** `python3 ua/tools/corpus/corpus.py add <source_id> <file> --url <official URL> [--from <where the file came from>] [--part <part>] [--text metadata] [--ocr]` (`--ocr` for a scanned PDF: tesseract with the Ukrainian model; the ledger marks the text as OCR), then `check`. It extracts the text (zakon.rada print page, docx, pdf, doc), reads the edition from the zakon.rada page, hashes the original and replaces that document's row. A new edition is a new commit. The original files are not kept; their sha256 is.

**Another country** replaces `ua/data/`, `ua/mappings/` and `ua/corpus/` and keeps `engine/scripts/` and the site. The folder per document type, and which types are ledger-only or never get text, are set in `GROUP`, `METADATA_ONLY_TYPES` and `NO_TEXT_TYPES` in `ua/tools/corpus/corpus.py`.

**Checking whether texts have changed:** the "Кресленик: оновити корпус" bookmarklet (installed from `<site>/tools/corpus-refresh.html`; code in `ua/tools/corpus/refresh.js`) runs in your own browser on zakon.rada.gov.ua or cip.gov.ua. It fetches the texts that site serves, one at a time with a 5–9 s pause, compares print pages by their «Редакція від…» line and cip.gov.ua files by hash, and saves the changed (or all) files with `manifest.json` in a zip; on a check or block page it stops. `python3 ua/tools/corpus/corpus.py import ZIP` reports what changed and how many provisions rest on it; `--apply` updates `ua/corpus/`. Then check the mappings of the changed acts and their `checked_edition` in `ua/data/sources.csv`.
