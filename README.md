# Кресленик СУІБ / ISMS Kreslenyk

«Кресленик» — українською «креслення, blueprint». / *Kreslenyk* is Ukrainian for "blueprint".

[Українською](#українською) | [English](#english)

## Українською

Відкритий довідник вимог кібербезпеки для організацій, що працюють в Україні: від «які акти мене стосуються» до заготовки положення про застосовність (SoA).

**Сайт:** https://isms-kreslenyk.github.io/

- **Застосовність, а не просто перелік.** Дайте відповіді про організацію, і сайт відбере акти, які для вас обов'язкові, та пояснить чому. У реєстрі закони, постанови, накази, правила НБУ, акти ЄС і публічні документи НАТО. Скільки їх і скільки опрацьовано, показують лічильники на [сторінці актів](https://isms-kreslenyk.github.io/sources).
- **Вимоги, зіставлені зі стандартами.** Положення актів зіставлено з ISO/IEC 27001:2022 та NIST CSF 2.0. Для інформаційних систем є профіль NIST SP 800-53.
- **Строки поруч.** Строки повідомлення, зберігання й перегляду з різних актів зведено в одну таблицю, тож розбіжності видно одразу.
- **Документи.** Переліки того, що мають містити план реагування та інші обов'язкові документи.
- **Відкриті формати.** Excel, CSV, JSON-LD, OSCAL, бібліотеки для CISO Assistant і постійне посилання на кожне положення.
- **Ваші відповіді лишаються у вас.** Усе рахує браузер: без сервера, реєстрації й аналітики.
- **Чесно про якість.** Майже всі зіставлення підготував ШІ. Вони мають позначку «ШІ (не вичитано)», доки їх не перевірить людина.

Навіщо це: вимоги законів мають бути даними, які можна перевірити, порівняти й імпортувати, а не файлами, які кожен фахівець перечитує заново.

**Допоможіть вичитати.** Зіставлень понад десять тисяч: одній людині стільки не звірити. [Оберіть акт зі своєї галузі](https://isms-kreslenyk.github.io/review#step=pick) й перевірте 10 зіставлень просто в браузері, це 15–20 хвилин.

Числа — за версією даних `data-2026.12.29`. Як побудовано дані, описано в [методиці](https://isms-kreslenyk.github.io/method). Це довідковий інструмент, а не юридична консультація.

### Дані для аналізу

Для pandas, SQL, Power Query чи імпорту в GRC-системи беріть дві нормалізовані таблиці, а не призначені для людей `ua/mappings/*.csv`/`.xlsx`, де текст вимоги стоїть лише в першому рядку положення:

- [`data/provisions.csv`](https://isms-kreslenyk.github.io/data/provisions.csv) — одне положення — один рядок (`id`, `source_id`, `ref_uk`, `summary_uk`, `provision_type`, `applies_to`, `act_condition_uk`);
- [`data/mappings.csv`](https://isms-kreslenyk.github.io/data/mappings.csv) — одне зіставлення — один рядок (`provision_id`, `framework_id`, `control_id`, `relationship`, `coverage`, `parameter_uk`, `review_status`).

З'єднання: `mappings.provision_id = provisions.id`, наприклад `pd.read_csv(".../mappings.csv").merge(pd.read_csv(".../provisions.csv"), left_on="provision_id", right_on="id")`. Опис полів — [`ua/data/datapackage.json`](https://isms-kreslenyk.github.io/data/datapackage.json); обидва файли збирає `engine/scripts/build.py`, у git їх немає. Без JavaScript: [сторінки актів](https://isms-kreslenyk.github.io/laws/) з постійним посиланням на кожне положення (`laws/<акт>/#<код>`) і [`llms.txt`](https://isms-kreslenyk.github.io/llms.txt) для ШІ-агентів.

**З архіву версії** (реліз на GitHub або Zenodo). В архіві лежать джерела, з яких таблиці збираються однією командою, без git і без інтернету. Потрібен Python 3.10 або новіший:

```bash
pip install openpyxl pyyaml
GRC_FETCH_PUBLISHED=0 python3 engine/scripts/build.py
```

За хвилину-дві в `_site/data/` з'являться `provisions.csv`, `mappings.csv`, `isms-kreslenyk.xlsx` (усе в одному файлі Excel) і бібліотеки для CISO Assistant, а в `_site/` — увесь сайт. Без Node.js сторінки збираються без тексту для браузерів з вимкненим JavaScript; на дані це не впливає.

Цей файл далі — для тих, хто супроводжує репозиторій.

### Супровід

- **Для кого це, навіщо і чому так влаштовано** (для будь-якої країни, англійською): [`docs/CONCEPTS.md`](docs/CONCEPTS.md), [`docs/requirements/use-cases.md`](docs/requirements/use-cases.md).
- **Що де лежить і як влаштовано дані:** [`docs/BLUEPRINT.uk.md`](docs/BLUEPRINT.uk.md).
- **Як відтворити проєкт для іншої країни** (технічне рішення, розгортання, стандарти й нотації, робота з Claude, рецензування, інтеграція з GRC-системами): [`docs/REUSE.md`](docs/REUSE.md), англійською; інструменти рецензування — [`ua/tools/review/`](ua/tools/review/README.md).
- **Як внести зміни** (зіставлення в Excel, решта даних у CSV, перевірка й локальне збирання): [`CONTRIBUTING.md`](CONTRIBUTING.md).
- **Пакети юрисдикцій** — стандартний формат обміну, який збирає збірка (`_site/packs/`, по пакету на юрисдикцію, переклади окремими таблицями): [`engine/spec/pack-v0.md`](engine/spec/pack-v0.md). **Еталонний SoA** (`node engine/scripts/test_soa.js`) перевіряє, що зміна даних чи схеми не змінює положення про застосовність контрольних профілів, якщо цього не задумано.
- **Публікація.** Кожна зміна в `main` перевіряється і публікується на GitHub Pages автоматично (`.github/workflows/site.yml`, джерело Pages: GitHub Actions); pull request лише перевіряється. Зібраний сайт зберігається з кожним запуском: Actions → запуск → Artifacts → `site`.
- **Сайт відкрито для пошукових систем (з 27 грудня 2026 року).** Це вмикає одне поле в `ua/data/meta.json`: `"indexing": "index"`. За `noindex` збірка (`engine/scripts/build.py` → `engine/scripts/static_pages.py`) закриває все назад: банер на кожній сторінці, `<meta name="robots">` і `robots.txt`, що забороняє обхід. Зіставлення й далі позначено «ШІ (не вичитано)», доки їх не перевірить людина. Кожна сторінка має власні назву, опис і текст без JavaScript (`ua/site/pages.json`), посібники мають сторінки в `read/`. Що зробити в Search Console — у [`docs/findability-audit.md`](docs/findability-audit.md).
- **Розділ «Загрози» позначено «у роботі»:** `"scenarios": "preview"` у `ua/data/meta.json`. `"on"` знімає позначку, `"off"` прибирає розділ. Сценарії й ризики лежать в `ua/data/threats.yaml`, факти про групи беруться з [Бекета](https://github.com/Ivan-Gokin/beket) командою `ua/tools/threats/update.py`; правила — в [`ua/scenarios/README.md`](ua/scenarios/README.md). Назви технік і можливості інструментів: MITRE ATT&CK, © The MITRE Corporation, з її дозволу.
- **Історія даних**, зокрема звідки вони походять і які зіставлення згенерував ШІ: [`CHANGELOG.md`](CHANGELOG.md).
- **Безпека:** як повідомити про вразливість і як перевірити завантажені файли (`data/SHA256SUMS`, `gh attestation verify`): [`SECURITY.md`](SECURITY.md).

### Ліцензія

Дві ліцензії, обидві дозволяють використовувати, змінювати і поширювати проєкт, зокрема комерційно:

- **код** — [Apache-2.0](LICENSE): `engine/scripts/`, `engine/tools/`, `ua/tools/`, `engine/assets/js/`, `engine/assets/css/`, `ua/site/`, `.github/`;
- **дані й тексти** — [CC BY 4.0](LICENSE-DATA): усе інше, зокрема `ua/data/`, `ua/mappings/`, `ua/content/`, `ua/scenarios/`, `eu/`, `nato/`, `intl/`, `docs/`, якщо вказати джерело: «Кресленик СУІБ, версія даних <версія>, https://isms-kreslenyk.github.io/».

Код до 2026-12-03 поширювався під CC BY 4.0; ті версії лишаються доступними на тих умовах.

Сторонні матеріали зберігають власний статус:

- тексти офіційних документів України не є об'єктами авторського права; їх копії з офіційних джерел — у `ua/corpus/`, звідки взято кожну — в `ua/corpus/index.csv`; тексти стандартів і документів НАТО там не публікуються (`ua/corpus/README.md`);
- тексти актів ЄС у `eu/corpus/` взято з EUR-Lex (© Європейський Союз); їх повторне використання дозволено з посиланням на джерело (рішення Комісії 2011/833/EU), автентичний лише текст в Офіційному віснику ЄС;
- тексти NIST CSF 2.0, SP 800-53 і відповідність CSF 2.0 до SP 800-53 — роботи уряду США;
- український текст CSF 2.0 взято з наказу Держспецзв'язку № 75 від 30.01.2026;
- українські назви заходів SP 800-53 у `ua/data/translations_sp800-53.csv` взято з НД ТЗІ 3.6-006-24 (офіційний документ Держспецзв'язку); наведено лише назви, без текстів заходів;
- текст стандарту СТД-04-002-2026-В у `ua/data/third-party/` (редакція `std-04-002-2026-v`) не поширюється під CC BY 4.0: права на нього належать державі в особі ДНДІ ТКЗІ; його наведено лише для порівняння перекладів, офіційний текст — на csi.cip.gov.ua. В архівах релізів (GitHub, Zenodo) цієї теки немає (`.gitattributes`): решта даних збирається й без неї;
- ISO/IEC 27001 не відтворюється: лише ідентифікатори заходів і власні короткі назви;
- назви політик і стандартів у `engine/catalogs/policies.csv` і їх зіставлення з CSF 2.0 у `engine/catalogs/csf_policies.csv` взято з CIS/MS-ISAC NIST Cybersecurity Framework Policy Template Guide (2024); самі шаблони не відтворюються, і за умовами CIS їх не можна використовувати з метою отримання прибутку;
- бібліотеки в `engine/assets/vendor/` і шрифти в `engine/assets/fonts/` мають власні ліцензії (MIT, Apache 2.0, SIL OFL): див. заголовки файлів бібліотек і файли `OFL-*.txt`.

Це довідковий інструмент, а не юридична консультація.

### Контакти

Іван Гокін: [LinkedIn](https://www.linkedin.com/in/ivan-gokin-2ba0a4136/), [GitHub](https://github.com/Ivan-Gokin). Помилки й нові акти: [Issues](https://github.com/isms-kreslenyk/isms-kreslenyk.github.io/issues).

## English

An open reference of cybersecurity requirements for organisations operating in Ukraine: from "which acts apply to me?" to a draft Statement of Applicability (SoA).

**Site:** https://isms-kreslenyk.github.io/en/

- **Applicability, not just a list.** Answer a few questions about the organisation, and the site picks the acts that bind you and says why. The register holds laws, resolutions, orders, National Bank rules, EU acts and public NATO documents. Counters on the [page of acts](https://isms-kreslenyk.github.io/sources#lang=en) show how many there are and how many are processed.
- **Requirements mapped to standards.** The provisions of the acts are mapped to ISO/IEC 27001:2022 and NIST CSF 2.0. Information systems get a NIST SP 800-53 profile.
- **Deadlines side by side.** Reporting, retention and review periods from different acts are in one table, so differences show at once.
- **Documents.** Lists of what an incident response plan and other required documents must contain.
- **Open formats.** Excel, CSV, JSON-LD, OSCAL, CISO Assistant libraries and a permanent link to each provision.
- **Your answers stay with you.** The browser does all the work: no server, no sign-up, no analytics.
- **Honest about quality.** AI drafted almost all the mappings. They are marked «ШІ (не вичитано)» (AI, not reviewed) until a person checks them.

Why: legal requirements should be data that can be checked, compared and imported, not files that every practitioner reads again from scratch.

**Help check the mappings.** There are more than ten thousand: too many for one person. [Pick an act from your field](https://isms-kreslenyk.github.io/review#step=pick) and check 10 mappings in the browser; it takes 15 to 20 minutes.

The numbers are for data version `data-2026.12.29`. How the data is built is in the [methodology](https://isms-kreslenyk.github.io/en/read/method/). This is a reference tool, not legal advice.

### Data for analysis

For pandas, SQL, Power Query or import into GRC systems, take two normalised tables, not the human `ua/mappings/*.csv`/`.xlsx`, where the requirement text is only on the first row of each provision:

- [`data/provisions.csv`](https://isms-kreslenyk.github.io/data/provisions.csv), one row per provision (`id`, `source_id`, `ref_uk`/`ref_en`, `summary_uk`/`summary_en`, `provision_type`, `applies_to`, `act_condition_en`);
- [`data/mappings.csv`](https://isms-kreslenyk.github.io/data/mappings.csv), one row per mapping (`provision_id`, `framework_id`, `control_id`, `relationship`, `coverage`, `parameter_uk`, `review_status`).

Join: `mappings.provision_id = provisions.id`, e.g. `pd.read_csv(".../mappings.csv").merge(pd.read_csv(".../provisions.csv"), left_on="provision_id", right_on="id")`. Fields: [`ua/data/datapackage.json`](https://isms-kreslenyk.github.io/data/datapackage.json); `engine/scripts/build.py` writes both files, they are not in git. Without JavaScript: [the acts' pages](https://isms-kreslenyk.github.io/en/laws/) with a permanent link to each provision (`laws/<act>/#<code>`) and [`llms.txt`](https://isms-kreslenyk.github.io/llms.txt) for AI agents.

**From the archive of a version** (a release on GitHub or Zenodo). The archive holds the sources, and one command builds the tables from them, without git and without the internet. It needs Python 3.10 or newer:

```bash
pip install openpyxl pyyaml
GRC_FETCH_PUBLISHED=0 python3 engine/scripts/build.py
```

In a minute or two `_site/data/` holds `provisions.csv`, `mappings.csv`, `isms-kreslenyk.xlsx` (everything in one Excel file) and the CISO Assistant libraries, and `_site/` the whole site. Without Node.js the pages have no text for browsers with JavaScript off; the data is not affected.

The rest of this file is for those who maintain the repository.

### Maintenance

- **Who it is for, what for and why it works this way** (for any country): [`docs/CONCEPTS.md`](docs/CONCEPTS.md), [`docs/requirements/use-cases.md`](docs/requirements/use-cases.md).
- **What is where and how the data is modelled:** [`docs/BLUEPRINT.md`](docs/BLUEPRINT.md).
- **How to build the same for another country** (technical solution, deployment, standards and notations, working with Claude, the review method, GRC integration): [`docs/REUSE.md`](docs/REUSE.md); review tooling in [`ua/tools/review/`](ua/tools/review/README.md).
- **How to make changes** (mappings in Excel, other data in CSV, checks and a local build): [`CONTRIBUTING.md`](CONTRIBUTING.md).
- **Jurisdiction packs**, the standard exchange format the build writes (`_site/packs/`, one pack per jurisdiction, translations in their own tables): [`engine/spec/pack-v0.md`](engine/spec/pack-v0.md). The **golden SoA** (`node engine/scripts/test_soa.js`) checks that a change to the data or the schema does not change the SoA of the control profiles unless it is meant to.
- **Publishing.** Every change to `main` is checked and published to GitHub Pages automatically (`.github/workflows/site.yml`, Pages source: GitHub Actions); pull requests are only checked. The built site is kept with every run: Actions → the run → Artifacts → `site`.
- **The site is open to search engines (since 27 December 2026).** One field in `ua/data/meta.json` does it: `"indexing": "index"`. With `noindex` the build (`engine/scripts/build.py` → `engine/scripts/static_pages.py`) closes everything again: a banner on every page, `<meta name="robots">`, and a `robots.txt` that disallows crawling. Mappings stay marked «ШІ (не вичитано)» (AI, not reviewed) until a person checks them. Every page has a title, a description and text of its own without JavaScript (`ua/site/pages.json`), and the guides have pages under `read/`. What to do in Search Console is in [`docs/findability-audit.md`](docs/findability-audit.md).
- **The threats section is marked as work in progress:** `"scenarios": "preview"` in `ua/data/meta.json`. `"on"` removes the mark, `"off"` removes the section. Scenarios and risks are in `ua/data/threats.yaml`; facts about the groups come from [Beket](https://github.com/Ivan-Gokin/beket) with `ua/tools/threats/update.py`; the rules are in [`ua/scenarios/README.md`](ua/scenarios/README.md). Technique names and what the tools can do: MITRE ATT&CK, © The MITRE Corporation, reproduced and distributed with its permission.
- **Data history**, including where the data came from and which mappings were generated by AI: [`CHANGELOG.md`](CHANGELOG.md).
- **Security:** how to report a vulnerability and how to verify downloaded files (`data/SHA256SUMS`, `gh attestation verify`): [`SECURITY.md`](SECURITY.md).

### Licence

Two licences, both of which let you use, change and share the project, including commercially:

- **code**: [Apache-2.0](LICENSE): `engine/scripts/`, `engine/tools/`, `ua/tools/`, `engine/assets/js/`, `engine/assets/css/`, `ua/site/`, `.github/`;
- **data and texts**: [CC BY 4.0](LICENSE-DATA): everything else, including `ua/data/`, `ua/mappings/`, `ua/content/`, `ua/scenarios/`, `eu/`, `nato/`, `intl/`, `docs/`, as long as you credit the source: "ISMS Kreslenyk, data version <version>, https://isms-kreslenyk.github.io/".

Until 2026-12-03 the code was distributed under CC BY 4.0; those versions remain available on those terms.

Third-party material keeps its own status:

- texts of Ukrainian official documents are not subject to copyright; copies from official sources are in `ua/corpus/`, and where each came from in `ua/corpus/index.csv`; standards and NATO documents are not published there (`ua/corpus/README.md`);
- the texts of EU acts in `eu/corpus/` come from EUR-Lex (© European Union); reuse is allowed with acknowledgement of the source (Commission Decision 2011/833/EU), and only the Official Journal text is authentic;
- NIST CSF 2.0, SP 800-53 and the CSF 2.0 to SP 800-53 mapping are works of the US government;
- the Ukrainian CSF 2.0 text comes from SSSCIP Order No. 75 of 30.01.2026;
- the Ukrainian SP 800-53 control names in `ua/data/translations_sp800-53.csv` come from ND TZI 3.6-006-24 (an official SSSCIP document); only the names are given, not the control texts;
- the text of standard СТД-04-002-2026-В in `ua/data/third-party/` (edition `std-04-002-2026-v`) is not under CC BY 4.0: the rights belong to the state, represented by ДНДІ ТКЗІ; it is given only for comparing translations, and the official text is on csi.cip.gov.ua. The archives of releases (GitHub, Zenodo) leave this folder out (`.gitattributes`); the rest builds without it;
- ISO/IEC 27001 is not reproduced: only control identifiers and the project's own short labels;
- the policy and standard names in `engine/catalogs/policies.csv` and their correlation with CSF 2.0 in `engine/catalogs/csf_policies.csv` come from the CIS/MS-ISAC NIST Cybersecurity Framework Policy Template Guide (2024); the templates themselves are not reproduced, and CIS's terms say they are not to be used for profit;
- the libraries in `engine/assets/vendor/` and the fonts in `engine/assets/fonts/` have their own licences (MIT, Apache 2.0, SIL OFL): see the library file headers and the `OFL-*.txt` files.

This is a reference tool, not legal advice.

### Contact

Ivan Gokin: [LinkedIn](https://www.linkedin.com/in/ivan-gokin-2ba0a4136/), [GitHub](https://github.com/Ivan-Gokin). Errors and new acts: [Issues](https://github.com/isms-kreslenyk/isms-kreslenyk.github.io/issues).
