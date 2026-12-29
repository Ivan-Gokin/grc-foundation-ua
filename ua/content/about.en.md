# About

<p class="chapter-lead">Compliant ISMS Kreslenyk is an open reference of cybersecurity requirements for organisations operating in Ukraine. It answers three questions: which acts apply to me, what exactly they require, and which controls of a standard meet those requirements. It is used by security leads, compliance specialists, auditors and consultants, and by anyone building an information security management system.</p>

<h2 id="workflow">From the draft to an ISMS</h2>

<div class="hf-scheme">

<p class="hf-sub">Take the starting draft here; what you build from it is up to you. Instead of working through the acts from scratch, you check ready-made rows and carry them into your own tool.</p>

<p class="hf-have"><b>Already have an ISMS?</b> Compare your Statement of Applicability with the draft to see which legal requirements it is missing.</p>

<div class="hf-lanes">
<section class="hf-card hf-lane here" aria-labelledby="hf-l1"><h3 class="hf-kicker" id="hf-l1">In Kreslenyk</h3><ol class="hf-steps">
<li><b><a href="craft#step=who">Your acts</a></b><span>Which acts apply to you and who your regulator is.</span></li>
{wip}<li class="wip"><b><a href="scenarios">Risk scenarios</a> <em class="wip-badge">in progress</em></b><span>Who attacks organisations in Ukraine, what the attacker exploits and which controls stop it. One example so far.</span></li>{/wip}
{scen}<li><b><a href="risks#step=landscape">Risk scenarios</a></b><span>Attacks on organisations in your sector in Ukraine, from CERT-UA and researchers' reports: what the attacker exploited and which controls stop them.</span></li>{/scen}
<li><b><a href="craft#step=isms">A draft Statement of Applicability</a></b><span>For each control: whether it is mandatory, under which act{scen}, what exactly the act requires, and which scenarios it protects against{/scen}{noscen} and what exactly the act requires{/noscen}.</span></li>
<li><b>A list of documents</b><span>Which documents the requirements go into; CIS templates for the basic ones.</span></li>
<li><b><a href="data/ciso-assistant-libraries.zip" download>Libraries for the CISO Assistant GRC platform</a></b><span>Each mapped act as its own framework, already linked to the standards{scen}; and the risk scenario library{/scen}.</span></li>
</ol></section>
<p class="hf-hand"><span class="hf-arrow" aria-hidden="true">→</span><span>check and carry over</span></p>
<section class="hf-card hf-lane" aria-labelledby="hf-l2"><h3 class="hf-kicker" id="hf-l2">In your tool</h3><ol class="hf-steps" start="6">
<li><b>Check</b><span>Check the rows against the acts. Together with the risk assessment (the next step) this is your Statement of Applicability.</span></li>
<li><b>Risk assessment and treatment</b><span>{scen}Assess Kreslenyk's scenarios for yourself, add your own and controls beyond the legal minimum.{/scen}{noscen}Assess your organisation's risks and add controls beyond the legal minimum.{/noscen} <a href="guide#c=risk">Guide</a></span></li>
<li><b>Policies</b><span>From the CIS templates or your own.</span></li>
<li><b>Implementation and GRC engineering</b><span>Controls and automated checks that they work. <a href="guide#c=grc">Guide</a></span></li>
<li><b>Review and improvement</b><span>Monitoring, audit, management review.</span></li>
</ol></section>
</div>

<p class="hf-loop"><b>↻ When the acts change,</b> a <a href="subscribe">new release</a> comes out. Update the library in CISO Assistant and your answers to unchanged requirements stay; in Excel you carry the changes over by hand for now.</p>

<p class="home-cta"><a class="btn btn-primary btn-lg" href="craft#step=who">Start</a></p>

</div>

## Who is who in the national cybersecurity system

<div id="about-ncs"></div>

## Disclaimer

This is a reference tool, not legal advice. Applicability and mappings are the authors' opinion. Check conclusions against the official texts.


## Cooperation and feedback

The project is built and maintained by **Ivan Gokin**. How to report errors, suggest acts, review mappings or work together: [How to contribute](contribute).

## Privacy

The site collects no data about you or your organisation: there is no sign-up, no analytics, no cookies and no third-party scripts; every file of the site is loaded from the site itself.

- **The questionnaire** asks about your organisation only to set the filters. The answers go into the part of the page address after the "#" sign, which the browser does not send to the server, and are not stored anywhere else.
- **Filters and downloads** run in your browser: tables and files are made on your device.
- **Your browser remembers** only the language and the colour theme.
- **The "Report" button** in the top right corner opens a form on GitHub with the address of the current page, filters included. Nothing is sent until you create the report yourself, and you can edit the address.
- The site is hosted on **GitHub Pages**. Like any host, GitHub may record technical request data (including the IP address) under its [privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

## Licence

The data and texts are under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), the code under [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0): you may use, change and share all of it, including commercially; for the data, credit the source. How to credit it and the status of third-party material (including ISO texts, which are not reproduced) are in the [README](https://github.com/isms-kreslenyk/isms-kreslenyk.github.io#licence).

## Data for analysis

The normalised tables [provisions.csv](data/provisions.csv) and [mappings.csv](data/mappings.csv) join on `provision_id`: the fields and an example are in the [Methodology](method#the-format-for-analysis-provisionscsv--mappingscsv). The acts' pages without JavaScript, with a permanent link to each provision, are in the [list of acts](en/laws/); the data is described for AI agents in [llms.txt](llms.txt).

## Data status

How complete, checked and current the data of this release is; computed from the repository (`engine/scripts/quality.py`), with no visitor data.

<div id="about-quality"></div>

## Mapping roadmap

<div id="about-roadmap"></div>

## Plans

<div id="about-plans"></div>
