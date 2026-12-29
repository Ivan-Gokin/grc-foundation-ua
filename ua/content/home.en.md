<section class="home-hero hf-hero">

<p class="hf-eyebrow">A free starting draft of your Statement of Applicability</p>

# Build an ISMS that reflects legal requirements.

<p class="hf-subline">Next step: automate checking your controls (GRC engineering).</p>

<p class="hf-lead">One ISMS for all your acts, with no duplicated requirements. Say who you are, look over your ISMS topic by topic, and take away an Excel file: which ISO 27001 or NIST CSF controls you need{scen}, which provision of which act says so, and which attacks on your sector they protect against{/scen}{noscen} and which provision of which act says so{/noscen}.</p>

<p class="home-cta"><a class="btn btn-primary btn-lg" href="craft#step=who">Start</a><a class="btn btn-lg" href="craft#step=isms&s=banks,personal-data">Example for a bank</a></p>
{scen}<p class="home-alt">Only need the risk scenarios? <a href="risks#step=landscape">Who attacks your sector →</a></p>{/scen}

<figure class="hf-art"><picture class="on-day"><source media="(max-width: 600px)" srcset="assets/img/hero.en.small.day.svg" width="360" height="424"><img loading="lazy" src="assets/img/hero.en.day.svg" alt="Requirements of different acts go into a mincer, and one list comes out: an ISMS of 16 topics" width="588" height="484"></picture><picture class="on-night"><source media="(max-width: 600px)" srcset="assets/img/hero.en.small.night.svg" width="360" height="424"><img loading="lazy" src="assets/img/hero.en.night.svg" alt="Requirements of different acts go into a mincer, and one list comes out: an ISMS of 16 topics" width="588" height="484"></picture></figure>

</section>

<p class="hf-note">It takes about a minute. Your answers are not sent anywhere.</p>

<ol class="hf-how hf-how-4" aria-label="Four steps">
<li><a href="craft#step=who"><span class="hf-how-n">1</span><b>Who you are</b><span>A few questions: what you do, what information you process, whether you run critical infrastructure.</span></a></li>
<li><a href="craft#step=isms"><span class="hf-how-n">2</span><b>Your ISMS</b><span>Sixteen topics, from leadership to backups: what to do, by when{scen}, which of it is mandatory, and who attacks your sector{/scen}{noscen} and which of it is mandatory{/noscen}.</span></a></li>
<li><a href="craft#step=systems&isms=0"><span class="hf-how-n">3</span><b>Your systems</b><span>NIST SP 800-53 for systems with state, official-use or NATO information. You can start here, without the ISMS.</span></a></li>
<li><a href="craft#step=take"><span class="hf-how-n">4</span><b>Take it away</b><span>A Statement of Applicability in Excel or CISO Assistant: the controls{scen}, the provisions of the acts they come from, and the scenarios they protect against{/scen}{noscen} and the provisions of the acts they come from{/noscen}.</span></a></li>
</ol>


<div class="hf-pair">
<section class="hf-card hf-problem" aria-labelledby="hf-problem-t">
<h2 class="hf-kicker" id="hf-problem-t">The problem</h2>
<p><b>Hundreds of acts</b> refer to each other and keep changing. A missed requirement is an audit finding; an unnecessary one is wasted money.{scen} And the acts do not say which attacks to defend against first.{/scen}</p>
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
<dt>Legal basis</dt><dd><a href="sources#act=ua-nbu-95-2017">NBU Resolution No. 95</a>, paras 70, 76 of section IV</dd>
<dt>What the act requires</dt><dd>staff without administrator rights cannot install software outside the bank's list themselves; only official versions supported by the vendor</dd>
{wip}<dt class="wip">Which attacks</dt><dd class="wip"><em class="wip-badge">in progress</em> malware installed as a "protection tool" from an e-mail posing as a cybersecurity authority: <a href="scenarios">an example scenario</a></dd>{/wip}
{scen}<dt>Which attacks</dt><dd><a href="scenarios#id=S7">S7</a>: malware installed as a "protection tool" from an e-mail posing as a cybersecurity authority</dd>{/scen}
<dt>Where it goes</dt><dd><a href="https://www.cisecurity.org/wp-content/uploads/2020/06/Configuration-Management-Policy.docx" target="_blank" rel="noopener">Configuration Management Policy</a> (CIS template)</dd>
</dl>
</section>
</div>

<p class="hf-more-link">What to do with the draft next, and what stays with your own tool: <a href="about#workflow">from the draft to an ISMS →</a></p>

<section class="hf-sec" aria-labelledby="hf-limits">

<h2 id="hf-limits">Limitations</h2>

<div class="hf-card hf-lims">
<div class="hf-lim hf-lim-ai"><h3>Not yet checked by a person</h3><p>AI prepared the mappings. That is good enough to start, but check what you will rely on in front of an auditor against the act. Then <a href="review#step=pick">share what you found</a>: checking everything is beyond one person.</p></div>
<div class="hf-lim"><h3>Not legal advice</h3><p>Kreslenyk points to where the requirements are written down. The decisions are yours.</p></div>
<div class="hf-lim"><h3>Publicly available requirements only</h3><p>Only requirements from public acts go into the project.</p></div>
{scen}<div class="hf-lim"><h3>Few scenarios so far</h3><p>Only from public reports of attacks in Ukraine. A starting point for a risk assessment, not the assessment itself.</p></div>{/scen}
</div>

</section>

<section class="hf-sec" id="stan" aria-labelledby="hf-status">

<h2 id="hf-status">Project status</h2>

<div class="hf-status">
<div class="hf-card hf-acts-card">
<div id="home-acts"></div>
<p class="hf-small">Mappings rest only on official texts. Disputed interpretations are recorded in the <a href="method#how-the-data-is-updated-and-checked">decision register</a>.</p>
<p class="hf-links"><a href="sources">All acts</a><a href="about#data-status">All quality figures</a><a href="method">Methodology</a></p>
</div>
<div id="home-review"></div>
</div>

</section>
