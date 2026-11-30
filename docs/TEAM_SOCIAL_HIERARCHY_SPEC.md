# Team Social Hierarchy, Captaincy & Voluntary Command — Specification

**Status:** design specification / implementation target. This document does not claim that the system is implemented or integrated into CS:S v34.

## 1. Design principle

Team tactics emerge from the relationships and decisions of individual bots. A captain is an influential teammate, not a hard-coded team controller. Command authority is earned, situational and unevenly accepted.

The game must not manufacture uncertainty by forcing both teams toward one predetermined midpoint or by assigning every bot to a squad automatically. Unpredictable encounters should emerge from independently formed team hierarchies, different levels of trust, personal judgement and incomplete information.

**Core rule:** no bot is required to obey a captain solely because the system labelled that bot as a subordinate.

## 2. Separate concepts

The implementation must keep these concepts distinct:

- **Leadership potential:** how capable a bot is of becoming an informal leader (experience, tactical judgement, communication, composure and demonstrated performance).
- **Perceived authority:** how much a particular teammate accepts that bot's leadership.
- **Trust:** how strongly a bot expects a particular teammate's information and recommendations to be reliable.
- **Relationship:** the broader interpersonal disposition between two bots. It can include respect, affinity, rivalry, resentment and prior cooperation.
- **Competence confidence:** how confident a bot is in a teammate's judgement for a particular situation or role.
- **Obedience / willingness to coordinate:** the current decision to follow a particular order. It is contextual, not a permanent subordinate flag.

These values must not be collapsed into one global team-trust number. Trust and authority are directional: A may trust B while B does not trust A.

## 3. Emergent captain selection

1. At an appropriate team decision point, bots evaluate potential leaders from teammates they can reasonably know about.
2. Candidate evaluation uses available evidence: observed tactical decisions, successful coordination, communication quality, composure under pressure, experience and the candidate's existing relationships.
3. The candidate with the highest abstract score is not automatically made an absolute commander. The team may converge around one leader, show divided support, or have no widely accepted captain.
4. The identity and acceptance of a captain can change during a match or between rounds as evidence and relationships change.
5. Do not select a captain using a fixed random 50/50 rule. Any variation must arise from individual differences, uncertain evidence and context, not an arbitrary coin flip.
6. If multiple candidates have similar support, preserve the possibility of competing informal leaders or loosely coordinated groups rather than forcing an artificial tie-break into universal obedience.

A captain may propose plans, communicate priorities and coordinate willing teammates. The captain does not gain omniscient knowledge or direct control over bot movement.

## 4. Individual trust and voluntary following

Each bot evaluates each potential captain and relevant teammate independently.

A bot's decision to follow an order should consider:

- its trust in the issuing bot;
- perceived authority and respect;
- the issuer's demonstrated competence in this type of situation;
- the order's tactical value based on the receiving bot's own knowledge;
- immediate danger, health, equipment, role and objective;
- whether the order conflicts with a stronger personal judgement or a more urgent objective;
- current morale, stress and relationship history.

Possible outcomes include:

- **Follow:** execute the order as understood.
- **Follow with adaptation:** preserve the intent but choose a safer or more suitable route/position.
- **Partial support:** assist the plan without abandoning an existing responsibility.
- **Delay / verify:** seek confirmation or additional information when the situation allows.
- **Disagree / act independently:** choose another tactically valid action.
- **Counter-propose:** communicate an alternative when communication and time permit.

Disagreement is not automatically a bug, betrayal or irrational behaviour. A bot can respect a captain and still reject one specific order.

## 5. Organic distribution of teammates

Team membership in a tactical subgroup must emerge from voluntary coordination, relationships, role suitability and current objectives. Do not pre-assign a fixed percentage of bots to the captain or distribute followers evenly by script.

A captain's plan can therefore produce:
- a cohesive group where most teammates voluntarily coordinate;
- a smaller trusted group while others pursue independent tasks;
- multiple informal groups influenced by different leaders;
- a temporary split caused by disagreement, danger or conflicting objectives;
- a team with no effective captain.

The system must not force all bots to converge on one central map point. A shared objective or callout is information to evaluate, not a teleport-like tactical command. Routes and positions remain individual decisions informed by navigation, threat evidence, role and team coordination.

## 6. Tactical planning and shared information

The captain can communicate an intention, target area, timing or priority. The order must contain only information the captain could reasonably possess and communicate.

Recipients must not receive hidden enemy positions, unseen routes or other omniscient state through the command system. Each recipient combines the received information with its own perception and memory.

The tactical planner should support distributed intent: a main push, flank, cover, observation, delayed support or independent objective action can coexist when bots choose these roles. These are possible behaviours, not mandatory fixed slots.

If both teams independently choose the same important area, a concentrated encounter is allowed. It must be a consequence of their decisions and information, not a forced 50/50 event or a universal midpoint rule.

## 7. Relationship and trust evolution

Relationships and trust evolve from events that the bot can observe or reliably learn about, including:

