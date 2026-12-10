<section class="home-hero hf-hero">

<p class="hf-eyebrow">A free starting draft of your Statement of Applicability</p>

# Build an ISMS that meets the law. Then automate it with GRC engineering.

<p class="hf-lead">One ISMS for all your acts, with no duplicated requirements. Go through four steps from “Who you are” to “Where to start” and get an Excel file: which ISO 27001 or NIST CSF controls you need, which provision of which act says so, and which attacks on your sector they protect against.</p>

<p class="home-cta"><a class="btn btn-primary btn-lg" href="#/craft?step=1">Start</a><a class="btn btn-lg" href="#/craft?step=6&s=banks,personal-data">Example for a bank</a></p>
<p class="home-alt">Only need the risk scenarios? <a href="#/craft?step=landscape">Who attacks your sector →</a></p>

<p class="hf-note">You answer a few questions on the first step; the site fills in the rest for you, and you only need to look it over. It takes about a minute, and your answers are not sent anywhere. <span id="home-count"></span></p>

</section>

<ol class="hf-how" aria-label="Four steps">
<li><a href="#/craft?step=about"><span class="hf-how-n">1</span><b>Who you are</b><span>Six questions: what you do, what information you process, whether you run critical infrastructure, cloud and AI, the EU market, a role in cyber incident response.</span></a></li>
<li><a href="#/craft?step=actors"><span class="hf-how-n">2</span><b>What the law requires</b><span>Your regulators, your standard (ISO 27001 or NIST CSF) and the acts that apply to you.</span></a></li>
<li><a href="#/craft?step=landscape"><span class="hf-how-n">3</span><b>Who is attacking you</b><span>Scenarios of attacks on organisations in your sector in Ukraine.</span></a></li>
<li><a href="#/craft?step=soa"><span class="hf-how-n">4</span><b>Where to start</b><span>A Statement of Applicability in Excel: the controls, the provisions of the acts they come from, and the scenarios they protect against.</span></a></li>
</ol>


<div class="hf-pair">
<section class="hf-card hf-problem" aria-labelledby="hf-problem-t">
<h2 class="hf-kicker" id="hf-problem-t">The problem</h2>
<p><b>Hundreds of acts</b> refer to each other and keep changing. A missed requirement is an audit finding; an unnecessary one is wasted money. And the acts do not say which attacks to defend against first.</p>
<ol class="hf-acts">
<li>Law No. 2163-VIII on cybersecurity</li>
<li class="d1">CMU Resolution No. 518: cyber protection requirements for critical infrastructure</li>
<li class="d2">SSSCIP Order No. 75: baseline measures</li>
<li id="home-more"></li>
</ol>
</section>
<span class="hf-arrow" aria-hidden="true">→</span>
<section class="hf-card hf-answer" aria-labelledby="hf-answer-t">
<h2 class="hf-kicker" id="hf-answer-t">The answer: a row of your Statement of Applicability</h2>
<p class="hf-ctl"><span class="hf-ctl-id">A.8.19</span> <span class="hf-ctl-name">Control software installation on operational systems</span></p>
<p class="hf-tags"><span class="hf-tag hf-tag-yes">Applicable: yes</span><span class="hf-tag hf-tag-ai">AI, not yet checked</span></p>
<dl class="hf-row">
<dt>Legal basis</dt><dd><a href="#/sources?act=ua-nbu-95-2017">NBU Resolution No. 95</a>, paras 70, 72–74 of section IV</dd>
<dt>What the act requires</dt><dd>staff without administrator rights cannot install software themselves; only official versions supported by the vendor</dd>
<dt>Which attacks</dt><dd><a href="#/scenarios?id=S7">S7</a>: malware installed as a "protection tool" from an e-mail posing as a cybersecurity authority</dd>
<dt>Where it goes</dt><dd><a href="https://www.cisecurity.org/wp-content/uploads/2020/06/Configuration-Management-Policy.docx" target="_blank" rel="noopener">Configuration Management Policy</a> (CIS template)</dd>
</dl>
</section>
</div>

<section class="hf-sec" aria-labelledby="hf-promise">

<h2 id="hf-promise">Take the starting draft here. What you build from it is up to you</h2>

<p class="hf-sub">Instead of working through the acts from scratch, you check ready-made rows and carry them into your own tool.</p>

