# Risk and internal control: internal control systems, Methodology No. 402 and international counterparts

> A comparison of three approaches an organisation often runs side by side: the internal control system of a bank or a budget fund manager, cybersecurity risk assessment under the SSSCIP Methodology, and its own ISMS. What can run as one process, where the requirements differ, and what to do when several regimes apply. As of December 2026.

**Status.** This comparison was drafted by AI from the texts of the acts in the project library ("AI (not reviewed)"); no person has checked it yet. International documents are named by title and identifier only; the descriptions are our own short summaries. Check the primary sources before making decisions.

---

## Contents

1. [Why compare](#1-why-compare)
2. [What is compared](#2-what-is-compared)
3. [Who falls under which regime](#3-who-falls-under-which-regime)
4. [Correspondence table](#4-correspondence-table)
5. [What can run as one process](#5-what-can-run-as-one-process)
6. [Where the requirements differ](#6-where-the-requirements-differ)
7. [What to do when several regimes apply](#7-what-to-do-when-several-regimes-apply)
8. [What is already on the site](#8-what-is-already-on-the-site)
9. [Sources](#9-sources)

---

## 1. Why compare

Internal control, cybersecurity risk management and the ISMS often live in different units: internal control with risk management, compliance and audit; cyber risk with the cyber protection unit; the ISMS with the information security team. Each keeps its own risk register, its own scales and its own report to management. Management gets three pictures that are hard to combine, and the same assets and processes are assessed three times.

Yet all three approaches rest on the same international models: COSO for internal control, ISO 31000 for risk management, ISO/IEC 27005 and NIST SP 800-30 for information security risk assessment. So most steps can run as one process once the scales and roles are aligned.

## 2. What is compared

| Group | Document | What it sets |
|---|---|---|
| Bank internal control | [Law No. 2121-III](#/sources?act=ua-law-2121-iii), Art. 44 | Internal control with risk management and internal audit; three levels of control |
| | [NBU Regulation No. 88/2019](#/sources?act=ua-nbu-88-2019) | Five components of internal control, three lines of defence, control procedures |
| | [NBU Regulation No. 64/2018](#/sources?act=ua-nbu-64-2018), Ch. 45-1 of Sec. VI | ICT and information security risk as part of operational risk |
| | [NBU Regulation No. 95/2017](#/sources?act=ua-nbu-95-2017), items 8, 11, 12 | An ISMS under DSTU ISO/IEC 27001 covering all critical business processes |
| Public sector | [CMU Resolution No. 1062/2018](#/sources?act=ua-cmu-1062-2018) (under Art. 26(3) of the Budget Code) | Five elements of internal control, steps of risk management |
| Cyber risk | [CMU Resolution No. 518/2019](#/sources?act=ua-cmu-518-2019), item 6 | Duty to manage risk for CI operators |
| | [CMU Resolution No. 373/2006](#/sources?act=ua-cmu-373-2006), items 25, 26, 28 | The same for owners of systems with state information resources or restricted information |
| | [SSSCIP Order No. 402/2026](#/sources?act=ua-ssscip-402-2026) | Cybersecurity Risk Assessment Methodology |
| International | COSO Internal Control — Integrated Framework (2013) | Five components and 17 principles of internal control |
| | IIA Three Lines Model (2020) | Roles of the governing body, management (first and second lines) and internal audit |
| | ISO 31000:2018 | Principles, framework and process for managing any kind of risk |
| | ISO/IEC 27005:2022 | Guidance on information security risk for ISO/IEC 27001 clauses 6.1.2, 6.1.3, 8.2, 8.3 |
| | NIST SP 800-39 and SP 800-30 Rev. 1 | Risk management at three tiers (organisation, process, system) and how to conduct an assessment |
| | FAIR (Open Group O-RT, O-RA) | A quantitative model: loss event frequency × loss magnitude |

## 3. Who falls under which regime

This is the most important correction to the question itself. **Banks are outside the General Requirements No. 518**: they do not apply to the NBU, banks, other NBU-supervised entities, or payment system operators and participants (item 1, para 2). The NBU sets the cyber protection and information security procedures, requirements and measures for them (Art. 8(2)(6) of Law No. 2163-VIII). So Methodology No. 402 is not mandatory for a bank as a CI operator; it can concern a bank only as the owner of a system that processes state information resources or restricted information whose protection is required by law (the Minimum requirements No. 373 do not exclude banks). This is worth checking separately for each system.

The real overlap of regimes is in the **public sector**. A budget fund manager runs internal control under the Basic Principles No. 1062 and, as the owner of systems with state information resources or official information, also manages cybersecurity risk under the Minimum requirements No. 373 and Methodology No. 402, and implements the baseline measures (including GV.RM and ID.RA) under Order No. 75/2026. A state-owned enterprise that is a CI operator falls under No. 518 and No. 402 and usually has its own risk management system.

## 4. Correspondence table

| Dimension | Bank internal control (NBU No. 88, No. 64) | Public-sector internal control (CMU No. 1062) | Methodology No. 402 | International practice |
|---|---|---|---|---|
| **Subject** | All material risks of the bank; ICT and information security risk is part of operational risk (No. 64 item 290-1) | All risks of the body's activity, financial and non-financial processes (No. 1062 item 5) | Only cybersecurity risks of assets that process state information resources or restricted information or are CII (Sec. I items 1, 4) | COSO, ISO 31000: any risk; ISO/IEC 27005, SP 800-30: information security risk |
| **Roles and lines** | Three lines of defence (Law No. 2121-III Art. 44; No. 88 item 22; for ICT risk No. 64 item 290-2); chief risk officer and chief compliance officer | The head of the body is responsible; officials coordinate risk management (No. 1062 items 4, 8); internal audit separately | The cyber protection entity; an owner for each asset (Sec. II item 3); risk acceptance decided by management (Sec. V item 1) | IIA Three Lines (2020): governing body, management, internal audit; roles in ISO/IEC 27001 clause 5.3 |
| **Cycle** | Identify, measure, monitor, control, report, mitigate (Art. 44) | Identify, assess by likelihood and impact, respond, inform management, review (No. 1062 item 8) | Assets → threats and vulnerabilities → qualitative assessment → risk list and treatment plan → report; quantitative for critical and high (Sec. II–VI) | ISO 31000: context and criteria → identification → analysis → evaluation → treatment; monitoring, communication, recording |
| **Criteria, scales, appetite** | The bank sets its own methods and risk appetite statement (No. 64 item 63) | No scales set; the head decides how (No. 1062 item 9) | Fixed: 5×5 matrix, five levels, critical and high are unacceptable (Sec. IV item 3, Annexes 1–3); descriptive fields may be adapted (Sec. IV item 2) | The organisation chooses risk and acceptance criteria (ISO 31000, ISO/IEC 27001 clause 6.1.2 a) |
| **Treatment options** | Mitigation, control (Art. 44) | Reduce, accept, share, avoid (No. 1062 item 8) | Reduce, accept, avoid, transfer, plus monitoring (Sec. V item 1) | The same four options in ISO 31000 and ISO/IEC 27005 |
| **Documents and frequency** | Internal bank documents (No. 88 Annex); ICT risk policy reviewed yearly (No. 64 item 290-3); event database (item 290-9) | Procedures for managerial accountability and documenting risk (No. 1062 item 8) | Risk list (Annex 4), report and treatment plan (Sec. V items 2–5); at least yearly and after significant changes (Sec. I item 6) | ISO/IEC 27001 clauses 8.2, 8.3: planned intervals and after significant changes; documented results |
| **Quantitative assessment** | The bank's operational risk methods | Not provided for | Annual expected loss = single expected loss × expected frequency for critical and high risks; Bayesian method (Sec. VI–VII) | The classic ALE = SLE × ARO; FAIR; SP 800-30 allows quantitative scales |
| **ISO 27001 and CSF 2.0** | No. 95: an ISMS under DSTU ISO/IEC 27001, Annex A controls chosen on a risk basis (items 8, 11) | No direct references; control measures include protecting information systems (item 8) | Results feed the current and target state and the cyber protection plan (Sec. I item 1); baseline measures GV.RM, ID.RA (Order No. 75) | ISO/IEC 27001 clauses 6.1.2, 6.1.3, 8.2, 8.3; CSF 2.0 GV.RM, ID.RA |

## 5. What can run as one process

- **One list of assets and processes.** Methodology No. 402 starts with an asset list and criticality levels (Sec. II); the ISMS and operational risk rely on the same list. Keep it once, with one owner per asset.
- **One risk register.** Cyber risks are a subset of operational risks (No. 64 item 290-1) and of the body's risks (No. 1062 item 8). The risk list in the form of Annex 4 of the Methodology can be a section of the common register, not a separate file.
- **One set of roles.** First line: asset and process owners; second line: risk management together with the head of cyber protection; third line: internal audit, which assesses both internal control and cyber risk management.
- **One treatment.** The four treatment options match across all documents; the treatment plan under Methodology No. 402 and the ISMS risk treatment plan (ISO/IEC 27001 clause 6.1.3) can be one document.
- **One reporting cycle.** The yearly assessment under the Methodology (Sec. I item 6), the yearly review of the ICT risk policy (No. 64 item 290-3) and the ISMS management review (ISO/IEC 27001 clause 9.3) can share one calendar.

## 6. Where the requirements differ

- **Scales.** Methodology No. 402 fixes a 5×5 matrix and an unacceptability threshold; a bank or a budget fund manager sets its own scales. To combine risks in one register you need a conversion table from your own levels to the Methodology's five, or an own methodology approved under Sec. I item 1 para 2.
- **Risk appetite.** In a bank the risk appetite statement fixes it; in the Methodology the threshold is already set (critical and high are unacceptable), and such a risk can be accepted only by a reasoned decision of management (Sec. V item 1). In international practice the governing body sets the appetite.
- **Impact.** The Methodology assesses impact from the state's point of view: on state information resources, restricted information and security consequences (Annex 1); internal control does so from the point of view of the body's objectives. One risk can have different levels on the two scales; keep both in the register.
- **Subject.** Internal control covers all risks, the Methodology only cyber risk. Do not try to assess financial or credit risk with the Methodology.
- **Terminology of lines.** Ukrainian acts use "three lines of defence" (the IIA model of 2013); the updated IIA model of 2020 speaks of "three lines" and gives more weight to the governing body.

## 7. What to do when several regimes apply

1. Work out which regimes actually apply to you (section 3): for a bank, the NBU acts; for a public body, No. 1062, No. 373 and No. 402; for a CI operator, No. 518 and No. 402.
2. Choose one risk assessment methodology for all management systems. If Methodology No. 402 applies to you, use its scales as the basis of the cyber part, or approve your own methodology built on national or international standards (Sec. I item 1 para 2).
3. Keep one risk register with a "regime" field (internal control, cyber, ISMS), so that each report is a filter, not a separate piece of work.
4. Assign roles to the three lines once and write down who among them is responsible for cyber risk.
5. Put the deadlines, yearly assessment, policy review, management review, audit report, in one annual calendar.
6. Map controls to ISO/IEC 27001 and CSF 2.0 so that one control covers the requirements of several acts; that is what [your Statement of Applicability](#/craft?step=who) does.

## 8. What is already on the site

- Two chains in the register: ["Cybersecurity risk assessment"](#/sources?scope=core#chain-risk-assessment) and ["Internal control"](#/sources?scope=core#chain-internal-control).
- Mapped to ISO/IEC 27001 and CSF 2.0: Methodology No. 402 (Sections I–VII, 68 rows), NBU Regulations No. 88 and No. 64, Regulation No. 95, Basic Principles No. 1062, Law No. 2121-III, General Requirements No. 518 and Minimum requirements No. 373. All mappings were drafted by AI and have not yet been reviewed by a person.
- How to assess risk beyond the legal minimum: the [Risk](#/guide?c=risk) chapter of the guide; how to integrate management systems: [GRC engineering](#/guide?c=grc).

## 9. Sources

Ukrainian acts: from the texts in the project library (zakon.rada.gov.ua); the links to the act pages are above.

- Committee of Sponsoring Organizations of the Treadway Commission (COSO). Internal Control — Integrated Framework, 2013. https://www.coso.org/
- The Institute of Internal Auditors. The IIA's Three Lines Model, 2020. https://www.theiia.org/
- ISO 31000:2018 Risk management — Guidelines. https://www.iso.org/standard/65694.html
- ISO/IEC 27005:2022 Information security, cybersecurity and privacy protection — Guidance on managing information security risks. https://www.iso.org/standard/80585.html
- NIST SP 800-39 Managing Information Security Risk. https://csrc.nist.gov/pubs/sp/800/39/final
- NIST SP 800-30 Rev. 1 Guide for Conducting Risk Assessments. https://csrc.nist.gov/pubs/sp/800/30/r1/final
- The Open Group. Risk Taxonomy (O-RT) and Risk Analysis (O-RA), the FAIR standards. https://www.fairinstitute.org/
