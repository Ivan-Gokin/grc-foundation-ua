# Handoff — state of the project and remaining work (2026-12-28)

Read this first when picking the project up in a new session or from another account. It replaces the conversation
history: everything a new session needs is here or in the files it points to.

## 1. What the project is

**Кресленик СУІБ / ISMS Kreslenyk** — an open reference that maps Ukrainian (and EU, NATO public) information-security
requirements to ISO/IEC 27001:2022 Annex A and NIST CSF 2.0 (plus SP 800-53 names), and builds a Statement of
Applicability for an organisation profile.

- Repo: https://github.com/isms-kreslenyk/isms-kreslenyk.github.io (an organisation; PRs are opened under the owner's account)
- Site: https://isms-kreslenyk.github.io/ — a GitHub Pages site; every page has its own address and its text without JavaScript
- State: **open to search engines since 2026-12-27** (`"indexing": "index"` in `ua/data/meta.json`, the banner is off), at the
  owner's decision. No release is tagged yet; the launch posts start on 1 January 2027 (see §5).
- The risk scenarios are work in progress: shown in grey with one example (`"scenarios": "preview"` in `ua/data/meta.json`; `"on"`, `"off"`).
- Data version: `data-2026.12.29` (the owner makes the release, see §4).
- Size: 366 sources, 2,761 provisions, 10,768 mappings. **10,730 of the mappings are AI-drafted («ШІ (не вичитано)»), and
  no person has checked one of them yet; the other 38 come from the owner's older matrix.** Getting human reviewers is the main task.
- Licences: code Apache-2.0, data CC BY 4.0 (the СТД-04-002 Annex A text in `ua/data/third-party/` is excluded, and left out of release archives).

## 2. How the repo works

- `engine/` is the part any country could use, `ua/` the Ukrainian part; the rules the code needs from a country are in
  `ua/data/country.json`. They become two repositories only when a second country has someone to run it.
- `eu/`, `nato/` and `intl/` hold law that is the same for every country (acts, provisions, mappings, texts, whom
  each act concerns) and rest on nothing in `ua/`; Ukrainian wording for them is in `ua/data/additions/`. The folders are
  listed in `country.txt` and read as one.
- `*/mappings/*.xlsx` are canonical; `*/mappings/*.csv` are readable copies built from them (`engine/scripts/build.py`).
  Review edits go through `ua/tools/review/apply_ops.py` (env `REVIEW_DATE`, `REVIEW_BY`).
- Published data: `_site/data/provisions.csv`, `mappings.csv`, `SHA256SUMS` (+ build provenance attestation in CI).
- App: ES modules in `engine/assets/js/site/` (one per page, started by `main.js`, no build step), `engine/assets/js/engine.js`
  (which act and provision reaches whom), `engine/assets/js/safe.js` (sanitiser), `engine/assets/js/theme.js`,
  `engine/assets/js/i18n/{uk,en}.js`, `engine/assets/css/site.css`; page text in `ua/content/*.md`.
- Owner items: `ua/data/owner_questions.csv` (55 open), `ua/data/decisions.csv` (21 `proposed`), plus
  `docs/review-2026-12-11/open-issues.md`.

Checks before merging and the owner's rules are in `CLAUDE.md`. One convention is only here:

- Commits end with a `Co-Authored-By:` line for the model and, if used, a session link; PR bodies end with the
  generator note — follow the existing history.

## 3. Done recently (December 2026)

What changed in the data and on the site is in `CHANGELOG.md`. In short, by pull request:

- **#201–#203**: the site rebuilt around one path of four steps (who you are, your ISMS, your systems, take the result);
  `engine/` and `ua/` in separate folders; page addresses without `#`; the owner's visual style.
- **#204–#205**: open to search engines and AI agents, text without JavaScript, search in everyday words, `CITATION.cff`.
- **#206–#207**: every act in force with requirements and an available text is processed; energy and healthcare acts;
  pages open three to four times faster.
- **#208–#209**: review presented as a call for help; the risk scenarios switched off; day and night pictures.

