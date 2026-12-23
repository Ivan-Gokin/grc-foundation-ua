# Review contract: hostile review 2026-12-23 (applicability, SoA outcome, unconverged acts)

Object. (A) The chain that turns law into a reader's SoA: data/applicability.csv, act-level fields of data/sources.csv
(status, binding, act_condition_uk), data/sectors.csv, data/questionnaire.csv, provisions' applies_to, and the SoA each golden
profile gets. No earlier review covered it (557 of 653 rows «verified = no»). (B, C) Provisions and mappings of the acts whose
earlier reviews stopped at a round cap without converging (data/ai_reviews.csv, converged = no).
Profile: REPORT, adapted to a mapping dataset. Round cap 10. Spine: EXTRACTED from the 2026-12 contract (README, Methodology,
owner's request "ensure mappings are sound and enable ISMS to be legally sound"); the owner was not asked to confirm it.

## Core claims ledger (frozen)
- Thesis. An organisation in Ukraine can take the site's mappings as its legally grounded starting SoA (ISO/IEC 27001:2022)
  or target profile (NIST CSF 2.0) with as little own legal analysis as possible.
- C0 Right reader (new object of this review). A profile gets every in-force act and provision that binds it, and none that does not;
  a recommended act is never shown as binding.
- C1 Legal accuracy. Each row states a real obligation of the CURRENT text of an in-force act, right article, type, addressee.
- C2 Correct drivers. Each mapping names a control that implements the provision, with a right NIST IR 8477 relationship. Every mapped
  control becomes a locked "required by law" SoA row, so a spurious mapping is a false legal requirement.
- C3 Legal specifics carried in the parameter (value, deadline, frequency, mandatory content, condition, prohibition).
- C4 Both frameworks mapped directly. C5 Nothing falls through: no counterpart is recorded as «—».

## Major-comment rubric (everything else is MINOR)
- M0 Wrong reader. Applicability, binding status, exception or applies_to gives a profile an act or provision that does not bind it as if
  it did, or hides one that does.
- M1 Legal accuracy. The row misstates the act: wrong or superseded paragraph or edition, an obligation the act does not impose or imposes
  on someone else, wrong type.
- M2 False lock. A mapping makes a control "required by law" although the provision does not require what the control is about.
- M3 Missing lock. The provision (or act) clearly requires a control that is not mapped, or a security duty of the act has no row.
- M4 Misleading coverage. Relationship/coverage would make the reader under- or over-implement.
- M5 Lost legal specifics. A value, deadline, condition or prohibition the act sets is in neither the parameter nor an actionable note.
- M6 Unflagged gap. An obligation without counterpart is not recorded as «—».

## Venue standards
- STRM: "provision X is a <relationship> of control Y"; equal/subset_of -> full; superset_of/intersects_with -> partial.
- Only substantive provisions and recommendations are mapped; definitional and delegating are not.
- applies_to: ';' any of, '+' all of, '!' not. applicability.csv: sector_id AND every «requires»; «except» removes a reader, «unless» restores.
- Codes are broader than laws: a mismatch between a code and the addressee is acceptable ONLY if act_condition_uk or the row says so.
- Primary texts only: corpus/ in the repo, zakon.rada, the issuing body's own site. A mirror never proves a claim.
- ISO/IEC 27001 text and NATO text are never quoted.

## Out of scope
New acts to add to the register (listed for the owner), site code, SP 800-53 layer, EU acts that only orient a reader.

## Revision constraints
Smallest edit; codes are permanent; never invent legal content (otherwise [ПЕРЕВІРИТИ: …]); parameters and notes in Ukrainian;
rows stay «ШІ (не вичитано)»; owner decisions (AUTH-*, REV-*, D*, U-*, B11-*) are settled unless a verified text contradicts them.
