# TSBO — Engineering Architecture & System Contracts

**Date:** 2026-12-29  
**Status:** IMPLEMENTATION_BLUEPRINT  
**Authority:** user = product director; ChatGPT = system architect/orchestrator; Claude = implementation executor.  
**Target:** portable C++17 core for the CS:S v34-compatible Source project, with a separately verified game-side adapter.

## 1. Authority and non-discretion rule

This file is the engineering contract. The companion Unified Game Brain target defines gameplay intent; this file defines how the systems are to be built and connected.

- The user is the sole product director and approves changes to gameplay intent.
- ChatGPT owns system design, decomposition, technical decisions, acceptance criteria, integration review and task orchestration.
- Claude implements the exact design and reports evidence. Claude is not the product designer and is not authorized to reinterpret, simplify, replace, reprioritize or silently omit requirements.
- Claude may make routine local coding choices only when they do not change externally observable behaviour, data contracts, architecture boundaries or acceptance criteria.
- If an implementation detail is blocked or contradicts the source contract, Claude must stop at that boundary, report the exact conflict and wait. It must not choose an alternative architecture or gameplay rule.
- Suggestions from Claude are comments for ChatGPT/user review, never automatic design changes.
- No feature is complete without required tests and evidence. A portable core test is not CS:S v34 runtime proof.

## 2. Repository audit — verified baseline

Audit performed against main HEAD 17d5769427bfbcd8992fab0d79f9f5347822e716 (2026-12-29 10:03:42Z) and TSBO branch HEAD 1806c13d2a8b1c2f8eeffc061caa5f26d0797099.

### 2.1 Existing core

CMake builds a portable C++17 library cssbc_core, plus cssbc_tests and cssbc_ui_tests. Source files include:
- CSSBC_Types: support tiers, six armor plate identifiers, a small event enum, six scalar traits, memory/callout structs and a support config array.
- CSSBC_TacticalBrain: a fixed if/else tactical decision chain and role-to-order mapping.
- CSSBC_TacticalRuntime: a small tick loop with an abstract adapter exposing only tactical input read and goal application.
- CSSBC_Mind: random callout-heeding and evidence-weighted plate selection; bounded local vector memory.
- CSSBC_TeamMemory: one bounded deque of recent events.
- CSSBC_Combat / CombatTeam: six-plate damage logic, per-instance plate evidence and event publication.
- CSSBC_SupportRoster: constructs the three ordinary support compositions and also a Juggernaut entry.
- CSSBC_System: support purchase eligibility based only on price and a dead-allies integer, retreat probability, cover reward and MVP access.
- CSSBC_Juggernaut: plate integrity/broken state only.
- CSSBC_MVP: a small score map.
- CSSBC_UI / Localization: menu/HUD model and text/localization.

### 2.2 Verified gaps and defects to address

