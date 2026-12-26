# Рецензії зіставлень / Mapping reviews

Кожен файл тут - одна рецензія, засвідчена автором PR: один pull request від однієї людини, і кожен рядок називає його логін GitHub (це не криптографічний підпис, див. SECURITY.md). Файли лише додаються; наявні файли не редагують, крім стовпців `outcome` і `note`, які заповнює супровідник.
Each file here is one review attributed to the pull request author: one pull request from one person, and every row names their GitHub login (not a cryptographic signature, see SECURITY.md). Files are only added; existing files are not edited, except the `outcome` and `note` columns, which the maintainer fills in.

Зазвичай файл створює сайт (Як долучитися → Рецензувати зіставлення). Назва: `РРРР-ММ-ДД_<акт>_<логін>.csv`, UTF-8 без BOM.
The site normally writes the file (How to contribute → Review mappings). Name: `YYYY-MM-DD_<act>_<login>.csv`, UTF-8 without BOM.

| Стовпець / Column | Що це / What it is |
|---|---|
| `provision_id` | Положення акта / Provision of the act: `ua-nbu-95-2017:el-032` |
| `framework` | `iso27001-2022` або / or `csf-2.0` |
| `control` | Захід, до якого зіставлено положення; `—` - «немає відповідника» / The mapped control; `—` for «no matching control» |
| `verdict` | `correct`, `wrong`, `unsure` або / or `missing` (положенню бракує заходу чи умови; `control` — запропонований захід або «—» / the provision lacks a control or a condition; `control` is the proposed control or «—») |
| `proposed_control` | Для `wrong`: правильний захід / For `wrong`: the right control |
| `comment` | Чому, з посиланням на пункт. Обов'язково для `unsure` і `missing` / Why, citing the paragraph. Required for `unsure` and `missing` |
| `reviewer` | Ваш логін GitHub. Має збігатися з автором pull request / Your GitHub login. Must match the pull request author |
| `credit` | Ім'я для подяки на сайті, якщо ви згодні його оприлюднити; порожньо - не згадувати / The name to credit on the site, if you agree to publish it; empty - not listed |
| `data_version` | Версія даних, з якою ви працювали / The data version you reviewed: `data-2026.11.19` |
| `outcome` | Заповнює супровідник / Filled in by the maintainer: `accepted`, `rejected`, `superseded:<id рішення / decision id>` |
| `note` | Примітка супровідника / Maintainer's note |

**Випадкова вибірка / Random sample.** Сторінка рецензії дає по 10 випадкових неперевірених зіставлень: з усіх актів або лише з актів однієї галузі / The review page offers 10 random unchecked mappings at a time, from all acts or from one industry's own acts.

- **Усі акти / All acts.** Рядки беруться з `ua/data/review_sample.csv`: 300 зіставлень, відібраних навмання один раз (`python3 engine/scripts/reviews.py sample`) з чинних актів, текст яких є в `ua/corpus/`. Коли перші 50 перевірено, сторінка показує частку помилок із довірчим інтервалом, далі — після кожних наступних 50. Список заморожено: виправлене зіставлення лишається у вибірці, інакше знайдені помилки зникали б із підрахунку / Rows come from `ua/data/review_sample.csv`: 300 mappings drawn at random once from acts in force whose text is in `ua/corpus/`. Once the first 50 are checked the page shows the share of errors with a confidence interval, and again after every further 50. The list is frozen: a corrected mapping stays in it, or the errors found would drop out of the count.
- **Галузь / An industry.** Щоразу нова випадкова десятка; у частку помилок не входить / A new random ten each time; it does not count towards the share of errors.

Перевірка / Check: `python3 engine/scripts/reviews.py check`. Скринька супровідника / Maintainer's inbox: `python3 engine/scripts/reviews.py inbox --out inbox.md` (`--by control` - за заходом / by control), або сторінка `#/inbox` на сайті / or the site's `#/inbox` page.

Раунд / A round: у скриньці на сайті позначте результати й завантажте `outcomes.csv`, потім / in the site's inbox record outcomes and download `outcomes.csv`, then `python3 engine/scripts/reviews.py apply outcomes.csv` (спершу / first `--dry-run`). Скрипт заповнює `outcome` і `note` у цих файлах або, якщо є помилка, не змінює нічого, і перелічує прийняті виправлення для робочих книг / The script fills `outcome` and `note` in these files, or changes nothing if any row has a problem, and lists the accepted fixes to make in the workbooks.

Потім / Then `python3 engine/scripts/reviews.py ops --out ops.jsonl` і / and `REVIEW_BY="human review" python3 ua/tools/review/apply_ops.py . ops.jsonl`: прийняті висновки стають правками тим самим шляхом, що й правки ШІ-рецензії. Зв'язок із прийнятим «correct» отримує `review_status = reviewed` і логіни рецензентів у `reviewed_by`; прийнятий «wrong» із запропонованим заходом замінює зв'язок. Що скрипт не може вирішити сам («missing», розбіжність, зв'язок змінився після висновку), він перелічує / Accepted verdicts become edits by the same path as the AI review's rulings. A link with an accepted «correct» gets `review_status = reviewed` and the reviewers' logins in `reviewed_by`; an accepted «wrong» with a proposed control replaces the link. What the script cannot settle («missing», disagreement, a link changed since the verdict) it lists for a person.
