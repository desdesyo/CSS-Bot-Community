# TSBO — Unified Game Brain / Implementation Target

**Date:** 2026-12-29  
**Status:** IMPLEMENTATION_AUTHORIZED — consolidated design and engineering contracts are ready for staged implementation.  
**Project:** `desdesyo/CSS-Bot-Community`  
**Branch:** `claude/tactical-smart-bots-overhaul-blueprint`

**Engineering contract:** [TSBO_ENGINEERING_ARCHITECTURE_AND_CONTRACTS.md](TSBO_ENGINEERING_ARCHITECTURE_AND_CONTRACTS.md)  
**Fixed implementation sequence:** [TSBO_FIXED_IMPLEMENTATION_BACKLOG.md](TSBO_FIXED_IMPLEMENTATION_BACKLOG.md)  
**Director decision register:** [TSBO_DIRECTOR_DECISION_REGISTER.md](TSBO_DIRECTOR_DECISION_REGISTER.md)  
**Claude execution handoff:** [CLAUDE_UNIFIED_GAME_BRAIN_HANDOFF.md](CLAUDE_UNIFIED_GAME_BRAIN_HANDOFF.md)

## 0. Purpose and authority

This document consolidates the systems discussed and recovered on 2026-12-29 into one coherent game-brain target for Claude.

It is a systems contract and integration map, not a claim that the mechanics are implemented. User-confirmed requirements are marked **CONFIRMED**. Historical code/old contracts are **LEGACY EVIDENCE**. Suggestions and implementation details that still need a decision are **OPEN / PROPOSED**.

**Implementation boundary:** ChatGPT has completed the baseline repository/PR audit and published the fixed architecture, data contracts, implementation backlog and executor handoff. Claude must implement the specified stages without redesigning or making gameplay decisions. Genuine blockers are reported to ChatGPT. Do not merge this feature branch into MAIN without explicit approval.

## 1. The central game-brain model

The game must not be a collection of isolated bot features. Every bot is an individual agent that acts from bounded information and personal state, while participating in a team that can form leadership, social groups and shared plans.

At a high level, the decision loop is:

1. **Perceive:** collect only locally available visual, audio, gameplay and communicated observations.
2. **Update memory:** store compact events, source/provenance, freshness, confidence and contradictions.
3. **Assess self:** evaluate health, equipment, money, role, position, objective, risk, personality and current state.
4. **Assess others:** update directional trust, competence confidence, authority, relationship, reputation and suspicion from evidence the bot can know.
5. **Interpret team intent:** receive captain/teammate plans as information and proposals, not absolute commands.
6. **Generate options:** tactical actions, support, regrouping, objective work, purchase/aid/deployment, independent action.
7. **Arbitrate:** combine own tactical assessment, relationship to the issuer/captain and personal traits/state. The bot itself chooses.
8. **Act through the engine adapter:** navigation, combat, communication, purchases and deployment.
9. **Observe outcomes:** distinguish intent, decision quality and outcome; update memory/social/economy only from relevant evidence.
10. **Explain:** emit compact reason codes and replayable diagnostics.

This loop is a conceptual contract. Claude may propose a different internal planner (utility, BT, GOAP, hierarchical or hybrid) if it preserves the behavioural requirements and demonstrates why the alternative is better.

## 2. Individual bot identity, state and decision arbitration

**CONFIRMED direction:** each bot's final decision emerges from interaction of three factors:

- its own tactical assessment of available evidence, objective, danger, resources and options;
- its relationship to the captain/issuer, including trust, accepted authority, competence confidence and willingness to coordinate;
- its personal state and traits, including confidence, fear, impulsivity, self-preservation, risk tolerance and willingness to delegate responsibility.

These factors are not necessarily a simple weighted sum. Their influence can vary by context. No fixed formula, weights, probabilities or thresholds are approved yet.

Keep stable traits separate from temporary state. Impulsivity is not fear: impulsivity can shorten/skip analysis under pressure; fear changes perceived danger and survival priorities. Personality biases behaviour but must not hard-lock it.

Possible outcomes include follow, adapt, partial support, delay/verify, refuse/act independently, retreat, or counter-propose. These are contextual results, not quotas or random coin flips.

Examples to preserve:
- a confident bot that judges a plan unsafe and distrusts the captain may refuse or counter-propose;
- an uncertain bot that trusts a competent captain may deliberately delegate responsibility;
- a fearful bot may delay, reroute or retreat from perceived excessive danger;
- a trusted captain's order may still be overridden when the bot detects an urgent threat or objective need.