1. No unified persistent agent: TacticalRuntime constructs a new TacticalBrain during each decision tick; it does not own persistent per-bot social, memory, communication or stateful planning objects.
2. Tactical input is too small: current input lacks a complete per-bot perception snapshot, evidence provenance, map/route context, equipment, personal state, communication and objective detail.
3. Traits are conflated: Traits::trust is a scalar on the bot, while confirmed design requires directional pairwise trust. A single scalar cannot represent A→B and B→A.
4. Memory has no provenance: MemoryEntry lacks event ID, observer, original source, relay chain, receive time, acquisition method, location precision, freshness, corroboration and contradiction links.
5. TeamMemory is effectively omniscient if used as-is: one shared deque has no per-recipient delivery/visibility model. It must become an event archive/transport source, not a direct knowledge grant to every bot.
6. Callout acceptance is under-specified: Mind::ShouldHeed makes a random yes/no decision from a scalar reliability and traits; it does not distinguish source trust from truth, duplicate relays, message age, independent corroboration or local contradictions.
7. Tactical planner is a fixed heuristic chain: current if/else order can suppress other relevant context; it is not the agreed three-factor arbitration system.
8. Support systems are conflated in code: SupportTier and kSupport include Juggernaut as a fourth support tier; SupportRoster::Deploy clears the current roster and can create Juggernaut as a roster unit. This must be split into separate ordinary-support and Juggernaut controllers.
9. Juggernaut rules are incomplete in core: CSSBCSystem::CanPurchase checks price and dead count only. It has no 3:30 timer, shared CT/T active lock, global cooldown or tactical spawn reservation. CSSBC_Juggernaut only models plates.
10. Ordinary support transaction is absent: no spawn reservation, partial creation accounting, owner binding, purchase idempotency or lifecycle adapter is present.
11. Economy is absent from current MAIN core: a historical implementation exists on sdk-foundation, not current main. Its values and asymmetric debt settlement are legacy ideas, not approved gameplay balance.
12. No Source game adapter: IBotGameAdapter is an abstract tactical stub only. Repository README says this is an engine-independent core, not a replacement CS:S game DLL or finished bot-AI mod. bridge/LocalCssBridge is a read-only scanner and is not a runtime/gameplay adapter.
13. Test coverage is prototype-level: tests/core_tests.cpp tests selected helper behaviours; it does not test the full game brain, social graph, knowledge boundaries, minimap, real purchases, entity lifecycle or in-game CS:S behaviour.
14. CI scope: .github/workflows/core-ci.yml builds and runs CTest on pushes to main and sdk-foundation, and PRs targeting those branches. A TSBO feature-branch push alone does not trigger this workflow. The implementation branch needs a PR-targeted CI path or an explicit workflow update before relying on CI.

### 2.3 Source of truth

- Current implementation baseline: main, not old branches.
- Current TSBO design branch: claude/tactical-smart-bots-overhaul-blueprint.
- Legacy finance prototype: sdk-foundation, only for historical comparison.
- User-confirmed requirements in the target docs override legacy code.
- No claim of v34 runtime availability or integration is currently established.

## 3. Fixed target architecture

Use one persistent AgentBrain per bot, orchestrated by a portable GameBrainRuntime. This is the chosen architecture; Claude must not replace it with a different planner or module structure without a new instruction from ChatGPT/user.

### 3.1 Core modules

1. GameBrainRuntime — owns per-bot brains, round/match lifecycle, global event intake and system services.
2. AgentBrain — one persistent brain per bot; owns personality, dynamic state, local evidence/memory, social perceptions, deterministic RNG and current plan.
3. PerceptionSnapshot — immutable, bot-specific input assembled by the engine adapter. It contains only information that bot can currently perceive.
4. EvidenceLedger — normalized observations and provenance; separates event truth, source credibility and bot belief.
5. BoundedMemory — compact per-agent memory with retention/decay and deduplication.
6. CommunicationBus — queues messages, applies configured delivery rules, tracks relay provenance and delivers only to eligible recipients.
7. SocialGraph — directional pairwise relationships, trust, authority, competence confidence, reputation and suspicion.
8. LeadershipModel — each bot's perceived candidate leaders and accepted team intent; no omniscient central election.
9. TacticalPlanner — hierarchical utility planner that generates and scores legal tactical candidates from local knowledge and current objectives.
10. DecisionArbiter — combines the bot's own tactical assessment, assessment of issuer/captain and personal traits/state; returns a contextual response to team intent.
11. ActionExecutorPort — engine adapter boundary for navigation/combat/interaction actions; core emits intents, never manipulates Source entities directly.
12. EconomyLedger — match wallet, transaction journal, purchase/reward/debt policy; rules are data-driven and must not silently adopt legacy balance.
13. OrdinarySupportController — independent purchase/spawn/owner/follow/lifecycle state for Recon/Tactical/Squad.
14. JuggernautController — separate match-global CT/T summon arbitration, cooldown, spawn selection and unit lifecycle.
15. MinimapKnowledgeProjector — projects only team/player-accessible evidence into icon markers and one continuous spatial assessment field.
16. DiagnosticsRecorder — structured reason codes and event/decision traces for tests and runtime inspection.

