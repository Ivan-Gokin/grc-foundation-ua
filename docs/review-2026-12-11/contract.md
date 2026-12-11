> Ця рецензія (2026-12-11) застосовувала контракт рецензії 2026-12-09 без змін: тезу, рубрику M1–M6, стандарти й обмеження правок. Її об'єкт інший: зіставлення 33 актів, доданих 2026-12-10/11 (README.md, segnames.json), — він заміняє абзац «Object under review» нижче (так сказано в нотатці раунду 1). Ліміт раундів — 5.

# Review contract: mappings not yet hostile-reviewed (hostile review 2026-12-09)

Object under review: the provisions («Вимоги») and their mappings to ISO/IEC 27001:2022 and NIST CSF 2.0 of the
66 acts that no earlier review covered (added 2026-12-04…09, PRs #58–#79): SSSCIP orders (843, 505, 463, 17, 627,
154, 438, 45, 810, 811, 847, 141, 179, 410, 425, 285, 402, 534, 661, 798, 836), ND TZI documents, Law 1882-IX,
CMU Resolutions 1471, 1281, 1516, 1668, 1799, 518, 1298, 798, NBU Resolutions 143/2025, 172/2023, 66/2026, 82/2025,
the Ombudsman's Model Procedure, and the EU acts (GDPR, ePrivacy, PSD2, DORA, DORA RTS 2024/1774, RED DR 2022/30,
AI Act, DSA, Data Act, eIDAS, CRA, CER, NIS2 Arts. 20 and 23). Out of the object: the NIS2 Implementing Regulation
2024/2690 and the NIS2 Art. 21 links taken from the ENISA mapping table v1.2 (REG-EU-01: they reproduce ENISA's
published mapping and are not ours to re-judge). All rows are AI drafts. Texts: the project's corpus and library.
Profile: REPORT, adapted to a mapping dataset. Personas: CISO, GRC analyst, regulator; combined reviewer for
segments with 0–1 valid majors. Round cap: 5. Method and rubric are those of the 2026-12 reviews; reviewers read the
act's text first and may report a provision the draft is missing (verdict «missing», with a quote from the act).

## Core claims ledger (spine) — EXTRACTED from the author's request, README, BLUEPRINT and Methodology

- **Thesis.** An organisation in Ukraine can build an integrated ISMS from scratch by taking the site's mappings
  as its legally grounded starting Statement of Applicability (ISO/IEC 27001:2022) or target profile
  (NIST CSF 2.0), with as little own analysis of the compliance requirements as possible.
- **C1 Legal accuracy.** Every provision row states a real obligation of the *current* text of an in-force act,
  with the correct article/paragraph, type (substantive / delegating / definitional) and addressee (applies_to).
- **C2 Correct drivers.** Every mapping names the control(s) that implement the provision, with a correct
  NIST IR 8477 relationship and coverage. On the site every mapped control becomes a locked "required by law"
  SoA row, so a spurious mapping is a false legal requirement and a missing one is a missed legal requirement.
- **C3 Legal specifics carried.** Where the act fixes something the framework leaves to the organisation
  (a value, deadline, frequency, mandatory content, condition or prohibition), the mapping carries it
  (`Параметр за законом` / notes), so the organisation does not have to re-read the act.
- **C4 Framework-independent.** The result works whichever organisation-level framework is chosen:
  each substantive provision is mapped to both ISO/IEC 27001:2022 and NIST CSF 2.0 directly (BLUEPRINT 3.5).
- **C5 Nothing falls through.** An obligation without a counterpart in a framework is recorded as «—»
  (no relationship), so it appears under "requirements with no counterpart"; provenance and review status
  are explicit on every row.
- **Audience and so-what.** CISOs / GRC practitioners of Ukrainian organisations (banks and NBU-supervised
  institutions, CI operators, public bodies, owners of systems with state information resources); their
  supervisors (SSSCIP, NBU) as the hostile check. For EU acts: organisations in Ukraine that serve EU
  customers or are established in the EU, and readers comparing the Ukrainian regime with the EU acquis.
- **Out of scope.** The register itself (`data/sources.csv`, applicability, chains), the site code, the
  NIST SP 800-53 layer, and adding acts that have no workbook yet (listed as an open issue instead).

## Major-comment rubric (everything else is MINOR)

- **M1 Legal accuracy.** The provision row misstates the act: wrong or superseded article/paragraph or edition,
  an obligation the act does not impose or imposes on someone else, wrong `Тип`, wrong `Стосується лише`.
