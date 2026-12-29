# Working with AI

A document's checklist can be turned into a prompt for a language model to get a first draft of a plan or a policy. What you may give the model depends on where it runs and on the information your organisation handles.

**Not legal advice.** This section was prepared with AI. Its legal hints rest only on provisions in the reference, and each is named. What the reference does not settle is stated at the end of the page.

## What this means for your profile

<div id="ai-profile"></div>

## Three modes

### 1. A local model

The model runs on your hardware; prompts and answers stay inside your infrastructure. In law it is a system like any other, so it must meet the same requirements as the system that holds your data:

- public authorities, state enterprises and local government process state information resources and restricted information whose protection is required by law in systems with a security authorisation or a certificate of conformity to an information security standard ([Law 80/94-VR, Art. 8 part 2](en/laws/ua-law-80-94-vr/#a8-p2));
- systems for official information are used on an order of the head of the institution ([Model Instruction, CMU 736, item 14](en/laws/ua-cmu-736-2016/#p14));
- state secrets are processed only in a system with a technical protection complex of confirmed conformity, and its software must pass a state expert review ([Law 80/94-VR, Art. 8 part 8](en/laws/ua-law-80-94-vr/#a8-p8), [part 9](en/laws/ua-law-80-94-vr/#a8-p9)).

For systems that use AI, SSSCIP recommends first setting the purpose and the risks, then checking the supply chain of models and data and defending against prompt injection ([Order 154, Section II](en/laws/ua-ssscip-154-2026/#ii), [Section III](en/laws/ua-ssscip-154-2026/#iii-sc)). These are recommendations, not duties.

### 2. A corporate cloud model under contract

The model runs in the cloud of a provider you have a contract with. The rules on cloud services and on data transfers apply:

- public users choose a cloud service provider from the list of providers ([Law 2075-IX, Art. 11 part 2](en/laws/ua-law-2075-ix/#a11-p2)), and a contract with a public user or a CII owner must contain the essential terms: access to data, their protection, incident notice, return of data ([Art. 10 part 3](en/laws/ua-law-2075-ix/#a10-p3));
- official information and state secrets may not be processed in cloud resources or data centres located abroad ([Art. 11 part 3](en/laws/ua-law-2075-ix/#a11-p3-2));
- a model provider that processes personal data on your behalf is a processor: a written contract setting the purpose and scope of processing is needed ([Law 2297-VI, Art. 4 part 4](en/laws/ua-law-2297-vi/#a4-p4)). A foreign service is a transfer of personal data abroad, possible only on the terms of [Art. 29](en/laws/ua-law-2297-vi/#a29);
- where the controller is a state or local authority, the processor, apart from such authorities themselves, may only be a state-owned or municipal enterprise ([Law 2297-VI, Art. 4 part 3](en/laws/ua-law-2297-vi/#a4-p3)). Such an authority does not entrust personal data to a private AI provider;
- banks and other NBU-supervised institutions analyse the risks before choosing a provider ([NBU Resolution 99/2025, items 10, 20–23](en/laws/ua-nbu-99-2025/#el-004)) and put the mandatory terms in the contract ([items 26, 28](en/laws/ua-nbu-99-2025/#el-005)).

### 3. A public chat

A free or personal account with a public service, with no contract with the organisation. The project's rule: only the brief with placeholders, no real data at all. For some organisations this is also the law:

- official information may not be sent over open channels ([CMU 736, item 11](en/laws/ua-cmu-736-2016/#p11));
- personal data may be disclosed without the person's consent only where the law provides ([Law 2297-VI, Art. 14](en/laws/ua-law-2297-vi/#a14-p1)).

## Before you give the model a response plan or a cyber protection plan

Such plans often hold official information: system diagrams, weak points, contacts, procedures. The law does not say a plan is always official information; the list kept by your institution decides ([CMU 736](en/laws/ua-cmu-736-2016/), item 4), and the form of the cyber protection plan provides a marking if needed ([Order 75, form](en/laws/ua-ssscip-75-2026/#forma)). Check the list before pasting any part of a plan into a chat, even a draft.

## Preparing a document with AI

1. Open the [document's checklist](checklist#doc=ir-plan) with your profile: it holds only the elements that apply to you, with their sources and deadlines.
2. Download the brief for AI at the bottom of the page. For mode 3 take the brief with placeholders; for modes 1 and 2 you may put in the values in the form, which happens in the browser and stores nothing.
3. Check the model's draft in «Check a draft» on the same page: it marks which elements are found by their keywords. The check also runs only in your browser.
4. Check each element against the provision it cites before the document goes for approval. The model may have dropped a condition or invented a deadline.

## What the site has not settled yet

- Whether a language model service (web interface or API) is a «software as a service» cloud service under Art. 3 of Law 2075-IX, so that Arts. 10–11 of that law apply to it. While this is open, a public user is safer acting as if they do.
- Trade secrets and confidential information of private organisations: the reference does not yet hold the Civil Code articles on them, so for a profile without official information the site relies only on the project's rule.