### 3.2 Dependency direction

Adapter → Runtime → AgentBrain → Evidence/Memory/Social/Planner/Arbiter → Action Intents → Adapter.

Communication, economy and deployment are accessed through narrow interfaces. The portable core must not include Source SDK headers, engine entity pointers, Source-specific vectors or engine globals.

No module may bypass another module's knowledge rules by reading hidden world state. No support controller may create its own competing tactical brain; support agents use the same AgentBrain pipeline with a role/profile and owner/mission context.

## 4. Per-bot decision pipeline — mandatory order

Every decision cycle for bot B follows these steps:

1. Validate and normalize B's current snapshot. Reject invalid IDs, NaN/infinite values and impossible timestamps.
2. Ingest newly received observations/messages. Deduplicate by stable EventId/MessageId.
3. Update B's local evidence and provenance; do not copy hidden team/world state into B's knowledge.
4. Age/decay stale evidence and expire entries according to config.
5. Update B's dynamic state (stress/fear/confidence/morale/impulse pressure) from events B experienced or learned.
6. Update directional social edges using evidence B can attribute and assess.
7. Evaluate candidate leaders and active team intents from B's own social view.
8. Generate legal tactical candidates from B's local snapshot and memory.
9. Score candidates using objective urgency, threat evidence/confidence, survival/resources, role, route feasibility and personal state.
10. Evaluate the captain/issuer plan as a candidate intent, not an absolute command. Use B→issuer trust, perceived authority, competence confidence, plan value, conflicting local evidence and B's personality/state.
11. Apply hard safety/feasibility vetoes (dead/invalid actor, impossible path/action, immediate unavoidable danger). These vetoes cannot be overridden by captain authority.
12. Select the final action/response: follow, adapt, partial support, delay/verify, refuse/independent, or counter-propose.
13. Emit structured diagnostics: knowledge used, source/age/confidence, options, social inputs, selected action and reason codes.
14. Execute only through adapter ports; ingest actual outcomes later as events. Never assume an action succeeded because it was requested.

Do not force a global weighted sum for all factors. The arbiter must preserve three distinct inputs and explain their influence. Internal scoring may use normalized utility within the tactical planner; social acceptance is a separate contextual decision.

## 5. Canonical data contracts

Use stable integer IDs and explicit units. The following names and fields define the initial C++ contract. Claude may add implementation-only fields but may not remove or semantically repurpose these.

### 5.1 Identity and time

BotId, EntityId, TeamId, RoundId, MatchId, EventId and MessageId are fixed-width integer aliases.
- Simulation time is monotonic match/round seconds, never wall-clock time in gameplay decisions.
- All event timestamps use the same simulation-time domain.
- Every externally received event has a stable ID for idempotent processing.

### 5.2 Personality and dynamic state

Stable PersonalityProfile dimensions:
- courage;
- riskTolerance;
- impulsivity;
- fearSensitivity;
- selfPreservation;
- independence;
- teamwork;
- assertiveness;
- delegationWillingness;
- adaptability;
- baselineTrustPropensity;
- discipline.

Dynamic AgentState dimensions:
- current fear/stress;
- confidence;
- morale;
- cognitive/decision pressure;
- current risk appetite modifier;
- current objective commitment;
- alive/active/incapacitated state.

All normalized dimensions use [0,1] and are clamped at module boundaries. Do not store a single mutable trust field on PersonalityProfile as a replacement for pairwise trust. BaselineTrustPropensity only influences initial/low-evidence expectations.

### 5.3 Perception and evidence

