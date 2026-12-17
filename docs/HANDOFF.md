# Handoff — state of the project and remaining work (2026-12-11)

Read this first when picking the project up in a new session or from another account. It replaces the conversation
history: everything a new session needs is here or in the files it points to.

## 1. What the project is

**Кресленик / grc-foundation-ua** — an open reference that maps Ukrainian (and EU, NATO public) information-security
requirements to ISO/IEC 27001:2022 Annex A and NIST CSF 2.0 (plus SP 800-53 names), and builds a Statement of
Applicability for an organisation profile.

- Repo: https://github.com/Ivan-Gokin/grc-foundation-ua (owner's GitHub account; PRs are opened under it)
- Site: https://ivan-gokin.github.io/grc-foundation-ua/ — a GitHub Pages SPA with hash routes
- State: **pre-release**. `data/meta.json` has `"indexing": "noindex"` and the site shows the banner «Не поширюйте
  посилання». The owner flips `"indexing": "index"` at launch (planned **31 December 2026**, see §5).
- Data version: `data-2026.12.10` (release not yet tagged, see §4).
- Size: 348 sources, 2,514 provisions, 9,803 mappings. **All mappings are AI-drafted («ШІ (не вичитано)»); none has
  been checked by a person yet.** Getting human reviewers is the main pre-launch task.
- Licences: code Apache-2.0, data CC BY 4.0 (the СТД-04-002 Annex A text on the translations page is excluded).

## 2. How the repo works

- `mappings/*.xlsx` are canonical; `mappings/*.csv` are readable copies built from them (`scripts/build.py`).
  Review edits go through `tools/review/apply_ops.py` (env `REVIEW_DATE`, `REVIEW_BY`).
- Published data: `_site/data/provisions.csv`, `mappings.csv`, `SHA256SUMS` (+ build provenance attestation in CI).
- App: mostly `assets/js/app.js` (one ~5,500-line file), `assets/js/safe.js` (sanitiser), `assets/js/theme.js`,
  `assets/js/i18n/{uk,en}.js`, `assets/css/site.css`; page text in `content/*.md`.
- Owner items: `data/owner_questions.csv` (44 open), `data/decisions.csv` (21 `proposed`), plus
  `docs/review-2026-12-11/open-issues.md`.

**Checks (all must pass before merging):**

```
python3 scripts/build.py
python3 scripts/validate.py            # 0 errors; ~27 warnings are known open items
node scripts/test_soa.js               # golden SoA; --update only when a change is meant to change an SoA
python3 tools/parameters/extract.py --check && python3 tools/parameters/compare.py --check
python3 scripts/static_pages.py --check    # includes the CSP meta on every page
python3 scripts/corpus.py check
node scripts/test_locate.js --min 95
(cd _site && sha256sum -c --quiet data/SHA256SUMS)
```

