# Risk scenarios (work in progress)

> **Work in progress.** The library, its format and the feeds may still change. Every scenario so far is an AI
> draft from public reports of CERT-UA advisories that no person has reviewed yet, and so are its crosswalks to
> ISO/IEC 27001, NIST SP 800-53 and CIS Controls.

A risk scenario carries what threat intelligence knows about an event into a form a risk owner can decide on. It
follows the paper *From Shared Threat Knowledge to Risk Decisions: Risk Scenarios as an Exchange Layer*.

A scenario says **who exploits which weakness, in which kind of system, to gain what**, and which **control
objectives** would have prevented or detected it:

> [Who] exploits [weakness] in [system class] to gain [what], affecting [confidentiality, integrity, availability].

The scenario leaves to the reader: the evidence that it applies to them, likelihood, impact and priority.

## What a scenario is, and when it is complete

A scenario is a set of events from threat intelligence, **deduplicated and stripped of organisation-specific
details**, so that it tells which ISMS (ISO/IEC 27001) and NIST SP 800-53 requirements an organisation needs to
implement to be secure against it. Two reports of the same events are one scenario with two sources; a report
that adds nothing new to the controls adds a source, not a scenario.

A scenario is **complete** when we know:

| What | Fields | Checked by `engine/scripts/quality.py` as |
|---|---|---|
| the actor, or that it is not attributed | `actor`; a named group with its attribution in `profiles` | `actor`, `actor_profile` (an attributed category must be in a profile; `unattributed` needs none) |
| the victimology | `seen_against`, `seen_*` | `victimology` |
| the attack vector, in enough detail to derive controls | `threat_action`, `exploits_*`, `in_*`, `vulnerabilities`, `event_*` | `vector` |
| the goal | `gain`, `affects` | `goal` |
| the controls derived from them | `objectives`, each with ISO/IEC 27001 and NIST SP 800-53 | `controls` |
| where it comes from | `sources` with a reference and a link | `source` |

**Sources.** Every source counts (national CERTs and agencies, vendors' reports, court and regulator
documents). The baseline for the library is **CERT-UA's reports of 2026**: the target is that each of them is
either turned into scenarios or recorded as adding nothing new. `python3 engine/scripts/quality.py` reports how many
scenarios are complete, how many come from CERT-UA and how many from 2026; the site shows the same under
About → Data status.

## Where things are

| What | Where |
|---|---|
| The library (source) | `ua/data/risk-scenarios.yaml` |
| Checks and exports | `engine/scripts/scenarios.py` (validate.py and build.py call it) |
| Site | `#/risks` (Cyber risks): your threat landscape, your cyber risk register, the library, scenario pages, propose; `#/subscribe` |
| Atom feeds | `feeds/scenarios/<uk\|en>/all.xml` and one per questionnaire sector; the laws feeds are `feeds/laws/<uk\|en>/…` (`engine/scripts/updates.py`) |
| CISO Assistant library | `data/ciso-assistant/risk-scenarios.yaml`, also in `ciso-assistant-libraries.zip` and in the register's zip |
| Proposals | `ua/scenarios/proposals/*.json`, one per pull request |
| Reviews | `ua/reviews/*.csv`, the same log as mapping reviews, attributed to the pull request author |

## A scenario

| Field | Meaning |
|---|---|
| `id` | `S1`, `S2`, ... never reused |
| `version`, `added`, `changed`, `history` | a new version (and a history line) whenever the meaning changes |
| `title_*` | short name; no group, malware or victim names |
| `actor` | an actor category from `lists.actors` |
| `exploits_*` | the weakness: a condition in the defender's system that can be fixed, not the attacker's action |
| `in_*` | where, **with its preposition** ("in e-mail", "on end-user devices"; «в електронній пошті», «на кінцевих пристроях») |
| `gain`, `gain_*` | what the attacker gains: a category from `lists.gains` and the words |
| `affects` | confidentiality, integrity, availability |
| `threat_action`, `system_classes`, `sectors` | closed lists; sectors are NACE section letters, optional |
| `seen_against`, `seen_*` | questionnaire sector ids (`ua/data/sectors.csv`) the advisory names, `[any]` when it names none or the lure targets a role every organisation has (an accountant), `[]` when it names a sector the questionnaire lacks; and the words shown ("state bodies") |
| `event_*` | how it unfolded, anonymised |
| `vulnerabilities` | the conditions that made it possible |
| `objectives` | up to 8, each one passes the test "would it have prevented or detected this event?"; with the gap it closes, ISO/IEC 27001 Annex A (required), NIST SP 800-53, CIS Controls v8.1, CISO Assistant category and CSF function |
| `explain` | the folded "Explanation" on the scenario page, both languages: `steps_*` (3 to 5 plain steps of how the attack unfolds), `why_*` (how the objectives work together; each objective's `gap_*` says what stays open without it), `likelihood_*` and `impact_*` (questions for the reader's own rating), `register_*` (an example register entry). The source is the scenario's `sources`. A warning when missing |
| `attack` | MITRE ATT&CK technique ids, optional |
| `sources` | the advisory (`ref`), its month, the public report (`via`, `url`) |