A random/impulsive component may exist only when bounded by personality, perception, context and state. Behaviour must remain explainable, not look broken.

## 3. Social graph, leadership and informal groups

**CONFIRMED target from current social specification:**

Keep these dimensions distinct and directional (A→B can differ from B→A):
- leadership potential;
- perceived authority;
- trust in information/recommendations;
- broader relationship/rapport (respect, affinity, rivalry, resentment, history);
- competence confidence, potentially situation/role-specific;
- current willingness to obey/coordinate.

A captain is an influential teammate, not an absolute commander. Leadership emerges from evidence: tactical judgement, coordination, communication, composure, experience and relationships. Captain identity/acceptance can change as evidence changes. No fixed 50/50 midpoint event, fixed follower quota, forced even split or permanent leader lock.

Social subgroups emerge organically through voluntary coordination, relationships, role suitability and current objectives. Possible outcomes include one cohesive group, a small trusted group, multiple informal groups, temporary splits, or no accepted captain. Bots without a captain remain active.

A command conveys only what its issuer could know and communicate. It does not grant hidden enemy positions or omniscient state. Shared intent is not a teleport or forced convergence command.

Responses to a plan may differ between bots for explainable reasons. Disagreement is not automatically betrayal or a bug.

## 4. Betrayal, suspicion and reputation

**CONFIRMED design direction, detailed mechanics OPEN:**

Covert disloyalty may appear as a sustained strategy or pattern, not only direct friendly fire. Possible behaviours include repeated failure to help when able, withholding cover, self-serving isolation, provoking conflict, distorting callouts, harmful economic choices, creating or worsening debt, or (if game rules and engine support allow) transferring resources/equipment to opponents.

No single bad outcome or refusal proves betrayal. Distinguish:
- fear or self-preservation;
- lack of information;
- inability to help;
- tactical disagreement;
- honest mistake/bad luck;
- selfishness;
- deliberate sabotage.

Other bots accumulate suspicions only from observations or information they could have received. They can disagree about the same teammate. Suspicion is not proof; source trust is not truth. Reconciliation and trust recovery are open design questions.

**OPEN:** whether disloyalty is an initial trait, acquired strategy or both; intentional vs emergent sabotage; evidence thresholds; accusation consequences; recovery; allowed sabotage boundaries.

## 5. Perception, memory, communication and shared intelligence

**CONFIRMED principles:**

- No omniscience, wallhack or instant global synchronization.
- Bots can share contacts, last-known positions/directions, gunshots/footsteps/sounds, dangerous areas, ally deaths/lost contact, suspicious activity, objective state and requests to investigate.
- Messages may be delayed, lost, incomplete, misunderstood or not relayed.
- A recipient is not an eyewitness just because it received a message.
- Different bots can hold different confidence/freshness and disagree.
- Store, as applicable: source, relay chain, event time, receive time, acquisition method, location/direction precision, confidence, freshness/age, confirmations and contradictions.
- Multiple relays of the same original callout are not independent confirmations.
- Trust in source and truth of message are separate.

Memory must be bounded and useful, not an unlimited event log. Preserve enough provenance to explain later decisions and social updates.

## 6. Tactical decision system

The tactical brain evaluates objective, threats, local information, health/armour, equipment, position, routes, time, teammates, role, money and personal risk. It can consider actions such as advance/push, hold, cover, retreat, trade, support fire, flank/rotate, defend, retake, plant/defuse, regroup, investigate, assist or act independently.

The exact planner and scoring model are **OPEN** for Claude's architecture proposal. It must handle uncertainty and stale evidence, avoid omniscient target selection, preserve navigation/survival logic even when commands conflict, and not force all bots to a central map point.

Tactical roles are contextual, not mandatory fixed slots. The team may distribute main push, flank, cover, observation or objective work when individual bots choose those actions.

## 7. Minimap and spatial intelligence

The minimap is a team-knowledge display, not an omniscient radar. It shows only what the player/team has perceived or legitimately received.

### 7.1 Contact/event markers
Support distinct meanings:
- confirmed enemy/contact;
- last known enemy position;
- probable enemy region;
- last known direction/movement;
- sound/gunfire/sensor cue without visual confirmation;
- area to investigate;
- recent important event;
- allies/groups and available tactical information;
- objective state.