The rewrite in `docs/BLUEPRINT_V2.md` was not followed. A split into two repositories waits until a second country has
someone to run it (#165, #190).

## 4. Waiting on the owner (not code)

- [ ] **Answer owner items**: 21 proposed decisions and 55 open questions (`ua/data/decisions.csv`,
  `ua/data/owner_questions.csv`). Quick ones first: ACT-1, ACT-2, ACT-4–6, EU-1–3 (an act's role only); then ACT-3,
  ACT-7, EU-4, NATO-1/2, STD-1/2; leave D1799-PD4, D-836-CH2, D-836-P20, ROLE-1–3 for a calm session. Once marked,
  a session sets them `decided` with the date.
- [ ] **Branch protection** on `main` (Settings → Rules → Rulesets): require a PR (0 approvals), require the `build`
  check, block force pushes and deletions. Allow GitHub Actions to push to `main`, or the CSV copies won't be
  committed after fork merges.
- [ ] **Release**, in this order: (1) turn the repository on in Zenodo, because it archives only releases made after that;
  (2) wait until the site is published from `main`, which carries the version `data-2026.12.29`;
  (3) make a GitHub release with that version
  as its tag, on `main`; (4) put the DOI of all versions into `CITATION.cff`.
- [ ] **First reviewers**: 3–5 trusted practitioners each check 10 mappings in their field by 28 December (§5).
- [ ] **Search consoles**: add the site in Google Search Console and Bing Webmaster Tools and submit `sitemap.xml`
  (`docs/findability-audit.md`, top).
- [ ] **Old branches**: every branch but `main` is finished work. Turn on «Automatically delete head branches»
  (Settings → General) and delete the old ones; a session's token may not do either.

## 5. Launch plan (LinkedIn), agreed 2026-12-11

Launch as an **open preview on New Year**; the launch's main ask is review. A second wave, the **reviewed edition**,
follows when the gate is met.

| When | What |
| --- | --- |
| 14–31 Dec | First reviewers (8–10 personal asks); owner questions on the top 10 acts of «З чого почати вичитку»; launch kit (posts, 60–90 s demo video, screenshots); list of 30–40 reviewers; `indexing` was switched on 27 Dec; check Search Console |
| Fri 1 Jan | Short New Year post: an open reference as a gift for 2027, AI-drafted preview, needs reviewers, link |
| 4–8 Jan | Launch week (Ukrainian): full launch post; demo video; «How to review 10 mappings in 20 minutes»; first-week numbers (errors found and fixed); long article on DOU.ua |
| 12 Jan – 5 Feb | Concept series, 8 posts, two a week: the problem (140+ acts); integrated management system (ISO Harmonized Structure); mapping a requirement to a control; legal parameters; applicability; GRC engineering; AI drafted, people decide; open and reusable. Carousels for posts 2 and 6 |
| 26 Feb | Gate: ≥15 reviewers, ≥300 mappings checked by a person, the top 10 acts each reviewed with no open dispute |
| 1–5 Mar | Reviewed edition: Ukrainian post naming reviewers, then the English launch for the GRC engineering community (GRC Engineer newsletter, grcengineering GitHub org, #GRCEngineering) |
| from 8 Mar | Routine: act of the week, monthly data release, reviewer thanks, how-tos; one English post a quarter |

Rules: every data post says AI-drafted and not legal advice; never tag regulators (SSSCIP, NBU, NCSCC) as endorsers;
name reviewers only with consent; no NATO or paid-standard text in screenshots. Audiences: Ukrainian CISOs (CISO
Forum), ISACA Kyiv Chapter, bank and CI compliance, OWASP Kyiv and DOU.ua, international GRC engineering, CISO
Assistant and OSCAL users. Measure weekly: reviewers, human-checked mappings, outside issues/PRs, GitHub traffic.

## 6. Smaller open items

- **Hostile review carry-overs:** the 15 round-5 fixes were re-checked in a light round 6 with no major comments
  (`docs/review-2026-12-11/round6.md`), but six of them (AC/35-D/2002-REV5, C-M(2002)49-REV1) only for consistency,
  because those texts could not be fetched; owner question H11-Q24 (NATO RESTRICTED transmission inside Ukraine and to
  NATO nations).
- **«[ПЕРЕВІРИТИ]» marks** in the notes (#144): NBU 69 PDF annexes, EUCC 2024/482, newer editions of EUR-Lex and
  zakon.rada texts.
- **Energy** (#131): the laws on the electricity and gas markets, and whether Regulation (EU) 2024/1366 binds Ukraine
  through the Energy Community.
- **zakon.rada.gov.ua blocks automated reading**: the owner saves the pages and attaches them.

## 7. Starting a new session

The backlog is GitHub issues, grouped by milestone; `CLAUDE.md` holds the working rules and is read automatically.
Suggested first message: *"Work on issue #N in isms-kreslenyk/isms-kreslenyk.github.io."*
