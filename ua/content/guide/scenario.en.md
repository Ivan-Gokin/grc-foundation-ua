# How to read a risk scenario

*Covers: ISO/IEC 27001:2022, clauses 6.1.2-6.1.3, 8.2-8.3 · NIST CSF 2.0, ID.RA*

A risk scenario from the [library](#/scenarios) carries what is known about a real attack into a form a risk owner can work with. Each scenario is drafted from a public CERT-UA advisory. The scenarios and their explanations are AI drafts that no person has reviewed yet.

## One sentence, five parts

> [Who] exploits [a weakness] in [a system] to gain [what], affecting [confidentiality, integrity, availability].

- **Threat actor.** Who attacks: a state-affiliated espionage or sabotage actor, financially motivated criminals, or an unattributed actor. Groups are named only in profiles, never in scenarios.
- **Weakness.** A condition in your systems that can be fixed: a mailbox protected by a password alone, an unpatched internet-facing service. Not the attacker's action, but what made it possible.
- **System.** Where it happens: e-mail, the network edge, end-user devices, control systems.
- **Gain.** What the attacker achieves: a foothold, control, information, money or disruption.
- **Control objectives.** Measures (CO1, CO2...), each of which would have prevented or detected this event. Each says what stays open without it, with its ISO/IEC 27001, NIST SP 800-53 and CIS Controls references.

## What a scenario page shows

- **How it unfolded:** the event, with no group or victim named.
- **Weaknesses:** the conditions that made the event possible.
- **Control objectives:** up to eight, only those that would have stopped this event.
- **Explanation** (folded): how the attack unfolds step by step, why these objectives and how they work together, questions for rating likelihood and impact, an example risk register entry, and a link to the source.

## How to apply a scenario

The library deliberately leaves likelihood and impact to you: they depend on your organisation. For each scenario:

1. **Does it apply?** Do you have this system and this weakness? If not, note why and move on.
2. **Likelihood.** Use the questions in the explanation. It rises when your sector is being attacked, when the system is reachable from the internet, when you lack the scenario's objectives, and when another scenario leads into this one (the attack paths in the library).
3. **Impact.** What you would lose: services stopped, data leaked (personal data included), money, legal consequences. Rate it on your own scale, the same one for every risk.
4. **Decide.** Compare the risk level with your risk appetite. If it must come down, start with the objectives you do not yet have; the explanation suggests which come first.
5. **Record it.** Risk, assets, existing controls, rating, treatment, owner. Every explanation has an example; the [cyber risk register](#/craft?step=scenarios) exports to Excel and CISO Assistant.

Scenarios are inputs to a risk assessment, not its result: the same scenario can be a top risk for one organisation and negligible for another.