**Conventions (owner's rules):**

- Work on a feature branch, one PR at a time to `main`, merge only after CI is green; never stack PRs.
- No @-mentions in GitHub text. Do not push tags (the owner tags releases himself).
- Never put in the repo: ISO standard text (control ids only), NATO document text (paragraph refs and own-words
  summaries only), SSSCIP СТД texts (state rights; kept outside the repo). Only publicly and legally available texts
  from reliable sources. OpenKRITIS for cross-checking only.
- No API tokens in the browser; no CAPTCHA solving; downloads need the owner's permission.
- Do not make the site indexable before the owner says so.
- Commits end with a `Co-Authored-By:` line for the model and, if used, a session link; PR bodies end with the
  generator note — follow the existing history.

## 3. Done recently (PRs #109–#126)

- **Launch UX** (#109, #111, #112): register chart (100% scale, counts in segments), «Довідник» menu, shorter home,
  review invitation, step counter, paging long lists, phone menu with titles only.
- **Release data-2026.12.10** (#110) — tag not pushed.
- **Security** (#113, #114): SHA256SUMS + provenance attestation, CISO Assistant sync verifies sha256 and the
  attestation, CSV formula-injection guard, CSP meta on all pages, Actions pinned to SHAs, SECURITY.md, Excel cells
  over 32,767 characters cut with a note.
- **Coverage** (#115–#118): honest register chart («текст недоступний»), NBU 69/2025, Law 2121-III, Order 509,
  4670-IX, 1089-IX a33-2-8, 15 public NATO documents (`mappings/nato.xlsx`), remaining EU acts, Order 60/2018, two
  1995 ТР.
- **Hostile review of all new mappings, 5 rounds** (#119–#123): valid majors per round 124 → 60 → 45 → 18 → 15;
  stopped on the round cap; the 15 round-5 fixes were not re-reviewed. Record: `docs/review-2026-12-11/`
  (majors letter, all 772 rulings, ledger, change record, open issues).
- **Contributors** (#124): reviewers see what they already checked («Ваші рецензії» panel on the review page, «ваших
  N» in the act list, new batches skip judged links, a note on cards); fork PRs with stale `mappings/*.csv` get a
  warning, not an error (CI commits the copies after the merge); CONTRIBUTING and the PR template updated.
- **Home page** (#125, #126): calmer type (normal-case menu and headings, plain cards, graph paper only inside the
  hero), and a hero drawing — a machine that takes in ≈200 acts and puts out one SoA
  (`assets/img/hero-machine.{uk,en}.{light,dark}.svg`, switched by theme, hidden under 900 px).

## 4. Waiting on the owner (not code)

- [ ] **Answer owner items**: 21 proposed decisions and 44 open questions (`data/decisions.csv`,
  `data/owner_questions.csv`). Quick ones first: ACT-1, ACT-2, ACT-4–6, EU-1–3 (an act's role only); then ACT-3,
  ACT-7, EU-4, NATO-1/2, STD-1/2; leave D1799-PD4, D-836-CH2, D-836-P20, ROLE-1–3 for a calm session. Once marked,
  a session sets them `decided` with the date.
- [ ] **Branch protection** on `main` (Settings → Rules → Rulesets): require a PR (0 approvals), require the `build`
  check, block force pushes and deletions. Allow GitHub Actions to push to `main`, or the CSV copies won't be
  committed after fork merges.
- [ ] **Tag the release**: `git tag data-2026.12.10 7d6baf3 && git push origin data-2026.12.10`
- [ ] **SheetJS 0.18.5 → 0.20.3** (security item 4): allow `cdn.sheetjs.com` in the environment, or attach
  `xlsx.mini.min.js` 0.20.3.
- [ ] **First reviewers**: 3–5 trusted practitioners each check 10 mappings in their field by 28 December (§5).

## 5. Launch plan (LinkedIn), agreed 2026-12-11

Launch as an **open preview on New Year**; the launch's main ask is review. A second wave, the **reviewed edition**,
follows when the gate is met.

| When | What |
| --- | --- |
| 14–31 Dec | First reviewers (8–10 personal asks); owner questions on the top 10 acts of «З чого почати вичитку»; launch kit (posts, 60–90 s demo video, screenshots); list of 30–40 reviewers; **flip `indexing` on 31 Dec** and check the live site |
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

## 6. Rewrite and repo split (planned for January–February, after the launch)

The owner wants a **clean, fresh rewrite**: only necessary functions, app separated from data, easy to fork.

**Repo split:**
- **Engine repo** (e.g. `kreslenyk`): the app, build and validation scripts, review tooling, the data contract as
  schemas, golden-test machinery, framework catalogues and crosswalks (ISO ids, CSF 2.0, SP 800-53), EU acts,
  optionally the public NATO documents as a pack, one small example jurisdiction, a forking guide.
- **Ukrainian repo** (this one): Ukrainian acts, mappings, corpus, reviews, owner decisions, Ukrainian translations
  (e.g. CSF per SSSCIP Order 75), site content and GitHub Pages (the URL stays).
- Ukrainian-specific logic (sector codes, the questionnaire, NBU specifics) becomes per-jurisdiction configuration.
  Move EU mappings with `git filter-repo` to keep their history.

**Engine updates flow into the page repo automatically:** pin the engine (submodule at a commit, or a lock file with
the release tag and sha256); Dependabot (submodule) or a scheduled workflow opens a PR when the engine changes; CI runs
the full checks including the golden SoA on the Ukrainian data; **auto-merge when green**. A PR opened with the
default `GITHUB_TOKEN` does not trigger CI, so a scheduled workflow needs a GitHub App or fine-grained token
(Dependabot avoids this).

**Order of work** (estimated ~7–14M tokens in total; the owner's calibration: about 60% of a weekly limit):
1. Inventory of the current app (pages, function groups, data files, scripts; keep / merge / drop).
2. Technical description: architecture, data contract, repo split, fork guide, build and deploy.
3. User stories with acceptance criteria (CISO, GRC analyst, auditor, contributor, forker).
4. Regression suite recorded against today's site (Playwright e2e + data-contract and build checks).
5. Two first-time-visitor walkthroughs and 1–2 lean hostile-review rounds on the spec (one combined reviewer per
   segment, a chair only when there are majors).
6. Rewrite; parity check against the suite; 1–2 lean review rounds on the code.

## 7. Smaller open items

- **Parameter register gap (to investigate):** changing «72 годин» to «48 годин» in a Law 1591-IX parameter
  (`mappings/nbu.xlsx`, sheet `iso27001-2022`, row 794) and rebuilding left `data/parameters.csv` unchanged and its
  checks green. Either that wording isn't extracted, or such edits slip past the register.
- **Hostile review carry-overs:** the 15 round-5 fixes were re-checked in a light round 6 with no major comments
  (`docs/review-2026-12-11/round6.md`), but six of them (AC/35-D/2002-REV5, C-M(2002)49-REV1) only for consistency,
  because those texts could not be fetched (the nbf.hu link for C-M(2002)49-REV1 no longer serves the PDF);
  owner question H11-Q24 (NATO RESTRICTED transmission inside Ukraine and to NATO nations); many «[ПЕРЕВІРИТИ]» markers
  (NBU 69 PDF annexes, EUCC 2024/482, newer EUR-Lex and zakon.rada editions were not checkable).
- **Hero illustration:** the hero machine is final for now. A later, more playful picture was
  explored (a hand from a cloud — Kyiv's old heraldic motif — throwing a lifebuoy to a person in a sea of papers, in a
  Heorhiy Narbut-inspired silhouette style). Hand-drawn SVG could not do the hands well; if wanted, give an
  illustrator this brief: *line illustration ~460×300, Narbut-inspired flat silhouettes, one accent colour (#2f6db0),
  ornamental cloud, clean sky; an arm in a sleeve with a white cuff reaches from a cloud and has just tossed a
  lifebuoy («SoA») to a person chest-deep in a sea of official papers («Закон», «Наказ», «ДСТУ»); he catches it
  himself (agency, not forced rescue); no rope; SVG plus a dark-background version.*

## 8. Things that did not carry over

These lived only in the old session's workspace or account:

- **Artifacts on the old account** (not visible from another account unless shared): the owner-questions sheet
  («Відкриті питання власнику — 2026-12-11») and the LinkedIn plan doc. Their content is in the repo CSVs and in §5.
  Export or share them from the old account if you want the originals.
- **Local working files**: the hostile-review workspace, full NATO texts used for checking (public copies:
  uvns.hr, nbu.cz, bip.abw.gov.pl, nato.int), and the SSSCIP СТД texts. None of these belong in the repo; fetch the
  public copies again if a check needs them.

## 9. Starting a new session

The backlog is GitHub issues in three milestones (Запуск, Після запуску, Переписування); `CLAUDE.md` holds the
working rules and is read automatically. Suggested first message: *"Work on issue #N in
Ivan-Gokin/grc-foundation-ua. Read docs/HANDOFF.md first."*
