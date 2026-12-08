# Jurisdiction pack, specification v0.1

A **pack** carries one jurisdiction's requirements for an information security management system (ISMS) in a fixed, shared format. With the same format everywhere, the packs of Ukraine, the EU, NATO, a US state or any other jurisdiction merge into one database by putting their tables together. This is version 0.1. It describes what the build writes today (`scripts/packs.py`) and lists what the next versions add.

The decisions behind it are in the audit «КРЕСЛЕНИК для багатьох юрисдикцій: аудит і що стандартизувати» (2026-12-03).

## Working files and packs

The project edits its data in **working files**: `data/*.csv` and `mappings/*.xlsx`. They keep one column per language (`title_uk`, `title_en`) because that is easier to edit. The build turns them into packs:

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
2. **No column name holds a language.** Every text lives in `translations/<lang>.csv`, so a new language is a new file and the schema does not change.
3. **A vocabulary belongs to the level where it has meaning.**
   - Shared vocabularies: kinds of sources, relations between acts, IR 8477 relationships, frameworks, jurisdictions.
   - Jurisdiction vocabularies: forms of acts with their issuers, legal categories of organisations, bodies, interpretations.

   No vocabulary mixes the two levels.

## Shared pack (`shared/`)

| Table | Key | What it holds |
|---|---|---|
| `jurisdictions` | `id` | ISO 3166-1/3166-2 code (UA, US, US-NY), EU, INT (treaties), NATO. Also: `parent`, `kind` (state, federation, subnational, union, international, international_organisation), `eli_segment`, official `languages` |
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
| `provisions` | `id` | One requirement of a source: `source_id`, `provision_type` (substantive, recommendation, delegating, definitional), `applies_to`, `decisions`, `grounds`, `checked_edition` |
| `requirement_links` | `id` = `provision_id\|framework_id\|control_id` | Provision → control. Fields: the IR 8477 `relationship` (equal, subset_of, superset_of, intersects_with, no_relationship), `rationale`, `coverage`, provenance (`mapped_by`, `reviewed_by`, `review_status`, `date`), the `decisions` it rests on and `grounds`. The parameter set by law is a translated field (`parameter`) |
| `source_relations` | `source_id, relation, related_id` | Relations inside the jurisdiction: based_on, amends, repeals, transposes, applies, ensures_implementation_of, commences, cites, related_to, adopts; `replaces` (dct:replaces, an act that took over the role of one never formally repealed) is added for v0.2 and is optional |
| `applicability` | `source_id, sector_id, requires` | Who a source applies to: a legal category, other categories required with it (`requires`), exceptions (`except`) and what restores the row despite them (`unless`), and the `decisions` behind the row |
| `legal_categories`, `legal_category_groups` | `id` | The jurisdiction's legal categories of organisations (critical infrastructure operator, bank, holder of state information resources), grouped into dimensions. Optional columns (may be empty): `implies` (categories presumed with this one), `only_under` and `otherwise` (a refinement that holds only under the named categories and turns into `otherwise` elsewhere) |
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
- `binding`, `role`, `scope`, `domain`, `text_access`, `url`, `last_verified`, `checked_edition`.

A translation row has five fields:

- `table`: the table of this pack;
- `key`: the row's primary key, with composite keys joined by `|`;
- `field`: the field name without a language suffix;
- `text`;
- `origin`: `official` (the act's title in its own language, NIST's English text, the SSSCIP translation of CSF 2.0) or `project` (written or translated by this project).

## Where each row goes

- `sources`, `decisions` and `bodies` go to the pack of their own `jurisdiction`.
- `provisions`, `requirement_links`, `applicability` and `retired_provisions` go to the pack of their source.
- A relation between two acts of one jurisdiction goes to that jurisdiction's pack; a relation between two jurisdictions goes to `shared/`.
- Legal categories, bodies and chains are Ukrainian for now, so they go to `ua/`.

## Known limits of v0.1

- **Applicability uses legal categories, not organisation features.** The EU, INT and NATO packs point at Ukrainian legal categories, because to this register their acts are reference material for a Ukrainian reader. Version 0.2 brings a shared vocabulary of organisation features (activity, data, status, size, location) plus a per-jurisdiction mapping from legal categories to expressions over those features. Rules then become logical expressions with a validity period. The golden SoA test (`scripts/test_soa.js`) must not change when that happens.
- **The locator is text.** A provision's reference (`ref`, translated) is text such as «ст. 15 ч. 2». A structured locator (an array: article, part, item) comes with the corpus adapters.
- **Two columns hold text without a language tag:** `provisions.notes` and `applicability.basis` are working notes. They move into translations when they are next edited in bulk.
- **No court decisions or enforcement actions yet.** Their kinds already exist. The relations they need — `interprets`, `preempts`, `sets_floor_for`, `modelled_on` — and the binding scope of a decision (the parties, a district, a state, persuasive) come in v0.2. See the US stress test in `examples/us/`.
- **The edition is text** (`checked_edition`). A structured edition (date, the act that changed it, URL, retrieval date, sha256) is already in the source ledger (`corpus/index.csv`) and joins the pack with the corpus adapters.
- **OSCAL covers catalogs and mappings, not SoAs yet.** The build writes an OSCAL 1.2.3 export to `_site/oscal/` (`scripts/oscal.py`), validated against the official schemas (`scripts/test_oscal.js`):
  - the requirements as a catalog, in Ukrainian and English;
  - each framework as a catalog, with ISO/IEC 27001 as identifiers and the project's own labels only;
  - `requirement_links` as mapping collections, one mapping per act, using the IR 8477 relationships.

  An SoA as an OSCAL profile comes later. The CISO Assistant libraries (`data/ciso-assistant/`) remain the main export.

## The 12 entities of the audit, and where they are

| Entity | In v0.1 |
|---|---|
| Jurisdiction | `shared/jurisdictions` |
| Source of requirements | `<pack>/sources` (+ `source_forms`, `shared/source_kinds`) |
| Provision | `<pack>/provisions` |
| Requirement → control link | `<pack>/requirement_links` |
| Relation between sources | `<pack>/source_relations`, `shared/source_relations` |
| Organisation feature | v0.2 |
| Legal category → features | `<pack>/legal_categories` (features in v0.2) |
| Applicability rule | `<pack>/applicability` (expressions and periods in v0.2) |
| Body (regulator) | `<pack>/bodies` |
| Interpretation (decision) | `<pack>/decisions` (`jurisdiction` = `method` for method rules) |
| Framework package | `shared/frameworks`, `shared/controls_*` |
| Translation | `<pack>/translations/<lang>` |
