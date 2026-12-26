# Regression suite

Recorded on the current site (v1) before the rewrite, so the v2 engine and site can show they give the same results
(`docs/BLUEPRINT_V2.md` §6.2 Gate 2, §8, §9 item 2). Mappings in these results are AI-drafted («ШІ (не вичитано)»)
unless a person has reviewed them: the suite proves that the result has not changed, not that it is correct.

| File | What it holds | Checked by |
| --- | --- | --- |
| `golden/golden_personas.yaml` | 15 reader profiles (sectors), 11 with the questionnaire answers that give them | all three below |
| `golden/soa.json` | per persona: the acts shown, and the controls required (and with recommended acts) for ISO/IEC 27001:2022 and NIST CSF 2.0 | `engine/scripts/test_soa.js` |
| `parity/parity_cases.yaml` | 239 engine cases: sector expansion, the register under each switch, the acts that drive controls, the provisions shown, the controls with reviewed mappings only | `engine/scripts/test_parity.js` |
| (the built `_site/`) | 5 smoke tests in Chromium: questionnaire → profile; SoA → CSV and XLSX; register; mapping review → file `engine/scripts/reviews.py check` accepts; every view in both languages with no script error and no request off the site | `engine/scripts/test_e2e.js` |
| `ua/tests/reviews/sample.csv` | a sample review file | `engine/scripts/test_reviews.py` |

In v2 terms: the golden SoA and parity cases are Track B (live data); the e2e smoke tests are the five Playwright
tests of Track A. The data-format and build checks (`engine/scripts/validate.py`, `engine/scripts/static_pages.py --check`,
`engine/scripts/corpus.py check`, `data/SHA256SUMS`) complete the suite. `engine/scripts/check.sh` runs all of them, here and in CI.

```bash
python3 engine/scripts/build.py && node engine/scripts/test_soa.js && node engine/scripts/test_parity.js && node engine/scripts/test_e2e.js
```

A change meant to change a result reruns `--update` (`test_soa.js`, `test_parity.js`) and the pull request shows the
diff. A new persona goes into `golden_personas.yaml` and both files are updated. Values in `[ ]` and `{ }` are JSON, the
YAML subset `engine/scripts/mini_yaml.js` reads without a dependency.