The statement is composed from these parts in both languages (`engine/scripts/scenarios.py`, `statement()`).

**Profiles** are the only place where groups are named, with the attribution and confidence the source gives.
**Paths** chain scenarios into an operation ("initial access (S1 then S3, or S2), then remote control (S4)").

`engine/scripts/validate.py` checks the closed lists, that ISO controls exist, the limit of 8 objectives, that titles,
statements and events name no group or malware, the sources, and the history.

## Reviews

The scenario page has a review form: a verdict (correct, wrong, unsure) on the statement and on each objective,
attributed to a GitHub login (the pull request author's). It becomes a CSV in `ua/reviews/`:

```
provision_id,framework,control,verdict,proposed_control,comment,reviewer,credit,data_version,outcome,note
scenario:S1,scenario,statement,correct,,,octocat,,data-2026.12.01,,
scenario:S1,scenario,CO2,wrong,,"Say: monitor for mass internal sending",octocat,,data-2026.12.01,,
```

`proposed_control` stays empty: a proposed wording goes in `comment`. `data_version` is the date of the scenario
version the reviewer saw; a verdict older than the scenario's `changed` date no longer counts. Two confirmations
make a part reviewed, as for mappings. `engine/scripts/reviews.py check` and `inbox` handle these rows.

## Proposals

The site's form writes `ua/scenarios/proposals/<date>_<title>_<login>.json` through GitHub's "new file" page. CI
checks the file (`engine/scripts/scenarios.py proposals --author <PR author>`). A maintainer translates an accepted
proposal into `ua/data/risk-scenarios.yaml`, gives it the next id and closes the pull request.

## On the site

- **Your threat landscape**: the groups of the profiles, by where their scenarios were seen against the reader's
  questionnaire answers (their sector with the broader and narrower ones, any organisation, other sectors), with what
  they were after and their latest advisory. Groups are named only here and on profiles.
- **Your cyber risk register**: every scenario in three groups (your industry, any organisation, other sectors); the
  first two are ticked. Columns follow CISO Assistant's risk assessment, cut to what public sources fill: ID,
  the scenario (title, weakness and where, threat, where seen, source), and the controls to consider. Five steps:
  select, export (here); map assets, evaluate severity, probability, risk level and appetite, consider the controls
  (in the reader's tool). Exports: Excel (with empty columns for the reader's part) and a CISO Assistant zip
  (the library, a risk assessment of the selected scenarios linked to their threats by `ref_id`, and a README).
- **Controls page**: an ISO/IEC 27001 control lists the scenarios whose objectives point to it, after the acts.
- **Subscribe**: laws and regulations, threat scenarios, or both; one feed per questionnaire answer and an OPML file.

## Outputs

- **Atom**: one entry per scenario, `id` stable (`urn:grc-foundation-ua:scenario:S1`), `updated` = `changed`, so a
  new version shows as an update. One feed for all, and one per questionnaire sector: the scenarios seen against it
  (or a broader or narrower sector) and those seen against any organisation.
- **CISO Assistant**: a threat per scenario (`ref_id` S1, ...) and a reference control per objective (S1-CO1, ...).
  The library version is the date of the newest change. The register's zip adds a risk assessment (`ref_id` R-S1, ...)
  of the selected scenarios, linked to their threats, with likelihood and impact left blank.
- No MISP feed for now: MISP has no approved object for a risk scenario yet.
