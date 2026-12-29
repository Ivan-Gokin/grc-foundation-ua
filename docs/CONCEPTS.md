# Concepts: what ISMS Kreslenyk is and why it works this way

For anyone who meets the project for the first time, in any country. No law is quoted here: the examples come from an
invented country. How it is used: [`requirements/use-cases.md`](requirements/use-cases.md). How to build it for your
country: [`REUSE.md`](REUSE.md). Formats: [`engine/spec/`](../engine/spec/).

## The problem

An organisation that protects information answers to two kinds of text. **Standards** say how to run an information
security management system (ISMS) and list controls to choose from. **Law** says what must be done, but it is spread
over many acts, written by different bodies in different words, with deadlines that do not always agree.

Someone has to join the two. Usually each organisation does so on its own, in a spreadsheet, and nobody else can check
it. Kreslenyk does that work once, in the open, as data.

## The path from an act to a decision

```mermaid
flowchart LR
  A[Act] --> P[Provision]
  P -->|mapping| C[Control]
  O[Organisation's answers] -->|applicability| P
  C --> S[Statement of Applicability or target profile]
  T[Threats] -->|scenarios| C
```

An invented example. In Exampleland, Article 5 of the Incident Act says: "An energy operator shall report a serious
incident within 24 hours."

1. **Act and provision.** The act goes into the register. Article 5 becomes one provision, with a permanent id and
   address.
2. **Applicability.** Article 5 binds energy operators. A reader who says "we run a power grid" sees it. A bakery does
   not.
3. **Mapping.** The article is linked to the control on reporting incidents. The link says how the two relate: here the
   law asks for only part of what the control covers.
4. **Parameter.** "24 hours" is stored as a value next to that control, with its source.
5. **Result.** In the operator's Statement of Applicability the control is locked as required by law, with "24 hours" as
   the legal minimum. The operator may set 12. It may not set 48, or leave the control out.

A provision that matches no control is still shown, as a requirement with no counterpart. These are often the
interesting ones: they are where a certificate alone does not meet the law.

## Required, possible, chosen

Not every act that seems relevant binds the reader, so the data keeps the degrees apart.

| The reader sees | It means | Locks a control |
| --- | --- | --- |
| Required by law | an act in force binds this organisation | yes |
| Required, low confidence | it most likely binds, but the wording leaves doubt | yes, and says so |
| Possibly applicable | it may bind; the text is not explicit enough to rely on | no |
| Recommended | the act advises, or a standard is voluntary | no |

Everything else is the organisation's own choice, made from its risks. Kreslenyk narrows that choice and does not make
it.

## Reasons are part of the data

Law is read, not computed. When a text can be read two ways, the project picks one and records it as a numbered
**decision** with its grounds. Rows that depend on a decision point to it, so a reader who disagrees can see exactly
what would change.

Mappings are drafted by AI and marked so until a person has reviewed them. The mark shows how far to trust a row. It
does not mean the row is wrong, and its absence would not make the row legal advice.

## Baselines

A **baseline** is a ready set of measures for organisations of one kind. It differs from a checklist in that every line
has a reason:

- **law**: the organisation must do it;
- **threat**: it interrupts an attack that has been seen against organisations like this one;
- **practice**: neither, but widely held to be worth its cost.

The same three reasons let you test someone else's baseline. Lay it over the law that applies and the threats on record
and ask what it misses, and which lines have no reason. A small organisation is often bound by few security rules, so
most of its baseline is voluntary. The baseline has to say so.

Baselines are agreed as a goal and not built yet (UC-L1, UC-L2).

## What is shared and what belongs to a country

| Shared by all (the engine) | One country's (a pack) |
| --- | --- |
| the program and the checks | acts, provisions and their texts |
| control catalogues, by id | who each act binds, and the questions to ask |
| kinds of relation between a rule and a control | decisions on how to read the law |
| the format of a pack | deadlines, chains of acts, document checklists |
| use cases and this document | examples, reviews, translations |

The test is one question: *would this still be true in another country?* Legal systems can differ a great deal, so if the
answer is no, it belongs to the pack. The split is not complete today: the engine has grown up with one country's data,
and some of that country's rules are still in the program (UC-I2).

## What it is not

- **Not legal advice** and not proof of compliance. It says what to look at and why.
- **Not a place to run an ISMS.** Tasks, evidence and audits belong in a GRC tool, and the result can be exported there.
- **Not a service.** There is no account and no server; the reader's answers stay in the browser.
- **Not a copy of paid standards.** Where a standard's text is protected, only its control ids are used.
