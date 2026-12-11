# Changelog

## Data (unreleased)

- **What is left to map, counted honestly: acts reclassified (decisions ACT-1 to ACT-7, proposed for the owner).** Acts in force with requirements: 197 (208 before). Of the 142 with an available text, 117 are processed (107 mapped to controls, 10 processed with no counterpart) and 25 are left; 55 more have no available text.
  - **Context, not requirements** (`role=context`, the reason in `mapping_scope`; applicability rows and chains kept): the treaties ETS 108, ETS 185, the EU-Ukraine Association Agreement and the Ukraine-NATO Security Agreement bind the state, not organisations (ACT-1); Law No. 679-XIV on the NBU sets the NBU's powers, and its only duties for organisations are reporting to the NBU (Art. 57), not information protection (ACT-2); the 2000 recommendations on active acoustic protection means are requirements for the means (ACT-4, after AUTH-55); CMU Resolutions No. 50/2025, 608/2017, 835/2015 and SBU Order No. 383/2020 set no information protection duties (ACT-5).
  - **Left in the work, with the reason in the decision:** the 1995 recommendations ТР ЕОТ-95 and ТР ТЗІ-ПЕМВН-95 set site-level measures against compromising emanations, which the register already maps to A.7.8/A.7.12 (ACT-4); Order No. 60/2018 of the State Agency for E-Governance requires signatures for long-term records and integrity checks (ACT-5).
  - **Text not available:** DSTU 3396.0-96, 3396.1-96, 3396.2-97 and DSTU 4163:2020 are sold, so `text_access=restricted` (ACT-3); `binding` unchanged.
  - **Amending act:** NBU Resolution No. 24/2025 only approves changes to Regulations No. 4/2021 and No. 178/2022, whose checked editions include them: `role=amending`, its two `amends` links checked against the text (ACT-6).
  - **Mapped through other acts:** new column `sources.csv` `mapped_via` (ACT-7): CMU Resolution No. 1500/2022 through `ua-law-80-94-vr` (row a8-p12), Law No. 1953-IX through `ua-law-1591-ix` and `ua-nbu-70-2026`. `validate.py` checks that each act named has provisions linked to a control, and counts a decision named in `mapping_scope` as cited.
  - SoA (`scripts/test_soa.js`): no control and no provision behind a control changes; the acts set to context or amending leave the profiles' lists of acts (the «context» switch is off there), so the golden file differs in `acts` only and awaits the owner's confirmation of ACT-1 to ACT-6 before `--update`.
  - `quality.py`: coverage now gives `acts_done`, `acts_processed`, `acts_open` and the list `acts_todo`; restricted acts not yet processed are left out of the denominator. `quality_history.csv` gains `acts_done` at the next `--record`.

## Site (unreleased)

- **The register chart shows what is really left.** A fourth part, «текст недоступний» / "text not available" (a violet hatch, in both themes), holds the acts with requirements whose text is restricted (ДСК, NATO, paid standards). The dark part is now «опрацьовано» / "processed": acts mapped to controls plus acts processed with no counterpart (every provision that can be mapped has a mapping row, «—» included, or the act is mapped through other acts, `mapped_via`); its tooltip and the hidden table give the two figures apart. The headline, the menu line, the roadmap and «Стан даних» count the same way, from one shared helper (`reqStats` in `app.js`, `scripts/quality.py`): «Опрацьовано чинних актів з вимогами: 117 з 142 з доступним текстом; ще 55 — текст недоступний».

- **Fix: the Excel download failed for large profiles** (e.g. banks with personal data): a cell of «Обмеження підстав і рішення» grew past Excel's limit of 32,767 characters and the export stopped with an error. Such a cell is now cut at the limit with a note that the CSV has the full text (3 controls for banks with personal data: A.5.14, A.8.5, A.8.24).

- Long pages on phones, the checklist's first screen, the step counter, one «no type chosen» line (from a first-visitor walkthrough). The register, the controls (by control and by act) and the table of legal values show their first 20 rows on a phone and 50 on a wide screen, with «Показати ще 20» and «Показати всі (N)» under them; the window starts again when a filter or the search changes, a link to a row past it (`#src-<id>`, `#/sources?act=…`, `#ctl-<id>`, a group in the jump bar, a key chain's step) widens it to that row, and the downloads still hold the whole list. On a phone the checklist folds its sections (the first one open, «Розгорнути все» beside them, a link to an element opens its section) and the parameters page folds the side-by-side table of the profiles. Page height at 390×844 (uk), before → after, in screens: register 118 → 14, controls 50 → 10, checklist 31 → 6, parameters 22 → 10.5; at 1366×800: register 62 → 19, controls 23 → 12. The checklist opens with one line of intro, the AI warning as a badge («Чернетка ШІ, не вичитано») that opens to the full text, the document switch (a list on a phone) and «Про цей документ» folded, so the first element starts on the first phone screen. The wizard says which screen of a step the reader is on: «Крок 2 з 4 · екран 3 з 3», and «Крок 2/4 · 3/3» in the header (only for steps with more than one screen). The register, the controls, the checklist and the updates page say the same thing when no organisation type is chosen: «Тип організації не обрано: показано вимоги для всіх організацій» (the updates page: «оновлення»), with «Дайте відповідь на шість запитань».
- **Security: integrity of downloads, CSV formulas, a Content-Security-Policy ([SECURITY.md](SECURITY.md)).**
  - `data/SHA256SUMS` lists the sha256 of every data file (`data/`, `oscal/`, `packs/`; `cd _site && sha256sum -c data/SHA256SUMS`), written last by `build.py`. CI attests it, the CISO Assistant libraries, their `index.json`, the libraries zip and `ciso_assistant_sync.py` with `actions/attest-build-provenance` in a job of its own (`attest`), so `gh attestation verify FILE --repo Ivan-Gokin/grc-foundation-ua` proves a file came from this repository's workflow; the site is published only after that job.
  - `ciso_assistant_sync.py` checks every library against the sha256 in `index.json` before it uploads it (also in a dry run) and refuses a mismatch; `--verify-attestation` runs `gh attestation verify` on the index and each library, `--expect-index-sha256` / `CA_INDEX_SHA256` pins the index, `--strict` refuses an index without sha256 or a run without `gh`. Still standard library only; an old index without sha256 is a warning. Guide: `docs/CISO_ASSISTANT_SYNC.md`.
  - CSV exports from the site write a cell that starts with `=`, `+`, `-`, `@`, a tab or a CR as text (a leading `'`, OWASP «CSV injection»; a lone sign and a plain number stay), and the site and `reviews.py` read their own files back without it (`assets/js/safe.js`, `node scripts/test_safe.js`). Published CSV files stay verbatim, so the build stops on a cell that looks like a formula, and `reviews.py check` rejects one in a review.
  - Every page carries a Content-Security-Policy (`scripts/csp.py`, checked by `static_pages.py --check`): `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'`. The theme script moved to `assets/js/theme.js`, the quiz form lost its inline `onsubmit`, the two bars sized with `style=""` are sized through the CSSOM, and 404.html keeps its inline blocks under sha256 hashes. Markdown pages are cleaned of `<script>`, `on*=` and `javascript:` links before they are shown (none of the 40 content pages changes).
  - Reviews are now described as attributed to the pull request author («засвідчені автором PR»), not «signed»: the button reads «Звірити й надіслати» / "Compare and send".
  - Workflow: every action pinned to a full commit SHA; default permissions read-only, `contents: write` only for the build job (it commits `mappings/*.csv`), `id-token` and `attestations` only for `attest`.

- Phone menu: «Довідник» and «Про проєкт» list the names only, without the one-line descriptions, so the whole menu fits on the screen; wide screens keep the descriptions.

## Model and formats (unreleased)

## Release data-2026.12.10 (2026-12-10)

- 107 of 208 acts in force with requirements are mapped to controls (73 in data-2026.12.03; the count now includes acts whose text is restricted, such as NATO policies): 2,369 provisions, 8,894 mappings, 348 register entries. All mappings are AI drafts; no person has reviewed them yet. The sections below list what changed since data-2026.12.03.

### Data

