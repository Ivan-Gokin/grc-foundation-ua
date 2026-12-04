# Stress test of pack spec v0.1: four US sources on paper

This test checks whether the pack schema can hold US law without changes. It is the last step of the multi-jurisdiction plan. The project does not process US law: this folder is a test written by hand, not data. It is not built, not published and not shown on the site.

## What is in it

| Source | Why it is here |
|---|---|
| 15 U.S.C. 6801–6809 (GLBA Title V, Subtitle A) | A federal statute. Section 6807 keeps state laws that give greater protection, so federal law sets a floor for state law |
| 16 CFR Part 314, the FTC Safeguards Rule | A federal rule based on the statute. It has a size threshold: § 314.6 lifts some duties when a financial institution keeps information on fewer than 5,000 consumers. It has an event threshold: notify the FTC of an event involving at least 500 consumers within 30 days (§ 314.4(j), in force since 2024-05-13). The FTC said it modelled its 2021–2023 amendments on 23 NYCRR 500 |
| 23 NYCRR Part 500, NYDFS | A state rule in a nested jurisdiction (US-NY under US). It has a limited exemption (§ 500.19(a)) if any one of three thresholds is met: fewer than 20 employees and independent contractors, less than $7.5M gross annual revenue in each of the last 3 fiscal years, or less than $15M year-end total assets. Its Second Amendment (2023-11-01) phases duties in over two years |
| FTC Decision and Order, *In the Matter of Chegg, Inc.* (2023) | An enforcement action. It binds one company and does not change the text of any law. It interprets "reasonable security" under Section 5 of the FTC Act, for example by requiring multi-factor authentication |
| SOC 2 (AICPA Trust Services Criteria) | An attestation framework whose text is protected: identifiers only |

The tables use the columns of the packs the build writes (`_site/packs/`). Seven provisions are mapped to NIST CSF 2.0 as an illustration (`review_status = ai_draft`).

## Result

`python3 scripts/check_pack_example.py docs/spec/examples/us` reports **88 of 94 checks fit v0.1** and 6 gaps.

**What fits without change:**

- the jurisdictions US and US-NY, nested by `parent`;
- the forms of US acts, each with its kind and issuer;
- an enforcement action as a source of kind `enforcement_action`;
- provisions, IR 8477 requirement links with the parameter set by law, and English translations with their `origin`;
- SOC 2 as a framework of kind `attestation_criteria` with licence `identifiers_only`, kept by its contributor.

**The gaps**, which v0.2 has to add:

1. **Relations between acts:**
   - `modelled_on`: the Safeguards Rule amendments were modelled on 23 NYCRR 500;
   - `sets_floor_for`: GLBA § 6807 lets state law give greater protection;
   - `interprets`: the Chegg order interprets FTC Act Section 5.

   The checker found all three.
2. **Size thresholds as data, not as a legal category.** In v0.1 they can only be written as a category the reader ticks ("fewer than 5,000 consumers", "qualifies for § 500.19(a)") in a group that v0.1 does not have (`size`), with the numbers in the label text. v0.2 needs organisation features with numbers (employees, revenue, total assets, number of consumers) and rules over them, including "any one of" (500.19(a)) and a period ("in each of the last 3 fiscal years"). This is step 3 of the plan.
3. **How far a decision binds.** The Chegg order binds only the respondent. v0.1 can say this only through a made-up category `chegg-inc` (group `party`). v0.2 needs a binding scope for court decisions and enforcement actions: the parties, a court district, a state, or persuasive only. For every other organisation, such an order shows what the regulator treats as reasonable security.

**Gaps the checker cannot see**, found by building the example:

4. **Period of validity.** The Second Amendment to Part 500 phases duties in over two years, from 2023-11-01 to 2025-11-01, which v0.1 can only write as text. v0.2 needs a start and end date on an applicability rule (the same need as the CMMC phases).
5. **Event thresholds** ("at least 500 consumers") are a condition of the duty, not of the organisation. They fit the text of the parameter set by law, and they should stay there.
6. **Applicability by where customers live** (a state's privacy law follows its residents) is not exercised here. It needs a "location of data subjects" feature, which is also part of step 3.

The structured edition of an act (the date of a change and the act that made it) is already known as a gap: here it is the text in `checked_edition`.

## Conclusion

The core holds without change: jurisdictions, kinds and forms of sources, provisions, requirement links, translations and framework packages. What v0.2 has to add is what the audit predicted:

- applicability as rules over organisation features, with numbers and periods;
- interpretation as a layer above the text (`interprets`, binding scope);
- relations between jurisdictions and between similar acts (`sets_floor_for`, `preempts`, `modelled_on`).

All three are additions; nothing in v0.1 has to be renamed or removed.

Sources: Cornell LII ([15 U.S.C. 6807](https://www.law.cornell.edu/uscode/text/15/6807), [16 CFR 314.4](https://www.law.cornell.edu/cfr/text/16/314.4), [16 CFR 314.6](https://www.law.cornell.edu/cfr/text/16/314.6), [23 NYCRR 500.17](https://www.law.cornell.edu/regulations/new-york/23-NYCRR-500.17)); [Federal Register 88 FR 77499](https://www.federalregister.gov/documents/2023/11/13/2023-24412/standards-for-safeguarding-customer-information); [NYDFS, exemptions](https://www.dfs.ny.gov/cybersecurity/exemptions); [FTC, Chegg Decision and Order](https://www.ftc.gov/system/files/ftc_gov/pdf/2023151-Chegg-Decision-and-Order.pdf). All checked on 2026-12-03.