Observation must include:
- event/message ID;
- observer/recipient bot;
- original source actor (if known);
- immediate sender and relay chain;
- event kind;
- observedAt and receivedAt;
- acquisition method (visual, audio, damage feedback, objective, ally report, map/environment);
- position/direction plus precision/uncertainty;
- confidence and freshness;
- optional target/entity/plate/objective IDs;
- corroborating and contradicting evidence IDs.

Use three separate notions:
- world event: what actually happened (adapter/authoritative server event);
- observation: what a specific bot perceived or received;
- belief: what that bot currently estimates from its observations.

The adapter may know authoritative world events, but it must only deliver eligible observations to each bot. The EvidenceLedger must not expose raw authoritative enemy positions to AgentBrain.

### 5.4 Communication message

TeamMessage includes message ID, original event ID, sender, intended recipient/team, message type, createdAt, sentAt, receivedAt, relay path, content payload, sender confidence, location precision, expiry and delivery status. A relay preserves original source and event identity. Relayed copies are not independent confirmations.

### 5.5 Social edge

For each directed pair observer A → subject B, keep separate bounded values:
- trust in B's reports/recommendations;
- perceived authority of B;
- competence confidence by relevant task/role;
- respect;
- affinity;
- rivalry;
- resentment;
- reputation estimate;
- suspicion of deliberate disloyalty.

Never collapse these into one score. Each update records evidence IDs, update time and confidence. Unknown relationships start neutral/uncertain, not as invented history.

### 5.6 Decision output

DecisionResult contains:
- selected intent/action and parameters;
- source (own tactical plan, accepted team intent, survival override, support mission);
- team-intent response enum;
- urgency/confidence;
- reason codes;
- evidence IDs used;
- issuer ID and relevant social dimensions when a command was evaluated;
- rejected alternative summaries;
- action expiry/re-evaluation condition.

Do not use free-form strings as the only diagnostic reason. Human-readable text can be derived from stable reason codes.

## 6. Tactical planner and arbitration contract

### 6.1 Planner form

Use a hierarchical utility planner with explicit action state machines:
- objective layer chooses current goal (plant/defuse/defend/rescue/retake/attack/hold/rotate/retreat/support/investigate);
- tactical layer generates feasible candidate actions for that goal;
- utility scoring compares candidates from local evidence and role/resources;
- action executors maintain multi-tick actions (move to cover, hold angle, follow owner, plant/defuse) and can be interrupted by higher-priority events.

This is the fixed planner choice for TSBO. Do not substitute pure if/else priority chains, a standalone behaviour tree or GOAP without a new design instruction.

### 6.2 Candidate scoring

Every candidate has objective contribution, immediate threat/survival value, information confidence/freshness, role suitability, resource cost, route/cover feasibility, coordination value, personal preference/state modifiers and commitment cost (avoid oscillation).

Scores are normalized and computed from a single versioned config. No module may bury magic weights in code. Keep all tuning values in a named BrainTuningConfig with defaults, comments and test coverage. Numeric balance values not approved in the gameplay documents remain provisional and must be surfaced for director review before being treated as final.

### 6.3 Command arbitration

A command is an intent proposal with issuer, goal, area, timing, confidence and supporting evidence. Recipient evaluates:
- its own candidate score for the proposal;
- B→issuer trust;
- perceived authority;
- issuer competence in this type of situation;
- personal traits/state;
- role and current commitments;
- feasibility and immediate danger.

Return one of: Follow, Adapt, PartialSupport, DelayVerify, RefuseIndependent, CounterPropose. A bot can respect the captain and reject a specific dangerous order. No hard subordinate flags, fixed obedience percentages or forced group size.

## 7. Social learning and covert disloyalty

Social updates must be evidence-based and gradual:
- record the action/intent if known separately from the outcome;
- distinguish an inability to help from a choice not to help;
- distinguish a failed plan from poor judgement and bad luck;
- distinguish disagreement from sabotage;
- treat repeated independently observed patterns as stronger evidence than one event;
- keep suspicion separate from proof and from trust;
- preserve observer-specific disagreement.