<p class="hf-have"><b>Already have an ISMS?</b> Compare your Statement of Applicability with the draft to see which legal requirements it is missing.</p>

<div class="hf-lanes">
<section class="hf-card hf-lane here" aria-labelledby="hf-l1"><h3 class="hf-kicker" id="hf-l1">In Kreslenyk</h3><ol class="hf-steps">
<li><b><a href="#/craft?step=1">Your acts</a></b><span>Which acts apply to you and who your regulator is.</span></li>
<li><b><a href="#/craft?step=landscape">Risk scenarios</a></b><span>Attacks on organisations in your sector in Ukraine, from CERT-UA and researchers' reports: what the attacker exploited and which controls stop them.</span></li>
<li><b><a href="#/craft?step=soa">A draft Statement of Applicability</a></b><span>For each control: whether it is mandatory, under which act, what exactly the act requires, and which scenarios it protects against.</span></li>
<li><b>A list of documents</b><span>Which documents the requirements go into; CIS templates for the basic ones.</span></li>
<li><b><a href="data/ciso-assistant-libraries.zip" download>Libraries for the CISO Assistant GRC platform</a></b><span>Each mapped act as its own framework, already linked to the standards; and the risk scenario library.</span></li>
</ol></section>
<p class="hf-hand"><span class="hf-arrow" aria-hidden="true">→</span><span>check and carry over</span></p>
<section class="hf-card hf-lane" aria-labelledby="hf-l2"><h3 class="hf-kicker" id="hf-l2">In your tool</h3><ol class="hf-steps" start="6">
<li><b>Check</b><span>Check the rows against the acts. Together with the risk assessment (the next step) this is your Statement of Applicability.</span></li>
<li><b>Risk assessment and treatment</b><span>Assess Kreslenyk's scenarios for yourself, add your own and controls beyond the legal minimum. <a href="#/guide?c=risk">Guide</a></span></li>
<li><b>Policies</b><span>From the CIS templates or your own.</span></li>
<li><b>Implementation and GRC engineering</b><span>Controls and automated checks that they work. <a href="#/guide?c=grc">Guide</a></span></li>
<li><b>Review and improvement</b><span>Monitoring, audit, management review.</span></li>
</ol></section>
</div>

<p class="hf-loop"><b>↻ When the acts change,</b> a <a href="#home-updates">new release</a> comes out. Update the library in CISO Assistant and your answers to unchanged requirements stay; in Excel you carry the changes over by hand for now.</p>

<p class="home-cta"><a class="btn btn-primary btn-lg" href="#/craft?step=1">Start</a></p>

</section>

<section class="hf-sec" aria-labelledby="hf-limits">

<h2 id="hf-limits">Limitations</h2>

<div class="hf-card hf-lims">
<div class="hf-lim hf-lim-ai"><h3>Not yet checked by a person</h3><p>Most mappings were prepared and checked by AI. That is good enough to start. Check what you will rely on in front of an auditor against the act.</p></div>
<div class="hf-lim"><h3>Not legal advice</h3><p>Kreslenyk points to where the requirements are written down. The decisions are yours.</p></div>
<div class="hf-lim"><h3>Publicly available requirements only</h3><p>Only requirements from public acts go into the project.</p></div>
<div class="hf-lim"><h3>Few scenarios so far</h3><p>Only from public reports of attacks in Ukraine. A starting point for a risk assessment, not the assessment itself.</p></div>
</div>

</section>

<section class="hf-sec" id="stan" aria-labelledby="hf-status">

<h2 id="hf-status">Project status</h2>

<div class="hf-status">
<div class="hf-card">
<div id="home-review"></div>
<p class="hf-small">Mappings rest only on official texts. Disputed interpretations are recorded in the <a href="#/method#how-the-data-is-updated-and-checked">decision register</a>.</p>
<p class="hf-links"><a href="#/about#data-status">All quality figures</a><a href="#/method">Methodology</a><a href="#/contribute">Help check the mappings</a></p>
</div>
<div class="hf-card"><h3 class="hf-kicker">By sector</h3><div id="home-areas"></div></div>
</div>

</section>

<section class="hf-card hf-updates" id="home-updates" aria-labelledby="hf-upd">
<h2 id="hf-upd">Updates</h2>
<div id="home-changes"></div>
</section>
