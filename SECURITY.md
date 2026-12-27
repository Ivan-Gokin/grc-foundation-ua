# Безпека / Security

[Українською](#українською) | [English](#english)

## Українською

### Як повідомити про вразливість

Не описуйте вразливість у публічному issue. Скористайтеся приватним повідомленням GitHub: вкладка **Security → Report a vulnerability** у [репозиторії](https://github.com/isms-kreslenyk/isms-kreslenyk.github.io/security). Якщо такої кнопки немає, створіть [issue](https://github.com/isms-kreslenyk/isms-kreslenyk.github.io/issues) лише з проханням про приватний контакт, без подробиць. Сюди належать сайт, файли даних, бібліотеки CISO Assistant, `ciso_assistant_sync.py` і робочий процес збирання; помилки в самих зіставленнях — звичайні issues.

### Цілісність завантажень: що гарантовано, а що ні

- **`data/SHA256SUMS`** містить sha256 кожного файлу даних сайту (`data/`, `oscal/`, `packs/`) у форматі `sha256sum`. Сам по собі він виявляє пошкоджене чи частково підмінене завантаження, але не підробку: хто контролює сайт, той перепише й цей файл.
- **`index.json` бібліотек CISO Assistant** містить sha256 кожної бібліотеки; `ciso_assistant_sync.py` не завантажує у ваш CISO Assistant файл, що з ним не збігається. Обмеження те саме: індекс лежить на тому самому сайті.
- **Атестації походження збірки.** Робочий процес публікації (`.github/workflows/site.yml`, окреме завдання `attest`) атестує через `actions/attest-build-provenance` файл `data/SHA256SUMS`, бібліотеки CISO Assistant, їхній `index.json`, архів бібліотек і `ciso_assistant_sync.py`. Атестацію підписано через Sigstore і прив'язано до цього репозиторію, робочого процесу і коміту. `gh attestation verify` — це сильна перевірка: вона доводить, що файл зібрав робочий процес цього репозиторію на GitHub, а через `SHA256SUMS` — і будь-який інший файл даних.
- **Чого атестації не гарантують:** що дані правильні (більшість зіставлень — неперевірені чернетки ШІ, і це не юридична консультація); захисту від шкідливої зміни, яку прийнято в `main`, чи від зламаного облікового запису супровідника; файли, опубліковані до грудня 2026 року, атестацій не мають. Атестації створюються лише для публічного репозиторію.

### Як перевірити завантажений файл

```sh
mkdir kreslenyk && cd kreslenyk
curl -fsSL --create-dirs -o data/SHA256SUMS  https://isms-kreslenyk.github.io/data/SHA256SUMS
curl -fsSL --create-dirs -o data/mappings.csv https://isms-kreslenyk.github.io/data/mappings.csv
gh attestation verify data/SHA256SUMS --repo isms-kreslenyk/isms-kreslenyk.github.io   # чи це файл нашої збірки
sha256sum --check --ignore-missing data/SHA256SUMS                          # чи ваш файл з того самого переліку
```

Шляхи в `SHA256SUMS` відлічуються від кореня сайту (`data/…`, `oscal/…`, `packs/…`), тож зберігайте файли з тими самими шляхами. На macOS: `grep ' data/mappings.csv$' data/SHA256SUMS | shasum -a 256 -c`. Перелік оновлюється з кожною збіркою (щоночі): якщо файл не збігся, завантажте обидва ще раз. Бібліотеки CISO Assistant, їхній індекс і скрипт синхронізації можна перевіряти й напряму: `gh attestation verify ua-nbu-95-2017.yaml --repo isms-kreslenyk/isms-kreslenyk.github.io`. `gh` потребує входу (`gh auth login` або `GH_TOKEN`).

### Сайт у браузері

- **Content-Security-Policy.** Кожна сторінка має `<meta http-equiv="Content-Security-Policy">` (`engine/scripts/csp.py`): скрипти, стилі, шрифти й запити — лише з самого сайту, без вбудованих скриптів і стилів, без плагінів, без зміни `<base>`. Сторінка 404 (GitHub Pages віддає її за будь-якою адресою) має вбудовані скрипт і стиль, дозволені точними хешами sha256. GitHub Pages не дає задати власні заголовки, а через `<meta>` не діє `frame-ancestors`: захисту від вбудовування сайту в чужу рамку (clickjacking) немає, але на сайті немає входу чи дій, які можна було б так виманити.
- **Markdown-сторінки** пишуться в репозиторії, але перед показом сайт прибирає з них `<script>`, `<iframe>` та інші активні елементи, атрибути `on*=` і посилання `javascript:` (`engine/assets/js/safe.js`).
- Сайт не має сторонніх скриптів, аналітики й cookies; анкета й рецензії лишаються у вашому браузері, доки ви самі їх не надішлете.

### CSV і таблиці

- **Експорт із сайту** (положення про застосовність, реєстр, рецензії, результати раунду): клітинка, що починається з `=`, `+`, `-`, `@`, табуляції чи CR, отримує на початку `'`, тож Excel і LibreOffice показують її як текст, а не виконують як формулу (OWASP «CSV injection»). Самотній знак (`-`, `=`) і звичайне число лишаються як є. Сайт і `engine/scripts/reviews.py` читають такі файли назад без цього `'`.
- **Машинні файли** `ua/data/*.csv` і `packs/` пишуться дослівно, бо `'` змінив би значення для програм, що їх читають; натомість збірка зупиняється, якщо клітинка опублікованого CSV виглядає як формула, а `reviews.py check` відхиляє таку клітинку в рецензії.
- **`ua/mappings/*.csv`** — читабельні копії робочих книг для порівняння змін у git, не призначені для завантаження; їх пишуть дослівно, без цього захисту. Не відкривайте в Excel такі файли з чужих форків чи pull request, не переглянувши їх.

### Рецензії засвідчені автором PR, а не підписані

Рецензія в `ua/reviews/` — це файл, доданий pull request: кожен рядок називає логін GitHub автора PR, і CI перевіряє, що вони збігаються. Це засвідчення облікового запису GitHub, а не криптографічний підпис: справжність гарантує лише GitHub, і зміна облікового запису чи історії git це обходить. Можливе покращення: вимагати перевірені (signed) коміти — GitHub позначає їх **Verified**, зокрема коміти з вебредактора GitHub, який відкриває сайт, — і перевіряти в CI поле `verification.verified` коміту разом з його автором.

### Ланцюг постачання збірки

Усі GitHub Actions закріплено за повним SHA коміту (тег — у коментарі). Типові права робочого процесу — лише читання; право на запис має тільки завдання збирання (щоб закомітити `ua/mappings/*.csv`), право підписувати (`id-token`) — лише завдання `attest`, яке не запускає скриптів репозиторію, і завдання публікації на Pages.

## English

### Reporting a vulnerability

Please do not describe a vulnerability in a public issue. Use GitHub's private reporting: **Security → Report a vulnerability** in the [repository](https://github.com/isms-kreslenyk/isms-kreslenyk.github.io/security). If that button is not there, open an [issue](https://github.com/isms-kreslenyk/isms-kreslenyk.github.io/issues) that only asks for a private contact, without details. In scope: the site, the data files, the CISO Assistant libraries, `ciso_assistant_sync.py` and the build workflow; errors in the mappings themselves are ordinary issues.

### Integrity of downloads: what is guaranteed and what is not

- **`data/SHA256SUMS`** lists the sha256 of every data file of the site (`data/`, `oscal/`, `packs/`) in `sha256sum` format. On its own it detects a damaged or partly replaced download, not a forgery: whoever controls the site can rewrite it too.
- **The CISO Assistant `index.json`** gives the sha256 of each library; `ciso_assistant_sync.py` never uploads a file that does not match it into your CISO Assistant. Same limit: the index sits on the same site.
- **Build provenance attestations.** The release workflow (`.github/workflows/site.yml`, a job of its own, `attest`) attests `data/SHA256SUMS`, the CISO Assistant libraries, their `index.json`, the libraries zip and `ciso_assistant_sync.py` with `actions/attest-build-provenance`. The attestation is signed through Sigstore and bound to this repository, the workflow and the commit. `gh attestation verify` is the strong check: it proves a file was built by this repository's workflow on GitHub, and through `SHA256SUMS` so is any other data file.
- **What attestations do not guarantee:** that the data is right (most mappings are unreviewed AI drafts, and none of it is legal advice); protection from a harmful change merged into `main` or from a compromised maintainer account; files published before December 2026 have no attestation. Attestations are made only while the repository is public.

### How to verify a download

```sh
mkdir kreslenyk && cd kreslenyk
curl -fsSL --create-dirs -o data/SHA256SUMS  https://isms-kreslenyk.github.io/data/SHA256SUMS
curl -fsSL --create-dirs -o data/mappings.csv https://isms-kreslenyk.github.io/data/mappings.csv
gh attestation verify data/SHA256SUMS --repo isms-kreslenyk/isms-kreslenyk.github.io   # is it from our build?
sha256sum --check --ignore-missing data/SHA256SUMS                          # is your file the one it lists?
```

Paths in `SHA256SUMS` start at the site's root (`data/…`, `oscal/…`, `packs/…`), so keep the same paths. On macOS: `grep ' data/mappings.csv$' data/SHA256SUMS | shasum -a 256 -c`. The list changes with every build (nightly): if a file does not match, download both again. The CISO Assistant libraries, their index and the sync script can also be verified directly: `gh attestation verify ua-nbu-95-2017.yaml --repo isms-kreslenyk/isms-kreslenyk.github.io`. `gh` needs a login (`gh auth login` or `GH_TOKEN`).

### The site in the browser

- **Content-Security-Policy.** Every page carries `<meta http-equiv="Content-Security-Policy">` (`engine/scripts/csp.py`): scripts, styles, fonts and requests from the site itself only, no inline scripts or styles, no plugins, no `<base>` change. The 404 page (GitHub Pages serves it at any address) keeps an inline script and style, allowed by their exact sha256 hashes. GitHub Pages lets a site set no headers of its own, and `frame-ancestors` does not work in `<meta>`: there is no protection against framing (clickjacking), but the site has no login or action such a trick could lure out.
- **Markdown pages** are written in the repository, yet before showing them the site strips `<script>`, `<iframe>` and other active elements, `on*=` attributes and `javascript:` links (`engine/assets/js/safe.js`).
- The site has no third-party scripts, no analytics and no cookies; the questionnaire and reviews stay in your browser until you send them yourself.

### CSV and spreadsheets

- **Exports from the site** (Statement of Applicability, register, reviews, round outcomes): a cell that starts with `=`, `+`, `-`, `@`, a tab or a CR gets a leading `'`, so Excel and LibreOffice show it as text instead of running it as a formula (OWASP "CSV injection"). A lone sign (`-`, `=`) and a plain number stay as they are. The site and `engine/scripts/reviews.py` read such files back without the `'`.
- **Machine files** `ua/data/*.csv` and `packs/` are written verbatim, because a `'` would change the value for the programs that read them; instead the build stops when a published CSV cell looks like a formula, and `reviews.py check` rejects such a cell in a review.
- **`ua/mappings/*.csv`** are readable copies of the workbooks for diffing in git, not meant for download; they are written verbatim, without this guard. Do not open such files from other people's forks or pull requests in Excel without looking at them first.

### Reviews are attributed to the pull request author, not signed

A review in `ua/reviews/` is a file added by a pull request: each row names the GitHub login of the PR author, and CI checks that they match. That is attribution to a GitHub account, not a cryptographic signature: only GitHub vouches for it, and a compromised account or rewritten git history gets around it. A possible upgrade: require verified (signed) commits, which GitHub marks **Verified** (commits made in GitHub's web editor, which the site opens, included), and have CI check the commit's `verification.verified` together with its author.

### Build supply chain

Every GitHub Action is pinned to a full commit SHA (the tag in a comment). The workflow's default rights are read-only; only the build job may write (to commit `ua/mappings/*.csv`), and only the `attest` job, which runs none of the repository's scripts, and the Pages deploy job may sign (`id-token`).
