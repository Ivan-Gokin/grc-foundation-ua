# Jurisdiction pack, specification v0.2

A **pack** carries one jurisdiction's requirements for an information security management system (ISMS) in a fixed, shared format. With the same format everywhere, the packs of Ukraine, the EU, NATO, a US state or any other jurisdiction merge into one database by putting their tables together. This is version 0.2. It describes what the build writes today (`engine/scripts/packs.py`) and lists what later versions add. Version 0.2 only adds to 0.1: nothing was renamed or removed, so a v0.1 pack reads as a v0.2 pack with the new columns empty (see «Changes from v0.1»).

The decisions behind it are in the audit «КРЕСЛЕНИК для багатьох юрисдикцій: аудит і що стандартизувати» (2026-12-03).

## Working files and packs

The project edits its data in **working files**: `ua/data/*.csv` and `ua/mappings/*.xlsx`. They keep one column per language (`title_uk`, `title_en`) because that is easier to edit. The build turns them into packs:

```
_site/packs/
  index.json                 packs, spec version, data version, rows per table
  kreslenyk-packs.zip        all packs in one archive
  shared/                    what every jurisdiction shares
  ua/ eu/ int/ nato/         one folder per jurisdiction (its ELI segment)
  <pack>/datapackage.json    a Frictionless Tabular Data Package
  <pack>/<table>.csv
  <pack>/translations/<lang>.csv
```

The build then rebuilds every working table from the packs and stops if the result differs from the original by a single value (`packs.check`). The packs therefore lose nothing. Every pack also passes the Frictionless validator (`frictionless validate <pack>/datapackage.json`).

## Three rules

1. **Identifiers are stable and global.** An id is never reused or renamed once published. A provision's id is `<source id>:<code>`. A code that leaves the register goes to `retired_provisions` and is never given to another provision.
2. **No column name holds a language.** Every text lives in `translations/<lang>.csv`, so a new language is a new file and the schema does not change. That includes working notes (`provisions.notes`, `applicability.basis`), which go to the translations of the language they are written in.
3. **A vocabulary belongs to the level where it has meaning.**
   - Shared vocabularies: kinds of sources, relations between acts, IR 8477 relationships, frameworks, jurisdictions, organisation features.
   - Jurisdiction vocabularies: forms of acts with their issuers, legal categories of organisations, bodies, interpretations.

   No vocabulary mixes the two levels.

## Shared pack (`shared/`)

| Table | Key | What it holds |
|---|---|---|
| `jurisdictions` | `id` | ISO 3166-1/3166-2 code (UA, US, US-NY), EU, INT (treaties), NATO. Also: `parent`, `kind` (state, federation, subnational, union, international, international_organisation), `eli_segment`, official `languages` |
| `features` | `id` | Organisation features: what an organisation is, does or has, the same for every jurisdiction. `group` (activity, data, status, size, location), `type` (boolean, number, enum, set), `unit` for a number, `values` for an enum or a set. See «Feature expressions» |
| `source_kinds` | `id` | treaty, statute, decree, regulation, court_decision, enforcement_action, contract_clause, standard, guidance, policy |
| `source_forms` | `id` | Forms of acts used in any jurisdiction (guidance, other) |
| `frameworks` | `id` | Framework packages: `kind` (control_catalog, attestation_criteria, maturity_model, baseline), `license`, `maintained_by` (see below) |
| `controls_<framework>` | `id` | The framework's catalogue. ISO/IEC 27001 has identifiers and the project's own short labels only |
| `policies`, `csf_policies` | `id`; `csf_id, policy_id` | Names of policy documents and their link to CSF 2.0 subcategories |
| `source_relations` | `source_id, relation, related_id` | Relations between acts of **different** jurisdictions (a Ukrainian law transposing an EU directive) |

The values of `frameworks.license`:

- `full_text`: the text may be published (US government works);
- `identifiers_only`: identifiers and the project's own labels only (ISO, AICPA).

The project maintains ISO/IEC 27001 and NIST CSF itself (`maintained_by = project`). A framework package added by someone else (SOC 2, CMMC, PCI DSS) is maintained by whoever added it.

## Jurisdiction pack (`ua/`, `eu/`, ...)

