<!-- Built from use-cases.csv by engine/scripts/use_cases.py. Do not edit by hand. -->

# Use cases

What users get done with ISMS Kreslenyk, in any legal system. Today the engine and the data of one country implement the use cases, and "Built" describes that. An **act** is any source of a binding rule, not only a law.

To change a use case, edit [`use-cases.csv`](use-cases.csv); see [`README.md`](README.md). The ideas behind the words are in [`../CONCEPTS.md`](../CONCEPTS.md), and real acts in [`examples/`](examples/).

| | Use case | Built | Issues |
| --- | --- | --- | --- |
| [UC-B1](#uc-b1) | Find out which requirements apply | yes |  |
| [UC-B2](#uc-b2) | See the ISMS as a whole | yes | [#149](../../../../issues/149) |
| [UC-B3](#uc-b3) | Know what to do in a topic | partly | [#163](../../../../issues/163) |
| [UC-B4](#uc-b4) | Know what to do first | no | [#149](../../../../issues/149) |
| [UC-B5](#uc-b5) | Write the documents and check a draft | partly |  |
| [UC-B6](#uc-b6) | Choose risks and link them to measures | partly |  |
| [UC-B7](#uc-b7) | Take the result away | yes |  |
| [UC-B8](#uc-b8) | Explain a requirement to an auditor | yes |  |
| [UC-B9](#uc-b9) | Come back to a client's profile | partly | [#163](../../../../issues/163) |
| [UC-B10](#uc-b10) | Build a control set for one system | yes |  |
| [UC-L1](#uc-l1) | Start from a baseline that fits my size | no | [#195](../../../../issues/195) |
| [UC-L2](#uc-l2) | Validate a baseline | no |  |
| [UC-R1](#uc-r1) | Pick an act I know | yes |  |
| [UC-R2](#uc-r2) | Check mappings and send the result | yes |  |
| [UC-R3](#uc-r3) | Dispute an interpretation | partly |  |
| [UC-R4](#uc-r4) | See my contribution | yes |  |
| [UC-R5](#uc-r5) | Measure how accurate the mappings are | partly | [#185](../../../../issues/185) |
| [UC-S1](#uc-s1) | Compare acts on one subject | partly |  |
| [UC-S2](#uc-s2) | Find what the law requires and a standard does not | partly |  |
| [UC-S3](#uc-s3) | Check that a higher rule reached the lower act | partly |  |
| [UC-S4](#uc-s4) | Find requirements that contradict each other | partly |  |
| [UC-S5](#uc-s5) | Use and cite the data | partly | [#169](../../../../issues/169) |
| [UC-S6](#uc-s6) | Read a foreign country's rules in terms I know | partly |  |
| [UC-S7](#uc-s7) | Learn on a worked example | no |  |
| [UC-S8](#uc-s8) | Compare translations of a standard | yes |  |
| [UC-M1](#uc-m1) | Mark what I already have and see the gaps | no |  |
| [UC-M2](#uc-m2) | Learn what changed and what it means for me | partly | [#167](../../../../issues/167) |
| [UC-I1](#uc-i1) | Build automation on the requirements | yes |  |
| [UC-I2](#uc-i2) | Add another country | partly | [#158](../../../../issues/158) |

## Build

For someone building an information security management system (ISMS) from nothing: a security lead, an outside adviser, a small team.

<a id="uc-b1"></a>

### UC-B1 Find out which requirements apply

Built: yes · agreed 2026-12-22 · checks: end-to-end, golden-soa, engine-parity

As a security lead, I want to describe my organisation in a few answers and see which acts bind it, so that I start from the law that applies and not from a full list.

- [x] The same answers always give the same acts and controls.
- [x] Every act shown says why it applies. An assumption made for the reader is visible and can be changed.
- [x] An act that applies only possibly, or with low confidence, is marked so. A possible one locks nothing.
- [x] No answer leaves the browser.
- [x] The questions go by attributes: sector, with narrower kinds inside, size, whom the organisation supplies, data it processes. A question that only some need is asked after the answer it follows from.
- [x] A requirement of a foreign or supranational jurisdiction says which way it reaches the reader: directly, through a contract, through an establishment there, or through the national act that carried it over.

<a id="uc-b2"></a>

### UC-B2 See the ISMS as a whole

Built: yes · agreed 2026-12-22 · checks: end-to-end · issues: [#149](../../../../issues/149)

As someone new to this, I want to see the ISMS as a set of topics, so that I understand what I am building before I read any act.

- [x] Every requirement that applies hangs on one topic or more, and none is left out.
- [x] A topic opens with what to do. The sources are folded below it, with a small "mandatory" mark beside it.

<a id="uc-b3"></a>

### UC-B3 Know what to do in a topic

Built: partly · agreed 2026-12-22 · checks: end-to-end, parameters-extract, parameters-compare · issues: [#163](../../../../issues/163)

As a security lead, I want each topic to give me the action, the number and the deadline that apply to me, so that I can act without reading the act.

- [x] A value set by law stands next to the control it belongs to, with its source.
- [x] Where two acts set different values, both are shown.
- [x] All of this is in the topic itself, and no separate page of deadlines is needed.
- [ ] Where two acts set different values, the difference is explained.

<a id="uc-b4"></a>

### UC-B4 Know what to do first

Built: no · agreed 2026-12-22 · issues: [#149](../../../../issues/149)

As a small team, I want an order of work, so that I do not start with fifty things at once.

- [ ] The order follows stated reasons: a legal deadline, a dependency, the attacks a measure stops.
- [ ] The reader can see the reason for each place in the order.

<a id="uc-b5"></a>

### UC-B5 Write the documents and check a draft

Built: partly · agreed 2026-12-22 · checks: by hand

As a security lead, I want to know what a required document must contain and check my draft against it, so that nothing the law asks for is missing.

- [x] Each checklist item names the provision it comes from.
- [x] The draft is read in the browser and is not sent anywhere.
- [x] The result says it is a keyword search, not an assessment.
- [ ] Every document an act requires has a checklist.

<a id="uc-b6"></a>

### UC-B6 Choose risks and link them to measures

Built: partly · agreed 2026-12-22 · checks: by hand

As a security lead, I want ready risk scenarios with the measures that interrupt them, so that my choice of controls rests on threats as well as on law.

- [x] Each scenario names the public reports it rests on.
- [x] A measure that a scenario relies on and the reader has excluded is pointed out.
- [ ] The site shows the scenarios as work in progress: one example

<a id="uc-b7"></a>

### UC-B7 Take the result away

Built: yes · agreed 2026-12-22 · checks: end-to-end, ciso-assistant-sync, oscal, export-guards

As a security lead or adviser, I want the result in a spreadsheet or my GRC tool, so that the work goes on where I do it.

- [x] The result downloads as a workbook in the form the chosen framework uses (a Statement of Applicability, a target profile), with blank columns for the organisation's own decisions.
- [x] Libraries load into the GRC tool as they are, with no conversion by hand.
- [x] An update never silently deletes a requirement the user has already assessed.

<a id="uc-b8"></a>

### UC-B8 Explain a requirement to an auditor

Built: yes · agreed 2026-12-22 · checks: static-pages, locator, corpus

As a security lead, I want to show where each requirement comes from, so that an auditor can check it without taking my word.

- [x] From a control the reader reaches the provision, and from the provision the text of the act where it may be published.
- [x] Every provision has a permanent address.
- [x] Whether a person has reviewed the mapping is always visible.

<a id="uc-b9"></a>

### UC-B9 Come back to a client's profile

Built: partly · agreed 2026-12-23 · issues: [#163](../../../../issues/163)

As an adviser with several clients, I want to save each client's answers and open them again, so that I do not start over for each one.

- [x] One profile can be remembered in the browser.
- [ ] A profile can be saved to a file and opened on another computer, with nothing sent to a server.
- [ ] An opened profile says which data version it was made with and what has changed since.

<a id="uc-b10"></a>

### UC-B10 Build a control set for one system

Built: yes · agreed 2026-12-27 · checks: end-to-end

As the owner of an information system or its supplier, I want the controls and values that the system must have, so that I can protect it without building the whole ISMS first.

- [x] The path says whether the answers call for a separate control set for systems, and which one.
- [x] What the set requires stands apart from what other acts only suggest.
- [x] The step can be reached without the ISMS, and the reader is told that the duties of the organisation stay.
- [x] The result downloads on its own or together with the ISMS.
- [x] Controls and requirements of the organisation can be carried over into the set, all or only those two crosswalks confirm, and each can be taken out or added.

## Baselines

For a small organisation, or whoever offers it a ready set of measures.

<a id="uc-l1"></a>

### UC-L1 Start from a baseline that fits my size

Built: no · agreed 2026-12-23 · issues: [#195](../../../../issues/195)

As a small organisation, I want a short set of measures that is enough for me, so that I do not have to adapt a set made for a large one.

- [ ] Every line says why it is there: required by law, stops a named threat, or good practice.
- [ ] What the law requires of this profile is always included, whatever the size.
- [ ] Everything above the legal minimum is called voluntary.
- [ ] A checklist is one way to export the baseline, not a separate text.

<a id="uc-l2"></a>

### UC-L2 Validate a baseline

Built: no · agreed 2026-12-23

As a regulator, association, provider or adviser, I want to test a set of measures against law and threats, so that I can say what following it does and does not achieve.

- [ ] Any list of control ids can be loaded, and it stays in the browser.
- [ ] The report names, for a chosen profile: legal requirements the set misses; threats it does not stop; measures with neither reason.
- [ ] The report never calls an organisation compliant.

## Review

For a lawyer or practitioner who confirms or disputes what the data says.

<a id="uc-r1"></a>

### UC-R1 Pick an act I know

Built: yes · agreed 2026-12-22 · checks: end-to-end

As a practitioner, I want to choose an act from my own field, so that I judge only what I understand.

- [x] Acts are grouped by field, and each shows how much of it a person has already reviewed.

<a id="uc-r2"></a>

### UC-R2 Check mappings and send the result

Built: yes · agreed 2026-12-22 · checks: end-to-end, reviews

As a reviewer, I want to judge a small batch and send it, so that I can help in 15 to 20 minutes.

- [x] A review file made on the site is accepted by the format check without editing.
- [x] A review is published under the reviewer's name only with their consent.

<a id="uc-r3"></a>

### UC-R3 Dispute an interpretation

Built: partly · agreed 2026-12-22

As a lawyer, I want to challenge how a rule was read, not just report a typo, so that the reasoning gets corrected.

- [x] Every interpretation is a numbered decision with its grounds.
- [x] An error can be reported from any row.
- [ ] A dispute about a decision has its own form, stays visible on the decision until it is settled, and gets a reasoned answer.

<a id="uc-r4"></a>

### UC-R4 See my contribution

Built: yes · agreed 2026-12-22 · checks: by hand

As a reviewer, I want to see what I have checked and how much is left, so that the effort feels worthwhile.

- [x] Links the reviewer has already judged are not offered again.
- [x] The state of review is counted from the data, not typed in.

<a id="uc-r5"></a>

### UC-R5 Measure how accurate the mappings are

Built: partly · agreed 2026-12-22 · checks: end-to-end, reviews · issues: [#185](../../../../issues/185)

As the maintainer, I want two people to judge the same sample without seeing each other's answers, so that I can publish an error rate instead of an assurance.

- [x] The sample is drawn at random by a method written down beforehand.
- [ ] The published figure comes with its margin of error and the level of agreement between the two.

## Study

For a researcher, student, policy analyst or foreign partner who starts from the act, not the ISMS.

<a id="uc-s1"></a>

### UC-S1 Compare acts on one subject

Built: partly · agreed 2026-12-22

As a researcher, or a security lead facing a new act that overlaps with old ones, I want to put acts side by side on one subject, so that I see what is the same, what is stricter and what is new.

- [x] Acts that touch the same control can be seen together.
- [ ] Two chosen acts can be compared directly, and the result lists what only one of them requires.

<a id="uc-s2"></a>

### UC-S2 Find what the law requires and a standard does not

Built: partly · agreed 2026-12-22

As a researcher, I want the requirements with no counterpart in a framework, so that I can show where certification alone does not meet the law.

- [x] A provision with no counterpart is shown and is never dropped.
- [ ] The list can be filtered by act and by who is bound.

<a id="uc-s3"></a>

### UC-S3 Check that a higher rule reached the lower act

Built: partly · agreed 2026-12-22 · checks: data

As a policy analyst, I want to follow a requirement from the act that created it to the act that carries it out, so that I can see what was lost on the way.

- [x] A chain names each act and the step between them.
- [ ] A requirement of the higher act that no lower act carries is marked.

<a id="uc-s4"></a>

### UC-S4 Find requirements that contradict each other

Built: partly · agreed 2026-12-22 · checks: parameters-compare

As a policy analyst, I want conflicts between acts listed with an explanation, so that they can be fixed at the source.

- [x] Conflicting deadlines and frequencies are listed, each with a stated way to deal with it.
- [ ] Conflicts other than in values are covered.

<a id="uc-s5"></a>

### UC-S5 Use and cite the data

Built: partly · agreed 2026-12-22 · checks: data-package, checksums · issues: [#169](../../../../issues/169)

As a researcher, I want a fixed version I can cite, so that others can repeat my result.

- [x] Every table has a published description, and every release can be verified by checksum. The repository says how to cite it.
- [ ] A release has a permanent identifier (DOI).

<a id="uc-s6"></a>

### UC-S6 Read a foreign country's rules in terms I know

Built: partly · agreed 2026-12-23 · checks: static-pages

As a foreign partner, supplier or auditor, I want an unfamiliar country's requirements next to the controls I already work with, so that I can judge them without knowing its law.

- [x] The whole path is available in English and in the country's own language, where that is another one.
- [ ] Where a text is translated, it is marked so and names the authentic one.
- [ ] A foreign organisation can see which rules reach it through a contract and which bind it directly.

<a id="uc-s7"></a>

### UC-S7 Learn on a worked example

Built: no · agreed 2026-12-23

As a student or teacher, I want an invented organisation with a task and a worked answer, so that a class can practise scoping, risk and choice of controls without installing anything.

- [ ] The exercise runs on the public site, needs no account and fits one class.
- [ ] The worked answer names the data version, and a check fails when new data changes it.

<a id="uc-s8"></a>

### UC-S8 Compare translations of a standard

Built: yes · agreed 2026-12-27 · checks: end-to-end

As a researcher or a translator, I want the published versions of a standard in my language side by side with the original, so that I see where the terms differ.

- [x] Any two versions can be compared, and the words that differ are marked.
- [x] Each version says what status it has and who holds the rights to it.

## Maintain

For an organisation that already has an ISMS.

<a id="uc-m1"></a>

### UC-M1 Mark what I already have and see the gaps

Built: no · agreed 2026-12-22

As an organisation with an ISMS, I want to see what is missing. Kreslenyk does as little of this as it can: the state of an ISMS is better kept in a GRC tool, so the answer is the export (UC-B7).

- [x] The exported workbook has columns for the current state and its evidence.

<a id="uc-m2"></a>

### UC-M2 Learn what changed and what it means for me

Built: partly · agreed 2026-12-22 · issues: [#167](../../../../issues/167)

As a security lead, I want to hear about a change and see whether it touches my profile, so that I do not review everything again.

- [x] Changes can be followed in a feed, by act.
- [ ] For a given profile the reader sees which controls and values changed.

## Integrate

For someone who builds on the data: a GRC engineer, a tool author, a team preparing another country.

<a id="uc-i1"></a>

### UC-I1 Build automation on the requirements

Built: yes · agreed 2026-12-23 · checks: data-package, oscal, checksums

As a GRC engineer, I want the requirements as clean, versioned data, so that I can write checks and policies as code without reading statutes.

- [x] The data comes in open formats, with a schema that is itself checked.
- [x] An id is never renamed or given to something else.
- [x] Uncertainty is a field, not a remark: review status, confidence, decision.

<a id="uc-i2"></a>

### UC-I2 Add another country

Built: partly · agreed 2026-12-23 · checks: engine-names-no-country, by hand · issues: [#158](../../../../issues/158)

As a team in another country, I want to add my acts without touching the program, so that I maintain law and not code.

- [x] A country's data is a pack in a published format.
- [x] The program holds no rule that belongs to one country.
- [ ] The site says what a pack does not cover.
