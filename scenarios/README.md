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

## Where things are

| What | Where |
|---|---|
| The library (source) | `data/risk-scenarios.yaml` |
| Checks and exports | `scripts/scenarios.py` (validate.py and build.py call it) |
| Site | `#/scenarios`: library, scenario pages, subscribe, CISO Assistant, propose |
| Atom feeds | `feeds/scenarios/<uk\|en>/all.xml`, one per system class, `scenarios.opml` |
| MISP feed | `data/misp/` (manifest.json, hashes.csv, one event per scenario) |
| CISO Assistant library | `data/ciso-assistant/risk-scenarios.yaml`, also in `ciso-assistant-libraries.zip` |
| Proposals | `scenarios/proposals/*.json`, one per pull request |
| Reviews | `reviews/*.csv`, the same signed log as mapping reviews |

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
| `event_*` | how it unfolded, anonymised |
| `vulnerabilities` | the conditions that made it possible |
| `objectives` | up to 8, each one passes the test "would it have prevented or detected this event?"; with the gap it closes, ISO/IEC 27001 Annex A (required), NIST SP 800-53, CIS Controls v8.1, CISO Assistant category and CSF function |
| `attack` | MITRE ATT&CK technique ids, optional |
| `sources` | the advisory (`ref`), its month, the public report (`via`, `url`) |

The statement is composed from these parts in both languages (`scripts/scenarios.py`, `statement()`).

**Profiles** are the only place where groups are named, with the attribution and confidence the source gives.
**Paths** chain scenarios into an operation ("initial access (S1 then S3, or S2), then remote control (S4)").

`scripts/validate.py` checks the closed lists, that ISO controls exist, the limit of 8 objectives, that titles,
statements and events name no group or malware, the sources, and the history.

## Reviews

The scenario page has a review form: a verdict (correct, wrong, unsure) on the statement and on each objective,
signed with a GitHub login. It becomes a CSV in `reviews/`:

```
provision_id,framework,control,verdict,proposed_control,comment,reviewer,credit,data_version,outcome,note
scenario:S1,scenario,statement,correct,,,octocat,,data-2026.12.01,,
scenario:S1,scenario,CO2,wrong,,"Say: monitor for mass internal sending",octocat,,data-2026.12.01,,
```

`proposed_control` stays empty: a proposed wording goes in `comment`. `data_version` is the date of the scenario
version the reviewer saw; a verdict older than the scenario's `changed` date no longer counts. Two confirmations
make a part reviewed, as for mappings. `scripts/reviews.py check` and `inbox` handle these rows.

## Proposals

The site's form writes `scenarios/proposals/<date>_<title>_<login>.json` through GitHub's "new file" page. CI
checks the file (`scripts/scenarios.py proposals --author <PR author>`). A maintainer translates an accepted
proposal into `data/risk-scenarios.yaml`, gives it the next id and closes the pull request.

## Outputs

- **Atom**: one entry per scenario, `id` stable (`urn:grc-foundation-ua:scenario:S1`), `updated` = `changed`, so a
  new version shows as an update.
- **MISP**: a static feed. MISP has no standard object for a risk scenario yet, so each scenario is an event of
  text and link attributes, tagged `tlp:clear`, `workflow:state="draft"`, `grc-foundation-ua:status="work-in-progress"`,
  the system classes and the gain. UUIDs are derived from the site URL and the scenario id, so they stay stable.
- **CISO Assistant**: a threat per scenario (`ref_id` S1, ...) and a reference control per objective (S1-CO1, ...).
  The library version is the date of the newest change. The site also builds a risk assessment sheet for the
  CISO Assistant import (wizard on Pro, CLI on Community) that links each row to its threat by `ref_id`, with
  likelihood and impact left blank.