- **DORA incident-reporting deadlines as data: RTS 2025/301 and ITS 2025/302 (completes #101).** DORA Art. 19 leaves the time limits to an RTS that was not in the corpus, so `data/parameters.csv` had no DORA rows.
  - **Register:** Commission Delegated Regulation (EU) 2025/301 (RTS on the content and time limits of the initial notification and the intermediate and final reports on major ICT-related incidents, and the content of the voluntary notification of significant cyber threats) and Commission Implementing Regulation (EU) 2025/302 (ITS on the templates and procedures), both `based_on` DORA, with approximation notes that point to DORA. They apply to financial entities established in the EU (`eu-established` + `finance`), said once in `applicability.csv`. An ICT provider reports for such an entity only under an outsourcing contract (DORA Art. 19(5)), so `eu-fin-ict` does not list the two acts and the golden SoA is unchanged.
  - **Corpus:** `corpus/eu/eu-reg-del-2025-301.md` (the whole OJ text) and `corpus/eu/eu-reg-impl-2025-302.md` (the title and Arts. 1–9; no recitals and no Annexes I–IV). EUR-Lex does not serve its pages to the build environment. Both texts were therefore put together from verbatim quotes of the OJ text, read with a web reader: 2025/301 from the OJ PDF hosted by the Bulgarian Financial Supervision Commission, 2025/302 from the EUR-Lex OJ page. The ledger says so, and its sha256 is of the assembled text, not of the original. Compare with EUR-Lex when possible.
  - **Time limits read from the text (RTS Art. 5):**
    - initial notification: as early as possible, within 4 hours of classifying the ICT-related incident as major, and no later than 24 hours after the entity became aware of it; if it is classified as major only after those 24 hours, within 4 hours of the classification (para. 2);
    - intermediate report: within 72 hours of submitting the initial notification, even if nothing changed; an updated one without undue delay, and in any case once regular activities are recovered;
    - final report: no later than one month after the intermediate report, or after the latest updated one;
    - an entity that cannot meet a time limit tells the authority before it expires and explains why (para. 3);
    - a time limit that falls on a weekend or bank holiday in the entity's Member State moves to noon of the next working day (para. 4). This does not apply to the initial notification and the intermediate report of credit institutions, CCPs, trading venue operators and NIS2 essential or important entities (para. 5), nor to significant or systemic entities whose authority has so decided (para. 6).
  - **Mappings** (`mappings/eu-law.xlsx`, 9 provisions, 28 links, all «ШІ, не вичитано»):
    - RTS Arts. 1–5 map to A.5.24, A.5.26 and RS.CO-02 (AUTH-06), like DORA Art. 19 and NIS2 Art. 23, plus A.5.5 (Art. 1, contacts with the authority) and A.5.27 / RS.AN-03 (Art. 4, root causes). RTS Art. 6 (the voluntary notification) is «визначення» with «—», like DORA Art. 45.
    - ITS Arts. 1, 3–5 map to A.5.24, A.5.26, RS.CO-02 and A.5.14 (secure channels). ITS Arts. 6–7 (telling the authority about outsourced reporting; aggregated reports) are «—» (AUTH-06), and ITS Art. 8 (voluntary) is «—».
    - DORA Art. 19: the two «[ПЕРЕВІРИТИ]» marks for the missing RTS and ITS texts are replaced by the time limits and links to the new rows. DORA's mapping scope names both acts.
  - **`data/parameters.csv`:** 4 new rows (211 in all), addressee `eu-established+finance`. The holiday rule is in `condition_uk`. DORA Art. 19 restates the same values and its readings are dropped in `overrides.yaml`, so the rows come from the RTS only. `extract.py --corpus` now also matches English number words («four hours»): 211 of 211 values are found in their act's text (3 with the number and the unit apart, as before).
  - **Comparisons** (`docs/parameters-conflicts.md`): 12 new pairs, all «різна сфера».
    - DORA against NIS2: lex specialis. For financial entities, DORA (Art. 1(2), recital 16) is the sector-specific act of NIS2 Art. 4, so NIS2 Art. 23 does not apply to them.
    - DORA against the CRA: different events and recipients.
    - DORA against CMU 1533, CMU 1471, the SSSCIP profiles, NBU 178 and NBU 123: different jurisdictions (cross-border pairs).
    - The note on the NIS2 trust-service exception now covers DORA's 72 hours, and the agreements note says from which event DORA counts.
    - `compare.py` sorts act ids without comparing a number with a word: `eu-reg-del-…` made the old sort fail.
  - **CI:** `.github/workflows/site.yml` runs `tools/parameters/extract.py --check` and `tools/parameters/compare.py --check` after `validate.py` (about 2 seconds, with the same openpyxl and PyYAML). A stale `data/parameters.csv` or `docs/parameters-conflicts.md` now fails the check, and the generated doc says so.
- **SSSCIP standards (СТД) in the register: 7 of the 9 in the catalogue at csi.cip.gov.ua.** New source type `ssscip_std` (kind `standard`, ids `ua-std-<designation>`, ELI `eli/ua/ssscip/std/<year>/<designation>`; BLUEPRINT 3.1). All are voluntary until a legal act makes them mandatory (each foreword, item 4; CMU Resolution No. 1424, Procedure item 1), and none is made so by an act in the register: `binding=recommended`, provisions typed «рекомендація» (proposed decision STD-1). Each act's «Умова» says whom its scope clause names, whom the register shows it to, and from when it is in effect.
  - **Not mapped:** СТД-01-001-2026-В (how СТД are written and designated; replaces СТД-900-001-2026-В) and СТД-01-002-2026-В (the standardisation body's working groups) are `procedural`; СТД-02.03-001-2026-В (expert examinations of cryptographic and technical protection means, edition with Change No. 1 of 30.11.2026) is `context`, by analogy with the technical ND TZI (proposed decision STD-2, after AUTH-55). «Обсяг зіставлення» says why.
  - **Mapped (AI drafts, «ШІ (не вичитано)»): 21 provisions, 83 links.** СТД-02-002-2026-В (the seven stages from information assessment to security authorisation and continuous monitoring; 11 provisions, 43 links; sending the authorisation letter is «—» under AUTH-06); СТД-03-002-2026-В (the information owner's choice of the class of a cryptographic means, mapped; the product requirements for the means are one provision for manufacturers with «—» in both frameworks, STD-2; 2 provisions, 5 links); СТД-04-001-2026-В (CSIRT maturity model: one row per parameter category and one for the assessment and report; 5 provisions, 23 links); СТД-04-002-2026-В (risk-based measures, assessment by implementation levels 0–4, the cyber protection plan; 3 provisions, 12 links). Annex A of СТД-04-002 is the CSF 2.0 catalogue under the CSF subcategory ids and is not mapped row by row: «Обсяг зіставлення» records that each measure is the CSF 2.0 subcategory of the same id, and the translations edition `std-04-002-2026-v` now links to the register entry.
  - Addressees (`applicability.csv`, STD-1): СТД-02-002 public sector, state information resources and restricted information, CII owners (its scope clause also names every organisation and every personal-data system: owner question STD-Q2); СТД-03-002 the same information owners and manufacturers; СТД-04-001 sectoral, regional and private response teams; СТД-04-002 state information resources and restricted information, CI operators, CII owners. Only the recommended view changes: the golden SoA's `required` sets are unchanged; `acts` and `with_recommended` change for the `authority`, `ki-operator` and `iot-vendor-eu` profiles (the golden file is not updated in this change).
  - Rights: the state owns the СТД through ДНДІ ТКЗІ (CMU Resolution No. 1424, Procedure item 4). No text is kept: the corpus ledger has one metadata-only row per standard (sha256 of the PDF obtained on 2026-12-10), `scripts/corpus.py` treats `ssscip_std` like NATO documents (ledger only; publishing a text is an error), and the summaries are the project's own short paraphrases.
  - 18 relations (`based_on` CMU Resolution No. 1424 for each; `cites` CMU Resolutions No. 712, 373, 205, 518, 1426, 1471, 1533 and ND TZI 3.6-006-24 from their normative references and bibliographies). Two proposed decisions (STD-1, STD-2) and three owner questions: the two catalogue entries not yet registered and the first adoption date of СТД-02.03-001 (STD-Q1), the wider addressees of СТД-02-002 (STD-Q2), and whether СТД are optional for the beta target like ND TZI (STD-Q3).

- **What a document must contain: checklists traced to provisions (#98).** New tables `data/documents.csv` (3 documents, each with its `policies.csv` id) and `data/doc_checklists.csv` (69 elements). Every element names the provisions it rests on (`provision_ids`), its addressees in the `applies_to` grammar where it is narrower than its sources («Стосується лише»), the legal values from `data/parameters.csv` (`parameter_ids`), a status (`yes`, `conditional`, `recommended`) and keywords for the local check; all rows are `checked = AI`.
  - **Incident response plan** (40 elements, 140 provision links, 12 acts, 28 parameter links): CMU 1533 (National Plan, items 5–27, the Criteria and the public information procedure), the Order 143 methodological recommendations and their Annex 3, IR-8, IR-4, IR-6, IR-2, IR-3 and IR-1 of the Order 409, 419 and 843 profiles, CMU 373 item 29, CMU 518 item 7, Order 75 baseline measures, NBU 178/2022, 143/2025 (the six items of the non-bank plan, п. 41) and 66/2026, and the NIS2 implementing regulation 2024/2690. Overlapping duties are one element with several sources; where the acts differ (one hour to the CSIRT against 24 hours to the NBU for a bank that is a CI operator; 2 hours internally), the element stays one and its parameters show the values.
  - **Cyber protection plan** (15 elements): CMU 373 item 26, CMU 518 item 4, CMU 1799, CMU 1533 item 26, Order 627/772 and the Order 154 AI recommendations. The plan's form and Section IV of the Order 75 recommendations have no provision rows yet, so ten elements point to them in `other_refs_uk` (owner question AI-Q5).
  - **Business continuity and recovery plan** (14 elements): the corpus has no general duty for every organisation, so the elements come from NBU 64/2018, 95/2017, 99/2025, 123/2024, 70/2026 (insurers, payment providers), 66/2026, CMU 205 (public-sector information systems, with RTO/RPO limits) and DORA, its RTS and 2024/2690 for EU entities; a profile none of them reaches sees no elements (owner question AI-Q6).
  - `scripts/validate.py` `check_checklists`: unknown documents, provisions, parameters (or a parameter of a provision the element does not cite), unknown addressee codes, repeated ids, a status that disagrees with the provisions (recommended on a binding provision, mandatory on recommendations only, conditional without addressees) and malformed keywords are errors. Both tables are in `data/datapackage.json`; the build copies them to `_site/data/`.
  - Six open owner questions (AI-Q1–AI-Q6 in `data/owner_questions.csv`) on what the corpus does not settle for working with AI and on the scope of the checklists.

- **Roles in the national cyber incident response system as addressee codes (#100).** A new group «Роль у системі реагування на кіберінциденти» (`response`) in `data/sectors.csv`: `response-subject` (actors of the system, Law 2163-VIII Art. 9 part 3), `csirt-sectoral-regional` (a body with a sectoral or regional CSIRT, or a private team doing its tasks; one code, as the acts always name the two together), `csirt-private` (private response teams; also under `security-services`) and `platform-users` (users of the SSSCIP Order 410 platform). An own CSIRT and a repository user (Order 179) get no code: only CMU 1533 names the former and puts no duty on it; Order 179 п. 8 defines the latter as `response-subject;ncs-bodies`. «Стосується лише» now names these roles on 20 rows: CMU 1533 np-20 (NCCC reporting also for sectoral/regional CSIRTs, ROLE-2) and kr-3, kr-4-5, kr-8, pi-3 (`response-subject` added); CMU 1471 p4, p6, p9, p10 and Order 425 r1-p5, r1-p6, r3-p1–r3-p4, r4-p1–r4-p3, r5-p1, r5-p2 (the `security-services` approximation replaced). Applicability: `response-subject` added to CMU 1533 and Order 410 and replaces `security-services` in CMU 1471, Order 425 and Order 179; `platform-users` added to Order 410. A cybersecurity service provider that is not a response team no longer sees CMU 1471, Order 425 and Order 179. Owners of CI and authorities without a role see what they saw; the golden SoA is unchanged. Three proposed decisions: ROLE-1 (the codes; lifts the «no separate code» proviso of D1471-PD1), ROLE-2 (CMU 1533 п. 20 for CSIRTs), ROLE-3 (voluntary Platform users). Rows stay «ШІ (не вичитано)».
- **Legal parameters as structured data, first stages of issue #101 (`data/parameters.csv`, 207 rows).** Deadlines, frequencies, retention periods, minimums and maximums read out of «Параметр за законом», one row per distinct value of a provision: kind, subject, operator, value, unit, addressee (the `applies_to` grammar), condition, the SP 800-53 measure where there is one, and the verbatim fragment of the parameter it was read from. Scope: every numeric value of the parameter column of the baseline profiles, Orders 409 (50 rows), 419 (61) and 843 (64), and incident and notification deadlines (CMU 1533 пп. 17, 18, 20; CMU 1471; Order 410; NIS2 Art. 23; CRA Art. 14; NBU 178/2022 and 123/2024; 32 rows). Order 425, DORA Art. 19 and NBU 43/2021 were read and set no number (DORA's deadlines are in the RTS, not in the corpus). All rows are `checked = AI`; the free text stays the source and no mapping changed.
  - Extractor `tools/parameters/extract.py` (regular expressions plus the hand-curated `tools/parameters/overrides.yaml`; rerunnable, stable ids). Against `data/sp800-53/baselines_ua.csv` it finds every numeric value of the three profiles; 200 of its 203 readings were right as read (two wrong item letters and one cross-reference, fixed in the overrides). `--corpus` checks each value against the act's text in `corpus/`: 207 of 207 found (3 split across the PDF columns; the CMU 1471 rows quote CMU 1533 п. 20 and are checked against it).
  - `scripts/validate.py` checks the table: known provision and mapping link, enums, positive numbers, SP 800-53 ids, sector codes; a warning when the parameter text no longer contains the fragment (the row may be stale).
  - Comparisons in `docs/parameters-conflicts.md` (`tools/parameters/compare.py`, verdicts in `tools/parameters/conflicts.yaml`). The profiles differ in value only on AU-11 (audit record retention 3 years in 843, set by the organisation in 409 and 419) and SI-2 c (7 days for critical updates in 843); 12 more measures are in 419 and 843 but not in 409. Of 21 pairs of acts with different values for the same subject: one conflict (CMU 1533 п. 17 abz. 2, one hour to the sectoral CSIRT, against NBU 178 п. 19-2, 24 hours to the NBU Cyber Defence Centre, for a bank that is a CI operator), one practical tension (IR-6 a, two hours internally, against CMU 1533 п. 17, one hour to the CSIRT: the example in the issue), the rest different scope.

- **Hostile review 2026-12-09, round 5 (final).** 152 items accepted (26 major, against 49 in round 4), 501 edits; 1 proposed decision (D-836-P20). Majors per round: 287 → 117 → 76 → 49 → 26; the review stops at the round cap. Main changes: CMU 373 п. 20 for state customers of Order 836 suppliers; the full CMU 1799 exemption (payment system operators, participants, technological operators); assessors on the SSSCIP list also for national-standard assessments; KSZI state expertise only as the CMU 712 transition; private response teams only with organisational-technical capability (Law 2163 Art. 9); binding SSSCIP/SBU response demands in Order 463; PSD2 Art. 66/67 only for PIS/AIS providers and DORA payment incidents that are not ICT-related; GDPR conditions written out; DORA RTS continuity content for CCPs and CSDs; AI Act open-source exemption and Art. 49 registration; NIS2 Art. 23(7). The site now trims decision ids written as "A; B". All changed rows stay «ШІ (не вичитано)».

- **Hostile review 2026-12-09, round 4.** 212 items accepted (49 major, against 76 in round 3), 933 edits; 1 proposed decision (D-836-CH2). Main changes: the Law 80/94 Art. 8 conditions now also on the rows that allow a certificate or a KSZI attestation (ND TZI 2.5-008, 2.5-010, 3.7-003, Order 505 levels, Order 810, Order 836 suppliers, CMU 1298, Order 463 crypto); AI Act high-risk duties limited to Annex I Section A (Art. 2(2)); CER Chapter III only for identified critical entities; PSD2 Art. 5 rows include e-money institutions; GDPR Art. 46(3)/47 authorisation; NBU 172 Section IV opened to small payment institutions and the п. 33 limits on digital handwritten signatures; ПКМУ № 1471 reporting channels; Order 534 state-secret conditions for target-profile assessors; DORA microenterprise definition and Art. 30(3) delegation conditions. All changed rows stay «ШІ (не вичитано)».

- **Hostile review 2026-12-09, round 3.** 234 items accepted (76 major, against 117 in round 2 and 287 in round 1), 1,008 edits; 12 questions to the owner. Main changes: the Law 80/94 Art. 8 Part 7 condition (a positive state expert conclusion, not a conformity document, for systems with службова інформація or state secrets) on the Order 843, Order 45, ND TZI, Law 1882-IX and Order 836 rows; addressee conditions that open the parameter (PSD2 rows only for banks and payment providers, DORA RTS Title II not for Art. 16 entities, CMU 1281 only for state enterprises, Order 836 only for suppliers to the protected systems, Data Act Art. 7 exemption, AI Act Art. 27 dates); missing duties (PSD2 Arts. 21, 51/52, 65; CRA Art. 13(14); AI Act Art. 25(2); Data Act Arts. 4(10)–(11), 5(5)) and links (DORA GV.SC-03, GV.RM-05, RC.RP-02, RC.CO-03; Order 402 GV.RM-04); full NIS2 incident thresholds from 2024/2690; a round-2 edit on DORA RTS a16/a17 that silently undid another is restored. All changed rows stay «ШІ (не вичитано)».

- **Hostile review 2026-12-09, round 2.** 324 items accepted (117 major, against 287 in round 1), 1,557 edits; 7 questions to the owner. Main changes: the DORA RTS rows apply to financial entities only (`eu-established+finance`), like DORA's own rows; legal conditions (high-risk AI systems only, qualified trust service providers only, very large platforms only, DORA Art. 16 entities and microenterprises, Law 2155-VIII exceptions) open the parameter of every locked link they limit (AUTH-07); NBU 69/2025 deadlines for financial-sector CI operators in the Law 1882-IX rows; new rows for duties still missing (NBU 172/2023 п. 17, CMU 1298 пп. 3–4, Order 463 п. 3.2.10, PSD2 Art. 5(1) and 68(2)–(4), AI Act Art. 25(4) and 86, DSA Art. 24, Data Act Arts. 3–4, eIDAS Arts. 20–21, DORA Art. 10(4)). All changed rows stay «ШІ (не вичитано)».

- **Hostile review 2026-12-09, round 1: the 66 acts no earlier review covered** (SSSCIP orders, ND TZI, Law 1882-IX, CMU and NBU acts, the Ombudsman's Model Procedure, and the EU acts; NIS2 Art. 21 and 2024/2690 links from the ENISA table are out of scope). Same method as the 2026-12 reviews: 20 segments, three reviewers each, a chair per segment, edits through `apply_ops.py`. 513 items accepted (287 major), 2,738 edits, then a fill pass for the legal parameters of DORA, the DORA RTS and the CRA/NIS2 rows (100 links). All changed rows stay «ШІ (не вичитано)».
  - SSSCIP documents that call themselves voluntary (Orders 463, 505, 154, 810, 811, 661, 798, 141) are typed «рекомендація» (REV-D1). The site already showed them only as recommended.
  - DORA rows apply to financial entities only (`eu-established+finance`); Art. 16 and microenterprise exemptions are recorded; DORA RTS Title III (simplified framework) is mapped.
  - New rows for duties the drafts had missed, among them CRA Art. 14 reporting, NBU 172/2023 пп. 20–23, 46, 55, 64, and Order 463 пп. 3.2.8–3.2.12.
  - One new proposed decision, D1799-PD4 (how CMU 1799 п. 1 defines the systems it covers).

- **Owner decisions of 2026-12-09: all 108 proposed decisions are decided.** The owner confirmed them as proposed in the review list. 101 stand unchanged.
  - **REV-C6 changed:** the cyber protection measures of CMU Resolution 373 items 25–33 now apply under the condition of item 14 para. 5 (Law 2163-VIII extends to the system). That condition leaves out isolated communication systems. Items 14 and 25–33 say so in their notes.
  - **REV-CL-PD-5 changed:** an ISO/IEC 27001 certificate is a sufficient document of conformity for a data-centre provider (item 7 of the Requirements) only from a conformity body in electronic communications. It does not release the provider from items 3–5 or the documents of item 10. The certificate rows of CMU Resolution 154 note this.
  - **D771-PD1 settled against the text of CMU Resolution 1358/2020** (edition 26.06.2025): network users are legal entities and the security and defence forces; special users are the security and defence forces. Order 771 now also applies to `defence`.
  - **PD-843-1 refined:** it now points to REV-R5-NA-1 for who exactly is bound.
  - **Still open, outside the data:** REV-C4 and REV-C5 are drafting errors in Orders 409 and 75 to report to SSSCIP, and REV-C7 still carries «[ПЕРЕВІРИТИ]», a check of the SSSCIP order base.

- **Pack spec v0.2** (`docs/spec/pack-v0.md`). Additive only: a v0.1 pack reads as v0.2 with the new columns empty.
  - Organisation features: a shared `features` table (`data/features.csv`: where it is established, where its customers and data subjects are, employees, revenue, total assets, consumers) and one expression grammar for `applies_to`, the new `applicability.condition` and the new `legal_categories.features`. `eu-established` and `eu-customers` are the first categories expressed in features.
  - Periods: `valid_from` / `valid_to` on provisions and applicability rows. Binding scope for court decisions and enforcement actions: `sources.binding_scope` (parties, jurisdiction, persuasive) and `bound_to`.
  - Relations `interprets`, `preempts`, `sets_floor_for`, `modelled_on`; the `approximation` table becomes part of the spec.
  - `provisions.notes` and `applicability.basis` move into the translations, so no pack column holds untagged text.
  - The US stress test is rewritten in v0.2 form and fits it in full (102 of 102 checks; v0.1: 88 of 94). It also fixes the example: the § 500.19(a) exemption does not cover § 500.12, so it is shown on § 500.16 instead.
  - The working files of `sources`, `provisions` and `applicability` do not have the new columns yet; the build writes them empty. The app is unchanged.

- **ND TZI 3.6-006-24 baseline profiles** (low, moderate, high) added to the system level: new columns `low`, `moderate`, `high` in `data/sp800-53/baselines_ua.csv` and three `kind=baseline` rows in `profiles.csv`. They come from Table B.1 (one «Х» per profile, the profiles being hierarchical) and are checked against Table A.1: 149 / 287 / 370 controls and enhancements, the same counts as NIST SP 800-53B Rev. 5.
  - RA-5(11) is in all three profiles in Table A.1 but has no row in Table B.1; it is taken from Table A.1.
  - The privacy column of Table A.1 is not carried over. The profiles have no parameter values, so their `*_params_uk` columns are empty.
  - The system view lists them after the SSSCIP order profiles, with a note that they are a starting point and become binding through a sector or target profile.

- **EU sector acts mapped** (`mappings/eu-law.xlsx`, 27 provisions) to ISO/IEC 27001:2022 and NIST CSF 2.0. AI-extracted, not yet proofread.
  - **eIDAS** (consolidated, with eIDAS 2.0): requirements for non-qualified (Art. 19a) and qualified trust service providers (Art. 24). eIDAS 2.0 points to it.
  - **ePrivacy Directive**: security of services and breach notification (Art. 4), confidentiality of communications and cookies (Art. 5).
  - **CER Directive**: critical entities' risk assessment, resilience measures, background checks and incident notification (Arts. 12–15).
  - **RED Delegated Regulation 2022/30**: which radio equipment must meet the network, privacy and anti-fraud essential requirements (Art. 1).
  - **PSD2**: risk management, incident notification, strong customer authentication and credentials protection (Arts. 95–97), with DORA noted for credit, e-money and payment institutions.
  - **EECC**: not mapped. Its security Arts. 40–41 were deleted by NIS2 Art. 43 from 18.10.2024; the mapping scope says so.
  - Breach and incident notifications follow AUTH-06; other submissions to an authority are «—». `iot-vendor-eu` gains the RED requirements.

- **Data Act mapped** (`mappings/eu-law.xlsx`, 9 provisions, Official Journal text; the Digital Omnibus amendments are still in negotiation) to ISO/IEC 27001:2022 and NIST CSF 2.0. AI-extracted, not yet proofread.
  - Connected-product duties (Arts. 3–5, 11, 36) apply to `vendors`; cloud switching and foreign governmental access (Arts. 23, 25, 26, 28, 32) to `cloud`; data for public bodies in exceptional need (Arts. 14, 15) to every reader.
  - Data access and market duties are «—». Trade secrets (Art. 4(6)–(8)), technical protection measures (Art. 11), switching exit and erasure (Arts. 23, 25), foreign governmental access (Art. 32) and smart contracts (Art. 36) map to specific controls.
  - New regression profile `iot-vendor-eu`; `saas-eu` gains A.5.23, A.5.31 and others from Arts. 23 and 32.

- **DSA mapped** (`mappings/eu-law.xlsx`, 13 provisions) to ISO/IEC 27001:2022 and NIST CSF 2.0. AI-extracted, not yet proofread.
  - Duties of all intermediaries and hosting apply to every DSA reader. Online-platform duties (Arts. 20–28, not for micro and small enterprises) and very-large-platform duties (Arts. 34, 35, 37, 41) apply to `platforms`. Art. 13 (a legal representative) applies only without an EU establishment.
  - Most DSA duties concern content and users and are «—». Notifying law enforcement of a threat to life (Art. 18) is mapped as incident reporting (AUTH-43). Risk assessment, the yearly audit and the compliance function map to 6.1.2/6.1.3, A.5.35 and 5.3.
  - New regression profile `platform-eu`; `saas-eu` (hosting with EU customers) gains the hosting and contact-point duties.

- **EU incident reporting follows AUTH-06**: NIS2 Art. 23, DORA Art. 19, GDPR Art. 33 and AI Act Arts. 55(1)(c) and 73 lost their separate «—» rows for the report to the authority. Their reporting is now mapped to incident management (A.5.24, A.5.26; RS.CO-02), with the recipient and deadline in «Параметр за законом», as AUTH-06 says. Other reports to an authority (DORA RTS Art. 27, GDPR Art. 36, AI Act Art. 20) keep «—». `saas-eu` gains A.5.26 and RS.CO-02 from GDPR Art. 33.

- **AI Act mapped** (`mappings/eu-law.xlsx`, 22 provisions, from the consolidated version of 27.07.2026 with the «digital omnibus» amendments) to ISO/IEC 27001:2022 and NIST CSF 2.0. AI-extracted, not yet proofread.
  - Provider duties (risk management, data governance, documentation, logs, robustness and cybersecurity, QMS, corrective actions, general-purpose models, post-market monitoring, serious incidents) apply to the `ai` sector; deployer duties (Art. 26 use, oversight and monitoring, logs for 6 months; Art. 27 fundamental rights impact assessment) to `ai-users`. AI literacy, prohibited practices and transparency apply to both. Art. 22 (an EU representative) applies only without an EU establishment.
  - Prohibited practices, human oversight and transparency are «—»: ISO/IEC 27001 and CSF have no counterpart. Reports to authorities are «—» (AUTH-06).
  - New regression profiles `ai-provider-eu` and `ai-deployer-eu` check that providers and deployers get their own duties.

- **GDPR mapped** (`mappings/eu-law.xlsx`, 31 provisions): obligations of controllers and processors to ISO/IEC 27001:2022 and NIST CSF 2.0. AI-extracted, not yet proofread.
  - Principles, lawful bases, consent and data subject rights (Arts. 5–7, 9, 12–22) are a subset of A.5.34 and GV.OC-03, as in the mapping of the Ukrainian Law No. 2297-VI. Chapter IV (Arts. 24–30, 32–39) and transfers (Arts. 44, 46) map to specific controls; security of processing (Art. 32) is mapped point by point. Breach notification and prior consultation with the supervisory authority are «—» (AUTH-06).
  - Art. 27 (an EU representative) applies only to an organisation with customers in the EU and no EU establishment (`eu-customers+!eu-established`).
  - The `saas-eu` regression profile gains A.8.11, A.8.27 and RC.RP-03. Profiles without a link to the EU market are unchanged.

- **Ukraine's approximation of EU acts** (new table `data/approximation.csv`, 24 EU acts): how far Ukraine has implemented each act, from Annex 1 of the IEP/IER study (Oleksiuk, 2025; legislation as of November 2024). 20 acts have a status (implemented, partly, not implemented, not for Ukraine to implement). For the 4 delegated or implementing acts the study does not assess on their own, the note points to the parent act. Later steps from this register are added in the note, for example Law No. 4336-IX for NIS2 and the NBU's 2025 DORA amendments.
  - The register shows a badge on the act («в Україні впроваджено частково») and the assessment in the act's details.
  - `validate.py` checks the table; the pack spec gets it as an optional `approximation` table, carried in the Ukrainian pack.

- **DORA RTS on the ICT risk management framework (Delegated Regulation 2024/1774) mapped** (`mappings/eu-law.xlsx`, 25 provisions): Title II, Arts. 2–27, to ISO/IEC 27001:2022 and NIST CSF 2.0. AI-extracted, not yet proofread.
  - These detail DORA Chapter II for financial entities, so like DORA's own provisions they apply to a reader with an EU establishment (`eu-established`); an ICT provider to EU financial entities does not get them.
  - Art. 27 (the framework review report): the internal review maps to 9.3 / GV.OV-03, the submission to the competent authority is «—» (AUTH-06). Art. 1 (proportionality) and Title III (the simplified framework for DORA Art. 16 entities) are not mapped; the act's mapping scope says why.

- **DORA mapped** (`mappings/eu-law.xlsx`, 37 provisions): Chapter II (Arts. 5–14), III (Arts. 17–19), IV (Arts. 24–27), V (Arts. 28–30) and Art. 45, to ISO/IEC 27001:2022 and NIST CSF 2.0. AI-extracted, not yet proofread.
  - Our own mapping, cross-checked against the OpenKRITIS DORA mapping (Paul Weissmann). Where we took a control from it or kept a different reading, the provision's note says so; OpenKRITIS is credited on the Contribute page.
  - Provisions for financial entities apply to a reader with an EU establishment; the contract terms of Art. 30 also reach ICT providers to EU financial entities. A new SoA regression profile `ict-to-eu-finance` checks that only those reach such a provider.

- **EU acts mapped from ENISA and JRC material** (new workbook `mappings/eu-law.xlsx`, 83 provisions, about 400 links).
  - NIS2 Implementing Regulation 2024/2690: all 49 points of the Annex, with the links to ISO/IEC 27001:2022 and NIST CSF 2.0 taken unchanged from ENISA's mapping table v1.2 (REG-EU-01). Obvious slips in the table are corrected and listed in the decision.
  - NIS2: Art. 20, Art. 21(2)(a)–(j) as the union of ENISA's links for the Annex points behind each letter (AUTH-56, proposed), Art. 23 with the report to the authority as «—» (AUTH-06).
  - CRA: the essential requirements of Annex I (Part I(1), (2)(a)–(m), Part II(1)–(8)), controls chosen by AI with the JRC–ENISA standards mapping (2024, CC BY 4.0) in view (REG-EU-02); each note says whether that report names ISO/IEC 27001/27002 for the requirement.
  - The paragraph locator (`assets/js/locate.js`) now reads EU texts: «Article N», lettered points «(a)», «ANNEX» / «ANNEX I», «Part I» and points «(2)» or «1.1.», so EU provisions open at their paragraph.
  - With these, a profile with a link to the EU market gets controls from EU law: the `saas-eu` regression profile goes from 50 to 99 ISO/IEC 27001 controls.

- **New dimension «Зв'язок з ринком ЄС»: EU acts that bind a Ukrainian organisation directly become mandatory for it.**
  - Six codes in a new sector group `eu` and a fifth question in the questionnaire: an establishment in the EU, customers or users in the EU, products on the EU market, digital services to customers in the EU, AI output used in the EU, ICT services to EU financial entities.
  - Every applicability row of an EU act now names one of these codes and the scope article: the GDPR (Art. 3), NIS2 (Art. 26), the AI Act (Art. 2), the CRA (Art. 2, 13), the DSA (Art. 2, 13), the Data Act (Art. 1(3)), the DGA (Art. 11(3)), DORA through ICT contracts (Arts. 28–31). Acts that bind only EU organisations (EECC, PSD2, eIDAS, CER, ePrivacy and others) need `eu-established`. Every EU act has an act-level condition saying when it reaches a Ukrainian organisation.
  - The engine (`assets/js/engine.js`): such acts join the mandatory list and, once their provisions are mapped, the controls table; without an EU code they stay on the EU tab for orientation. Step 5 lists them under «Право ЄС, що діє для вас прямо»; the register marks them «ЄС, діє для вас».
  - A new SoA regression profile `saas-eu` (cloud, personal data, EU customers, digital services to the EU).

- **Six chains from EU acts to Ukrainian law**: NIS2 → Law 4336-IX → Law 2163-VIII → bill 12207; DORA → NBU 178/2022, 4/2021, 24/2025, 143/2025; PSD2 → Law 1591-IX → NBU 58/2023, 64/2025; EECC → Law 1089-IX → Law 4670-IX; eIDAS → Law 2155-VIII → eIDAS 2.0; GDPR → Convention 108 → Law 2297-VI → bill 8153.
  - New or checked relations: the four NBU resolutions name DORA in their preambles (`applies`), NBU 64/2025 names PSD2, the President's Office says Law 1591-IX aligns with PSD2, SSSCIP says Law 4336-IX is based on NIS2. NBU 58/2023 and Law 2155-VIII rest on the IEP/IER study by L. Oleksiuk (2025) and are marked medium.

- **Technical ND TZI: three regulatory chains, role context** (owner decision B-ND-TECH, AUTH-55).
  - New chains: «Засоби захисту від НСД» (Decree 1229/99 → state expertise 93/2007 → criteria 2.5-004-99 and 2.5-005-99 → 3.6-001-2000 → expertise procedure 2.6-001-2011 and methods 2.7-009/010-2009), «Об'єкти інформаційної діяльності» (1229/99 → DSTU 3396.1 → site categorisation 1.6-005-2013 → emanation recommendations of 1995 → copier classifier and use → method for detecting covert devices 2.7-011-2012), «Засоби пошуку і протидії» (1229/99 → 93/2007 → classifier 1.5-002-2012 → radio detectors, non-linear junction detectors, telephone-line equipment).
  - The 14 technical documents become context acts: each one's «Обсяг зіставлення» says whom the text binds and which chain shows its place. They leave the coverage count: 107 of 153 acts are mapped (70%).
  - 34 new `cites` / `based_on` relations from the documents' normative references and scope sections.
  - Library queue: the certification rules 75/91 of 2007, the permit regulation cited by 2.7-011-2012, and the approval orders of the technical ND TZI.

- **ND TZI, batch 3: site categorisation and copiers mapped; technical documents explained** (`mappings/system-protection.xlsx`, 3 provisions, AI-extracted and not yet proofread).
  - 1.6-005-2013 (categorisation of sites where restricted information circulates: category IV or III, list of sites, commission, review every five years) and 2.7-002-99 (copiers for restricted information).
  - 14 technical documents (equipment requirements and test methods, classifiers, state expertise of tools, method for detecting covert devices) get an act-level «Обсяг зіставлення»: there is nothing in ISO/IEC 27001 or NIST CSF to map them to. How to count them is owner question B-ND-TECH.

- **ND TZI, batch 2: the security-system documents of 2024 and the 1999 criteria mapped** (`mappings/system-protection.xlsx`, 14 provisions, AI-extracted and not yet proofread).
  - 3.6-006-24 (selection of measures): programme and profile choice, base / sector / target profiles, compensating measures. The catalogue itself is not mapped row by row; act-level «Обсяг зіставлення» explains why and points to the SP 800-53 layer.
  - 2.3-025-24, Volume 1 (assessment method: plan, per-measure assessment with examine / interview / test, report and follow-up); Volumes 2 and 3 as one row each.
  - 2.5-004-99 (service groups and assurance levels) and 2.5-005-99 (classes 1–3 of automated systems and standard profiles).
  - 1.1-003-99 (terminology) is now a context act: it sets no requirements.

- **ND TZI, batch 1: nine SSSCIP normative documents mapped** (`mappings/system-protection.xlsx`, 25 provisions, about 110 links, AI-extracted and not yet proofread).
  - 1.4-001-2000 (information protection service), 3.7-003-2023 (building the comprehensive protection system), 3.6-005-21 (security categorisation), 2.6-004-21 (security authorisation package), 2.5-010-2003 (web pages of state bodies), 2.5-008-2002 (confidential information in class 2 systems), 1.1-002-99 (general provisions), 3.7-001-99 (technical specification), 3.6-001-2000 (technical protection tools; act split into users and vendors).
  - Steps that only a state body can take (state expertise, authorisation decision, SSSCIP agreement of specifications) get «—» rows under AUTH-06.
  - Coverage: 91 of 170 acts mapped to controls (54%).

- **Two new key chains.**
  - «Оцінювання стану кіберзахисту»: from the repealed independent audit (CMU 257/2023) to self-assessment and external assessment under CMU 1799/2025, Orders 534/2026 and 285/2026, and where the results go.
  - «Критична інфраструктура»: from designating an object (Law 1882-IX, CMU 1109) through CII identification (CMU 943) and the security passport (CMU 818) to the protection plan (Order 627/772), the general requirements (CMU 518) and Order 75; OT/ICS (Order 463) is the last, non-binding step.
- **Currency checks in `scripts/validate.py`.**
  - A chain step on a repealed act is an error, unless the act that repealed it is also a step of the chain (a chain that tells the history).
  - An act in force that sets requirements but rests only on repealed acts is a warning (now: Order 702/2024, based on CMU 257/2023 and Order 228/2024).
  - A row that points to another row («рядок ua-…:p5») that does not exist is an error; one that points to a repealed act is a warning.
- **The owner closed all 99 open questions of the 2026-12 reviews** (`data/owner_questions.csv`, decided 2026-12-08).
  - New sector codes: insurers and non-bank financial payment service providers (`payment-providers`).
  - New act: SSSCIP Order No. 509 of 19.08.2021, which names the NATO documents and military standards for building and accrediting systems with NATO restricted information, and a new key chain «Інформація НАТО». The Law on State Secrets (Arts. 20, 21, 22–28) now also shows for NATO information.
  - Act-level conditions for eight acts, and a new act-level field «Обсяг зіставлення» (`mapping_scope_uk/en`): what the mapping covers and leaves out, said once instead of on every row (Laws 1907-IX and 1591-IX so far).
  - Mapping rules on the method page, with decisions AUTH-42 to AUTH-54.
  - New provisions, among them archive safekeeping (MoJ Rules 1000/5), paper records (CMU 55/2018), regulator's orders (Laws 1089-IX, 1907-IX), Table 5.1 of ND TZI 3.6-004-21.
  - Acts the owner decided to add whose texts still have to be saved by hand: `docs/library-queue.md`.
- **Eleven SSSCIP orders that had no mapping are settled.**
  - Mapped: OT/ICS cyber protection recommendations (463/2023, by CSF 1.1 category, with the standard target profiles), cloud service recommendations (505/2024, one row per catalogue domain, for cloud providers), the CI protection plan against the design threat «cyberattack/cyber incident» (627/772), the model public offer for vulnerability search (141/2026), AI cyber protection recommendations (154/2026).
  - Not mapped, with the reason said once at act level: forms and procedures for sectoral authorities (44/2026, 23/2021); recommendations whose basis was repealed (702/2024 on the independent audit under CMU 257/2023); documents of the experimental declaration procedure of CMU 627/2024, repealed from 01.01.2026 (base profile 317/2024, assessment recommendations 354/2024, target profile guidance ER-09/2025).
- **Library: nine more acts from the queue** (texts saved from zakon.rada by the owner, 2026-12-08).
  - New in the register and the corpus: Laws No. 1953-IX and No. 2463-IX, Law No. 4466-IX «Про факторинг», CMU Resolutions No. 1500/2022, No. 1298/2023 and No. 798/2023, NBU Resolutions No. 82/2025, No. 172/2023 and No. 64/2025, and Arts. 257, 258 of the Civil Code.
  - New provisions: CMU 798/2023 (qualified signatures, seals and time stamps in state institutions), CMU 1298/2023 (signer duties; protection of systems that run signature software), NBU 172/2023 (access to e-document systems, integrity of e-documents, digital handwritten signature, certificate revocation), NBU 82/2025 (open banking certificates).
  - Rows that waited on these texts are checked and lose their `[ПЕРЕВІРИТИ]` marks: the start date of open banking and Section V of NBU Regulation No. 58 (01.12.2025, after Law No. 2463-IX), regulatory capital in NBU Regulation No. 123, technical administrators of public registers (Law No. 4466-IX widened them and has no transitional rules), the limitation period (Civil Code), CMU 263 and its link to CMU 1500.
  - A finding: CMU 764 item 105 refers to CMU 1298 for cryptographic parameters, but the current text of CMU 1298 sets none (the paragraph was deleted in 2024). The row says so.

- **Batch 11: payments and information law.** Eight acts mapped to controls, 203 provisions and 839 mappings: NBU Resolutions No. 123/2024 (information security of payment services providers), 58/2023 and 80/2025, the Laws on Payment Services (1591-IX), on Information (2657-XII), on Electronic Documents (851-IV) and on Public Electronic Registers (1907-IX), and CMU Resolution No. 263/2022. They went through five rounds of hostile review by AI reviewers (`docs/review-2026-12-b11`); valid major comments per round fell 46 → 40 → 34 → 28 → 15. The review stopped at its round cap without converging, so `data/ai_reviews.csv` records the acts as not converged. No person has checked the mappings yet.
- **19 new owner questions** (`data/owner_questions.csv`, ids `B11-…`): register conditions for NBU 123, NBU 80 and NBU 58 and CMU 263, scope (users of register data, a report on eliminated violations), readings of the law (critical technological information under Law 80/94, Law 1907-IX versus Law 80/94 on cloud providers in wartime), three proposed rules for `data/decisions.csv`, and acts to add to the library.
- **New relation `replaces` (`dct:replaces`)** for an act that took over the role of one that was never formally repealed: Orders 409 and 419 replace the 2024 base profile 317, Order 810 replaces 354, Order 811 replaces ER-09, Order 285 replaces 702. The validator warns when a replaced act still sets requirements and stops a chain step on a replaced act unless its successor is in the chain.

### Site

- **Launch UX: one act count, a register chart, a lighter start page.**
  - **One count of acts.** An act «with requirements» is in the core register, in force and sets requirements, restricted text included (NATO policies, ДСК and ВСТ standards count as requirements not yet mapped). One helper (`reqActs` in `app.js`) feeds the menu, the start page, the chart and the roadmap; `scripts/quality.py` and «Стан даних» use the same denominator for acts mapped and acts reviewed by AI to no major comment. Today: 107 of 208 acts with requirements mapped; 310 acts in the Ukrainian register, 348 with the 38 EU acts for reference. The labels now say what they count («чинних актів з вимогами», «у реєстрі разом з довідковими»), and the register tabs carry the same in a tooltip.
  - **Register chart** («Акти в реєстрі за видами документів»), computed in the browser: one 100% bar per group of documents (laws with bills, CMU resolutions and orders, SSSCIP orders, NBU resolutions, standards НД ТЗІ, СТД, ДСТУ, ВСТ, NATO, other), split into mapped, with requirements not yet mapped, and without requirements in force (context, repealed, drafts), the count in each segment and the total at the end; a «Усього, Україна» row and EU law apart. A short table for screen readers, its own colours in the dark theme, labels above the bars on phones. On `#/sources` above the tabs, and on the start page in «Стан проєкту» in place of the per-sector meters.
  - **Two menus.** «Довідник» (acts, controls, risk scenarios, who is who, legal parameters, what a document must contain, translations) and «Про проєкт» (what Kreslenyk is, methodology, GitHub).
  - **Start page.** One headline, «Побудуйте СУІБ з урахуванням вимог закону.», with the next step (GRC engineering) in a smaller line under it. The workflow scheme («У Кресленику» / «У вашому інструменті», the note on changed acts and the second «Почати») moved to «Що таке Кресленик» (`#/about#workflow`); the start page keeps one line linking to it. The «fully checked by a person 0 / 107» meter became an invitation: the honest state of the review, why it matters and «Допомогти з вичиткою» to the review order on `#/contribute`; once a person has checked mappings it counts them as progress.
  - **Key chains folded.** On `#/sources` the chains are one closed line under the tabs («Ключові ланцюги: як вимоги переходять з рівня на рівень (15)»), so the filters and the list come first; links to `#chain-<id>` and `#key-chains` open it.
- **How much of each act a person has checked (#97).** Every act shows «вичитано людиною N з M зіставлень» (and how many more are checked once or under discussion): on its static page (`laws/<id>/`, a new «Вичитано людиною» line with a link to review it), in a new «Вичитано» column of the act index (`laws/`, `en/laws/`) and in the register on the interactive site. The count follows the site's review badge: `review_status = reviewed` with «Хто перевірив», or two signed confirmations in `reviews/`. Mappings on the static pages now carry the same badge as on the site.
- **Review order (#97).** New `scripts/review_priority.py`, run by `build.py`, writes `data/review_priority.csv`: one row per act with mappings, ranked by `score = cited_rows + locked_controls + 5 × (cited_decisions + chain_steps + relations_in)`, i.e. how many rows of other acts cite it by kind and number in their caveats and notes, how many controls it locks in an SoA or CSF profile, and how many decisions, key-chain steps and acts issued under it point to it. «Як долучитися» lists the first ten acts that still have unreviewed mappings, with their review meter, the reasons and links to review them, their page and their feed. The formula is explained on the Methodology page (uk, en), and the file is described in `datapackage.json`.
- **An Atom feed per act (#99).** New `scripts/act_feeds.py`, run by `build.py`, writes `feeds/acts/<lang>/<source_id>.xml` for every act (674 feeds). One entry per completed day: the act added, repealed or a new wording checked (from `scripts/updates.py`), provisions added, changed (which fields) and retired, mappings added, changed (which fields) and removed, and legal parameters changed (old → new), read from the history of the readable copies `mappings/*.csv` on the main line. Every provision links to its permanent anchor `laws/<id>/#<code>`. Each act page names its feed in `<link rel="alternate">` and shows a link; the register on the interactive site links it too, the Updates page (`#/subscribe`) points to it, and `llms.txt` describes it. `static_pages.py --check` (and the build) fails if a feed is missing, is not well-formed Atom or is not linked from its act page.
- **Laws feeds link the act pages.** Entries of `feeds/laws/<lang>/*.xml` now point each act at `laws/<id>/` (`en/laws/<id>/`) instead of the hash route `#/sources?act=…` (recommendation 3 of `docs/findability-audit.md`).
- **«Що має містити документ» (`#/checklist?doc=ir-plan`, #98).** A page per document (incident response plan, cyber protection plan, continuity plan), in the About menu under the reference and linked from the SoA step. The elements are filtered by the profile with the engine's addressee logic: an element shows when one of its provisions reaches the reader and its own «Стосується лише» fits; it is «обов'язково» when a binding provision reaches the reader and «рекомендовано» otherwise; the parameters shown are those whose addressee fits. Each element lists its sources with permanent links to the provision's static page, other places in the act, its parameters and notes; elements for other addressees can be shown on request.
  - Export to Excel (README and the checklist with blank columns for where, who and status) and Markdown (a list of boxes).
  - «Перевірити чернетку»: a .txt, .md or .docx file (read in the browser with the workbook library already on the site) or pasted text is checked against each element's keywords: found, partly, not found. Nothing leaves the browser, and the page says it is a hint, not an assessment. The same check serves a draft written by AI.
  - «Бриф для ШІ»: the checklist as a Markdown prompt with `{{ORG_NAME}}`, `{{SECTOR}}`, `{{CISO}}`, `{{CSIRT_CONTACT}}` and other placeholders, downloaded with the placeholders kept (for public chats) or with values typed into a form and substituted in the browser; the values are not stored.
- **«Як працювати з ШІ» (`#/guide?c=ai`, a new guide chapter).** Three modes (a local model, a corporate cloud model under contract, a public chat with placeholders only), each condition tied to a provision in the corpus (Law 80/94-VR Art. 8, Law 2075-IX Arts. 10–11, CMU 736 items 11 and 14, Law 2297-VI Arts. 4, 14, 29, NBU 99/2025, Order 154), and a table of what the reader's profile allows. Marked as awaiting the owner's review; what the corpus does not settle is listed as owner questions.

- **Findable without JavaScript (#94, #95, #96).** `scripts/static_pages.py` (run by `build.py`) writes a static page for every act (`laws/<source_id>/`, English `en/laws/<source_id>/`, indexes at `laws/` and `en/laws/`): its register entry and its provisions with type, «Стосується лише» in words, legal parameters, ISO/IEC 27001 and NIST CSF 2.0 controls with the project's names and the review status. Each provision has an anchor, so `laws/<source_id>/#<code>` is its permanent address; retired codes keep an anchor with a pointer. Pages carry a title, description, canonical, hreflang, Open Graph and schema.org `Legislation` markup, and link back to the interactive site. Also `llms.txt` (the data explained for AI agents), `sitemap.xml` and `robots.txt`. The build fails if a provision has no anchor or an act page is missing from the sitemap.
- **One indexing switch.** `"indexing"` in `data/meta.json`: `noindex` (now) keeps `noindex, nofollow` on every page, the preview banner, and a `robots.txt` that disallows everything; `index` (launch) removes them and names the sitemap in `robots.txt`. README, BLUEPRINT and REUSE describe it; findings and launch steps in `docs/findability-audit.md`.
- **Permanent link beside each provision.** The mapping page, review cards, the controls lists, the gaps list and the text page show the provision's permanent address with a «Скопіювати посилання» button; the register links each act's static page.
- **`provisions.csv` + `mappings.csv` as the format for analysis.** README, Methodology and About name them, with the key fields and a join example (pandas, SQL, Power Query); `noscript` in `index.html` now links the data files, `llms.txt` and the act pages instead of telling readers to clone the repository.
- **Head of `index.html`:** Open Graph and Twitter meta, canonical, schema.org `Dataset` with download links (for Google Dataset Search), `<link rel="alternate">` for the Atom feeds and `eli.jsonld`, `<link rel="describedby">` for `datapackage.json`. Code blocks on Markdown pages scroll instead of widening the page on a phone.
- **Question 6: a role in the national cyber incident response system (#100).** Step 1 asks whether the organisation is (or has) a sectoral or regional CSIRT, a private response team, or a user of the information sharing platform; the answers give the new role codes. «None, or I don't know» is ticked by default, so a reader who skips it gets the same profile as before. The question's help explains why an own CSIRT, a CI operator and a repository user need no answer here.
- **The addressee under each provision.** Where a provision is narrower than its act, «Стосується лише» in words now stands under the provision's text on the controls page (by control and by act), on the mapping page and on review cards, not only behind «Докладніше».
- **New page: Legal parameters (`#/parameters`, under About → reference).** Orders 409, 419 and 843 side by side per SP 800-53 measure (by default only where they differ, rows with different numbers marked), and every value of `data/parameters.csv` in a table filtered by act or group, kind and text; each row links to its mapping. Download of the CSV and a link to `docs/parameters-conflicts.md`. Ukrainian and English interface; subjects and conditions are Ukrainian. The method page lists `parameters.csv` with its row count.

- **Translations: NIST SP 800-53 (`#/translations?std=sp800-53`).** Control and enhancement names only, no control text: the English original (1,196 from the NIST OSCAL catalog, release 5.2.0), НД ТЗІ 3.6-006-24 (1,189 names from the Section 10 headings; it lacks the seven ids added in release 5.2.0: IA-13, IA-13(1)–(3), SA-15(13), SA-24, SI-2(7)) and a machine translation of the English names, labelled as AI and not proofread. Same page as the CSF comparison, with families as the filter and the summary; withdrawn controls are shown but not counted. Default pair: НД ТЗІ vs the machine translation. Data: `data/translations_sp800-53.csv` and three rows in `data/translation_editions.csv` (validated against the catalog ids); extractor `tools/translations/extract_sp80053.py`. The CSF comparison and its links are unchanged.
- **Translations: a hub page.** `#/translations` now lists the frameworks (NIST CSF 2.0, NIST SP 800-53, ISO/IEC 27001, terminology); the reader picks one, then the editions to compare. Only NIST CSF 2.0 has a comparison so far (`#/translations?std=csf-2.0`); the others are marked «Готується». Old links with `fn`, `a`, `b` or `only` still open the CSF comparison.
- **New page: Translations (#/translations).** NIST CSF 2.0 in the English original beside its Ukrainian editions: the catalogue of measures in SSSCIP Order No. 75/2026, the standard СТД-04-002-2026-В (Annex A, in effect from 30.11.2026) and a machine translation of the original made by AI and labelled as such. The reader picks two editions to compare; words only in one are marked, each row shows the share of common words, and a summary counts identical, nearly identical and changed subcategories per function. Data: `data/translation_editions.csv`, `data/translations_csf-2.0.csv` (validated; the СТД text is not under CC BY 4.0, see README). Extractor: `tools/translations/extract_csf.py`.

- **Human review reaches the workbooks by the same path as the AI review.** New `python3 scripts/reviews.py ops`. It turns every verdict the maintainer accepted in `reviews/` into edit ops for `tools/review/apply_ops.py`:
  - a link with an accepted «correct» becomes `reviewed`, with the reviewers' logins in `reviewed_by`;
  - an accepted «wrong» with a proposed control replaces the link, keeping its relationship and parameter;
  - «missing», disagreements and links changed since the verdict are listed for a person.

  It is idempotent over the whole log, so a link already marked is skipped. The inbox's round instructions, `reviews/README.md` and `tools/review/README.md` describe the step.

- **CSS clean-up, no visual change.** 31 rules and one more selector that no page uses any more are removed from `assets/css/site.css` (the old questionnaire result block, the earlier «who it concerns» groups, and a few leftovers), 2,030 → 1,987 lines. Checked with 80 screenshots: every view in both themes at desktop and phone width, identical before and after.
  - New `tools/visual/`: the screenshot and pixel-diff scripts used for that, for the next CSS changes.
  - `docs/architecture-notes.md` records what is left: 139 repeated selector blocks, 64 of which cannot be merged without restructuring the file.

- **«Подяки» are back on the Contribute page, now with the sources of mappings**: ENISA (NIS2 mapping table), JRC and ENISA (CRA standards mapping), L. Oleksiuk, IEP and IER (the EU Digital Single Market study behind the EU chains), NIST (CSF to SP 800-53). The column «Ім'я» becomes «Хто».
- **Acts page: one page with the key chains on top and the list below; the Map tab is gone.**
  - The «Перелік / Ланцюги / Мапа» tabs are replaced by one page. The key chains fold to a title and a sentence; with a profile, the chains that concern you come first and the rest wait behind a button. Under them, «Усі акти»: the list with its CSV and Excel downloads, which stay a plain list of acts.
  - The automatic tree of every act (the old «Ланцюги» view) is removed; each act's links stay in its row.
  - «Хто є хто» (the bodies of the national cybersecurity system) moves to the About page as a diagram with the bands as swimlanes; picking a body still shows its links and acts. The «Ваша організація» band is dropped (the filters do that); the baseline profiles by kind of information now sit inside the chain «Захист інформаційних систем».
  - Old links keep working: `mode=map` opens About at «Хто є хто», `mode=chains#chain-…` opens that chain.

- **Map: the state-secrets row no longer says there is no baseline profile.** It exists but is restricted, so it is not published here.
- **Start page speaks of risk scenarios too.**
  - The lead says what the Excel file holds now: which controls you need, which provision says so, and which attacks on your sector they protect against.
  - The example row is A.8.19 for a bank: NBU Resolution No. 95, the act's requirement, and the scenario it protects against (S7). The link for those who need only the scenarios goes to the step «Хто атакує».
  - «У Кресленику» lists the risk scenarios, and the CISO Assistant libraries include the scenario library.
  - A new limitation: there are few scenarios so far.

- **Faster first load.** Every page used to download all the data (2.5 MB compressed) before it showed anything. On a mid phone on 4G that took 3.9 s.
  - The site now reads lighter copies of provisions and mappings (`data/site/`). The parameters set by law, the notes and the provisions' caveats load separately: in the background, or first on the pages that show or export them.
  - All files are fetched at once.
  - Start page and Contribute: 3.9 s → 2.2 s. SoA step and controls: 3.8 s → 3.2 s.
  - The public data files are unchanged.
- **Steps only where they belong.**
  - The strip of four steps under the header is gone from every page.
  - The header's call to action is now the way into the path: «Почати», or «Продовжити · 2/4» back to the step last seen once you have a profile. Only the step's name is kept in this browser, nothing else.
  - Inside the path, one block in the content column: «Крок 2 з 4», a bar of the four parts and the part's steps as tabs. Back and forward are below the step.
  - The start page shows the four steps as cards under the first screen.
- **Less dead weight.** Removed:
  - 134 interface strings no page used;
  - 166 CSS rules for classes nothing renders and 85 declarations that a later rule always overrides;
  - one unused function.

  62 page screenshots (desktop and phone, light and dark) were pixel-identical before and after.
- **Header on the right.** Search, the sections, theme and language sit on the right; the brand on the left.
- **Icons for the ways to help** on «Як долучитися».
- **Updates by day.** The «Оновлення» page groups updates by the day they were published, today included.
  - The laws and scenario feeds send one entry per day, with everything published that day; CI builds every night after midnight in Kyiv.
  - An update's day is when it was first published (`scripts/digest.py`), so a day's digest never changes afterwards.

- **Polish after the review of the new layout.**
  - Start page: the button says «Почати», and the text speaks of four steps (from «Хто ви» to «З чого почати») rather than "four questions", which the path strip also uses.
  - Updates: what is new for your profile comes first, then subscribing; the profile in one line; «сценарії ризиків» as everywhere else; no work-in-progress badge.
  - One count of acts: the reference menu and the search count the acts with a public text, as the start page does.
  - The path strip is one thin line off the path (start page, reference, updates).
  - On a phone the theme and language switches live in the menu, and the download bar keeps the count and the other formats on one line.
  - «Ваші закони й акти»: the acts that apply come first as one list; how they hang together (the chains) is folded.
- **Header: search, Updates, Contribute, About.**
  - A search field in the header (key «/»). Empty, it offers the four parts of the reference (acts, controls, risk scenarios, the map) and example queries; typing lists acts, ISO/IEC 27001 and NIST CSF 2.0 controls and risk scenarios by group (↑↓, Enter); the last line searches every provision of every act. Everything runs in the browser.
  - The menu is now Updates (the former Subscribe page: recent changes and feeds), Contribute (an outlined button) and About ▾ with two groups: Reference (acts, controls, scenarios, map) and About (what Kreslenyk is, methodology, GitHub).
  - Guides and articles left the header; they are in the footer and linked from the steps.
  - On a phone the search opens from an icon beside the menu button.
- **Subscribe after the download.** On "Where to start", the pager leads on to "Subscribe to changes", with your profile. After any download (Excel, CSV, CISO Assistant), a line in the download bar suggests subscribing so the file does not go stale unnoticed.
- **The brand in capitals** (КРЕСЛЕНИК), in the heading font.
- **One path in four questions.**
  - The SoA and the cyber risks are now one path in four parts, shown as arrows under the header on every page: **Who you are** (profile) › **What the law requires** (acts and standard) › **Who is attacking you** (risk scenarios) › **Where to start** (Statement of Applicability). The header keeps Explore, Subscribe, Guides and Contribute; the logo leads home.
  - The steps of a part are tabs above the step. The left rail is gone.
  - Steps are named in the address (`#/craft?step=soa`). Numbered addresses (`step=6`) and every `#/risks` address redirect.
- **Risks are opt-in while the library is small.**
  - No scenario is selected by default. "Select the recommended (N)" picks those seen against your industry or against any organisation.
  - On "Where to start", the controls against the selected scenarios are marked "risks". "Add the controls against your risks (N)" ticks those not yet selected; nothing is added unasked.
  - One download: the SoA workbook gains a "Cyber risks" sheet. The CISO Assistant zip holds the mapping libraries, the scenario library and the risk assessment.
- **Header menu in the heading font, in capitals.** The top menu items now use the heading font (Tektur) in capitals, like the headings. The dropdown items, buttons and body text stay in IBM Plex Sans. The header still fits on one row from 1181 px.
- **Cyber risks is a wizard like the SoA.**
  - Three steps in the same frame as the SoA: your profile (shared with the SoA), who attacks organisations like yours, your cyber risk register. The same rail, profile strip, data status line, «Why this» fold, filters, folding groups and download bar (Excel · CSV · CISO Assistant).
  - The pink work-in-progress banner and the five how-to cards have become a status line and the step text.
  - The scenario library moved to Explore (`#/scenarios`), and the proposal form to Contribute (`#/scenarios?tab=propose`). Old addresses (`#/risks?tab=…`, `#/risks?id=…`) redirect.
- **The SoA and the risk register lead into each other.**
  - Step 6 of the SoA leads on to the risks wizard. The register's last step leads back to step 6 with the "against your risks" filter on.
  - Step 6 says how many controls the register names and how many of them are not selected, and marks them "risks".
  - The register marks each control as in or missing from your SoA, filters the scenarios with gaps, and adds a "Not in your SoA" column to the download (ISO/IEC 27001 SoA only).
  - Answering the questions from the risks wizard brings you back there.
- **One type system.** Tektur only for headings, the brand, identifiers (A.5.24, GV.RR-02) and small capital labels; IBM Plex Sans for everything else, including the menu, buttons, legends and table text. Text sizes snap to five steps (12, 13, 15, 17, 18 px; 20 and 24 for small headings), all small capital labels share one style, bold is 600. Across the main pages: 36 type combinations instead of 96, 15 sizes instead of 37.
- **Calmer pages.** One grey status line («Чернетки ШІ: людиною вичитано 0 з 593 · на тлумаченні: 113 · що це означає», linking to the data status) replaces the orange and red warnings on the controls page and step 6; the preview banner is one short line; «В роботі» is no longer in the menu (it stays on the risks page). Lists name acts by kind and number («НБУ 95/2017», «Закон 2297-VI»), with the full name in the tooltip: the controls page has about half as many words (3,869 → 1,806). Step 6 starts with the answer: no top pager, its introduction folded into «Навіщо це», the profile and the data status in one strip, so the first control groups are on the first screen. The acts list hides the internal register number; the privacy note in the wizard shows on steps 1 and 6 only; the filter hint is one line. Menu, buttons and field groups are in sentence case, with shorter labels («Положення (SoA)», «Долучитися»), and «Кіберризики» now comes right after the SoA.
- **Contributor journey.** On «Як долучитися» each «Вичитано за галузями» row starts a review in that area, at its least-reviewed act (3 clicks from the header to the first card instead of 5); the review picker preselects the least-reviewed act too. The ways to help: «Знайшли хибне зіставлення?» says the button is beside every mapping and opens the mapping-error form directly; new short GitHub forms for a report a risk scenario should be built from (`scenario-source.yml`, also offered on the scenario proposal tab) and for an idea (`idea.yml`, which replaces the site-error form there).
- **Reviews: read the act first, report what is missing.** The site's review run opens with «Спершу прочитайте акт» (the act's text in the project and the official one, and what to note while reading), and each card has «Чогось бракує в цьому положенні?»: a missing control, condition, recipient or deadline becomes a `missing` verdict (`scripts/reviews.py` accepts it with a comment; the inbox shows it as needing a ruling). The AI reviewer prompt (`tools/review/templates/reviewer.md`) now makes reviewers read each act before the rows and look for duties with no row, missing links and missing conditions, quoting the act's text; the chair checks those quotes in the library.
- **Data status** (About → «Стан даних», linked from the start page's status card; `scripts/quality.py`): how complete, checked and current the data is, computed from the repository with no visitor data. The beta target: acts mapped by AI and reviewed by AI until the last round finds no major comment for the AI to fix; НД ТЗІ, NATO policies and DSTU are optional for the beta (owner, 2026-12-03), so the target counts 64 of 100 acts (all acts: 67 of 159; 10 more await a confirmation round; `data/ai_reviews.csv` records each act's last round). Acts mapped to controls (73 of 159), acts with their text in the project, mapped acts that went through an AI hostile review (`data/ai_reviews.csv`: all 77), mappings checked by a person (none yet), rows resting on an interpretation, acts mapped against the current edition, owner questions settled, and complete risk scenarios. `data/quality_history.csv` keeps one row per release (`quality.py --record` when cutting one); the site shows the previous release beside each figure.
- **Risk scenarios: what a scenario is and when it is complete** (`scenarios/README.md`): events from threat intelligence, deduplicated and stripped of organisation details, from which the ISO/IEC 27001 and SP 800-53 requirements follow; complete when the actor (or the lack of attribution), the victimology, the attack vector, the goal and the derived controls are known. Every source counts; CERT-UA's reports of 2026 are the baseline. All 13 scenarios meet the rule; 4 come from 2026 reports.

### Model and formats

The first steps of the multi-jurisdiction plan (audit «КРЕСЛЕНИК для багатьох юрисдикцій», 2026-12-03): the ones that only add and do not change what readers get. Every SoA of the six control profiles stays exactly as it was (`node scripts/test_soa.js`).

- **Golden SoA.** `assets/js/engine.js` holds who an act and a provision apply to and which controls they drive. The site and Node now run the same code; it was checked against the original functions on every profile. `scripts/test_soa.js` compares step 6 of the SoA and the visible acts for six profiles with `tests/golden/soa.json`. CI runs it.
- **Jurisdiction in the data.**
  - New `data/jurisdictions.csv` (UA, EU, INT for treaties, NATO) and `data/source_kinds.csv`. The kinds are shared by every jurisdiction: treaty, statute, decree, regulation, court decision, enforcement action, contract clause, standard, guidance, policy.
  - Sources get `jurisdiction` and `kind`. Forms of acts get their jurisdiction and default kind. Bodies and decisions get `jurisdiction`; a decision may also have `method`, for a rule of the method.
  - `validate.py` checks all of these. It also checks that every CSV's columns match its schema in `datapackage.json`, which fixed two outdated schemas.
- **Frameworks** get `kind` (control catalogue, attestation criteria, maturity model, baseline), `license` (full_text or identifiers_only) and `maintained_by`. The project maintains ISO/IEC 27001 and NIST CSF; any other framework package is maintained by whoever adds it.
- **Licences.** The code is under Apache-2.0 (`LICENSE`); the data and texts stay under CC BY 4.0 (`LICENSE-DATA`).
- **Interface strings, one file per language** (`assets/js/i18n/uk.js`, `en.js`). The strings themselves did not change.
- **Jurisdiction packs** (`docs/spec/pack-v0.md`, `scripts/packs.py`). The build writes `_site/packs/`: a shared pack plus one pack per jurisdiction (ua, eu, int, nato), each a Frictionless Tabular Data Package.
  - Every text sits in `translations/<lang>.csv`, so no column name holds a language.
  - Every source has an absolute URI.
  - The build rebuilds every working table from the packs and stops on any difference. All packs pass the Frictionless validator.
  - The working CSV and Excel files are unchanged.
- **OSCAL 1.2.3 export** (`scripts/oscal.py`, `_site/oscal/`):
  - the requirements as a catalog, in Ukrainian and English;
  - NIST CSF 2.0 and ISO/IEC 27001 as catalogs (ISO with identifiers and the project's own labels only);
  - the mappings as mapping collections, with IR 8477 relationships.

  `scripts/test_oscal.js` validates the export against the official schemas (`tools/oscal/schemas/`, NIST, public domain). CI runs it. The CISO Assistant libraries stay the main export.
- **Stress test of the schema on US law** (`docs/spec/examples/us/`, `scripts/check_pack_example.py`). Written by hand from four sources, not processed as data: the GLBA, the FTC Safeguards Rule, 23 NYCRR 500 and an FTC order, plus SOC 2. 88 of 94 checks fit v0.1. The gaps are the ones the audit predicted:
  - the relations `interprets`, `sets_floor_for` and `modelled_on`;
  - size thresholds as organisation features;
  - how far a decision binds;
  - periods of validity.
- Four duplicate rows were removed from `data/csf_policies.csv`.

## Release data-2026.12.03 (2026-12-03)

- 73 acts are mapped to controls, the count the start page shows (5 more have provisions with no matching control yet, 78 in all; 50 in data-2026.11.19): 1,691 provisions, 5,101 mappings, 318 register entries. The new acts are the owner's batches 1–10 and NBU Resolutions No. 72 and 73; the mappings of 2026-12-02 went through ten rounds of hostile review by AI reviewers, an owner-approved pass over the frozen fixes and a control round (`docs/review-2026-12`); no person has checked them yet.
- **Texts of the acts on the site.** The 289 texts of `corpus/` are published with the site. Each mapping (on its page and in the review flow) shows the paragraph it cites, found in the text by its number (98% of provisions with a text), with the edition, where the text came from and a link to the whole text at that place (`#/text`). The list of acts shows the same under «Докладніше». The locator is `assets/js/locate.js`; `node scripts/test_locate.js` measures it.
- **Owner's decisions** (inbox, second tab; `data/owner_questions.csv`): the 80 questions the 2026-12 review left to the owner (register codes, scope of the set, rules, missing texts, readings of the law), by act, filtered by kind and state. A decision is recorded in the browser and downloaded as the file to commit; `scripts/validate.py` checks it; `tools/review/owner_questions.py` adds the questions of a new review and keeps recorded decisions.
- **Corpus refresh**: a bookmarklet (`<site>/tools/corpus-refresh.html`, code in `tools/corpus/refresh.js`) checks in the owner's browser whether the texts on zakon.rada.gov.ua and cip.gov.ua changed, slowly and stopping at any block page, and saves the changed files with a manifest; `scripts/corpus.py import ZIP [--apply]` reports what changed and how many provisions rest on it, and updates `corpus/`.
- **Shorter paths** (clicks counted with a scripted walk, desktop and mobile):
  - SoA in Excel: 6 clicks instead of 10–11. Step 1 offers «Одразу до положення» next to «Показати мій профіль»; steps 2–5 stay in the step rail. The explanation of each question folds behind «?».
  - Step 6 folds the controls into their groups (A.5…A.8, or the CSF functions) with what is picked and what the law requires in each, and filters them: all, required by law, recommended, not picked. The page is 2 screens long instead of 11 on desktop (3 instead of 23 on mobile).
  - The SoA leads to the risk register: «Що далі → Ваші кіберризики» on step 6 opens the register for the same profile (2 more clicks to its Excel). The start page has «Кіберризики для вашої галузі»; without a profile, the risks page offers the industries to pick from, so the register takes 3 clicks from the start page.
  - «Запам'ятати профіль у цьому браузері» on steps 3–6 keeps the profile for later visits; «Почати спочатку» forgets it.
  - Mobile: the wizard's buttons stay at the bottom of the screen; the preview banner is one short line.
  - The risks page shows «Робота триває» once.
- Header: on wide screens the theme and language switches sit in the menu row; on narrow screens the menu folds behind a «Меню» button. A mapping address without its key (`#/mapping`) opens the list of controls.

- **Hostile review 2026-12 of the mappings added on 2026-12-02** (record in `docs/review-2026-12`). Ten rounds, the method of the 2026-11 review: seven segments, three AI reviewers each (CISO, GRC analyst, regulator), an area chair per segment, edits by `tools/review/apply_ops.py`, texts from `corpus/`. Valid major comments per round: 144, 82, 34, 23, 12, 13, 5, 1, 2, 3; NBU 72/73 and the critical-infrastructure acts had none from round 6, the other segments except the laws from round 7. 61 provisions added (1,628 → 1,689) and 536 mapping rows (4,560 → 5,096), legal parameters on 750 more rows; all remain AI drafts. Register: SSSCIP Order 72/2007 is repealed (Order 455/2026, from 31.07.2026) and its provision retired; current titles of Law 2155-VIII, SSSCIP Order 660/2014 and CMU 1772/2002; CMU 55/2018 links to the current edition; act conditions for CMU 75/2025, 497/2023, 205/2025 and 764/2024. 418 items are left to the owner (`docs/review-2026-12/author-list.md`): mostly fixes the chairs checked against the text but did not make because the row had already been edited in two rounds (the anti-oscillation rule), plus scope and register questions. `apply_ops.py` takes the date and author of edited rows from `REVIEW_DATE` and `REVIEW_BY`; `deliverables.py` takes the period, segment names and the acts under review from the workspace.
- **Review 2026-12: frozen fixes applied.** With the owner's approval, the fixes the chairs had recommended but not made (rows frozen by the anti-oscillation rule) were grouped into 243 issues and re-checked against `corpus/`: 161 applied (416 ops), 72 left to the owner (sector codes for insurers and payment providers, applicability of Law 2155-VIII, scope additions, interpretation choices), 10 dropped. A control round 11 (three reviewers and a chair per segment) fixed 9 errors, some introduced by the pass (63 ops). Summary by act in `docs/review-2026-12/applied-fixes.md`.
- **Corpus: second round.** 145 more texts collected on 2026-12-02: 35 Ukrainian acts from zakon.rada.gov.ua (13 laws incl. 2469-VIII, 3475-IV, 4336-IX, 2229-XII, 1932-XII; 15 CMU resolutions and Order 631-р; Presidential Decrees 447/2021, 37/2022, 242/2016; SSSCIP Orders 94/2008, 284/2022, 228/2024, 570/2023), 21 SSSCIP orders from cip.gov.ua with their annexes (75/2026, 143/2026, 285/2026, 54/2025, 17/2025, 409, 419, 434, 438, 482, 661, 798, 810, 811, 843/2025, 599/2023, 601/2021, 771/2023, 329/2025; for 317/2024 only the description of the baseline profile requirements, the order itself is not served) and NDTZI 1.6-002 and 28 EU acts and 8 Commission proposals from EUR-Lex in English, with the current consolidated version of the six amended acts (2019/881, 2024/1689, 2002/58, 2018/1972, 910/2014, 2015/2366). The register link of SSSCIP Order 534/2026 now points to zakon.rada.gov.ua (registered with the Ministry of Justice as No. 1134/46528). `scripts/corpus.py` reads EUR-Lex HTML and, with `--ocr`, scanned PDFs (tesseract, Ukrainian model): SSSCIP Orders 17/2025 and 599/2023 are OCR text, marked as such in the ledger. AC/35-D/2002-REV5 (marked «disclosed to the public») is added to the ledger only, like the other NATO documents. The nine bills in the register are ledger-only, pointing to their cards on itd.rada.gov.ua without a copy (a bill is not yet an act of a state body, so the copyright exception for official acts does not cover it).
- **Text corpus and source ledger** (`corpus/`, rules in `corpus/README.md`). The texts the mappings were made from, as collected on 2026-12-02: 144 texts of 135 acts, filed by document type (`ua/law`, `cmu`, `president`, `nbu`, `ssscip`, `ndtzi`, `other`, `intl`), each with the official link, where the copy came from, its edition and the sha256 of the original file. `corpus/index.csv` is the ledger; 15 NATO documents are ledger-only (no reuse terms found: the ledger records the national security authorities' and NATO commands' sites the copies came from); standards (DSTU, VST) and restricted documents are never added. `scripts/corpus.py` adds texts (zakon.rada print pages, docx, pdf, doc) and checks the ledger (in CI); the build publishes `data/sources-ledger.xlsx`, a ledger of all 318 register entries laid out like the owner's list of acts, with one sheet per document group, and `data/corpus-index.csv`.
- **Data: batches 3–10 from the owner's list.** Mapped, AI drafts against the current zakon.rada or cip.gov.ua texts of 2026-12-02: NDTZI 3.6-004-21, 3.6-007-21, 3.6-008-21 (the state information security system: organisation level, documents, life cycle, tailoring the target profile, training, continuous monitoring); SSSCIP Order 93/2007 (state expertise of KSZI); CMU 205/2025 (contract security terms, 8-hour backup power for internet access, recovery tests by MTPD/RTO/RPO, media destruction), 75/2025 (network management centres, outage reports in 15 minutes), 764/2024 (eID and trust service providers: standards, roles and separation of the security administrator, UTC(UA) time), 119/2024, 1062/2018, 55/2018 and MoJ Order 1000/5; laws 2939-VI (three-part test, «ДСК», document records), 3855-XII (SBU permit, secrecy units, clearance and need-to-know), 1089-IX (network security, emergencies, end-user data) and 2155-VIII (private key duties; providers' 24-hour and 2-hour breach notices). 39 provisions, 159 links. Law 74/98 is now context and CMU 1363/2020 procedural.
- **Data: batch 2 from the owner's list.** Mapped, all AI drafts checked against the current zakon.rada editions of 2026-12-02: CMU Resolutions No. 1109/2020 (operators' part in categorisation), 415/2023 (person responsible for protecting a critical infrastructure object at deputy-head level or professionally qualified), 311/2023 (backups to the National Backup Centre: schedule, named officials, a yearly full restore check, encrypted restricted data with owner-held keys), 1772/2002 (executive bodies: list of systems, reporting unauthorised actions within a day, certified anti-virus); SSSCIP Orders No. 20/2016 (after a vulnerability scan: report back within a month, no publication until fixed), 660/2014 (access and follow-up during state security assessment), 72/2007 (reporting systems to the register twice a year); Presidential Decrees No. 505/1998 (cryptographic protection) and 1229/1999 (technical information protection). 16 provisions, 64 links. CMU No. 281/2002 and SSSCIP Orders No. 604/2026 and 550/2021 are procedural (no duties for organisations).
- **Data: vulnerabilities.** CMU Resolution No. 1580/2025 (owners of systems with state information resources, restricted information or critical information infrastructure search for and manage vulnerabilities continuously from commissioning, use CERT-UA and CSIRT information, follow SBU and SSSCIP response requirements) and No. 497/2023 in its edition of 10.12.2025 (bug bounty programmes: acknowledgement within 10 working days, decision within 30; coordinated vulnerability disclosure with a report form on the owner's website) are mapped: 4 provisions, 14 links, AI drafts.
- **Data: critical infrastructure, batch 1.** CMU Resolution No. 943/2020 (identifying critical information infrastructure objects, submitting and updating their data; not for NBU-supervised entities) and No. 818/2023 (security passports and protection plans per design threat, incl. «cyberattack, cyber incident») are mapped: 7 provisions, 30 links, AI drafts, checked against the current zakon.rada editions of 2026-12-02. CMU Resolutions No. 1470/2025, 1531/2025, 447/2025, 1740/2025 and 337/2026 are now marked as amending acts (their changes are mapped in the current editions of No. 518, 373, 943, 1109, 415, 818), with the missing `amends` links; No. 1176/2020 is procedural (a review run by state bodies, no duties for owners of objects). Texts collected from zakon.rada.gov.ua on 2026-12-02.
- **Data: NBU Resolutions No. 72 and No. 73 of 30.06.2026** (third-party risk) are mapped under the register entry `ua-nbu-70-2026`: 14 provisions, 53 links to ISO/IEC 27001:2022 and NIST CSF 2.0, all AI drafts. No. 72 inserts Chapter 31-1 «Ризик третіх сторін» and continuity requirements into Regulation No. 123 for financial payment service providers (deadline 31.03.2027); No. 73 changes Regulations No. 194, 199 and 74 for insurers: important functions, vetting the outsourcer, mandatory outsourcing contract terms, exit plans (deadline 30.06.2027). Only the inserted paragraphs are mapped: the full texts of the amended regulations are not in the library. No. 70 (banks) stays mapped under Regulation No. 64. Texts taken from bank.gov.ua on 2026-12-02.
- **Cyber risks** (new tab, work in progress; `#/risks`, old `#/scenarios` links still work). *Your threat landscape*: the groups seen against the reader's sector and against any organisation in Ukraine, what they were after and their latest advisory, from the questionnaire answers. *Your cyber risk register*: the scenarios as a draft register in CISO Assistant's columns, cut to what public sources can fill (ID, scenario with its threat and source, controls to consider); those seen against the reader's industry or any organisation are pre-selected, the rest can be ticked. Five steps: select and export here; map assets, evaluate (severity, probability, risk level, risk appetite) and consider the controls in the reader's tool. Exports to Excel and to a CISO Assistant zip (library, risk assessment linked by `ref_id`, README). Scenarios carry `seen_against` in the questionnaire's sector ids.
- **Subscribe** (new tab): laws and regulations, threat scenarios, or both. Feeds per questionnaire sector, an OPML file of the reader's feeds, and a preview of recent updates. The laws feeds (`scripts/updates.py`) date new acts, new wordings (the edition date moving forward) and repeals from the git history of the register (CI now checks out the full history), and new mappings and merged reviews from the data. The MISP feed is removed until MISP has an object for risk scenarios; scenario feeds are per sector instead of per system class.
- **CISO Assistant sync** (`scripts/ciso_assistant_sync.py`, guide in `docs/CISO_ASSISTANT_SYNC.md`): run on the user's side on a schedule, it compares the library versions on the site with those loaded in their CISO Assistant, uploads the newer ones and applies the update through CISO Assistant's API with a personal access token. It updates only what is loaded unless told to `--add` more (an act brings its mapping), loads acts before mappings, and holds an update that removes a requirement, threat or reference control until `--allow-removals` (CISO Assistant deletes their assessments; versions that removed something are now recorded in `mappings/ciso-assistant-versions.json`). The build publishes `data/ciso-assistant/index.json` (each library's file, URN, version, kind, dependencies and change note) and the script; the Subscribe page and the data page link to them. Tested in CI against a stand-in instance (`scripts/test_ciso_assistant_sync.py`), not yet against a live one.
- Controls page: an ISO/IEC 27001 control lists the threat scenarios that rely on it, after the acts that require it.
- Risk scenarios, **work in progress** (Explore → Risk scenarios, `#/scenarios`, marked as such in the menu and on every page). Each scenario says who exploits which weakness, in which kind of system, to gain what, and lists up to eight control objectives that would have prevented or detected it, with ISO/IEC 27001, NIST SP 800-53 and CIS Controls crosswalks; likelihood, impact and applicability stay with the reader. 13 scenarios, all AI drafts from public reports of CERT-UA advisories (S1–S4 are the paper's UAC-0063 case), with intrusion set profiles and attack paths. Subscriptions: Atom feeds (all, and one per system class, in both languages, with OPML), a static MISP feed, and GitHub for proposals. CISO Assistant: a library (a threat per scenario, a reference control per objective, also in the libraries zip) and a risk assessment sheet built in the browser. Each scenario page has a review form that writes to the same signed `reviews/` log; a "Propose a scenario" form sends a JSON file to `scenarios/proposals/`, which CI checks and ties to the pull request author. Source `data/risk-scenarios.yaml`, code `scripts/scenarios.py`, format in `scenarios/README.md`.
- Review inbox (`#/inbox`, linked from the Review page): the open verdicts grouped as `scripts/reviews.py inbox` does, by act or by control, with filters by state, the agreement rate and the same fix proposed on several links (with a draft row for `data/decisions.csv`). The maintainer records an outcome per verdict (accepted, rejected, superseded by a decision, with a note), kept in the browser, and downloads the round as `outcomes.csv`. `scripts/reviews.py apply outcomes.csv` writes the outcomes into `reviews/` (all or nothing; decisions must exist) and lists the accepted fixes to make in the workbooks. `inbox --by control` groups the report by control across acts.
- Discussion per act on GitHub Discussions: links to find or start an act's thread (the act's id in the title) on the mapping page, the review page, the inbox and each act with mapped provisions in Legal sources, where "Review this act" is also linked. Off until Discussions is enabled and `discussions` in `assets/js/config.js` names the category.
- Signed reviews of mappings. A reviewer picks an area, an act and a framework on the new Review page (How to contribute → Review mappings) and judges 10 or 25 links as Correct, Wrong or Unsure, with a comment, either in the browser or in an Excel workbook (verdict drop-down) that the site reads back. The site compares the review with the current data (rows changed since the reviewer's data version are flagged) and opens GitHub with a file for `reviews/` ready to commit, so the review arrives as a pull request from the reviewer's own account. CI rejects a review signed with another login, and only the maintainer edits files already in `reviews/`. The reviewer chooses whether their name is published.
- Each mapping has a page (Details and history): the ISMS requirement (the control) and the external requirement (the act, its paragraph and the official text) side by side, its status and its review history. A mapping counts as checked once with one confirmation and as reviewed with two (or when the maintainer marks it reviewed in the workbook); an open Wrong or Unsure puts it under discussion. The meters on the start page and How to contribute count these, and reviewers who agreed to be credited appear in the acknowledgements. Under each control, the act's name links to the act.
- `scripts/reviews.py`: `check` validates review files (and the signature in CI), `inbox` groups open verdicts for the maintainer: conflicts, agreed fixes, single objections, verdicts on older data and on links that no longer exist, links ready to mark reviewed, and the same fix proposed on several links (a candidate for one decision). It also reports how often reviewers agree. The format is in `reviews/README.md`; the site reads all reviews from `data/reviews.csv`, written by `build.py`.
- Statement of Applicability steps: the rail groups the six steps by what the reader does (you answer: step 1; you review: steps 2–5; you take it away: step 6) on one connected line. The start page says the site fills in the other steps after the four questions.
- New start page: the business problem and a sample row of the Statement of Applicability first, then what the reader takes from Kreslenyk and what they build in their own tool (two lanes, steps 1–9), a line for organisations that already have an ISMS, limitations, project status by sector, and the latest update. Counts of acts are computed from the data.
- Readability: in the list of acts, conditions, the checked edition, the ELI and comments open under «Докладніше», so the list is about half as long; tags no longer show the ids of internal decisions (the decision stays in the tooltip). Chains: a key chain's summary shows its first sentence, long official titles are shortened, and amendments and repeals get their own line instead of nested brackets. The first abbreviation of each kind on a page (КМУ, ОКІІ, НД ТЗІ, ДСК…) has a tooltip with its full form. Long sentences on step 1 are split.
- Register: the official title of CMU Resolution No. 518 («Загальних вимог до кіберзахисту»); a Cyrillic letter in the English title of ВСТ 01.008.002-2021.

## Release data-2026.11.19 (2026-11-19)

- 50 acts are mapped (12 on 2026-11-14): 1,549 provisions, 4,232 mappings. The new acts come from the chains of PR #16 and #17 and the batch of NBU resolutions. All of it went through hostile review by AI reviewers (rounds r4 to r7, then a simulated-reader review and a cross-act consistency review, until no valid major comment was left); no person has checked it yet. A new provision type, «рекомендація», marks provisions that bind no one; they are hidden unless the reader asks for recommended acts.
- Start page: one diagram, "How to build a compliant ISMS from scratch", replaces "How it works": steps 1–4 on the site, steps 5–9 in the reader's GRC tool, and the update loop. The counter shows acts (mapped, and checked by a person) instead of mappings, in a "Data status" panel. On phones the questionnaire button comes before its four questions.
- Policy templates: `data/policies.csv` gets the links of the CIS/MS-ISAC 2024 guide (34 of its 36 documents). Document names under controls link to their template; the Excel download has a "Documents" sheet with the links and the controls and provisions that use each document.
- CISO Assistant: each library has its own version, raised only when its content changes, with a "what changed" note in its description (`mappings/ciso-assistant-versions.json`), so CISO Assistant's library update applies a release and keeps the answers to unchanged requirements.

## New name (2026-11-16)

- The project is now «Кресленик відповідності СУІБ» / "Compliant ISMS Kreslenyk" (*kreslenyk*: Ukrainian for "blueprint"), formerly «GRC-фундамент для України» / "GRC foundation for Ukraine". Only the displayed name changed: the repository, the site address, file names (`grc-foundation-ua.xlsx`) and the CISO Assistant library identifiers stay as they were, so existing links and imported libraries keep working.

## Base list of documents (2026-11-16)

- «Куди внести» cites documents from a base list, `data/policies.csv`, instead of free text. The list holds the 36 policy and standard names of the CIS/MS-ISAC NIST CSF Policy Template Guide (2024) and 8 documents Ukrainian law asks for that the guide does not have. It is a starting point, not templates, and the site says so.
- 111 free-text values on 1,519 rows were mapped to the list. Names that bundled several documents («Політика безпеки операцій» and similar) were split row by row: on ISO rows by the control, on CSF rows by the guide's list for the subcategory. Specifics that were mixed into the value (a report column the NBU expects, recommendations, named registers) moved to the note on 160 rows, starting «Куди внести, уточнення:». Nothing else in the workbooks changed. The mapping was done by AI and is part of the AI-draft review.
- The guide's own correlation of CSF subcategories with documents is kept in `data/csf_policies.csv` and shown on CSF controls for reference. It is not enforced: for some subcategories it is off (it gives only «Identification and Authentication Policy» for PR.PS-04, log records).
- Document names now have English, so the English site shows them in English.

## Simpler data model (2026-11-14)

- Mapping rows lose two columns that never carried information: `strength` (dropped) and `coverage`, which always equalled the relationship's default and is now derived from it. A blank `rationale` means `semantic` (98.5 % of rows).
- The English copies of parameter, policy and notes are dropped; the site shows the Ukrainian text, marked as such.
- Act-wide exclusions move from the provisions to `applicability.csv`, in two new columns: `except` (the row does not count for these types) and `unless` (it does after all, if the reader also has this type). SSSCIP Order No. 75 and CMU Resolution No. 373 lose `+!finance` / `+!banks` on 95 provisions; Law No. 80/94 keeps its per-provision `!banks`. Every provision shows for exactly the same readers as before (checked for 439 reader profiles, in the oracle and in the site code). One visible difference: banks and finance-sector CI operators without state secrets no longer see these two acts in their list, where they used to see the acts with none of their provisions.
- A decision register, `data/decisions.csv`: each interpretation a row rests on is written once, with an id, its kind (author's assumption, regulator's position, practice), a date, a status (`decided` by the author or `proposed` by a reviewer) and the text in Ukrainian and English. 177 dated sentences that repeated across the notes became 49 entries: 20 of the author's decisions under their review ids (AUTH-14, AUTH-30…), the reviewers' proposals B1–B3 (REV-B1…REV-B3, awaiting the author) and 26 regulator positions (REG-01…). Provisions, mappings and applicability rows cite them in a new «Рішення» column, which replaces «Підстава»: `grounds` is now derived from the cited decisions. Changes in grounds: 43 provisions of CMU No. 373 and Order No. 75 rested on an assumption only because of the bank exclusion, which now sits on the act's applicability rows (AUTH-30, REV-B1); 7 mapping rows that cited AUTH-29 in their notes without a grounds mark now carry it.
- The site shows the decision text in a mapping's details and on the act's applicability tags; the downloads carry it (a «Рішення» sheet in the readable workbook and in the SoA / target-profile export, a column in the mapping sheets); the CISO Assistant libraries put it in the requirement and mapping annotations.
- The SoA is built in one place: the Controls page no longer has its own export (a shorter SoA without acts, regulators, gaps or decisions) and links to the last step of "Craft your baseline" with the reader's profile and framework. `frameworks.csv` loses `output_uk` / `output_en`, which only that export used.
- Each workbook has a readable copy next to it, `mappings/<workbook>.csv` (a row per provision, then a row per link, with act and control names), so a pull request shows which mapping rows changed instead of "binary file". `build.py` writes the copies, `validate.py` warns when one is out of date, and CI commits fresh copies on branches of this repository.
- `sources.csv` loses three columns nothing read: `tags`, `registered` (20 dates) and `notes` (import labels such as "legacy-import-2026-10", which git history keeps).

## Export: CISO Assistant libraries (2026-11-14)

- The build now writes CISO Assistant libraries (YAML, library format v2): for each of the 12 mapped acts, a framework with one requirement per provision and a mapping library to the ISO/IEC 27001:2022 and NIST CSF 2.0 frameworks that CISO Assistant ships, in both directions. All of them are published as `data/ciso-assistant-libraries.zip`; the files are not kept in git.
- Owner's choices: a link whose row has a legal value is at most `intersect` when mapping into the act, so an ISO 27001 audit pre-fills it as partially compliant; `applies_to` becomes implementation groups (any-of only; the exact condition is in the requirement's annotation; provisions for everyone are in every group); AI-drafted mappings keep the «ШІ, не вичитано» mark in their annotations.
- Checked against CISO Assistant (14 Nov 2026): every target requirement exists and is assessable (the clauses 7.5, 9.2 and 9.3 are split into their sub-clauses); the frameworks and mapping libraries load into a test backend.
- CI installs PyYAML; the Methodology and the plans describe the export.

## Map of the national cybersecurity system (2026-10-19, draft; merged 2026-11-14)

- Legal sources has a third view, "Map": the bodies of the national cybersecurity system in bands (coordination and policy; the main bodies under Art. 8 of Law No. 2163-VIII; other participants), then your organisation, then information systems and data with the NIST SP 800-53 baseline profiles. Each body shows how many acts in force it issues, how many of them apply to the selected type of organisation and how many acts are addressed to the body itself; clicking a body opens its role, legal basis, links to other bodies and the acts that set it up. The organisation band works as a type picker.
- New data files: actors.csv, actor_relations.csv and actor_acts.csv, plus an "actor" column in source_types.csv (who issues each type of act); all described in datapackage.json and checked by validate.py. Every row is a draft (verified = no) until checked against the acts.
- Step 3 of "Craft your baseline" (Who sets your rules) points to the map.

## Register: NATO security and information-management directives (2026-11-10)

- Three newer revisions of NATO security directives, with the older ones updated: AC/35-D/2000-REV9 on personnel security (in force from 01.07.2025; REV8 now `repealed`), AC/35-D/2003-REV5 on classified project and industrial security (REV4 now `repealed`), and AC/35-D/2004-REV4, the primary directive on CIS security (11.11.2024). REV4 replaces AC/35-D/2004-REV3 except its Appendix 2, and Section 4 of AC/35-D/2005-REV3, so both stay in force with `amends` links and a comment.
- Six publicly disclosed NATO information-management documents: the Records Policy C-M(2011)0043, the Policy on the Retention and Disposition of NATO Information C-M(2009)0021, the Policy on the Public Disclosure of NATO Information C-M(2008)0116-REV1, the Directive on the Public Disclosure of NATO Information AC/324-D(2014)0010-REV2 and the Directive on the Management of Records Generated on Operational Deployment C-M(2012)0014 (all `domain=records`), plus the NATO Personal Data Protection Framework Policy.
- Seven restricted documents listed by reference only, each cited in a public NATO text: AC/35-D/2020 (protection of CIS handling non-classified NATO information), AC/35-D/1035 (security risk management process), AC/35-D/1029-REV1 (security education and awareness), AC/35-D/1043 (national personnel security clearance procedures), AC/35-D/1038-REV3 (non-NATO entities; VST 01.008.005-2021 adopts it identically), AC/322-D(2015)0031 (cryptographic security for NATO information in the CIS of non-NATO nations) and AC/322-D(2004)0024-REV2 (NATO PKI certificate policy). The last two are confirmed by the NISP Baseline 16 catalogue.
- Register numbers 301–316; 35 applicability rows copied from the closest existing NATO document (`verified=no`); 13 chain links (`repeals`, `amends`, `cites`, `applies`), all `verified=no`.
- Fixes: AC/322-D/0052-REV2 lost its URL, which pointed to a different document (AC/35-D/2004-REV2 of 06.12.2010). No public copy was found, so it is now `restricted`. AC/35-D/2002-REV5 now links to the NATO Archives copy.
- `last_verified` is set only for the documents whose public text was opened. Restricted documents keep it empty, because their titles and dates come from citations in other documents.

## Register: Laws No. 2163-VIII and No. 3475-IV checked against the text (2026-10-30)

- The Law on the Basic Principles of Cybersecurity (No. 2163-VIII, edition of 19.10.2025) and the Law on SSSCIP (No. 3475-IV, edition of 20.04.2025) were read on zakon.rada.gov.ua: both are in force, and the current editions name Law No. 4336-IX as the basis of the amendments. `last_verified` is set to 2026-10-30 for both.
- The two chain links "No. 4336-IX amends No. 2163-VIII" and "No. 4336-IX amends No. 3475-IV" are now `verified=yes`.
- The map of the national cybersecurity system checked its roles against the same texts; this change records that check in the register.

## Register: SSSCIP Order No. 771 on secure internet access (2026-10-29)

- SSSCIP Order No. 771 of 30.08.2023, the regulation on the system of secure internet access for public bodies, added with `role=context` and the `national-cyber-system` tag (register number 300). The map of the national cybersecurity system cites it as the basis of the cyber-protection services the state provides to public bodies.
- One chain link: the order ensures implementation of the organisational and technical model of cyber protection (Resolution No. 1426), `verified=no`.
- Details come from the SSSCIP page that publishes the order; the text has not yet been checked, so `last_verified` is empty.

## Register: institutional acts of the national cybersecurity system (2026-10-29)

- Eleven acts that set who holds which powers in the national cybersecurity system, added with `role=context` and the `national-cyber-system` tag (so the questionnaire does not offer them as requirements): the laws on the NSDC (No. 183/98-VR), the SBU (No. 2229-XII), the National Police (No. 580-VIII), intelligence (No. 912-IX), counter-intelligence activity (No. 374-IV), defence (No. 1932-XII), the prosecutor's office (No. 1697-VII), the Parliamentary Commissioner for Human Rights (No. 776/97-VR) and diplomatic service (No. 1764-VIII); Presidential Decree No. 242/2016 on the NCCC; CMU Order No. 631-r of 24.06.2026, the 2026 action plan for the Cybersecurity Strategy. Register numbers 289–299.
- A new act type, CMU Order (`cmu_order`, ELI path `eli/ua/cmu/order/<year>/<number>`), for Cabinet orders (розпорядження); the sort order of the types after it moves down by one.
- Two chain links: Decree No. 242/2016 is based on the NSDC law; Order No. 631-r ensures implementation of the Cybersecurity Strategy (Decree No. 447/2021). Both `verified=no`.
- Details were taken from open sources; the texts have not yet been checked on zakon.rada.gov.ua, so `last_verified` is empty. The acts are added so that the map of the national cybersecurity system can reference the same register instead of keeping its own list.

## Cloud and AI: providers and users apart, with "and" rules (2026-10-24)

- A fourth question in "Craft your baseline": "Do you provide or use cloud services or artificial intelligence systems?" (provide cloud or data centre services; use cloud or a third-party data centre; develop or supply AI systems; use AI systems). Cloud and AI left question 1. The filters have a matching group, "Technologies you provide or use", with two new types: cloud service users (`cloud-users`) and AI system users (`ai-users`); `cloud` and `ai` now mean providers.
- Applicability rows can require further types (`requires` in `applicability.csv`): NBU Resolution No. 99 now applies to a bank that uses cloud services; the Law on Cloud Services, CMU Resolution No. 154, SSSCIP Order No. 505 and bill No. 16123 apply to public bodies and CII owners that use cloud services (and to providers as before); SSSCIP Order No. 154 (AI) applies to AI users instead of every organisation; the AI Act, the Digital Omnibus on AI and the CoE AI convention also cover AI users. The Acts register and the data workbook show such rows as "Financial sector + Cloud service users". Validation checks the new column.
- Texts say "four questions" where they said three.

## How to contribute: acknowledgements (2026-10-23)

- New "Acknowledgements" section: a Name and Contribution table read from `content/contributors.csv` (name, contribution in Ukrainian and English, an optional link). While it is empty, it invites the reader to be the first and points to the ways to help.
- The page lead no longer names the author: the project's quality depends on other GRC practitioners taking part.

## Home: a description and one button into the questionnaire (2026-10-23)

- The top block of the home page no longer asks the first question. It says what the questionnaire does ("Let's define your context and find the requirements that fit"), lists the three questions, and has one button, "Start the questionnaire", which opens step 1. "Not sure, or just looking?" stays under it.
- The hero text no longer repeats the description.

## Questionnaire: question 2 without "None of these" (2026-10-23)

- Question 2 now asks "Do you process any categories of information protected by law?" ("Чи обробляєте ви категорії інформації, захищені законом?"); leaving every option unticked means none, so the "None of these" option is gone. The Ukrainian options read in the nominative case to match.

## The wizard keeps its answers; thin data said plainly; a self-explaining workbook (2026-10-23)

- "Craft your baseline" keeps its own profile and framework apart from the filters in Explore: opening an act, the Acts register or the NIST SP 800-53 page no longer wipes or changes the answers, and the header link resumes where the reader left. Links from the wizard no longer switch off recommended acts in Explore.
- Until the reader picks a framework, the wizard follows the recommendation for the current profile, also when a link opens a later step directly; a framework picked on purpose stays in the link (`fwc=1`).
- Once the reader has made a choice (an act accepted, a control ticked, a framework picked), leaving or reloading the page asks first; the question stops after the download. "Start over" in the step list clears everything (a second click confirms).
- Step 4 recommends the framework the acts are actually mapped to when the sector's usual one has nothing yet, and says so; when neither has anything, it says that too. Step 6 says plainly when no control is required by law and offers to switch to the framework that has some.
- Step 6: ISO/IEC 27001 clauses 4–10 are a separate block, not counted as SoA rows; the pinned bar's count follows the open tab; a "Skip to the download" link for keyboard users; "Your answer" is the h2 of each step.
- The workbook (`soa_…xlsx` or `target-profile_…xlsx`): README first (profile, framework, data version, link, what each sheet and column means, the relation symbols), then SoA or Target profile, Clauses 4–10, No counterpart (provisions no control covers), Acts (with Owner, Reviewed on, Notes and rows for your own requirements), Regulators (role, contact, channel, reporting deadline to fill in) and, when needed, NIST SP 800-53 (clear column names; Applicable pre-filled for the baseline profile). Headers and the first columns are frozen in every sheet.
- Links write plain commas (`s=finance,personal-data`); "1 act" instead of "1 acts".

## A way out at the top of the questionnaire (2026-10-23)

- At the top of the questions, on the home page and in step 1: "Not sure, or just looking?" with two links, "Requirements for any organisation" (the baseline for every organisation, step 2) and "All acts" (the full register). It replaces the "Skip" link that sat at the bottom of step 1.

## Home: the questionnaire starts on the home page (2026-10-23)

- The top block of the home page is now the questionnaire's first question, "What does your organisation do?". "Next question" carries the answer into "Craft your baseline" and opens it at question 2. It replaces the list of organisation types and the separate "Answer three questions" button.
- On phones the "How it works" cards stack in one column again.
- Ukrainian step counters read "Крок 1 із 6" and "Запитання 1 із 3", so the З in capitals is not mistaken for a 3.

## How to contribute: mappings checked by industry (2026-10-23)

- Under the overall review meter, "Checked by industry" shows how many mappings a person has checked for laws, banks and the financial sector, critical infrastructure, government, defence and NATO, and everything else, grouped as in the mapping roadmap.

## Guides and How to contribute (2026-10-23)

- The "Help me" menu is now "Guides": it holds the guidance chapters for the reader.
- New "How to contribute" page in the header (`#/contribute`): where help is needed most (the review meter and a link to the mapping roadmap), the ways to help, and how to work with the author. It gathers what was split between the home page's "How you can help" and About's "Cooperation and feedback"; both now point to it.

## The brand cut on two corners only; the header ribbon (2026-10-23)

- Every cut corner is now top right and bottom left, as in the design system: primary buttons, the current item in the header, the theme switch thumb.
- The header navigation group and the theme switch are cut the same way, with the cut edge drawn; so are the dropdown menus.

## Meters and cut corners from the design system (2026-10-23)

- Progress is shown with the design system's Meter: a row of equal segments (one segment is 4%), filled in a series colour, empty ones outlined, the exact figure to the right. Used for the mapping roadmap on About (acts mapped, mappings reviewed) and for the review meter on the home page.
- Cut corners (top right and bottom left, with the cut edge drawn) on the remaining cards: the home page's step and help cards, its "Help check the mappings" and "What changed" panels, the "Know your sector" block, the roadmap milestones and the framework options.

## Answer first, a pinned download, a clearer home page, the mapping roadmap (2026-10-23)

- Each step of "Craft your baseline" shows its title and one paragraph, then the answer; the rest of the guidance is behind "Why this, and what to do". The browser tab names the step, and focus moves to its heading after each step change (the same for every page).
- Step 6: the selected count and the download stay pinned to the bottom of the screen while the list scrolls; after step 6, "What next" leads to "Where the real work begins".
- Step 5: with no chains of acts, the summary and headings no longer mention chains.
- Step 1: "facilities" instead of "objects" in the critical infrastructure question.
- Home: "Answer three questions" is the main button in the top block; the organisation types come second, with "Any other organisation" for shops, offices, schools and services.
- About: a mapping roadmap. Laws first, then regulations for banks, critical infrastructure, government, defence and NATO, and everything else, each with its progress counted from the data.
- Data: the Law Enforcement Directive and the ePrivacy Directive are no longer suggested for "personal data" (they concern law-enforcement authorities and electronic communications providers); NATO AC/35-D/2000-REV7, 2001-REV2 and 2002-REV4 are marked as superseded by the next revision; the two ND TZI 25 documents are named apart (TR EOT-95, TR TZI-PEMVN-95).

## Act names with the date in words; the SoA picked on the left; two levels in the last step (2026-10-23)

- Every act is named by its issuer, number and date in words, e.g. "CMU No. 373 dated 20 August 2022" / "КМУ № 373 від 20 серпня 2022 р.", across the site, the exports and the texts.
- Last step: each control has a selector on the left. A lock marks the ones required by law or by ISO/IEC 27001 clauses 4-10 (they cannot be unticked); controls from accepted recommended acts start ticked; the rest start unticked; "Select all" and "Clear the optional ones". The download lists every control with Applicable yes or no.
- Last step: the organisation level (ISO/IEC 27001 SoA or NIST CSF 2.0 target profile) and the information system level (NIST SP 800-53 Rev. 5) are two labelled tabs with their own colour and count; the SP 800-53 list is grouped under its 20 control families.
- The boxes for your own requirements and controls are gone: add them as rows in the downloaded file.
- ДСК is "Information for internal use (DSK)" in English and "Інформація для службового використання (ДСК)" in Ukrainian.

## Craft your baseline, Explore and Help me (2026-10-22)

- New primary section "Craft your baseline" (`#/craft`): six steps, each with short plain-language guidance and then the answer for the reader. 1. About your organisation (three questions). 2. Your profile (the categories the law names, adjustable). 3. Who sets your rules (the bodies that issued the acts binding you). 4. Your framework (recommended by profile, with the reason: CSF 2.0 for CI, public sector and defence; ISO/IEC 27001 for banks because of NBU No. 95, and otherwise). 5. Your laws and regulations (mandatory acts as chains and locked; recommended acts to accept; EU law to follow; your own requirements). 6. Your Statement of Applicability (controls required by law or by ISO/IEC 27001 clauses 4-10, locked; controls from accepted acts; optional controls to include; your own controls; provisions no control covers; the NIST SP 800-53 target profile when the information processed calls for it).
- The download is one Excel workbook: SoA or target profile with a status and a reason for each control, the acts (required, accepted, followed, own), the NIST SP 800-53 profile when needed, and "about". Choices are kept only for the visit; nothing is stored.
- Header: Intro, Craft your baseline, Explore (Acts, Controls: the full register with filters, as before) and Help me (Roles and authorities; Information systems, Where the real work begins, GRC engineering; glossary, articles, methodology, about).
- The chapters Organisational context, External actors, Choosing the framework, Applicable acts and Controls and the SoA became steps 2-6 and are removed from the guide; their old links and `#/start` open the matching step. Chapter numbers (I.1-III.2) are gone; references are updated. The end-of-chapter tool boxes are removed.
- Buttons follow the brand's cut corners: the primary button has four, every other button, pill, segmented control and chip has two (top right, bottom left), with the cut edge drawn in the border colour.

## Guide: the matching tool at the end of the chapter, collapsed (2026-10-22)

- The side panel became a box at the end of the chapter, collapsed by default. Its summary carries the key figure (e.g. "Your controls · 111 of 118"); a link near the top of the chapter opens it and scrolls to it. Once opened, it stays open from chapter to chapter until closed.
- II.3 "Information systems" got the same box: NIST SP 800-53 controls for the reader's systems, with the baseline profile (preset from the information types in the answers), search, and where each control comes from (baseline profile, cyber protection plan, the acts behind it).

## Guide: acts and controls in a panel beside the text (2026-10-22)

- II.1 "Applicable acts" shows the reader's acts as chains in a panel beside the chapter, and II.2 "Controls and the SoA" shows the reader's controls there (framework, search, rows that open in place, chains, jump to clause, SoA download, a link to the full Controls page). Both are filtered by the answers.
- On wide screens the panel is a third column that follows the scroll and can be hidden; on narrower screens a button opens it as a drawer.
- With no answers yet, the panel offers the four questions or one click on an organisation type that keeps the reader on the same chapter.

## Guide II.1: your applicable acts as chains (2026-10-22)

- II.1 "Applicable acts" shows the acts for the reader's profile: first the regulatory chains, then the acts that stand on their own.
- Chains keep only acts with direct requirements (provisions mapped to controls, or a baseline security profile). Each sits under the nearest act above it that has them too, so a law that only empowers a regulator is skipped while the link through it is kept. Acts that only amend another act are shown on it ("amended by").
- Other applicable acts (empowering laws, acts not yet broken down into provisions) and the EU law worth following are listed in collapsed sections; "Show full chains" puts every act back into the trees.

## Guide in three stages, new home page (2026-10-22)

- The guide follows three stages. I. Governance: roles and authorities, organisational context (the questionnaire), external actors (new), choosing the framework (now with what the sector suggests). II. Compliance: applicable acts (with the EU law worth following), controls and the SoA, information systems. III. Risk management: "Where the real work begins" and GRC engineering (new).
- The integrated management system chapter is folded into GRC engineering, together with the GRC paragraph from step 1 and the tools section from stage 2; old links to it open GRC engineering.
- External actors is a first draft from the register (Laws No. 2163-VIII, 4336-IX, 1882-IX, CMU Resolution No. 1426, the NBU and the SSSCIP as sector regulators); the map of the national system's actors is still to come.
- Chapter numbers follow the stages (I.1-III.2); references between chapters, the Methodology and the blueprint are updated.
- Home: the organisation types and the questionnaire sit in the top block; the three stages link to their chapters; a GRC engineering strip; "Help check the mappings" with a review meter counted from the data and four ways to help; "What changed" with the current data version, the changelog and the repository.

## Controls page and header: less clutter (2026-10-22)

- Header: four sections (Guide, Controls, Acts, About); the site name leads home. Methodology moved to the guide menu's reference group and the footer; the "Report" link moved to the footer.
- Controls: the filter panel is replaced by a profile bar (the chosen organisation types as removable chips, "Edit" opens the filters, "Copy link") and one toolbar: framework, "My profile / All acts" (the unfiltered list for the framework), "By control / By act", search.
- The three figure tiles became one summary line; the two download buttons became one "Download" menu.
- Each control is one row: id, name, the acts behind it in short form and the relation symbols. A row opens in place and shows the provisions grouped by act, with the acts that amend them; the provision text is marked as the Ukrainian original when there is no translation; the parameter, where it belongs, caveat and mapping details are behind "Details".
- "Show full chains" groups the acts of an open row under the law they were issued under (from source_relations.csv); laws outside the reader's profile are marked. Off by default: such laws empower the regulator and set no requirements of their own.
- Jump to a clause, "Expand all / Collapse all", and a one-line legend under the table. "By act" lists each act with its provisions and the controls they map to.
- Every provision has "Report an error": the mapping-error issue form opens with the provision, framework and control filled in.
- Questionnaire: the figures are links (applicable acts, controls, gaps); when no control is mapped for the answers, the result says why and what to do instead of showing zeros.

## Header (2026-10-22)

- The sections in the header are a segmented control: each section is a clear button and the current one is filled with the accent colour. "Intro" (the home page) is a section of its own, first in the row.
- A "Report" button in the top right corner opens a new GitHub issue form ("Something is wrong on the site") with the address of the current page filled in; on narrow screens it shows only the flag icon. The privacy section on About says what the button sends and when.

## Preview banner (2026-10-19)

- The lemon preview banner keeps dark text in the light theme too (it turned white there).

## Home page: the top block follows the theme (2026-10-18)

- The hero frame was always dark indigo, so switching to the light theme seemed to do nothing on the home page. In the light theme it is now drafting paper with the blue grid, ink text and the steel-blue emblem with a teal core; the dark theme is unchanged.

## About: plans (2026-10-18)

- The monitoring item describes how it would work (scheduled checks of the Rada open data and regulators' sites, each new act queued as a GitHub issue for review); a new item on subscribing to changes (RSS/Atom feed and GitHub releases per data version, no addresses collected, Telegram if there is demand).

## Home page (2026-10-18, less text)

- The hero keeps one short paragraph; "What you get" is folded into "What problem it solves" (the minimum set of controls, three short points, and two compact links: for the organisation, for an information system).
- "Who it is for" is folded into "How it works": step 1 is now a picker of organisation types by group (legal status, information, sector, suppliers) that opens the controls table filtered for that type, plus "Requirements for every organisation" and a link to the four questions.
- The controls filter explains when only the requirements for every organisation are shown.

## Citations (2026-10-18)

- Ukrainian acts are cited in full everywhere: type, issuer, number and date (e.g. "SSSCIP Order No. 75 of 30.01.2026", "CMU Resolution No. 1533 of 26.11.2025") in the Methodology tables, the guide, the system profile notes, the chains and the source descriptions and comments. Short references of laws, presidential decrees and bills now carry their date too ("Law of Ukraine No. 2163-VIII of 05.10.2017").
- NIST documents always carry the NIST prefix ("NIST SP 800-53", "NIST CSF 2.0"), including the Methodology comparison table, interface labels and data file descriptions; "ISO 27001" is written as "ISO/IEC 27001".
- A number stays on the same line as its "№"/"No.", and NIST document names in the comparison table do not wrap.

## Site content (2026-10-18, home and open data)

- Home: a new "What problem it solves" section (not missing a requirement, not doing work twice, having the legal basis for each control); "What you get" is now one sentence — the minimum set of controls to include in your ISMS or system profile to comply with the laws that apply to you — followed by the two levels (organisation, information system). The mapping example moved to the Methodology, the three stages to the start of guide step 1.
- Methodology: "Open data" and "Import into GRC systems" are one section; the files are a table (file, rows, description) whose names are the download links.

## Site content (2026-10-18, About and Methodology)

- About is now about the project as an organisation: what it is and for whom, cooperation and feedback (with who makes it and the contacts, given once), a new Privacy section (no data collected; the questionnaire only sets the filters and its answers stay in the part of the address after "#"; the browser remembers only the language and the theme; a note on GitHub Pages logs), licence, plans and the disclaimer.
- Methodology explains how the project is made and how to repeat it: how the project is built (moved from About), new sections on how the data is updated and checked, on the use of AI, and on the tools with steps to build a similar project; the open data downloads and the maintainer links moved here from About. The old "Data quality" section is folded into "How the data is updated and checked".
- The section on GRC and the integrated management system moved from the Methodology to the guide, step 6, as "What GRC is and why integrate".

## Site navigation (2026-10-18)

- The header menu follows the order of use: Controls, Sources, Guide, Methodology, About.

## Site design (2026-10-18, preview banner)

- The preview banner ("Preview: the data is still being checked…") is lemon (series-lemon) with dark text in both themes, so it stands out from the page.

## Site layout (2026-10-18, filters)

- Filter panel (Controls, Sources, SP 800-53): the search field and "Reset filters" moved up, right under the "Who the requirements concern" title and above the legal status groups. The note "No type selected: showing requirements for all organisation types" now sits right under them, only while nothing is selected, instead of above the results.

## Site design (2026-10-18, colours)

- Colours follow the design system's latest tokens: the dark theme is "Midnight" (#0c0f22, blue-indigo) with a more visible blue-lavender grid, and darker surfaces, rules and tiles to match; the home frame uses the same midnight in both themes. The light theme is unchanged.

## Site layout (2026-10-18)

- Controls: the figures a reader needs first are three tiles across the width: controls with legal drivers (with provisions, acts and partial coverage under it), the date the data was updated (with its version), and how many mappings were generated by AI and not yet read by a person. The legend and notes sit under them in two columns. Downloads are one line: the draft SoA (or target profile) as CSV or Excel; the export of mappings one per row and the note about blank columns are removed. The SP 800-53 view gets the same tiles under its title.
- About: the contents links to headings that are added after the text loads ("For people: everything in one table", "For software") now work, and a link to a heading inside a collapsed section opens it.

## Site design (design system "Іван Гокін", version 2)

- Colours come from the design system's tokens. The dark theme is indigo with a lavender grid instead of night blue; the light theme is unchanged.
- A theme switch next to the language switch: a sun and a moon on a track, with a notched accent thumb under the current theme; without a choice the system setting decides, and a choice is remembered in the browser.
- The top block of the home page is a frame: indigo with a lavender grid, four corner marks, and the emblem with the site's name under it.
- Cards have cut corners (top right and bottom left) instead of square ones; the primary button keeps all four corners cut.
- Violet for arrows and connectors (chain links, step arrows, relation symbols, quotes); series colours mark categories (the two requirement levels, the key chains), the lavender ramp marks the three stages.
- Text is ink or muted: headings, identifiers and card titles are no longer coloured; the accent stays for labels, step numbers, big numbers and links. Every number is set in IBM Plex Sans.
- Header and footer are surfaces with a double rule; no shadows.

## Site design (2026-10-17, 3)

- An emblem next to the site name and as the favicon: three 60-degree rhombuses (governance, risk, compliance) turning around a triangle in the accent colour, inside a hexagon whose corners meet the rhombus tips. It follows the light and dark themes.
- Home: the decorative rings next to the headline are replaced by the emblem itself, large, with the letters G, R and C.

## Site design (2026-10-17, 2)

- The flag of Ukraine next to the site name in the header (official colours in both themes).

## data-2026.10.11 (2026-10-17)

From the author's article "We have FISMA at home" (LinkedIn, updated 2026):

- Key chains: the ISMS chain says who the baseline measures are mandatory for; the information-system chain adds item 25 of CMU Resolution No. 373, the security profile procedure in Resolution No. 712, SSSCIP Order No. 354/2024 (assessment of controls, the SP 800-53A counterpart), the NIST counterparts of each document and the advice to build open-information systems into the ISMS and inherit controls; a new chain "Incident response: from NIST SP 800-61 to a national approach" (Decree 37/2022 → CMU 299/2023 → Order 570/2023 → CMU 1533/2025 → Order 143/2026).
- SSSCIP Order No. 570/2023 is marked as repealed (replaced by Order No. 143/2026).
- Methodology: a table of the NIST document family and their Ukrainian counterparts, the FISMA parallel, and a link to the article.
- Guide, stage 2: a starting map for a public authority or a critical infrastructure operator.
- Links to a key chain (`#/sources?...#chain-<id>`) now scroll to it.

## data-2026.10.10 (2026-10-17)

- Chains get context. The "Chains" tab now opens with **key chains**, each step with the provision that matters and what it does: "Baseline cyber protection measures: the ISMS in the public sector" (Law 2163-VIII → CMU 1426 → SSSCIP Order 75/2026) and "Protecting information systems: KSZI, authorisation and NIST SP 800-53 baseline profiles" (Law 80/94-VR → CMU 373 → CMU 712/2025 → ND TZI 3.6-004-21 → ND TZI 3.6-006-24 → Orders 409/2025 and 419/2025). New data files `chains.csv` and `chain_steps.csv`, checked by the validator.
- In the full tree every link shows its legal basis (and a "medium confidence" mark where it comes from secondary sources), and every act shows where its requirements live: how many of its provisions are in the controls table, "SP 800-53 baseline profile", or "framework, no direct requirements".
- With organisations selected, acts that do not apply to them directly are dimmed in the tree (they are there as the legal basis), and steps of the key chains that do apply are marked.
- The Methodology's chain example moved to the key chains; the Methodology links there.
- Data fixes: the malformed record `ua-ndtzi-3.6` is now `ua-ndtzi-3.6-004-21` (number, title and ELI corrected); CMU Resolution No. 373 carries its current title "On approving the Minimum requirements for the protection of information, electronic communication, information and communication and technological systems".

## Site design (2026-10-17)

- New look: cool retro-futurist deco on graph paper. The light theme is drafting paper with a blue grid and a steel-blue accent, the dark theme a night-blue chart table with an ice-blue accent; teal is the second colour and coral is kept for warnings and partial coverage. Double rules under the header and above the footer, notched primary buttons, ring-shaped relationship symbols.
- Type: Tektur (variable, condensed to 85%) for titles, navigation, labels and control identifiers; IBM Plex Sans for reading text and tables. Literata is removed. Both fonts stay self-hosted.
- Home: a decorative "gate" next to the headline (hidden on phones), numbered diamonds in "How it works", and the three stages as rising columns with Roman numerals.
- The favicon follows the new palette. No data changes.

## data-2026.10.9 (2026-10-17)

- The Methodology's chain example now uses the order in force: law → CMU Resolution No. 1426 → SSSCIP Order No. 75/2026. The link Order 54/2025 `based_on` 1426 is removed; Order 75/2026 `based_on` 1426 is added with `confidence=medium` (item 5 of the Regulation requires the baseline measures; the order's preamble cites Resolutions No. 518 and No. 373).
- Filter panels: the search field (a magnifier instead of the "Search" label) and "Reset filters" sit right under "Who the requirements concern".
- Plans: a reverse mapping from the NIST SP 800-53 baseline profiles to ISMS controls, to show what can be met once at management-system level instead of in every system; GRC import listed as its own item.

## data-2026.10.8 (2026-10-17)

- One licence for the whole project: data, texts and code are under CC BY 4.0 (`LICENSE` now holds its full text; `LICENSE-DATA.md` is gone, its third-party notes moved to the README). Vendored libraries and fonts keep their own licences.
- New chain: SSSCIP Order No. 54/2025 `based_on` CMU Resolution No. 1426 (item 5 of the Regulation on the organisational and technical model of cyber protection); the basis of 1426 now cites item 15 of Art. 8(3) of Law No. 2163-VIII. The Methodology walks through this chain as an example of how an ISMS is required in public authorities, including the replacement of Order No. 54 by Order No. 75/2026.
- Methodology: new section on importing the data into GRC systems (CISO Assistant YAML libraries, OSCAL) as an on-request option; the questionnaire result links to it.
- Every piece of information now lives in one place: the full disclaimer only in About (short form in the footer); relationship symbols and coverage only in the Methodology (plus a collapsible key in Controls); the sources of SP 800-53 requirements only in the system view; the integrated-system how-to only in guide step 6; repository layout, procedures and local commands only in the blueprint and CONTRIBUTING. About explains the project's logic without file paths; the README is now a short maintainer entry point.
- Clearer wording: the chains hint, the SP 800-53 preview note and source descriptions, the "who it concerns" review note, the guide's "follow the chains" step, the rationale of a mapping; baseline measures and the cyber protection plan are one row in the kinds of requirements. The GRC systems article no longer says KSZI is built on SP 800-53.

## data-2026.10.7 (2026-10-16)

- New home page (`#/home`, the brand link): what the project does, a four-step "how it works" diagram, the two levels of requirements (the ISMS on ISO/IEC 27001 or NIST CSF 2.0; information systems on NIST SP 800-53 baseline profiles) with the Ukrainian names of the standards, what you get, the three stages (governance → compliance → risk management) and audience cards.
- New questionnaire (`#/start`): four questions (sectors, several allowed; information processed; critical infrastructure category; standard, or "suggest one") that set the filters and show the number of applicable acts, controls and requirements with no counterpart, with links to the controls, the acts, the SoA download and, for state, official or NATO information, the SP 800-53 baseline. A "skip" option shows everything. Answers are not sent or stored.
- Guide split into chapters (`content/guide/<id>.<lang>.md`, `#/guide?c=<id>`): stage 1 has six steps, starting with the new "Roles and authorities" (management, collective body, CISO, owners, three lines, segregation of duties, what regulators require); then compliance, risk management and the glossary. The header has a "Guide" menu with all chapters and the reference articles; the side panel lists them with the open chapter's headings; back / next links at the bottom. The "If you are..." table gave way to the questionnaire.
- New Methodology page (`content/method.*.md`): base standards, OCEG GRC and the integrated management system, NIST IR 8477 STRM, kinds of requirements (including what registration with the Ministry of Justice means), chains and deduplication with ELI, data quality.
- About is now Markdown (`content/about.*.md`): open source and data, how the project is built, data downloads, plans, feedback and cooperation.

## data-2026.10.6 (2026-10-16)

- The System level view is merged into Controls: the control set picker has two groups, "Management system (ISMS)" with ISO/IEC 27001 and NIST CSF 2.0, and "Information system" with NIST SP 800-53. Old `#/system` links open it there.
- "Data" is now "About": what the project is, links (blueprint, repository, change history, contact), the readable workbook, the machine-readable files (collapsed) and a list of plans: reviewing the AI mappings, monitoring new publications, a "Latest changes" page, diagrams, sector profiles, SP 800-53 to ISO 27001 and OSCAL.
- Guide: a contents panel on the left with the current section highlighted (collapsible on phones); text restructured into shorter blocks, tables and goal / result / common-mistakes callouts, in both languages. Tables in the guide scroll sideways on phones instead of breaking words.
- Terminology: «зацікавлені сторони» instead of «заінтересовані» in the project's own texts (guide, ISO 27001 labels); quotations of the official CSF 2.0 translation and of Order No. 75/2026 keep the original wording.

## data-2026.10.5 (2026-10-16)

- System level reworked: each SP 800-53 control shows where the requirement comes from: the baseline security profile (SSSCIP Orders No. 409/2025, 419/2025, 843/2025, with parameters), the cyber protection plan (baseline measures of Order No. 75/2026, by object category), or CSF and legislation (CSF subcategories required by other acts). Sector security profiles have a place in the view and the data model (`kind=sector`) but none is approved yet.
- New `data/sp800-53/profiles.csv` describing these sources; the validator checks it.
- Preview mode: `noindex` on the site, a "Preview, please do not share" banner (`preview: true` in `config.js`), and the built site kept as an artifact of every Actions run.

## data-2026.10.4 (2026-10-16)

- Provisions and mappings moved from `data/provisions.csv` and `data/mappings.csv` to Excel workbooks `mappings/*.xlsx` (`nbu`, `law-80-94-vr`, `cmu-373-736`, `ssscip-75-2026`): a «Вимоги» sheet per workbook and one sheet per framework, linked by act + paragraph, with header notes and drop-down lists. The conversion was lossless, except that the duplicate provision `ua-law-80-94-vr:a8-p4-gap` was merged into `a8-p4` as its "no counterpart" link.
- Nothing generated is kept in git any more. `scripts/build.py` builds the site into `_site/` and adds `provisions.csv`, `mappings.csv`, `eli.jsonld` and the new readable workbook `grc-foundation-ua.xlsx` (register, chains and mappings with names and texts joined in). GitHub Actions (`site.yml`) checks every pull request and publishes `main` to Pages; the Pages source is now "GitHub Actions".
- Removed for compactness: the one-off import and migration scripts (`import_legacy.py`, `merge_register_2026_10.py`, `import_strm_2026_10.py`, `migrate_to_eli_2026_10.py`, `legacy_translations_en.csv`), `build_eli.py` (now part of `build.py`), `.nojekyll` and `validate.yml`. What they did is recorded in the entries below.
- The Data page now offers the readable workbook first and links generated files to what they are built from.
- Removed the archived CSF 1.1 integration matrix (`data/archive/`). The repository and site addresses now point to github.com/Ivan-Gokin; the readable workbook gives full ELI addresses.

## data-2026.10.3 (2026-10-16)

- Regulatory chains rebuilt on the European Legislation Identifier (ELI). `source_relations.csv` now uses ELI ontology 1.5 properties: `issued_under` → `based_on` (103), `replaces` → `repeals` (16), `implements` → `transposes` (EU directives, 3), `applies` (EU regulations, 3) or `ensures_implementation_of` (treaties, 3); `amends` unchanged. Three links were reclassified: Law 4336-IX → Regulation 2024/792 (`related_to`), SSSCIP order 843/2025 → UA-NATO Security Agreement and Decree 37/2022 → Decree 447/2021 (`ensures_implementation_of`). New `adopts` (ELI-DL) for a law adopted from a bill.
- New `eli` column in `sources.csv`: the official ELI for the 28 EU acts, and an unofficial ELI-pattern path (`eli/ua/vru/law/2017/2163-viii`) for everything else, since Ukraine has no official ELI yet.
- New generated `data/eli.jsonld` (`scripts/build_eli.py`, checked in CI): the register and chains as ELI metadata; links from drafts as `eli-dl:foresees_change_of`.
- `404.html` resolves `/eli/...` addresses to the act in the register. The site shows the ELI of each act, labels links with ELI terms, and adds the ELI to the sources export.

## data-2026.10.2 (2026-10-16)

- **AI-generated, not yet proofread:** 315 provisions and 335 mappings for eight NBU resolutions (95/2017, 178/2022, 43/2021, 4/2021, 64/2018, 88/2019, 99/2025, 67/2024) to ISO/IEC 27001:2022, and 37 provisions and 70 mappings for Law No. 80/94-VR to NIST CSF 2.0, from two STRM workbooks (NIST IR 8477).
- New `review_status=ai_draft`, shown as "AI, not reviewed" with a warning above the controls table and in every export. The 22 earlier draft mappings written by Claude are now `ai_draft` too.
- New `policy_uk`/`policy_en` columns in `mappings.csv` (where the requirement belongs), shown on the site and added to the SoA export.
- Requirements with no counterpart in the framework (`no_relationship` with an empty `control_id`) are listed below the controls table.
- Provision caveats (edition used, numbering to verify) are shown with each driver.
- Law 80/94 is now tagged as applying to every organisation (universal norms) and to CII owners; its provisions carry `applies_to` for state information resources, CII and finance.

## data-2026.10.1 (2026-10-16)

- Merged the extended register: 288 sources (252 core, 36 EU reference), each with `register_no`, a description and "concerns" text in both languages, and `scope`/`domain` columns.
- New source types: international agreements, Ukrainian bills (watch list), Ministry of Justice and other orders, EU acts and proposals.
- Entity types rebuilt as 25 tags in four groups (`sector_groups.csv`), with multiple parents; 522 applicability rows (draft).
- 159 regulatory relations with legal basis, source URL and confidence; new "Chains" view.
- EU acts on a separate reference tab, never in the controls table. Bills, unratified treaties, repealed acts and records-management acts are hidden by default.
- New "Articles" section (ISMS policy case studies, GRC systems overview). Guide rewritten around the three GRC engineering stages.
- CSF 1.1 integration matrix moved to `data/archive/`.

## data-2026.10 (2026-10-16)

- Initial import from grc-one-stop-shop-ua: 211 Ukrainian and NATO sources (EU acts excluded), applicability by sector (draft), 10 regulatory relations (draft).
- CSF 2.0 controls with the SSSCIP 2026 Ukrainian text; 68 SSSCIP baseline measures as provisions mapped to CSF 2.0 (imported).
- ISO/IEC 27001:2022 clauses and Annex A controls with the project's own labels.
- 10 provisions of CMU Resolutions 373/2006 and 736/2016 with 22 draft mappings to both frameworks.
- SP 800-53 Rev. 5 with Ukrainian baselines (open, official, NATO) and the NIST CSF 2.0 to SP 800-53 mapping.
