# Hostile review 2026-12-09: items that need the owner

These items come from the five rounds of the hostile review of 2026-12-09 (the 66 acts no earlier review covered, 20 segments A–T; all rounds are merged into `main`, the last one as PR #92). They are the 46 rulings the chairs marked AUTHOR, the owner and coordinator hand-offs written inside other rulings, the round-3 cross-segment list, and the three decisions this review proposed. Where several rulings ask the same thing, the item appears once with every id.

Segments: A, B Наказ 843 · C НД ТЗІ · D Накази 505, 154, 438, 45 · E Накази 810, 811, 847 · F Закон 1882-IX, накази 17, 627 · G Накази 463, 141, 179 · H ПКМУ 1471, накази 410, 425 · I ПКМУ 1281, 1516, 1668, 1298, 798 · J ПКМУ 1799, 518 · K Накази 285, 402 · L Накази 534, 661, 798 · M Наказ 836 · N НБУ 143, 172, 82 · O НБУ 66, Типовий порядок Омбудсмана · P GDPR, ePrivacy, PSD2 · Q DORA · R DORA RTS 2024/1774, RED DR 2022/30 · S AI Act, DSA, Data Act, eIDAS · T CRA, CER, NIS2.

**How the ids work**
- **R‹round›-‹segment›-‹number›** (for example R3-N-004 = round 3, segment N): a chair's ruling. Rulings are in the review files, not in the data.
- **Decisions** (REV-*, D*, PD-*, AUTH-*) are in `data/decisions.csv`.
  - **"proposed"**: added by this review because rows cite it. Confirming means setting status to `decided`. If you reject it, the rows listed with it have to be undone.
  - **"decided"**: an earlier decision of yours that the item asks you to revisit.
  - **"not added"**: the id is only a suggestion; nothing in the data cites it.
- **Nothing was changed for these items.** The rows keep the old wording or a dated [ПЕРЕВІРИТИ] until you answer.
- **"Also r4 §x.y"**: the same question is still open in [owner-questions-r4.md](owner-questions-r4.md). One answer covers both.

---

## 1. Who an act or row binds

**1.1 Order 843: what "без мережевих з'єднань" means. R1-A-021 (A).**
- **Question:** Should the rows read "no network connections" as "no external connections; internal network components allowed"? Column 3 of the profile itself names network components (п. 43 AU-12 a., п. 60 CM-8 a.5).
- **Options:**
  - (a) Accept it as a working assumption (new decision). Then the caveats on bp-6, bp-22–26 and bp-77 say: the measure applies to internal connections and acts as a ban on external ones, [ПЕРЕВІРИТИ: позиція Держспецзв'язку].
  - (b) Keep the current caveats.
- **Chair:** no recommendation; the wording for (a) is drafted.

**1.2 Order 843 replacing Order 419: re-check REV-R6-NA-1 (decided). R3-A-013 (A).**
- **Question:** REV-R6-NA-1 compared only column 5 of Order 419 with column 3 of Order 843. Column 3 of 419, action 15 (AC-20), bans external systems «крім систем дозволених організацією», which is stricter than 843 bp-30. Does the replacement still hold?
- **Options:**
  - (a) Keep REV-R6-NA-1, and note on bp-30 (A.5.10, A.5.14, PR.AA-05) that the 419 ban does not carry over.
  - (b) Make the 419 ban a condition of the replacement.
  - (c) Revise REV-R6-NA-1 after comparing all of column 3.
- **Chair:** new ground, so not settled; your call.

**1.3 Order 843: national ДСК rules and NATO RESTRICTED. R4-B-001, R5-B-005, R5-B-006, R5-B-008, R5-B-009 (B).**
- **Question:** The rows carry dated [ПЕРЕВІРИТИ] markers on two points: (1) how anti-virus updates and vulnerability databases reach a system with no network connections when removable media are banned (action 97); (2) whether ПКМУ 736 пп. 11, 38 and ПКМУ 373 п. 11 (no open channels, controlled-zone exception, written non-disclosure, unregistered media) apply to NATO RESTRICTED information.
- **Options:** send one query to SSSCIP, or keep the markers. Nothing to decide unless you know the answer.

**1.4 Military formations beyond ПКМУ 1799. R1-I-001 (I), R1-K-003 (K), R1-L-006 (L).**
- **Question:** AUTH-41, D1668-PD2 and REV-R6-AS-1 treat military formations as addressees of 1668 and 1799. Should the same presumption reach:
  - (a) ПКМУ 1281? Servicemen are subjects of state administration (п. 1), but the duties in пп. 3, 9, 10 are addressed to bodies, enterprises, institutions and organisations.
  - (b) Order 285? Its form and recommendations name military formations, but the act has no `defence` applicability row, so the row tags do not work.
  - (c) Order 534 пп. 4, 6 ("labour relations")? Does military service count when a formation assesses its own objects (ПКМУ 1799 п. 3)?
- **Options:** yes or no for each.
  - (a) yes: add `ua-cmu-1281-2025,defence` (basis «п. 1, 5, 8»); tag p3, p5, p6, p7, p9, p10 `defence;public-sector` and p8 `defence`.
  - (b) yes: add `ua-ssscip-285-2026,defence`, and `defence` on the form and recommendation rows.
  - (c) yes: add a note on p4 and p6, for example "military service is treated as labour relations".
- **Chair:** no recommendation. (b) was also floated in r4 §1.6.

**1.5 ND TZI 3.6-001-2000 z6: rows for tool developers. R1-C-038 (C).**
- **Question:** Розд. 6–7 address developers of ТЗІ tools. Should AUTH-55 (technical ND TZI are not owner duties) also cover these rows in a mixed act, where z5 binds the owner?
- **Options:**
  - (a) Yes: remove A.8.25, A.8.29 and PR.PS-06 from z6 and make it a reference row. Optionally, move the owner duty of п. 6.7 (a support contract for ТЗІ tools at assurance levels 3–7) to its own row with A.5.20 / GV.SC-05.
  - (b) No: explain the difference in a note.

---

## 2. Law 80/94, assessments and the binding force of methods

**2.1 D45-PD1 (decided): add the Law 80/94 ст. 8 ч. 7 exception. R3-D-001 (D); cross-segment list.**
- **Question:** D45-PD1 limits Order 45 to anti-virus tools with a positive expert conclusion. For state owners' systems with службова інформація or ДТ, every protection tool must have such a conclusion (ст. 8 ч. 7; ПКМУ 373 п. 24), so пп. 6 and 9 cover every anti-virus tool there. Should D45-PD1 and the Order 45 act condition say so?
- **Options:** (a) amend both, using the chair's sentence; (b) keep them.
- **Chair recommends (a).** The rows already say it.

**2.2 After martial law: who sets assessor requirements for target profiles? D438-PD3 (decided). R3-L-002 (L).**
- **Question:** D438-PD3 takes the assessor qualification for target profiles from Order 438, which is valid only during martial law. Order 534 has no end date, but it does not say it takes over. What applies afterwards?
- **Options:**
  - (a) Order 534 then covers target-profile assessments too.
  - (b) Nothing applies until a new act is issued.
  - (c) Keep the marker.
- After you decide: one sentence in n-p2 and in the exception of the R3-L-001 parameters.

**2.3 Natural persons as target-profile assessors. R4-L-003 (L).**
- **Question:** ПКМУ 712 п. 4 абз. четвертий lets natural persons assess compliance with a target profile, but Order 438 addresses only legal persons and ФОП. Can a natural person without ФОП status assess, and under what requirements?
- **Options:**
  - (a) Yes, and Order 438 does not apply to them.
  - (b) Only ФОП count.
  - (c) Keep the dated marker on p3-5.
- **Chair:** a gap in the acts; facts recorded, no conclusion.

**2.4 Licence and special permit for assessors. R5-L-004, R5-L-005 (L).**
- **Question 1:** For systems with службова інформація or other ІзОД without ДТ, which part of the licence or permit does Order 438 (Вимоги п. 3) require: «не становить державної таємниці» or «усіх видів»?
- **Question 2:** Does an assessor that is a ФОП need an SBU special permit? Закон 3855-XII ст. 20 ч. 1 names bodies, enterprises, institutions and organisations, not ФОП. Or is personal допуск enough (Order 534 п. 5)?
- **Options:** decide each one (new decision) and remove the dated markers on p3-5, p4, p5 and p6 (14 links), or keep the markers.

**2.5 ПКМУ 1799 п. 22: must officials be on the SSSCIP list? R1-J-019 (J). Suggested id D1799-PD5 (not added).**
- **Question:** Does the п. 3 condition (inclusion in the list of assessors) apply to the officials who assess under п. 22? п. 22, unlike п. 15, names only compliance with requirements, and puts the officials next to ДЦКЗ, which the list does not cover either.
- **Options:** (a) yes; (b) no. Then set the p22 parameter (A.5.35, A.5.36, GV.OV-03).

**2.6 Order 285 report recommendations: binding or not? R2-K-009 (K). Also r4 §5.2 (D285-PD1).**
- **Question:** ПКМУ 1799 п. 7 says the report is drafted «за формою та відповідно до методичних рекомендацій», which is stronger than «з урахуванням» in п. 8. The recommendations' own п. 3 says they are not binding. R2-E-001 already reads the same п. 7 as making the Order 810 recommendations binding (REV-X1-XAS-2), so 810 and 285 now have different status under the same norm.
- **Options:**
  - (a) Keep the 285 recommendations as recommendations (REV-D1). Remove «ПКМУ № 1799 п. 7» from the «Рекомендовано (…)» heading on 7 links (rp-5-6, rp-8-11, rp-10-12), and note the conflict.
  - (b) Make them binding: change the rp-* type and the headings.
- **Chair:** your call. Consistency with 810 points to one answer for both.

**2.7 Order 285: the 0.12 weight of «Виконання вимог законодавства». R5-K-001, R5-K-002 (K). Related to r4 D285-PD5.**
- **Question:** The legal-compliance part has weight 0.12.
  - Self-assessment: that part "may" be assessed (розд. II п. 3), and the text does not say how to compute the total if it is not.
  - External assessment: formula (3) defines R only for functions. How is that part's percentage turned into R?
- **Options:**
  - (a) Record a method as a decision, for example: re-weight the functions when the part is not assessed, and R = percentage / 100.
  - (b) Ask SSSCIP.
  - (c) Keep the markers.
- **Chair:** no rule invented.

**2.8 Order 17 criteria: duty, recommendation or definition? R1-F-001 (F). Also r4 §4.5 (REV-CI8).**
- **Question:** Order 17 puts no duty on the operator: the indicators are scored by the assessing bodies (Методика пп. 3, 11–12). It affects about 50 locks. Several indicators have no other legal basis (7.4, 7.5, 7.7, the physical values of criteria 6 and 8, all of md2 and md4).
- **Options:**
  - (a) **Chair recommends:** kr-5-10 and md3 become «рекомендація» (grounds regulator), with a note that these are criteria for the bodies and the operator's duties are in the 1882, 518 and 818 rows. md2 and md4 become «визначення» without locks. kr-1-4 becomes «рекомендація», or only a cross-reference to the Law 1882 rows.
  - (b) Keep «обов'язок» and record a REV-* assumption.

**2.9 Model public offer: does Order 141 bind through ПКМУ 497 п. 5? R2-G-003 (G).**
- **Question:** ПКМУ 497 п. 5 says the offer is drafted «відповідно до примірної публічної пропозиції». Do the terms fixed in the model (Order 141, пп. 17, 18, 26, 29) become mandatory content?
- **Options:**
  - (a) No: only the content of п. 6 and the deadlines of пп. 9–11 are binding, and the form is a guide. Change the 497 p3 row.
  - (b) Yes: remove «Рекомендовано» from those terms in 141:po.
- Record either answer as a decision.

---

## 3. Incident response (CERT-UA, CSIRTs, the Platform)

**3.1 Order 425 розд. II: are CERT-UA's functions duties? R1-H-015 (H). Related to r4 §4.7 (PD-425-1).**
- **Question:** The data now disagree. ПКМУ 1471 p6, p9, p10 and 425 r1-p5 give CERT-UA duties (D1471-PD1), while the 425 act condition and r1-p1 exclude розд. II as CERT-UA functions.
- **Options:**
  - (a) Add r2-p3, r2-p4 and r2-p5 (`ncs-bodies`, «Лише для CERT-UA»; A.5.24/RS.CO-03, A.5.7/RS.CO-03, A.8.8/ID.RA-08), and fix r1-p1 and the act condition.
  - (b) Record a decision that CERT-UA functions are not mapped, and align 1471 p6, p9, p10 and 425 r1-p5 with it.
- **Chair:** both are consistent; your call.

**3.2 ПКМУ 1533 пп. 16, 19, 22: duties of every sectoral or regional CSIRT. R2-H-005 (H).**
- **Question:** These points bind every CSIRT, not only one with delegated CERT-UA tasks: warnings and information close to real time (п. 16), п. 19 (A.5.25/RS.AN-08), and recommendations and technical support after processing reports (п. 22 абз. перший). There are no rows for them.
- **Options:**
  - (a) Add np-16, np-19 and np-22-1 with «Лише для CERT-UA або галузевої/регіональної команди реагування (чи приватної, що виконує її завдання)».
  - (b) Record that the Order 425 rows cover them.

**3.3 PD-410-4 (decided) and personal data on the Platform. R3-H-007, R5-H-011 (H).**
- **Question:** Under Закон 2657 ст. 21 ч. 1–2, information about a natural person is confidential, so it is ІзОД. Order 410 п. 16 allows personal data on the Platform, while п. 17 bans ІзОД. Where is the line?
- **Options:**
  - (a) Narrow it: п. 16 covers only users' own data (application, cabinet), and third parties' personal data in incident messages may not go through the Platform.
  - (b) Confirm PD-410-4 as it is.
- **Either way:** PD-410-4 says «за пп. 4–6 Критеріїв», which should be corrected at the same time.

**3.4 Optional links. R4-H-011, R5-H-006 (H).**
- ПКМУ 1471 p7: add A.5.7 with the A.5.5 parameter. Order 410 p9: add A.8.5 and PR.AA-03 with the current parameter.
- **Chair:** optional (both DOWNGRADE). Add or skip.

---

## 4. NBU

**4.1 NBU 143: unsupported software (пп. 31, 34–36). R1-N-026, R4-N-013 (N). Also r4 §2.6 (REV-NB-143-P35).**
- **Question 1:** When does the two-year term of п. 35 start?
- **Question 2:** п. 34 абз. перший speaks of any software whose support has ended, but п. 34 пп. 5 and п. 35 deal only with application software. May an operating system without support be used for a time despite п. 31, and do пп. 35–36 apply to operating systems?
- **Options for Q1:**
  - (a) The later of the end of support and 13.12.2026. This was the r4 chair's wording.
  - (b) The day the transition plan is approved (п. 36).
  - Rejected: the reviewer's "earliest date", because for long-unsupported software the term would end before the Regulation applies.
- Record both answers in `decisions.csv` and replace the markers on p35 and p31.

**4.2 NBU 66 п. 27(2): the inventory part for banks. REV-NB-66-IV-V (decided). R3-O-006 (O).**
- **Question:** Banks do not see розд. IV because НБУ 178 п. 18 sets the same measures. But НБУ 178 п. 18(2) has no inventory of each CII component, which п. 27(2) requires.
- **Options:**
  - (a) Add a row, or links A.5.9, ID.AM-01 and ID.AM-02, for `banks+nbu-oversight+kii`.
  - (b) Accept the gap and say so in the p27-2 caveat.
- **Chair:** small impact; banks keep asset inventories under other rows.

**4.3 NBU 172 розд. IV: small payment institutions. R1-N-010 (N).**
- **Question:** п. 32 covers small payment institutions, but `payment-providers` excludes them («крім малих», U-A-02). Is a separate code needed?
- **Options:** (a) add a code (child of `finance`) and put it on p34; (b) keep the [ПЕРЕВІРИТИ] on p34.

**4.4 Методика 402 and NBU-supervised CI operators. R1-K-006 (K). Same as r4 §2.3 (D402-PD3, still open).**
- **Question:** ПКМУ 518 п. 1 excludes the NBU, banks and NBU-supervised persons, and the Methodology implements 518 п. 6 абз. восьмий. Should the 402 ki/kii rows get `except=finance`?
- **Options:** answer r4 §2.3.

---

## 5. EU acts

**5.1 How an ICT supplier sees DORA contract terms. R1-Q-039 (Q), R1-R-033 (R).**
- **Question:** Two acts handle the supplier differently.
  - DORA Art. 30 (a30-2, a30-2f, a30-3) is shown to both the financial entity and `eu-fin-ict`, with «—». This is a deliberate choice, and two reviewers want to keep it.
  - RTS 2024/1774 has an `eu-fin-ict` applicability row, but its rows carry only `eu-established`, so a supplier sees the act with no rows.
- **Options (one model for both):**
  - (a) Shared rows. For the RTS, add `eu-fin-ict` to the rows that reach the supplier (at least a10, a11, a19, a20, a23, a25, a26), with «для постачальника — через договір з фінустановою».
  - (b) Narrow the rows to `eu-established+finance`, and add separate supplier rows «через договір» (A.5.31/GV.OC-03, A.5.26, A.5.30, A.8.34, GV.SC-08).
  - (c) RTS only: drop the `eu-fin-ict` applicability row.

**5.2 GDPR: controller duties shown to processors. R2-P-030 (P).**
- **Question:** 15 controller duties (a6, a7, a12, a13, a15, a16, a17, a20, a21, a24, a25, a26, a34, a35, a36) also lock for processors. The data model has no role code.
- **Options:**
  - (a) A caveat on the 15 rows: «обов'язок контролера; обробник допомагає за ст. 28 ч. 3 пп. e), f)».
  - (b) A new controller/processor dimension (an `applies_to` code or a field). This changes the data model.

**5.3 NIS2 Art. 21(2)(j): parts the ENISA links miss. AUTH-56 (decided). R2-T-019 (T).**
- **Question:** 2024/2690 п. 11.7 covers only MFA, so secured voice, video and text communications and emergency communication systems have no lock.
- **Options:**
  - (a) Extend AUTH-56: parts of a letter that 2024/2690 does not detail are mapped from the Directive text (as for Art. 21(4), R1-T-038). Then add A.5.14 / PR.DS-02 «де доречно» to a21-2j, and check the other letters.
  - (b) Keep AUTH-56 as it is.

**5.4 CRA: grounds=regulator on all 79 links. R1-T-023 (T).**
- **Question:** REG-EU-02 itself says that the JRC–ENISA report names no ISO or CSF measures; they were chosen by AI. Does `regulator` overstate the basis?
- **Options:** (a) keep it; (b) set grounds=text and cite REG-EU-02 only in the caveat.

**5.5 ePrivacy Art. 5(3) (cookies, terminal equipment). R1-P-030 (P).**
- **Question:** Art. 5(3) binds anyone who stores or reads information on terminal equipment, but the act's only applicability row is `eu-established` with `requires=telecom`. Should a5-3 reach every organisation established in the EU?
- **Options:** (a) widen applicability for this provision; (b) keep it.

---

## 6. Missing rows: what the dataset covers

Many rulings found real duties outside information security: filings and registration, product-law and conformity duties, supervision regimes, ownership limits, document flow. The chairs did not add them, because widening an act's scope is your call. One rule would settle 6.1–6.8:
- (a) record them as «—» rows (AUTH-06 for filings, AUTH-07 for conditions), so the reader sees the duty without a lock; or
- (b) state in the act's `mapping_scope_uk/en` that they are not mapped.

Precedents: the r4 chair recommended (b) for 6.1 (one sentence, no row), while R1-N-012 gave «—» to a similar client duty in NBU 172 п. 10.

**6.1 Закон 1882 ст. 8 ч. 4 (banned owners; alienation within a year). R2-F-015 (F). Also r4 §4.6.**

**6.2 NBU 172 п. 18 розд. II, п. 26 розд. III, п. 46 абз. другий–четвертий розд. V (copies to clients, receiving documents with КЕП, УЕП notice). R3-N-004 (N).** The act's `mapping_scope_uk` is empty, so the exclusion is written nowhere.

**6.3 CRA Art. 13(11)–(13), (15)–(16), (18)–(20), (22)–(23), Annex II; Art. 24(1) (open-source stewards' policy). R1-T-006, R3-T-009, R3-T-021 (T).** If (a): add A.5.37 for the secure-use instructions (Annex II п. 8), and widen the act condition to stewards.

**6.4 CER Art. 17(2), 21(2)–(3). R1-T-032 (T).** If (a): Art. 21(3) gets 10.2 / ID.IM-01 under AUTH-44, and «—» for the filings.

**6.5 NIS2 Art. 3(3)–(4), 26(3), 27(2)–(3), 28(1)–(5), 29(4). R1-T-043, R3-T-010, R3-T-011, R3-T-012 (T).** Art. 28 (TLD registries and registrars) would also widen the act condition.

**6.6 DORA critical-provider oversight: Art. 31(13), 35(5), 42(1) (60 days). R1-Q-043 (Q).** These would be `eu-fin-ict` rows, «—» in both frameworks.

**6.7 AI Act Art. 6(4) with 49(2), and Art. 60(4), (7), (8), 61. R3-S-019, R4-S-015 (S).**
- Art. 6(4): from 2.12.2027; 7.5 for documenting the assessment, «—» for registration.
- Art. 60–61 (real-world testing): A.5.24, A.5.26 and RS.CO-02 under Art. 60(7) with the Art. 73 deadlines; «—» for the plan, registration and consent.

**6.8 ePrivacy Art. 13 (unsolicited communications). R1-P-029 (P).** This is a separate question: should the ePrivacy set include non-security rules at all? If yes: A.5.34 / GV.OC-03.

Two rows that would add locks:

**6.9 Order 505 розд. VI. R1-D-005 (D).**
- **Options:**
  - (a) Add rows, at least for п. 7 підп. 13–24 (quantum risk, post-quantum migration: A.8.24, 6.1.2; ID.RA-05, PR.DS-01; recommendation; `cloud`).
  - (b) Say in `mapping_scope` that розд. VI restates the розд. IV catalogue for CI objects.

**6.10 ПКМУ 798 п. 3. R2-I-012 (I).**
- **Question:** Is п. 3 a duty to take the listed trust services only as qualified services, from a qualified provider, under contract? That would mean new A.5.20 / GV.SC-05 locks for the public sector. Or is it only a description, needing no row?
- **Chair:** all three reviewers found it ambiguous; your call.

---

## 7. Proposed decisions to confirm

**7.1 D1799-PD4 (proposed, 2026-12-09). R1-J-002, R1-J-003 (J).**
- **Statement:** ПКМУ 1799 п. 1 абз. перший lists alternatives: systems with ДІР, службова інформація or ДТ, and ОКІ and ОКІІ. The `state-ir;state-secrets` tags are an approximation, and systems with only other restricted information are outside.
- **Cited on 11 rows:** p4, p4-4, p6, p7, p7-2, p7-3, p10, p14, p15, p17, p18.
- **If you confirm, two fixes are still missing:**
  - The 1799 act condition does not yet have the sentence (R1-J-003), although D1799-PD4 says it does.
  - The rows carry `state-secrets`, but `applicability.csv` has no `ua-cmu-1799-2025,state-secrets` row (`except=finance`), so a reader with only state secrets still sees nothing (R1-J-002). This is the same as r4 §1.6 (REV-AS-SS / REV-X1-XAS-1), which also covers 1668 and 285.
- **If you reject it:** remove `state-secrets` from 9 rows and D1799-PD4 from 11.

**7.2 D-836-CH2 (proposed, 2026-12-10). R4-M-001 (M).**
- **Statement:** At risk levels II–IV the supplier's system processes ДІР, СІ or ДТ. So for a state-owned supplier system, Law 80/94 ст. 8 ч. 2 applies: only authorisation or a certificate, and for ДТ only authorisation (ч. 6). A KSZI attestat alone is enough only for KSZI created before Law 4336-IX (ст. 13 п. 1-1). [ПЕРЕВІРИТИ: SSSCIP].
- **Cited on:** vm-5, rr-4-5, pd-5, pd-2-4-5.
- **If you reject it:** remove the condition from those links.

**7.3 D-836-P20 (proposed, 2026-12-10). R5-M-001 (M).**
- **Statement:** A state customer, as owner of the information (ПКМУ 373 п. 20), sets the processing conditions for level II–IV suppliers: the base or sectoral profile is met, confirmed by authorisation or a certificate. A KSZI attestat alone does not meet this, except for pre-4336-IX KSZI. At level IV a certificate does not apply. [ПЕРЕВІРИТИ: SSSCIP].
- **Cited on:** rr-4-5, pd-5, pd-2-4-5.
- **Chairs:** both 7.2 and 7.3 are inferences from the text, and the chairs proposed them. Confirm or reject them together.

**7.4 Query to SSSCIP: authorising a private supplier's system. R2-M-003 (M).**
- **Question:** Authorisation is for state-owned systems only (ПКМУ 712 п. 1; Law 80/94 ст. 8 ч. 3). Can SSSCIP authorise a private supplier's ICS at level IV (ДТ)? The text does not say, and the rows carry [ПЕРЕВІРИТИ (2026-12-09)].
- **Action:** send this together with r4 §7 (which profile applies at level IV) and REV-R5-ST-1.

**7.5 Wording of decided decisions that is now out of date.** The coordinator can fix these with your OK.
- REV-R6-AS-1 still lists п. 6 as an owner duty, but p6 is now definitional: a right of the assessors (R1-J-001).
- REV-X1-XNB-2: add that ст. 56 of the Law on the NBU (ред. 04.10.2026) states the rule directly, which makes the decision text-based (R3-N-008).
- PD-410-4: see 3.3. D45-PD1: see 2.1. D1471-PD1: see 9.1.

---

## 8. Fixes outside this review's scope (the coordinator can do them if you agree)

These rows belong to acts that earlier reviews covered, so the chairs could not edit them.

**8.1 Order 409/419 twins of rows fixed in Order 843. R1-A-023 (A), R1-B-032 (B), R4-B-001 (B); cross-segment list.**
- 419 bp-9: A.8.5 → intersects_with, with the AC-8 a.1–a.4, b. parameter.
- PE-17 (409 bp-60 / 419 bp-64), PE-4 (409 bp-62 / 419 bp-66), SI-2 c. (409 bp-79 / 419 bp-84): apply the fixes of R1-B-003, R1-B-002 and R1-B-005.
- The anti-virus expert-conclusion condition is missing on 409 bp-80 / 419 bp-85.
- 843 bp-29 A.8.24 still says «Як у двійниках наказу № 419».
- The r4 §5.6 method (REV-X1-XPB-2) would cover all of this in one pass.

**8.2 Law 80/94 ст. 8 ч. 7 sweep. R2-A-006, R4-F-001; cross-segment list.**
- The notes of 419 (11 links) and 409 (10 links) still treat a conformity document as enough for crypto tools.
- Закон 2657 a19-1 (A.5.31, GV.OC-03) allows the certificate route without ч. 7.
- A quick sweep also finds parameters that mention a conformity document without ч. 7 in ПКМУ 373 (8 links), 764 (6), 154 (5), Закон 80/94 (4) and Закон 2155 (2). Check them one by one; some may be correct.

**8.3 The short form of the ПКМУ 1799 exemption. R5-E-001 (E); cross-segment list.**
- These rows give only "під наглядом НБУ" and omit payment-system operators, their participants and technological operators of payment services: ПКМУ 712 pa-4-5 (4 links) and pa-4 (3); also check Закон 80/94 a8-p3, ПКМУ 373 p27 and Наказ 627 r1.

**8.4 ПКМУ 1281: municipal enterprises excluded. R4-I-009 (I).**
- Add «(на комунальні підприємства, установи, організації не поширюється)» to ПКМУ 373 p32 (A.6.3, PR.AT-01) and Order 75 base:PR.AT-01 (A.6.3, PR.AT-01).

**8.5 Закон 2163 a4-p4: add CSF ID.RA-09**, to match НБУ 66 p7-1 (checking the list before purchase). R1-O-010 (O).

**8.6 ПКМУ 1533 np-15 (optional):** add «у разі тимчасового призупинення Платформи — інші механізми Національного плану (Порядок № 410 п. 6); Платформа доповнює інші канали (п. 15 Порядку)». R3-H-008 (H).

**8.7 Закон 2297 a24-p2 (A.5.2, GV.RR-02):** the same shortened list of exceptions (open register, members of associations, labour relations) that R3-O-001 fixed in the Ombudsman rows. R3-O-001 (O).

**8.8 DORA RTS a8/a16: «непромислові» vs «невиробничі». R5-R-017 (R); cross-segment list.**
- The chair ruled «непромислові» correct (INVALID), but a8 A.8.31 already says «невиробничі».
- **Options:** use one term throughout, or leave it.

**8.9 Citation style «ПКМУ № 1533 п. 17» / «ПКМУ № 373 п. 9». R1-A-022 (A).**
- **Question:** Should these become «п. 17 Національного плану (ПКМУ № 1533)» and «п. 9 Мінімальних вимог (ПКМУ № 373)»?
- **Options:** change them in one pass across all workbooks, or not at all.
- **Chair:** not in one segment only, because that would make the style inconsistent.

---

## 9. Act-level fields and missing texts

**9.1 Stale fields in `data/sources.csv`.** The coordinator can fix these with your OK.
- **AI Act `mapping_scope`:**
  - «2.08.2028 (дод. I)» → «дод. I розд. A» (R4-S-001).
  - It still lists Arts 13 and 4a as not mapped, though rows a13 and a4a exist.
  - Add Arts 25 and 86 to the mapped list, and Art. 6(4) depending on 6.7 (R3-S-019).
- **Data Act `mapping_scope`:**
  - It says Arts 29–31 are not mapped, but a23 now cites Art. 29 and 31(3).
  - Art. 6 and 4(10)–(11) now have rows a6 and a4-10 (R3-S-019).
- **CRA `mapping_scope`:** it says manufacturers' duties are not mapped, but Art. 13(2)–(9), (14), (21) and Art. 14 now have rows (R1-T-001, R3-T-001). The act condition depends on 6.3.
- **NIS2 `mapping_scope`:** add Art. 21(4) and 23(2) (R1-T-037), plus anything from 6.5.
- **DORA act condition:** Art. 31(12) binds the financial entity, not only the provider (R1-Q-042).
- **ND TZI 3.6-006-24 `mapping_scope`:** «20 класів, 294 групи, 1039 посилень» → the document has 322 base controls and 867 enhancements.
- **NBU 143 act condition:** remove [ПЕРЕВІРИТИ … REV-X1-XNB-2] and the «з 03.01.2027» branch. ст. 56 of the Law on the NBU settles it (R1-N-025, R3-N-008).
- **ПКМУ 1471 act condition and D1471-PD1:** «пп. 6, 8–10» → «пп. 6, 9, 10 — CERT-UA/CSIRT; п. 8 — усім сторонам обміну» (R4-H-004).
- **Order 410 act condition:** «пропоноване рішення REV-P2-DEF-1» → the decision is decided (R5-H-005).
- **Order 425 act condition:** add розд. IV п. 2 (private teams only with organisational and technical capability) next to п. 3 (R5-H-001).
- **ПКМУ 1799 act condition:** the D1799-PD4 sentence (R1-J-003; see 7.1).
- **Order 45 act condition:** the ст. 8 ч. 7 exception (R3-D-001; see 2.1).
- **ПКМУ 1298:**
  - Act condition: give the full exception, which covers systems with службова інформація and ДТ as well as closed systems (R2-I-001).
  - `mapping_scope` («п. 4–6 не зіставлено») and the applicability basis («п. 7, 8») are out of date after rows c3, c5 and f3 (R1-I-006, R2-I-002).
- **ПКМУ 798 act condition:** empty. Use the same sentence as for 1298 (R2-I-003).
- **Order 534 applicability:** `security-services` is wider than the addressees, who are only assessors of cybersecurity status (R2-L-002). The rows carry the condition; a narrower code would need a `sectors.csv` change.
- **`checked_edition`:** 843 (R1-B-031), 285 (R1-K-023), 836 (R3-M-012), 1799 (R5-J-006).

**9.2 Register rows.**
- **CER (`eu-dir-2022-2557`):** fill `except` in `data/applicability.csv` with `banks;cloud;telecom;trust`. The Art. 8 exclusion covers every mapped row (R1-T-025, R4-T-002).
- **Orders 409/419:** add the supplier tags (`ict-suppliers`, `vendors`, `cloud`) in `data/applicability.csv`, to put REV-X1-XSC-2 (decided) into effect (R1-M-008, R3-M-009).
- **Закон 2163-VIII:** add a row for ст. 9 ч. 3 п. 4 абз. перший. Private response teams may serve CI operators, CII owners, state bodies and ОМС only with organisational and technical capability and under the SSSCIP procedure (R5-H-001).
- **`docs/chains/pending-review.md`:** mark PD-425-3 as replaced by R2-H-008, and do not add it to `decisions.csv` (R5-H-004).
- **НБУ 69/2025 and НБУ 165/2024 (розд. VI):** list them as acts without a workbook (R1-F-007, R1-O-004).

**9.3 Texts to add to the corpus, if you can.**
- **EU:**
  - Delegated Regulation 2023/2444: the date of application of RED DR 2022/30 Art. 3 (R3-R-020).
  - Delegated Regulation 2024/1772: DORA incident classification, cited by RTS Art. 22(d) (R3-Q-025).
  - Delegated Regulation 2026/339: repeals the RED cybersecurity requirements from 11.12.2027.
  - Regulation 611/2013: ePrivacy breach notification (R1-P-024, R2-P-027).
  - RTS 2018/389: PSD2 SCA under Art. 98(1)(c) (R5-P-006).
  - Any corrigendum to 2024/1774 (R5-R-003).
- **SSSCIP:**
  - CSIRT organisational and technical capability requirements: Order 425 r4-p1 and r4-p2; Закон 2163 ст. 9 ч. 3 пп. 2, 4; ПКМУ 1533 п. 7 (R2-H-008, R5-H-001).
  - Criteria of a significant cyber incident: ПКМУ 1471 p6.
  - The information-exchange procedure: Закон 2163 ст. 9¹ ч. 2; ПКМУ 1471 p3 (R1-H-017).
  - The procedure for delegating CERT-UA tasks: Order 425 r4-p1 and r5-p1.

**9.4 Facts to confirm.**
- The approval orders and effective dates of ND TZI 2.3-025-24, 3.6-005-21, 3.6-006-24, 2.6-004-21 and 3.7-003-2023 (R1-C-035). The same question as U-D-02 for 3.6-004/007/008-21.
- The details of the order amending Order 285 (form and report recommendations «у редакції наказу … від ___ 2026») (R1-K-023).
- The publication date of ПКМУ 712 of 18.06.2025 (R5-I-002).