Never display estimates as exact current positions. A lost contact ages and becomes less precise; it must not remain live-tracked.

### 7.2 Unknown flashlight source
**CONFIRMED:** when a player/bot sees light in darkness but cannot identify its source or how many people may be there, show a temporary flashlight/unknown-light point of interest. It is not a confirmed enemy. Its location precision reflects the observation. Independent sightings may increase confidence that light was seen, but do not reveal source/number. On investigation or later confirmation, update/replace it while preserving provenance; otherwise it fades/disappears. Exact TTL OPEN.

### 7.3 Event halo lifecycle
**CONFIRMED visual direction:**
- new event: bright orange gradient halo;
- aging: smoothly orange → yellow;
- stale: grey, then halo and icon fade away;
- confirmed: red halo; if identified as enemy, icon becomes enemy;
- enemy lost from sight: enemy icon changes to purple last-known-contact/danger status, with freshness halo that fades;
- checked and no threat found: green result retained temporarily as “clear at time checked”, then disappears.

Partial evidence (sound/movement only) must not auto-promote to confirmed enemy. Smooth transitions, no constant flashy pulsing. Durations and fade rates OPEN.

### 7.4 Unified spatial colour field
**CONFIRMED and supersedes any proposal for three independent brushes/layers:**

- At every round start, the entire map is a subtle purple baseline.
- Purple means neutral uncertainty / not sufficiently observed; it does not mean an enemy is confirmed everywhere.
- Locally and smoothly transition purple → red where enemy activity is confirmed/recently confirmed.
- Locally and smoothly transition purple → green where allies genuinely observed/checked the area without finding a threat.
- Red is not live tracking. After contact loss and aging, red returns toward purple.
- Green is not permanent safety. As checks age, green returns toward purple.
- Use geometry, facing direction, line of sight and obstacles. Merely passing nearby does not clear hidden corners/rooms/areas behind obstacles.
- Fresh confirmed threat must not be hidden by old green evidence; resolve overlaps by time and spatial intersection.
- Unverified signals, lost contacts and probable routes remain purple unless there is enough evidence to turn red.
- The field is one continuous assessment layer; it must not obscure map geometry, icons, routes or objectives.
- Reset the entire spatial field to purple at each new round. Prior round red/green field does not carry over.

All durations, radii, blend rates, opacity, evidence thresholds and overlap formulae remain OPEN. Do not invent final numbers.

## 8. Social overhead markers for ordinary allied bots

**CONFIRMED visual/behaviour contract:**

Role symbols:
- 👑 leader;
- 🫂 supporter;
- 👥 independent;
- 🔗 mediator/connector;
- 👿 opponent (challenges player decisions/competes for influence; not automatically traitor);
- 👽 unknown/unclassified (not enemy).

Each ordinary allied bot has its role icon with a glowing ring halo. Icon/halo are visible at all times and through walls/obstacles so the player can locate allies. Approximate vertical placement is 1.5–2 head heights above the bot. Size is dynamic: readable at distance, compact at close range and in combat to reduce obstruction.

Halo colour represents the observing player's trust toward that bot, with a smooth RGB gradient; exact thresholds/palette remain OPEN. Social role and trust are separate signals. Known group membership, if displayed, is separate too. Do not expose hidden intentions or secret alliances beyond what the player knows.

No constant or every-second pulsing. Pulse only for meaningful social events/decisions when context justifies it.

**Exclusions:** Support Juggernaut and Support Squad do not receive these overhead social role markers. This does not automatically decide how support units appear on the minimap.

## 9. Economy, purchases, debt and voluntary aid

**Recovered concept, not a fully approved economic design.** Treat the standard CS:S money system and existing code as the first integration target to audit. Avoid building a parallel wallet without proving it is needed.

The economy should eventually account for individual funds, purchases, income/rewards/penalties, possible credit/debt, voluntary teammate aid, personal needs and consequences for relationships. Debt is not the same as low trust; a bot in debt is not automatically an outcast. A bad outcome is not automatically a bad decision. Help should consider relationship, available funds, personal needs, risk and voluntariness.

Historical prototype values/rules are **LEGACY REFERENCE ONLY**, not approved balance:
- credit floor −$3,000;
- automatic debt repayment from positive income;
- premium purchase block while in debt;
- historical reward/penalty values;
- CT equal-share debt settlement and disabled T-side settlement;
- social pressure after 3+ bad decisions in 5 rounds when debt is also present;
- cooperation factor 0..1.

