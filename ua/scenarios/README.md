# Threats: scenarios, risks and attacks (work in progress)

What the page `/scenarios` («Загрози») is built from, and the rules for changing it. Everything here is an AI draft that no
person has proofread, so the page carries the mark «у роботі» and stays out of the sitemap.

## The idea

1. Every public report on attacks in Ukraine says who attacked, whom, when and with which MITRE ATT&CK techniques.
2. An organisation is threatened by the groups that attack anyone and by those that go after organisations like it.
3. Their techniques together are a heat map; techniques that one measure breaks are one **scenario**.
4. A scenario leads to a **risk**, a ready row for a risk register, and is broken by ISO/IEC 27001 controls. The page compares
   these controls with what the law already requires of the reader.

Kreslenyk does not rate risks. Likelihood, impact, treatment and the owner are left blank for whoever keeps the register.

## Where things are

| What | Where |
|---|---|
| Scenarios, risks, examples of attacks, kinds of organisation (by hand) | `ua/data/threats.yaml` |
| Groups, activity, techniques, tools (generated, do not edit) | `ua/data/threat-groups.json` |
| Refresh of the generated file | `python3 ua/tools/threats/update.py` |
| Checks and the file for the site | `engine/scripts/threats.py` (`validate.py` and `build.py` call it) |
| The page | `engine/assets/js/site/threats.js` |
| The switch | `"scenarios"` in `ua/data/meta.json`: `on`, `preview` (marked as work in progress), `off` |

The facts about groups come from [Beket](https://github.com/Ivan-Gokin/beket) (MIT License), which collects public reports; what
the tools can do comes from MITRE ATT&CK. The site is built from the copy in this repository, so new facts reach it only
through a pull request.

## How common a scenario is

- The groups counted are those that attack anyone and those whose known victims are like the reader. A group whose victims no
  report names counts as attacking anyone.
- A group active within the last year has weight 1, then ½, ¼ and 1⁄10 with every further year. The month of last activity is the
  later of two: the latest report, or the state's half-year review of the groups' activity.
- **Often**: at least 40% of the weight of the groups whose ways are known. **Sometimes**: at least 20%. **Rarely**: less.
  **Possible**: no report shows it, but a tool of theirs, or one open to everyone (ARTEX, Flipper Zero), can do it.

These are shares of the groups described in public reports, not probabilities.

## Rules

- Texts of scenarios and risks say what happens and never name a group, malware or a victim; the check refuses names. Attacks
  do name the group, because their source does.
- One technique belongs to one scenario. A sub-technique not listed goes with its parent.
- A scenario names the measure that breaks it and the sign that reveals it, not a list of all good practice.
- Every risk rests on at least one real attack with a link to a public report. No victims' names, no text copied from reports.
- Both languages, always. No advice on what to do first: the reader decides.
- ISO/IEC 27001 controls by id only.

A new report: the [issue form](https://github.com/isms-kreslenyk/isms-kreslenyk.github.io/issues/new?template=scenario-source.yml).
Facts about a group go to Beket first.
