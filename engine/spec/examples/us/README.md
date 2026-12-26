# Stress test of the pack spec: four US sources on paper

This test checks whether the pack schema can hold US law. It was written against v0.1, and its gaps became v0.2; it is now kept in v0.2 form. It is the last step of the multi-jurisdiction plan. The project does not process US law: this folder is a test written by hand, not data. It is not built, not published and not shown on the site.

## What is in it

| Source | Why it is here |
|---|---|
| 15 U.S.C. 6801–6809 (GLBA Title V, Subtitle A) | A federal statute. Section 6807 keeps state laws that give greater protection, so federal law sets a floor for state law |
| 16 CFR Part 314, the FTC Safeguards Rule | A federal rule based on the statute. It has a size threshold: § 314.6 lifts some duties when a financial institution keeps information on fewer than 5,000 consumers. It has an event threshold: notify the FTC of an event involving at least 500 consumers within 30 days (§ 314.4(j), in force since 2024-05-13). The FTC said it modelled its 2021–2023 amendments on 23 NYCRR 500 |
| 23 NYCRR Part 500, NYDFS | A state rule in a nested jurisdiction (US-NY under US). It has a limited exemption (§ 500.19(a)) if any one of three thresholds is met: fewer than 20 employees and independent contractors, less than $7.5M gross annual revenue in each of the last 3 fiscal years, or less than $15M year-end total assets. The exemption lifts some sections, such as § 500.16. It does not lift § 500.12 (multi-factor authentication) but narrows it to remote access and privileged accounts. Its Second Amendment (2023-11-01) phases duties in over two years; the extended § 500.12 applies from 2025-11-01 |
| FTC Decision and Order, *In the Matter of Chegg, Inc.* (2023) | An enforcement action. It binds one company and does not change the text of any law. It interprets "reasonable security" under Section 5 of the FTC Act, for example by requiring multi-factor authentication |
| SOC 2 (AICPA Trust Services Criteria) | An attestation framework whose text is protected: identifiers only |

The tables use the columns of the packs the build writes (`_site/packs/`). Seven provisions are mapped to NIST CSF 2.0 as an illustration (`review_status = ai_draft`).

## Result

`python3 engine/scripts/check_pack_example.py engine/spec/examples/us` reports **102 of 102 checks fit v0.2**.

**Against v0.1** the same sources fit 88 of 94 checks. The six gaps, and how v0.2 closes them:

1. **Relations between acts.** v0.2 adds `modelled_on` (the Safeguards Rule amendments were modelled on 23 NYCRR 500), `sets_floor_for` (GLBA § 6807 lets state law give greater protection), `interprets` (the Chegg order reads FTC Act Section 5) and `preempts`.
2. **Size thresholds as data.** v0.1 could only invent categories for them («fewer than 5,000 consumers», «qualifies for § 500.19(a)») in a group it did not have. v0.2 has organisation features with numbers (`employees`, `revenue_min_3y`, `total_assets`, `consumers`) and expressions over them in `applies_to`: § 314.4(i) applies with `consumers>=5000`; § 500.16 applies with `employees>=20+revenue_min_3y>=7500000+total_assets>=15000000`, which is «none of the three exemption thresholds is met».
3. **How far a decision binds.** v0.1 needed a made-up category `chegg-inc`. In v0.2 the order has `binding_scope = parties` and `bound_to = Chegg, Inc.`; its applicability row names everyone subject to Section 5, for whom the order shows what the FTC treats as reasonable security.

The gaps the checker could not see then:

4. **Period of validity.** v0.2 has `valid_from` / `valid_to` on provisions and applicability rows: § 500.12 as extended applies from 2025-11-01, the FTC notification duty of § 314.4(j) from 2024-05-13.
5. **Event thresholds** («at least 500 consumers») stay in the parameter set by law, as planned: they describe the event, not the organisation.
6. **Applicability by where customers live** has the features `customers_in` and `data_subjects_in`. The example does not use them; the Ukrainian register's `eu-customers` is expressed as `customers_in=EU`.

Rewriting the example also corrected it: v0.1's version exempted § 500.12 under § 500.19(a), but the exemption does not list § 500.12. The exemption is now shown on § 500.16, which it does list; § 500.12(a) itself sets a narrower duty for an exempt entity.

The structured edition of an act (the date of a change and the act that made it) is still a known limit: here it is the text in `checked_edition`.

## Conclusion

The core held without change from v0.1: jurisdictions, kinds and forms of sources, provisions, requirement links, translations and framework packages. Version 0.2 added what the audit predicted, and only by adding:

- applicability as rules over organisation features, with numbers and periods;
- interpretation as a layer above the text (`interprets`, binding scope);
- relations between jurisdictions and between similar acts (`sets_floor_for`, `preempts`, `modelled_on`).

Sources: Cornell LII ([15 U.S.C. 6807](https://www.law.cornell.edu/uscode/text/15/6807), [16 CFR 314.4](https://www.law.cornell.edu/cfr/text/16/314.4), [16 CFR 314.6](https://www.law.cornell.edu/cfr/text/16/314.6), [23 NYCRR 500.17](https://www.law.cornell.edu/regulations/new-york/23-NYCRR-500.17)); [Federal Register 88 FR 77499](https://www.federalregister.gov/documents/2023/11/13/2023-24412/standards-for-safeguarding-customer-information); [NYDFS, exemptions](https://www.dfs.ny.gov/cybersecurity/exemptions); [FTC, Chegg Decision and Order](https://www.ftc.gov/system/files/ftc_gov/pdf/2023151-Chegg-Decision-and-Order.pdf). All checked on 2026-12-03; § 500.19(a) checked again on 2026-12-09 ([23 NYCRR 500.19](https://www.law.cornell.edu/regulations/new-york/23-NYCRR-500.19)), § 500.12(a) on 2026-12-23 ([23 NYCRR 500.12](https://www.law.cornell.edu/regulations/new-york/23-NYCRR-500.12)).