Claude must inspect current MAIN and legacy branch before proposing an economic model. Test double rewards, farming, exploits, snowballing, event replay/idempotency and CT/T symmetry. Exact wallet persistence, credit limits, repayment, purchase restrictions, rewards, penalties and aid rules are OPEN.

## 10. Ordinary Support Squads

Ordinary support is a purchasable auxiliary combat unit for CT or T. It follows its buyer/caller and supports rather than replacing the main team. It is not the Juggernaut and must not inherit Juggernaut gates.

**LEGACY CONTRACT RECOVERED:**
| Tier | Price | Composition | Intended role |
|---|---:|---|---|
| Recon | $1,000 | 1 sniper | Recon / long-range support |
| Tactical | $3,000 | 1 assault | Close/mid-range combat support |
| Squad | $9,000 | 2 snipers + 2 assault (4 total) | Mixed support group |

Old purchase commands: `cssbc_support 1/2/3` respectively. The old contract says units follow the buyer. Failed spawn costs nothing; partial squad spawn is charged proportionally to units actually created. Transaction must be atomic/idempotent; no double charge. Exact proportional integer rounding must not favour the system.

Prototype HP values (Recon sniper 100; Tactical assault 125; Squad sniper 75 and assault 100) are legacy evidence, not final balance.

Target behaviour: owner binding and cleanup; avoid blocking owner/teammates; no teleporting into owner/geometry; use navigation and safe positions; engage only from available information; sniper maintains suitable range/line of fire; assault supports close/mid-range advance; do not prevent normal bots completing round objectives.

**OPEN:** exact eligibility gates/death requirements; sniper unlock threshold; active limits; repeat purchase; cooldown; lifetime; owner death/disconnect; round/team-change cleanup policy; exact model-to-tier mapping; whether current slot model still uses normal bot slots. Do not invent or import Juggernaut gates.

## 11. Support Juggernaut — separate global system

**CONFIRMED:**
- Either CT or T can call one.
- At most one active Juggernaut across both teams at any time.
- Requires at least 3 allied deaths.
- At least 3:30 must have elapsed from round start.
- Caller (player or bot) must have $16,000 available.
- After any call, shared cooldown applies to both teams for 3 full rounds.
- Cooldown is provisional and may be increased to 5–6 full rounds after testing.
- Spawn location is selected tactically from actual allied team positions.

Juggernaut has its own global lifecycle/state machine. It is not the fourth ordinary support tier and is excluded from ordinary allied overhead social markers. Other lifecycle, armour/health, weapon, death/round transition, and exact spawn scoring details require audit or further decisions.

## 12. Cross-system contracts — how the brain stays unified

1. **Perception → memory → communication → map:** the same evidence/provenance model should drive bot knowledge and map presentation. The map must not know more than the team.
2. **Social graph → command arbitration:** trust/authority/competence influence willingness to coordinate, but never override local survival/objective logic absolutely.
3. **Tactical outcomes → social learning:** update relationships from observed evidence and decision context, not raw win/loss alone.
4. **Economy → personal decisions/social aid:** money and debt affect options and willingness to help, but must not become a proxy for loyalty or competence.
5. **Support deployment → tactical planner:** purchased support is a resource the planner can coordinate; it is not the same as an organically formed social subgroup.
6. **Support ownership → lifecycle:** owner binding, spawn, navigation, death and cleanup are engine-facing facts, while tier/cost rules remain portable.
7. **Juggernaut → global deployment arbitration:** CT/T requests compete for one shared global slot and cooldown; ordinary squad purchases remain independent.
8. **Minimap field → evidence state:** purple/red/green field derives from evidence and freshness; event halos are separate icon-level status indicators.
9. **Diagnostics → every system:** record what the bot knew, source/age/confidence, options considered, social/economic factors, decision, reason codes and outcome.

## 13. Recommended architecture boundary (Claude may improve)

Suggested modules, subject to audit:
- Perception Snapshot / Event Intake;
- Evidence & Provenance Store;
- Bounded Memory;
- Bot Profile / Personality & State;
- Tactical Evaluator / Planner;
- Social Graph & Reputation;
- Leadership / Team Intent;
- Order Response / Decision Arbitration;
- Communication & Shared Intelligence;
- Minimap Evidence Projection;
- Economy Ledger / Purchase Planner / Aid;
- Ordinary Support Controller;
- Juggernaut Global Controller;
- CS:S v34 Engine Adapter;
- Diagnostics / Scenario Replay / Test Harness.