- **M2 False lock.** A mapping makes a control "required by law" although the provision does not require
  what the control is about (spurious or indirect link, definitional/delegating provision mapped).
- **M3 Missing lock.** The provision clearly requires a control that is not mapped, or the provision has no
  mapping at all to one of the two organisation-level frameworks.
- **M4 Misleading coverage.** Relationship or coverage would make the reader under- or over-implement: e.g.
  `subset of`/`full` where the act demands something the control does not ask for and no parameter carries it.
- **M5 Lost legal specifics.** The act sets a value, deadline, frequency, mandatory content, condition or
  prohibition, and the row carries it neither in `Параметр за законом` nor in an actionable note.
- **M6 Unflagged gap.** An obligation with no counterpart in the framework is not recorded as «—», so it would
  drop out of the SoA / target profile.

## Venue standards (what "good" means here)

- NIST IR 8477 STRM, provision = focal element: "provision X is a <relationship> of control Y".
  equal/subset_of -> coverage full; superset_of/intersects_with -> partial; «—» = checked, no counterpart.
- `Покриття` answers: does implementing the control (with the legal parameter) fully satisfy the provision?
- `Параметр за законом`: the legal minimum value the organisation must use; strictest wins.
- Only substantive provisions are mapped; definitional and delegating are not.
- Map each provision to both frameworks directly; never derive one from the other.
- ISO/IEC 27001 text is copyrighted: identifiers and own short wording only.
- AI rows stay `ШІ (не вичитано)`; only a second human sets `перевірено`.

- Sources: zakon.rada.gov.ua prints and Ligazakon are authoritative; iplex.com.ua and docs.dtkt.ua are secondary (check the title of anything fetched). Citations in the data (owner decision AUTH-25, 2026-11-14): cite only a primary source — the zakon.rada print or the issuing body's own site (bank.gov.ua for NBU acts). Never cite iplex or dtkt as the basis of a check; replace such a citation only after checking the row against a primary text, otherwise leave a dated [ПЕРЕВІРИТИ] naming the act. Texts supplied by the author are listed in /home/claude/rws12/texts/INDEX.md (the corpus/ of the repo, collected 2026-12-02) and take precedence.

## Revision constraints

- Smallest edit that resolves a VALID item. Keep `Код` (permanent IDs); renumbered paragraphs change `Пункт` only.
- Never fabricate legal content; parameters come from the provision summary or a text in the library, with the
  source noted. Otherwise leave `[ПЕРЕВІРИТИ: ...]` in the note.
- New or AI-edited rows: `Статус` = ШІ (не вичитано); new rows get `Хто зіставив` = «AI (Claude, hostile review 2026-12)»,
  `Дата` = 2026-12-02 (apply_ops sets both).
- Rows of earlier acts (outside the object under review) are not edited in this review; a finding about them is AUTHOR.
- `python3 scripts/validate.py` must pass after every round.

## Ledger of earlier rulings

The 2026-11 ledger is /home/claude/rws12/decisions-2026-11.md (1.6 MB: grep it, do not read it whole). Its rulings on
classes of rows (for example AUTH-06 on incident reporting) apply here too. This review's ledger is /home/claude/rws12/decisions.md.

## Data model and owner decisions (added 2026-11-13, binding from round 6)

- `grounds` («Підстава») on provisions and mappings: text (default) | assumption | regulator | practice. A row marked assumption/regulator/practice rests on that interpretation by the owner's decision; its dated sentence in the notes explains it. Do not raise such a row as M1/M2 merely because the act text alone does not say it; raise it only with a verified text or published regulator position that contradicts the assumption.
- `applies_to`: ';' = any of, '+' = all of, '!' = not (e.g. public-sector+!banks). New codes: banks, state-bodies.
- Act-level fields in data/sources.csv: checked_edition and act_condition_uk/en (shown in the segment header). Rows no longer repeat them; do not raise their absence on rows.
- Retired provision codes are listed in data/retired_provisions.csv and are never reused.
- The owner's decisions are in /home/claude/rws12/author_decisions.md (AUTH-*). They are SETTLED for reviewers and chairs: do not re-raise them without a new verified text.
- Incident reporting to regulators/CERT/ЦКЗ is mapped to incident-management controls (ISO A.5.24, A.5.26; CSF RS.CO-02, RS.MA-*) with recipient and deadline in the parameter (AUTH-06); other regulator reporting keeps «—»; never ISO 7.4 for regulator reporting.