A social update requires a reason code and evidence references. Do not apply a reputation penalty from hidden server truth if the observer did not witness or receive evidence.

## 8. Knowledge, memory and communication

- Per-bot local memory is authoritative for that bot's belief state.
- TeamMemory may retain a bounded event archive for delivery/replay, but cannot be directly read by every bot as a shared omniscient list.
- CommunicationBus owns delivery and relay; it may be configured for range/latency/loss, but exact gameplay parameters are controlled by the approved config.
- Each recipient updates its own belief from a message and can reject, discount, verify or relay it.
- Store original event identity through all relays to prevent double counting.
- Evidence freshness decays smoothly; stale contact becomes last-known/probable/investigate, never live tracking.
- Memory is bounded by count and age and prioritizes objective/social/tactical relevance. Eviction must not erase current critical objective state or active threat state without a replacement.

## 9. Minimap projection contract

Use two separate presentation channels:
1. discrete event/contact icons with status halos;
2. one continuous spatial assessment field.

Spatial field:
- one value per map sample/cell or equivalent engine-supported spatial element;
- round start resets every sample to purple neutral uncertainty;
- evidence updates only the spatial footprint supported by actual observation geometry and uncertainty;
- fresh confirmed enemy evidence drives purple→red;
- genuine checked-clear evidence drives purple→green;
- freshness decay returns red/green toward purple;
- occluded cells remain purple; proximity alone never clears behind obstacles;
- a newer confirmed threat supersedes older clear evidence in overlapping space;
- field never overwrites map geometry/objective/route/icon readability.

Event icons implement the agreed meanings and halo lifecycle in the Unified Game Brain target. Event halo colours must not be conflated with the trust halo above allied bots.

Allied overhead markers implement the agreed role symbols, permanent through-wall ally location, dynamic size, glowing ring and observer-specific trust gradient. Support squads and Juggernaut are excluded from this overhead social marker system.

## 10. Economy and purchase transaction contract

Economy is a single portable ledger, separate from CS:S UI display. It must expose wallet/account state, immutable transaction/event ID, reason/type, before/after balance, debt separately from spendable funds, purchase reservation and commit/rollback, round/match scope and idempotency key.

Do not port old sdk-foundation economy numbers as final. Build the ledger and transaction interfaces first. Rewards, penalties, credit floor, premium restrictions, debt repayment, team settlement and aid rules are subject to a director-approved economy policy. Historical values remain reference fixtures only.

All financial operations must be atomic, idempotent and integer-safe. A repeated event ID must not double-pay or double-charge. A bad outcome must not automatically create a penalty or social loss.

## 11. Ordinary support squads contract

Keep ordinary support separate from Juggernaut at type, controller, state and API level.

Confirmed legacy purchase composition/price contract:
- Recon: $1,000, one sniper.
- Tactical: $3,000, one assault.
- Squad: $9,000, two snipers + two assault units.
- units follow the buyer/caller;
- zero successful spawns cost $0;
- partial Squad spawn is charged in exact proportion to actual units created.

For Squad, exact per-unit integer price is $2,250 (9,000 / 4). If 0/1/2/3/4 units spawn, charge 0/2,250/4,500/6,750/9,000. Do not round upward. Stage/reserve spawns before committing the charge; use a transaction ID to prevent duplicate charge.

Owner binding, role behaviour, navigation, collision avoidance and cleanup are adapter-facing. Exact squad limits, death gates, repeat-purchase/cooldown and owner-death policy remain unapproved and must be represented as config/disabled policy until director approval. Do not inherit Juggernaut's 3 deaths, 3:30, $16,000 or global cooldown.

## 12. Juggernaut contract

A match-global controller, not a SupportRoster tier.

Confirmed gates:
- at least 3 allied deaths in current round;
- at least 3:30 elapsed in current round;
- caller has at least $16,000;
- no active Juggernaut for either team;
- no shared CT/T cooldown.