Prefer portable engine-independent decision logic with bounded inputs/outputs and a thin CS:S v34 adapter for real entities, events, money, slots, navigation, spawn and lifecycle. But this is a recommendation, not an immutable architecture. Claude must audit existing MAIN and avoid duplicating existing systems.

## 14. Required audit and implementation sequence

Before major implementation, Claude publishes a GitHub package containing:
1. current MAIN/runtime repository audit;
2. mechanics map and existing-code ownership map;
3. conflicts/gaps against this target and current specs;
4. architecture proposal (may differ from the suggested modules);
5. staged roadmap;
6. decision log containing only blocking unresolved choices;
7. risk register (runtime, performance, exploits, deadlocks, balance);
8. test/evidence plan.

After review, implement in small stages, likely:
A. perception/evidence/provenance + diagnostics foundations;
B. individual tactical decision loop;
C. social graph, emergent leadership and voluntary command arbitration;
D. shared communication and minimap projection;
E. economy/purchase/aid model after economic decisions are approved;
F. ordinary support lifecycle and behaviour;
G. Juggernaut global controller;
H. cross-system scenarios, balance and target runtime verification.

Claude can recommend another order based on code dependencies. Each stage needs acceptance criteria, coherent commits, automated tests, integration tests and actual CS:S v34 runtime evidence. A portable build or unit test alone is not proof of gameplay completion.

## 15. Mandatory behavioural test families

- same command, different bot responses explained by personality, state, trust and local evidence;
- no accepted captain and bots remain active;
- multiple informal leaders / divided groups;
- order conflicts with urgent threat or objective;
- stale/false/contradictory callouts and delayed relay;
- duplicate relays not treated as independent evidence;
- enemy contact lost, probable area decays without live tracking;
- flashlight observed but source unknown;
- genuine visible area clears green; occluded space stays purple;
- confirmed threat turns red; old red/green returns to purple; new round resets purple;
- role halo visible through geometry, shrinks nearby, no constant pulse;
- no hidden intent leaked through markers;
- debt does not equal disloyalty; bad outcome does not equal bad decision;
- aid is voluntary and considers giver's own needs;
- support zero/partial/full spawn and correct charge; follow-owner/navigation/lifecycle;
- CT/T Juggernaut race, shared active slot, shared cooldown and tactical spawn;
- all systems operate without granting omniscience or freezing when social leadership is absent.

## 16. Open decisions register

Do not silently invent:
- planner type and arbitration math/weights;
- stable trait set and state variables;
- suspicion evidence model and recovery/accusation rules;
- communication range, latency, loss and relay limits;
- memory retention and event TTLs;
- map halo TTL, colour blend, opacity, spread/radius and overlap algorithm;
- social halo RGB thresholds/palette;
- economy wallet/persistence/credit/debt/repayment/rewards/penalties/aid;
- ordinary support eligibility, sniper unlock, active limits, cooldown, lifetime and owner-death behaviour;
- final support HP/balance and model mapping;
- Juggernaut full lifecycle/health/armour/spawn scoring beyond confirmed rules;
- exact CS:S v34 adapter/runtime availability and slot constraints.

## 17. Source documents

- [Current social hierarchy specification](https://github.com/desdesyo/CSS-Bot-Community/blob/main/docs/TEAM_SOCIAL_HIERARCHY_SPEC.md)
- [Ordinary Support Squads specification](https://github.com/desdesyo/CSS-Bot-Community/blob/main/docs/SUPPORT_SQUADS.md)
- [TSBO Blueprint](https://github.com/desdesyo/CSS-Bot-Community/blob/claude/tactical-smart-bots-overhaul-blueprint/docs/TACTICAL_SMART_BOTS_OVERHAUL_BLUEPRINT.md)
- [Decision arbitration and covert betrayal](https://github.com/desdesyo/pamyat/blob/main/TSBO_DECISION_ARBITRATION_AND_COVERT_BETRAYAL.md)
- [Minimap and shared intelligence](https://github.com/desdesyo/pamyat/blob/main/TSBO_MINIMAP_AND_SHARED_INTELLIGENCE.md)
- [TSBO long-term memory index](https://github.com/desdesyo/pamyat/blob/main/TACTICAL_SMART_BOTS_OVERHAUL.md)

**Implementation status:** design-only. This document does not claim that any of these systems are implemented or verified in CS:S v34.