| Table | Key | What it holds |
|---|---|---|
| `sources` | `id` | Each source of requirements; see the field list below |
| `source_forms` | `id` | The jurisdiction's forms of acts (NBU Resolution, CMU Resolution), each with its default kind and issuing body (`actor`) |
| `provisions` | `id` | One requirement of a source: `source_id`, `provision_type` (substantive, recommendation, delegating, definitional), `applies_to` (an expression over legal categories and features), `decisions`, `grounds`, `checked_edition`, and `valid_from` / `valid_to` for a duty that starts or ends on its own date (a phase-in) |
| `requirement_links` | `id` = `provision_id\|framework_id\|control_id` | Provision → control. Fields: the IR 8477 `relationship` (equal, subset_of, superset_of, intersects_with, no_relationship), `rationale`, `coverage`, provenance (`mapped_by`, `reviewed_by`, `review_status`, `date`), the `decisions` it rests on and `grounds`. The parameter set by law is a translated field (`parameter`) |
| `source_relations` | `source_id, relation, related_id` | Relations inside the jurisdiction: based_on, amends, repeals, transposes, applies, ensures_implementation_of, commences, cites, related_to, adopts, replaces (dct:replaces, an act that took over the role of one never formally repealed). New in v0.2: `interprets` (a court decision or an enforcement action reads a provision), `preempts` (a higher law sets a lower one aside), `sets_floor_for` (a higher law leaves room for a lower one to protect more), `modelled_on` (an act drafted after another's model) |
| `applicability` | `source_id, sector_id, requires` | Who a source applies to: a legal category, other categories required with it (`requires`), exceptions (`except`) and what restores the row despite them (`unless`), and the `decisions` behind the row, and optionally `confidence` (`low`, or `potential`: such a row locks no requirement). New in v0.2: a `condition` over features that narrows the row, and `valid_from` / `valid_to` |
| `legal_categories`, `legal_category_groups` | `id` | The jurisdiction's legal categories of organisations (critical infrastructure operator, bank, holder of state information resources), grouped into dimensions. Optional columns (may be empty): `implies` (categories presumed with this one), `only_under` and `otherwise` (a refinement that holds only under the named categories and turns into `otherwise` elsewhere), and, new in v0.2, `features`: the category as an expression over features, so that packs of different jurisdictions can be compared |
| `bodies`, `body_relations`, `body_acts` | `id`; composite | Regulators and other bodies, how they relate, and which acts establish them or are addressed to them |
| `decisions` | `id` | Interpretations rows rest on. `kind`: assumption, regulator, practice. `status`: decided, proposed. `jurisdiction`, or `method` for a rule of the mapping method |
| `chains`, `chain_steps` | `id`; `chain_id, step` | Regulatory chains: how a requirement travels from a treaty or a law to the act that spells it out |
| `approximation` | `source_id` | Optional. How far the jurisdiction has implemented another jurisdiction's act (an EU act for a candidate country): `status` (implemented, partial, not_implemented, in_progress, not_subject) and the `assessment` behind it, with its date |
| `retired_provisions` | `id` | Provision codes that left the register, with what replaced them |
| `translations/<lang>` | `table, key, field` | Every text of the pack in one language |

A source (`sources`) has these fields:

- `id`;
- `uri`: permanent and absolute. It is the official ELI where one exists, otherwise the project's ELI-pattern identifier `eli/<jurisdiction>/<issuer>/<form>/<year>/<number>` on the site;
- `jurisdiction`;
- `type`: the jurisdiction's own form of act;
- `kind`: the shared kind;
- `number`, `adopted`;
- `status`: in_force, repealed, not_yet_in_force, draft. A bill or a proposal is its kind with status `draft`;
- `binding`, `role`, `scope`, `domain`, `text_access`, `url`, `last_verified`, `checked_edition`;
- `mapped_via`: for a source whose requirements are mapped in the rows of other sources, the ids of those sources, separated by `;`;
- new in v0.2: `binding_scope` and `bound_to`, for a court decision or an enforcement action. Empty: the source binds as law does. `parties`: it binds only the parties named in `bound_to`; `jurisdiction`: only within the jurisdiction named in `bound_to` (a court district); `persuasive`: it binds no one. For everyone it does not bind, it shows how the regulator or the court reads the law.

A translation row has five fields:

- `table`: the table of this pack;
- `key`: the row's primary key, with composite keys joined by `|`;
- `field`: the field name without a language suffix;
- `text`;
- `origin`: `official` (the act's title in its own language, NIST's English text, the SSSCIP translation of CSF 2.0) or `project` (written or translated by this project).

## Feature expressions

`applies_to` (provisions), `condition` (applicability) and `features` (legal categories) share one small grammar:

- an **atom** is a legal category id (`banks`), a boolean feature, or a feature compared with a value: `employees>=20`, `revenue_min_3y<7500000`, `established_in=EU`. A number takes `<`, `<=`, `=`, `>=`, `>`; an enum or a set takes `=` (a set: a jurisdiction id);
- `!` before an atom negates it, `+` joins atoms (and), `;` joins terms (or). There are no brackets: write the negation of «any one of» as «none of», as the US example does for 23 NYCRR 500.19(a): `employees>=20+revenue_min_3y>=7500000+total_assets>=15000000`.

A threshold that describes an event rather than the organisation («at least 500 consumers affected») is not a feature: it stays in the parameter set by law of the requirement link.

## Changes from v0.1

All additive:

- the shared `features` table and the feature expressions above;
- `applicability.condition`, `valid_from`, `valid_to`; `provisions.valid_from`, `valid_to`; `legal_categories.features`;
- `sources.binding_scope` and `bound_to`;
- the relations `interprets`, `preempts`, `sets_floor_for`, `modelled_on`;
- the optional `approximation` table;
- `provisions.notes` and `applicability.basis` move from plain columns to the translations of their language.

A pack writes every v0.2 column, empty where it has nothing to say. This register's working files do not have the new columns of `sources`, `provisions` and `applicability` yet: the build writes them empty, and the app reads them once a row needs them. The US stress test (`examples/us/`), rewritten for v0.2, fits it in full: `python3 engine/scripts/check_pack_example.py engine/spec/examples/us`.

## Where each row goes

- `sources`, `decisions` and `bodies` go to the pack of their own `jurisdiction`; a decision that is a rule of the method (`method`) goes to `shared/`.
- `provisions`, `requirement_links`, `applicability` and `retired_provisions` go to the pack of their source.
- A relation between two acts of one jurisdiction goes to that jurisdiction's pack; a relation between two jurisdictions goes to `shared/`.
- Legal categories, bodies and chains are Ukrainian for now, so they go to `ua/`.

## Known limits of v0.2

- **The Ukrainian register does not ask for features yet.** Its readers still tick legal categories, and only two categories have a feature expression (`eu-established`, `eu-customers`). Expressing the other categories and asking readers for features is the next step; the golden SoA test (`engine/scripts/test_soa.js`) must not change when it happens.
- **The locator is text.** A provision's reference (`ref`, translated) is text such as «ст. 15 ч. 2». A structured locator (an array: article, part, item) comes with the corpus adapters.
- **Binding scope is data, but the app does not show it yet.** No Ukrainian source has a binding scope: the register holds no court decisions or enforcement actions.
- **The edition is text** (`checked_edition`). A structured edition (date, the act that changed it, URL, retrieval date, sha256) is already in the source ledger (`ua/corpus/index.csv`) and joins the pack with the corpus adapters.
- **OSCAL covers catalogs and mappings, not SoAs yet.** The build writes an OSCAL 1.2.3 export to `_site/oscal/` (`engine/scripts/oscal.py`), validated against the official schemas (`engine/scripts/test_oscal.js`):
  - the requirements as a catalog, in Ukrainian and English;
  - each framework as a catalog, with ISO/IEC 27001 as identifiers and the project's own labels only;
  - `requirement_links` as mapping collections, one mapping per act, using the IR 8477 relationships.

  An SoA as an OSCAL profile comes later. The CISO Assistant libraries (`data/ciso-assistant/`) remain the main export.

## The 12 entities of the audit, and where they are in v0.2

| Entity | Where |
|---|---|
| Jurisdiction | `shared/jurisdictions` |
| Source of requirements | `<pack>/sources` (+ `source_forms`, `shared/source_kinds`) |
| Provision | `<pack>/provisions` |
| Requirement → control link | `<pack>/requirement_links` |
| Relation between sources | `<pack>/source_relations`, `shared/source_relations` |
| Organisation feature | `shared/features` |
| Legal category → features | `<pack>/legal_categories.features` |
| Applicability rule | `<pack>/applicability` (`condition`, `valid_from`, `valid_to`) |
| Body (regulator) | `<pack>/bodies` |
| Interpretation (decision) | `<pack>/decisions` (`jurisdiction` = `method` for method rules) |
| Framework package | `shared/frameworks`, `shared/controls_*` |
| Translation | `<pack>/translations/<lang>` |