Successful call charges exactly $16,000 once. Failed validation or spawn reservation charges nothing. After successful call, both teams are blocked for 3 complete subsequent rounds. Cooldown is provisional and may later be changed only by director after game tests.

State machine:
UnavailableByGate → Eligible → SpawnReserved → DeploymentPending → Active → Cleanup → SharedCooldown → Eligible.
A failed reservation returns to Eligible/UnavailableByGate without charge. The controller owns one global active slot and one global cooldown record for the match.

Spawn selection is lexicographic:
1. prefer caller's current tactical area;
2. among candidates in that area, prefer an area/approach actually held by allies;
3. require safe free space, valid navigation and no geometry/entity overlap;
4. use alternative approved points for the same area;
5. only then fall back to another allied-held front/zone;
6. if no safe point exists, reject before charge.

Transport arrival from cover is a required presentation target, but the spawn controller must support a verified safe fallback if map-specific transport assets/scenarios are unavailable. It must never silently spawn at a random or exposed point.

Six damageable plates are the current core design target. Exact plate durability, body health, weapon values, lifetime and animations remain open balance/assets decisions; do not reuse old unapproved values.

## 13. Determinism, performance and diagnostics

- Each AgentBrain owns a deterministic PRNG seeded from match ID, bot ID and round ID. No random_device in gameplay decision paths.
- Tests must be reproducible with fixed seeds.
- Decisions are staggered/budgeted, but high-priority events can trigger an immediate re-evaluation.
- Persistent brain state is retained between ticks; do not recreate the planner/agent every tick.
- Bound memory, communication queues, social graph updates and map samples.
- Diagnostics must be switchable/configurable and avoid per-frame unbounded logging.
- Record enough to replay a decision: input snapshot hash, evidence IDs, tuning config version, seed, candidates/scores, social arbitration, selected intent and outcome.
- Invalid/non-finite values must fail safe and must not produce damage, money or unsafe spawns.

## 14. Exact engine adapter ports

The Source adapter must implement the following narrow ports. Names may be adapted to project naming, but responsibilities cannot be merged away:

- IPerceptionPort: create bot-specific PerceptionSnapshot; never expose hidden enemy state.
- IActionPort: execute movement, aim, fire, reload, use, plant/defuse, cover/hold/follow intents; return actual result/events.
- ICommunicationPort: send/deliver radio/team messages and preserve source/relay identity.
- IEconomyPort: read authoritative money and commit/refund idempotent transactions.
- ISpawnPort: validate/reserve/commit/release player/NPC slots and map spawn points.
- INavigationPort: route feasibility, visibility/occlusion, area ownership estimate and safe-space checks.
- IMapPresentationPort: publish minimap markers, spatial samples and overhead markers.
- IDiagnosticsPort: write structured diagnostics to logs/test capture.

Core code calls ports through injected interfaces; tests use deterministic fakes. A successful fake adapter test is not real runtime proof.

## 15. Test and acceptance gates

### Unit
- event/message deduplication and provenance;
- bot-specific knowledge isolation;
- no wallhack through shared memory/relays;
- directional social edges and gradual updates;
- deterministic planner/arbitration;
- same order produces different justified outcomes for different agents;
- stale evidence decays and cannot remain live contact;
- map red/green/purple transitions and round reset;
- economy idempotency/atomicity/credit boundaries once approved;
- support full/partial/zero spawn charge;
- Juggernaut gate boundaries and shared CT/T state machine;
- invalid IDs, NaN, infinity, stale timestamps and overflow.

### Integration
- adapter observation → evidence → brain → action intent → actual outcome event;
- real radio delivery and delayed/failed relay;
- actual money transaction and rollback;
- actual slot/spawn reservation and owner binding;
- death/disconnect/team-change/round-end cleanup;
- map visibility/occlusion and UI marker projection;
- Source runtime load and bot lifecycle.