- whether a teammate's callouts were accurate;
- whether plans led to useful outcomes;
- whether a teammate protected, supported or abandoned the bot;
- whether a teammate repeatedly made reckless or well-judged decisions;
- whether coordination succeeded under pressure;
- whether the teammate's actions were consistent with their stated intent.

Changes must be gradual and bounded. One lucky outcome must not instantly create absolute loyalty; one failed plan must not erase all prior trust. Distinguish bad luck from poor judgement when the available evidence allows it.

Memory must be scoped and affordable: retain compact, relevant summaries rather than unbounded event histories. The system must work when evidence is incomplete.

## 8. Personality differences

Personality affects how bots interpret and act on the same social evidence. Examples include:
- highly independent bots requiring stronger reasons to follow;
- loyal bots more willing to support a trusted leader;
- cautious bots verifying risky orders;
- assertive bots more likely to propose alternatives;
- inexperienced bots relying more on respected teammates;
- pragmatic bots following plans only while the perceived tactical value remains positive.

Personality must bias decisions, not lock a bot into a single behaviour. Avoid caricatured, deterministic roles.

## 9. Failure cases and safeguards

- **No accepted captain:** bots continue using individual tactical brains and local coordination; they do not freeze or wait for a commander.
- **Captain unavailable / dead / disconnected from the situation:** authority can weaken and another leader may emerge from current evidence; do not instantly transfer absolute command to a fixed rank.
- **Conflicting orders:** resolve using local urgency, objective priority, trust, authority and the bot's own judgement; log the reason.
- **Bad or impossible order:** the recipient may adapt or refuse; never disable navigation or survival logic to enforce obedience.
- **Repeated leader failure:** reduce confidence gradually and allow authority to shift.
- **One dominant bot:** prevent a permanent leader lock; leadership remains contestable and situation-dependent.
- **Coincidental convergence:** allow it naturally, but do not make it the default outcome of every round.
- **No social data yet:** use cautious individual judgement and available tactical rules; do not fabricate a detailed relationship history.

## 10. Diagnostics and test requirements

Every command decision should be explainable in a compact diagnostic record:

- issuer and recipient;
- order intent and relevant context;
- recipient's trust / authority / competence estimates used;
- personal tactical factors considered;
- decision outcome (follow, adapt, partial, delay, refuse, counter-propose);
- concise reason codes;
- subsequent observable outcome and whether it should update trust.

Required scenarios:
1. High-trust team where most bots coordinate voluntarily.
2. Low-trust captain whose order is followed by only a few teammates.
3. Two informal leaders with different groups of supporters.
4. Respected captain whose dangerous order is rejected by a cautious bot.
5. Independent bot that supports the objective without following the captain's route.
6. Captain's successful decisions gradually increase trust.
7. Repeated poor judgement gradually weakens authority.
8. Captain death or loss of contact without a forced instant transfer.
9. Two teams independently choose the same area, creating a natural concentrated encounter.
10. Two teams choose different plans and create a multi-directional engagement.

Acceptance criteria:
- No global rule forces all bots to obey a captain.
- No fixed 50/50 random event is used to create the central encounter.
- No fixed automatic follower allocation or mandatory squad composition is used for social command.
- Directional relationships can differ between pairs of bots.
- Bots without an accepted captain remain tactically active.
- Orders do not grant recipients information unavailable to the issuer.
- The same order can produce different responses from different bots for explainable reasons.
- Diagnostics expose why each bot followed, adapted or rejected an order.
- Social decisions coexist with individual survival, navigation and objective logic.

## 11. Architecture and implementation boundary

Implement this as an engine-independent social/command decision layer in the portable C++ gameplay core. Keep Source engine interaction in the game adapter. The layer consumes bounded perception, memory, personality, relationship and tactical-context inputs and returns decisions/intents; it must not depend on Source headers.

Integrate with the existing tactical decision brain and probabilistic callout-trust concepts without replacing them with a second competing command system. Reuse shared evidence and decision diagnostics where possible.

This is a target design. Do not mark any item complete until code exists, automated tests pass, and the relevant behaviour is verified in-game in the CS:S v34 integration.

## 12. Mandatory development requirement and scheduling

**This system is a mandatory part of the planned bot-AI work, not an optional enhancement or a deferred nice-to-have.** When development reaches the stage of implementing or substantially revising bots' team behaviour, tactical command, coordination, leadership, or group movement, this specification must be brought into the active implementation plan and implemented as part of that work.

Before declaring the relevant bot-AI milestone complete:
- implement the social relationship, emergent captain selection, directional trust and voluntary command-response foundations described here;
- connect those foundations to the bots' tactical decisions so that leadership and trust have observable gameplay effects;
- implement the diagnostics and automated scenarios in Section 10 to the extent supported by the engine-independent core;
- verify the behaviour in the game integration, including cases of partial obedience, disagreement and multiple informal leaders;
- update this specification with actual implementation status and evidence. Do not mark design-only items as complete.

Do not attempt to implement this prematurely while the project is working on unrelated systems. Preserve it as a required dependency for the appropriate bot-AI development phase. If the bot architecture changes, adapt the integration details without dropping the design principles or acceptance criteria in this document.
