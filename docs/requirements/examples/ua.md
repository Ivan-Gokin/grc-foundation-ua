# Use cases with Ukrainian acts

What the use cases in [`../use-cases.md`](../use-cases.md) look like with the data of Ukraine. When the engine and the
Ukrainian data move to separate repositories, this file goes with the data. Mappings are AI-drafted («ШІ (не
вичитано)»). Figures are as of 2026-12-23.

| Use case | Example |
| --- | --- |
| UC-B1 | A bank that also holds state secrets ticks both and sees the requirements of the National Bank and those for state secrets, whoever owns it (AUTH-67). |
| UC-B1 | A railway company owned by the state is treated as a corporation. It sees the duties of a critical infrastructure operator, and two acts marked as possibly applicable (AUTH-68). |
| UC-B3, UC-S4 | Deadlines for reporting an incident differ between acts: [`../../parameters-conflicts.md`](../../parameters-conflicts.md). |
| UC-B5 | There are checklists for three documents: the incident response plan, the cyber protection plan and the business continuity plan. |
| UC-B6 | 13 scenarios drawn from public reports, mostly CERT-UA advisories. |
| UC-S1 | A new standard overlaps with acts already mapped. СТД-04-002-2026-В took effect on 30.11.2026 and its Annex A follows NIST CSF 2.0. It is voluntary: the binding measures are in SSSCIP Order No. 75/2026. Its text is not copied into this file. |
| UC-S2 | 166 provisions have no counterpart in any of the frameworks they were compared with. |
| UC-S3 | 19 chains lead from a higher act or a standard to the act that carries it out. |
| UC-S6 | An EU company supplying a Ukrainian authority reads the supplier requirements in English, by the risk level of SSSCIP Order No. 836. |
| UC-L1 | For an ordinary private company the law locks 37 items of ISO/IEC 27001. The 13 scenarios call for 18 Annex A controls, and 7 of those are among the 37. The largest gaps are monitoring (A.8.16) and protection against malware (A.8.7). The scenarios are AI drafts, and some concern authorities or industrial systems, so this shows the method and is not a finding. |
| UC-L2 | The baseline measures of Order No. 75/2026 could be the first set to test. |
| UC-I2 | The next country is not decided: Germany (#165) or the Netherlands (#190). |