### Behavioural scenarios
Use fixed seeds and multiple bots/maps:
- independent vs trusted vs fearful vs impulsive bot response to same captain intent;
- no captain / competing leaders / divided voluntary groups;
- false, stale, duplicate and contradictory callouts;
- a bot sees a flashlight but cannot identify its source;
- visible area clears green while occluded area remains purple;
- confirmed enemy drives red and ages back to purple;
- enemy contact lost without live tracking;
- debt and money do not automatically define loyalty;
- support owner moves/dies/disconnects; support units navigate and fight without blocking;
- CT and T race to summon one Juggernaut; only one global active slot and cooldown;
- no social command can override hard survival/feasibility constraints.

### Runtime acceptance
A CS:S v34-compatible target must be launched and exercised. Evidence must include exact adapter/runtime build, map, test scenario, logs and screenshots/video. If a compatible v34 game-side integration is unavailable, report the blocker explicitly; do not substitute the Babylon.js browser prototype or read-only LocalCssBridge scanner as runtime proof.

## 16. Director decision register

The following are gameplay policy decisions, not implementation choices. ChatGPT prepares concise recommendations and asks the user only where necessary. Claude must not decide these:

1. Economy policy: whether/how to reuse historical rewards, penalties, −$3,000 credit floor, CT team debt settlement, T-side differences, premium block and voluntary aid.
2. Ordinary support: exact eligibility/death gates, active limits, cooldown/repeat purchase, owner death/disconnect and round cleanup.
3. Communication: actual range/latency/loss/relay constraints.
4. Minimap: exact TTLs, confidence thresholds, spread radius, opacity and blend rates.
5. Social betrayal: what deliberate sabotage actions are allowed and what evidence/consequences count.
6. Juggernaut: exact body/plate durability, weapon tuning, lifetime and map-specific transport/arrival assets.

Everything else in this file is the engineering contract for Claude to implement. Do not block foundations on values that can be configured later; isolate the policy behind config and mark it unapproved.

## 17. Required implementation status vocabulary

- NOT_STARTED
- IN_PROGRESS
- IMPLEMENTED_UNIT_TESTED
- INTEGRATION_PENDING
- RUNTIME_PENDING
- VERIFIED
- BLOCKED

A system is VERIFIED only when all required automated, integration and target-runtime evidence passes. Never use VERIFIED for design-only or unit-test-only work.


## 18. Existing integration work that must be reused/reviewed

The baseline audit is recorded in [TSBO_BASELINE_REPOSITORY_AUDIT_2026-12-29.md](audits/TSBO_BASELINE_REPOSITORY_AUDIT_2026-12-29.md).

- Open PR #1 (fix/core-build-and-v34-plugin, head 43aaf719f8ffeb1de87ce24b519eb7151f5bfd3f, base sdk-foundation) contains a native v34 adapter candidate, pinned source build pipeline and persistent per-slot BotBrain. It is not merged and exact local CS:S v34 runtime is not proven. It must be reviewed and used as the candidate adapter foundation in Stage 9, not blindly merged or ignored.
- Open PR #302 (restore/juggernaut-standalone, head bfd1a46c2562714e5923a631107c4e26142333a6) contains isolated Juggernaut restoration documentation only. Preserve its separate-module direction; it does not prove a playable unit.
- The PR #1 build script currently catches core CMake/CTest failures and continues to native DLL build. This must be corrected so the dedicated CI path fails when core validation fails or is skipped unexpectedly.
- No current-main runtime adapter exists. The PR #1 adapter is a separate branch candidate and requires reconciliation with the new AgentBrain/port contracts before integration.


## 19. Director decision register

The only unresolved product-policy items are listed with ChatGPT recommendations in [TSBO_DIRECTOR_DECISION_REGISTER.md](TSBO_DIRECTOR_DECISION_REGISTER.md). Claude must not decide them. Build configurable infrastructure where possible and pause only when a specific gameplay policy is required.
