# SOLO:WG Tactical Intelligence Sandbox Core

**Status:** interactive browser sandbox and deterministic simulation kernel; production game adapter is a separate integration slice.  
**Depends on:** `world-intelligence-core.mjs` (the real World Intelligence Core).  
**Purpose:** exercise the same agent brains in a small abstract world before the full game map and bot adapter are ready.

## Design boundary

The sandbox does not implement a second AI. It creates a lightweight world, generates per-agent observations, asks the existing `GameBrainRuntime` to decide, executes the selected movement intent in simulated space, and reports the actual result back to that brain. This keeps the decision authority in World Intelligence Core.

The sandbox owns:
- deterministic simulation clock, seed and reproducible ambient event scheduling;
- 2D world bounds, typed obstacles (buildings, walls, cover, barriers, doors/gates), water movement-cost zones, elevation zones and objective markers;
- agents represented by stable IDs, teams, positions, speed, perception radius and explicit tactical roles (`entry`, `support`, `anchor`, `scout`, `rifle`);
- role-weighted decision candidates for objective pressure, information gathering, threat response and survival;
- control points with ownership, capture radius/time, contested states and per-team capture progress;
- deterministic weapon profiles with range, accuracy, damage, fire cadence, magazines and timed reloads;
- autonomous engagement decisions against currently visible targets, health reduction, elimination, suppression accumulation/decay and suppression-sensitive movement speed;
- cover-seeking candidates only when the agent has evidence of a threat, a reachable cover position exists, and the obstacle actually blocks line of sight from the last-known threat position;
- separate movement and line-of-sight blocking rules; doors and gates can open/close; water slows movement and elevation changes effective sight range;
- separate evidence ingestion for each observer (no global omniscient enemy list in an agent's memory);
- delayed team intelligence relay through the shared `GameBrainRuntime` communication bus, with sender identity, recipient boundaries, expiry and deterministic delivery;
- verified squad intent proposals: teammates can accept a trusted same-team leader's feasible action/goal while retaining independent candidate validation;
- manual triggers for noise, agent spawn/removal, obstacle blocking/unblocking and door/gate open/close;
- deterministic grid-based A* movement routing around blocking geometry, including explicit no-route outcomes; water movement-cost zones and open gates are respected by traversal;
- simulated movement, collision/block outcomes and event history;
- snapshots suitable for a minimap renderer and selected-agent inspector.

## Public API

```js
import { TacticalSandbox } from "./world-intelligence-sandbox-core.mjs";

const sandbox = new TacticalSandbox({
  seed: 42,
  width: 100,
  height: 70,
  agents: [
    { id: "blue-1", team: "blue", position: { x: 10, z: 10 } },
    { id: "red-1", team: "red", position: { x: 75, z: 50 } }
  ],
  obstacles: [{ id: "warehouse", x: 35, z: 20, width: 12, depth: 18 }],
  objectives: [{ id: "A", position: { x: 80, z: 10 } }]
});

sandbox.start();
sandbox.step(0.25);
const viewModel = sandbox.snapshot();
sandbox.pause();
```

- `start()`, `pause()`, `step(dt)`, `advance(seconds)`, `reset()` control the simulation.
- `setSpeed(0.1..16)` changes simulation speed.
- `trigger(type, payload)` injects `noise`, `enemy-spawn`, `remove-agent`, `block-obstacle`, or `unblock-obstacle`.
- `subscribe(listener)` receives immutable event records.
- `snapshot()` returns map geometry, agents, per-agent perception/knowledge, last decision and recent events.
- `getAgent(id)` returns one agent's inspector view.

## Current sandbox limits

The browser page is an independent 2D tactical simulation. Its default Poison River scenario is authored from `POISON_RIVER_SPEC` and uses the map local-space bounds, T/CT spawn anchors, A/B objectives, river and the three designed crossing corridors. The tactical board is a normalized 100×64 projection of the authored local map space; it is not a second copy of the Babylon scene or a production navigation mesh. Movement uses deterministic grid-based A* around rectangular obstacles (2.5 world-unit cells by default, with a 0.45-unit clearance margin). Tactical candidate generation includes nearest unowned control-point capture, patrol, hold, contact investigation, cover seeking, visible-target engagement and reload actions. Capture progresses only while one team occupies the point uncontested; ownership changes emit explicit events. Team reports now propagate observed contacts with a simulated delay and never cross team boundaries; agents can accept verified same-team intent proposals through the existing brain runtime. Role profiles change risk priorities, and agents can seek reachable cover that blocks sight from an evidence-backed threat position. Visible in-range enemies can be engaged through deterministic weapon profiles; ammunition, timed reloads, health, elimination and suppression now affect the simulation. Control points track neutral/owned/contested states and require uninterrupted uncontested occupation to capture. Lost-contact searches use the recorded last-known position rather than an enemy's hidden live coordinates. This is coordination scaffolding, not yet full squad tactics: deep role-specific plans, injury/medical systems, advanced suppressive-fire tactics, timeline scrubbing, multi-object drag editing and a richer visual scenario-property inspector remain future slices. Those are follow-up slices built on this kernel, not claims about current functionality.

## Verification

Run:
```sh
node --test engine/v2/world-intelligence-sandbox-core.test.mjs
node --test engine/v2/world-intelligence-sandbox-ui.test.mjs
node --test engine/v2/world-intelligence-tactical-round.test.mjs
node --test engine/v2/world-intelligence-poison-river-scenario.test.mjs
```

Tests cover pause/start, isolated observations, obstacle occlusion, noise evidence, spawn triggers, obstacle state changes, seeded reproducibility, reset semantics, invalid input rejection, delayed ally reports, team-boundary isolation, verified squad proposal acceptance, obstacle detours, unreachable-route handling, last-known-contact discipline, ally-reported contact use and role/cover decisions, weapon engagement, damage, reload completion, suppression, combat reset, objective capture, contesting and ownership-aware task selection.

## User-facing browser page

Open `engine/v2/world-intelligence-sandbox.html` on the repository's GitHub Pages deployment (same `engine/v2/` directory as the game). The page is an independent development tool and does not start or modify the live game.

The page currently provides:
- one permanent underground blacksite training polygon only; the retired urban/daylight preset is removed from the public selector and scenario loader; do not rotate maps or add cosmetic map presets;
- live oblique canvas tactical map of a single asymmetric underground research complex, with 8 T and 8 CT agents, two distinct objectives (reactor control chamber and server vault), offset airlocks, power hall, turbine/generator wing, flooded service trench, maintenance workshop, broken partitions, pillars, machinery, rubble, barriers and multiple occluding blackout rooms;
- start, pause, single-step, reset and simulation-speed controls;
- selected-agent inspector with role, team assignment, squad target, position, navigation progress/failures, last action, decision reason codes and received evidence;
- event feed with chosen action, goal and reason codes, plus manual noise, typed sound, enemy-spawn, obstacle block/unblock and gate open/close triggers;
- responsive layout for desktop and mobile browsers;
- passive event analytics: broad catalog of observed/potential event concepts, normalized event signatures, two-/three-step sequence motifs, category coverage and a preliminary saturation signal after 50 consecutive completed rounds without novelty. The catalog never injects or requires events.

The browser page imports the same `TacticalSandbox` kernel and `GameBrainRuntime`; it does not contain a second decision engine. UI contract and module syntax are checked in CI by `world-intelligence-sandbox-ui.test.mjs`.

### Current visual/simulation boundary

The single underground research complex is rendered as a real Babylon.js 3D scene with vertical walls, machinery, floor volumes, 3D soldier bodies, directional flashlight beams and an oblique camera. The authoritative tactical kernel still computes movement and visibility in its abstract 2D world coordinates; this is a 3D visual simulation, not yet a production game navigation mesh or a full 3D physics world. Sight halos show configured sensor radius; actual evidence ingestion is obstacle-aware. The selected-agent overlay shows only that agent’s recorded last-known contacts and unknown sound locations, not the current hidden positions of opponents. Obstacles are still axis-aligned rectangles, but now have distinct semantics: buildings/walls/cover/barriers block movement and sight; water slows movement without blocking sight; elevation increases observer range; doors and gates can be opened or closed. Cover is represented as metadata but does not yet grant combat protection because combat is not simulated. Movement remains abstract and does not represent weapon fire, damage, cover bonuses or production navigation meshes. The browser sandbox is now interactive, but production game adapter and live-game bot integration remain separate follow-up work.

## Tactical Intelligence 2.0 — demolition round mode

The public page runs the shared `GameBrainRuntime` through `TacticalSandbox` with `roundMode: "demolition"`. The new `world-intelligence-tactical-round.mjs` contains deterministic team coordination and the authoritative abstract bomb-round controller; it does not create another agent brain.

Implemented in this slice:
- exactly two bomb sites (`A` and `B`) and one selected attack site per round, selected reproducibly with a 50/50 seed bit;
- one persistent bomb carrier selected from living attackers; carrier succession if that agent is eliminated;
- role/task assignment for entry, support-cover, flank, reserve and CT site-anchor/roaming-cover/retake tasks;
- separate approach targets for attacking agents and split CT coverage across A/B to reduce all-agent pile-ups;
- carrier-only plant authorization, plant radius and timed plant interaction; interruption on carrier damage;
- one device per round, one active countdown, configured bomb timer and explosion result;
- CT site alert delivered into each defender's evidence memory, rather than exposing hidden device coordinates to the agent planner;
- CT defuse radius, timed defuse, defuse interruption on damage, and a countdown that continues during defuse;
- live round phase, chosen site, carrier, plant/defuse progress, remaining timer, winner and team assignments in snapshots and the public inspector/status panel;
- deterministic reset of round state and agent/brain lifecycle.

The current sandbox round mode is a first end-to-end vertical slice, not yet full production tactical intelligence. Still required: event-driven team replanning and leadership succession metrics, richer site search and uncertain sound evidence, risk/cover/spacing-aware navigation costs and route hysteresis, grenade inventory/trajectory/effects, broad whole-round batch acceptance, and the same round/team coordination in the live SOLO:WG adapter. Do not mark those areas complete based on this slice.

### API example

```js
const sandbox = new TacticalSandbox({
  seed: 20261230,
  width: 100,
  height: 64,
  roundMode: "demolition",
  roundOptions: { bombTimer: 40, plantDuration: 3.2, defuseDuration: 5 },
  agents: [/* living T and CT agents */],
  objectives: [
    { id: "A", position: { x: 50, z: 8 } },
    { id: "B", position: { x: 50, z: 56 } }
  ]
});
```

The generic control-point mode remains available when `roundMode` is omitted or set to `"none"`.


## Tactical ordnance slice

The sandbox now includes abstract HE, smoke and flash ordnance through the same AgentBrain decision path:
- bounded per-agent HE/smoke/flash inventory and deterministic fuse timing;
- HE radial damage and suppression, with a pre-throw friendly-risk veto;
- temporary smoke visibility occlusion and flash blindness on the affected observer;
- grenade detonation creates a sound-contact event for agents within hearing radius;
- active grenade/effect markers are rendered on the map; inventory and blindness duration are visible in the inspector;
- reset restores each agent's spawn inventory and clears active ordnance/effects.

This is deliberately an abstract tactical simulation, not physical ballistic gameplay. Throw arcs/trajectory collision, fire/incendiary area denial, detailed blast occlusion/cover and production adapter execution remain open. Exact-head CI is required before calling this slice validated.


## Evidence-bounded risk navigation and post-plant role separation

- Risk-aware pathfinding can use only the moving agent's visible/remembered enemy evidence; it adds exposure cost and a nearby-cover preference. Generic pathfinder calls without an agent context retain neutral shortest-path behaviour.
- On bomb plant, CT assignments change to one defuser plus separated defuse-cover/retake lanes. T agents retain their individual post-plant defensive positions.
- Sound-only reports expire and create investigation intents with unknown source identity. A visible enemy inside ready weapon range is prioritized for engagement; grenades are preferred only for uncertain contacts or clustered threats.
- These are first-pass simulation heuristics, not yet calibrated route/spacing optimization. Repeated-seed behavioural metrics and live game integration remain mandatory.


## Acceptance evidence — 2026-12-30

- Deterministic 128-round state-machine batch: passed in World Intelligence CI.
- Targeted Node suites (core, sandbox, UI, game adapter, tactical round and ordnance): passed.
- Chromium public sandbox acceptance: passed, including demolition plant → defender alert → defuse and HE grenade inventory/damage/detonation sound evidence.
- Exact World Intelligence run: https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52781198967
- GitHub Pages build and deploy for main head f6cbeac8c989479e06d7739482272d2c3a19e234: build success and deploy success in run https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52781198867. Its post-deploy live-page verification was still running when this note was added.
- This acceptance proves the sandbox vertical slice and round state machine, not full production bot intelligence or the new demolition/ordnance layer in live SOLO:WG matches.


### Grenade flight and trajectory boundary
The ordnance slice now tracks flight duration, interpolated position and arc height before landing/fuse detonation. The map renders the moving grenade marker and its throw line. A throw is rejected if the landing point is inside solid geometry or the direct throw lane intersects sight-blocking geometry. This is a deterministic 2D arc approximation; it does not yet model true 3D ballistics, bounce/friction, vertical collision, incendiary fire or engine-owned projectile execution.


## Evidence-limited post-plant search

A planted device is no longer announced as an exact site coordinate to every CT agent. The round controller sets the physical device position, but the defending agents receive only what their own perception can establish:

- Plant interaction emits a bounded typed sound event. CT agents within hearing radius receive uncertain sound-contact evidence with no enemy identity; teammates may relay that report with reduced confidence and delay.
- A CT agent must see the device within its sight radius and unobstructed line of sight, or receive a teammate's visual discovery report, before its belief contains the confirmed bomb-planted-at-site location.
- Agents with only plant-sound evidence investigate the approximate sound location. Agents with no relevant evidence continue their preassigned site watch and do not receive a hidden planted-site target.
- Only living CT agents with confirmed objective evidence receive post-plant defuser/cover/retake assignments. Newly informed teammates are added to the assignment set; the coordinator keeps one defuser and separates the remaining informed roles.
- The public simulation inspector may show the true round state to the user, but this state is not copied into uninformed agent beliefs.

This closes a prior information-boundary leak in which all CT bots received the exact bomb position immediately on plant. Unit tests cover near/far hearing, visual discovery, delayed team relay, and role assignment after discovery.


## Incendiary ordnance and hazard-aware routing

The sandbox now includes incendiary grenades alongside HE, smoke and flash. An incendiary grenade creates a persistent seven-second area hazard that applies repeated damage and suppression to enemies inside its radius. Friendly-risk veto prevents throws when a teammate is inside the impact radius, and the effect does not damage the thrower's team. Tactical pathfinding adds a hazard cost and detours around active fire instead of selecting a straight route through it. The public inspector and map render the incendiary inventory and active fire area. This remains a deterministic 2D gameplay model, not full 3D flame simulation or live Babylon projectile integration.


## Navigation progress recovery

Movement intents now track their active target, time without progress and repeated navigation failures. After a sustained stall the sandbox emits one navigation-stalled event, retries pathfinding with a finer grid and reduced clearance, and clears the stall state as soon as movement resumes. The public agent inspector exposes the no-progress timer and failure count. This is a deterministic recovery layer; it does not change the accepted Poison River geometry.


## Team commander election and succession

Each team now elects one tactical coordinator using role priority (support, anchor, entry, scout, then stable ID order). The elected leader remains stable while alive; if eliminated or unavailable, the next eligible teammate is elected and a commander-elected event is recorded. Team proposals in the sandbox and live shadow adapter use the elected leader's last validated decision rather than whichever teammate happens to appear first in the bot list. The public round panel displays the elected commanders. Individual agents still make their own decisions through the shared GameBrainRuntime; the leader proposes, it does not directly control another agent.


## Poison River map-backed tactical scenario — 2026-12-30

The public page now boots into a repeatable 5v5 demolition scenario generated by `world-intelligence-poison-river-scenario.mjs`, which imports the accepted `POISON_RIVER_SPEC` rather than inventing unrelated spawn/site coordinates.

- Board projection: authored local map coordinates `[-88, 88]` mapped to a 100×64 tactical canvas.
- Spawn anchors: T at `(-45, -70)`; CT at `(45, 70)`.
- Bomb sites: A at `(35, -42)`; B at `(-35, 42)`.
- River crossings: left bridge at `x=-58`, four-container crossing at `x=0`, right tunnel at `x=58`.
- One T carrier is selected; the round coordinator chooses exactly one of A/B with a deterministic 50/50 seed bit. The page advances the seed on Reset so consecutive rounds can exercise different sites. CT preparation is split between A and B.
- T-to-B and CT-to-A long approaches must use the bridge and tunnel corridors respectively; T-to-A and CT-to-B remain short-side approaches.
- The event feed now includes the selected action, goal and decision reason codes. The map shows squad targets and the planted device; the round panel exposes plant/defuse progress, assigned defuser and how many CT agents have confirmed bomb evidence.
- Scenario JSON export/import preserves demolition mode and round options instead of silently turning an edited demolition round into a generic non-round sandbox.

### Whole-round acceptance

The Poison River scenario tests verify the map-derived roster/sites/crossings, 1,000 deterministic seeds for the A/B split, long-lane crossing constraints, and four autonomous complete rounds covering both sites. The Chromium smoke test repeats full rounds and rejects a run that remains active after the 110-second simulation budget. Valid terminal outcomes are defused, exploded or eliminated.

A round-state bug was found during this batch: an eliminated team could be absent from the alive-count object, and the controller treated the missing key as one survivor. Missing team counts now mean zero, and the sandbox initializes both team counts explicitly. This allows elimination to terminate the round instead of leaving the surviving team indefinitely holding its site.

The three miniature training presets remain available; the public sandbox now has four selectable presets total. This does not claim nine scenarios, and the 2D tactical projection is still separate from production Babylon navigation and live-match bot integration.

## Persistent policy learning — 2026-12-31

The sandbox now feeds verified execution outcomes back into the same shared AgentBrain that scores future candidate actions. This is bounded online policy adaptation, not neural-network weight training and not a separate sandbox-only decision engine.

- LEARNING_SCHEMA is solo.wg.policy-learning/v1. Each agent maintains a bounded EMA value per action in [-1, 1]; the learned value contributes a small, capped preference adjustment to later candidate scores. Candidate feasibility and safety vetoes run before learned scoring and cannot be overridden by experience.
- recordOutcome() learns only when the authoritative adapter explicitly supplies a finite learningReward in [-1, 1]. A successful action call by itself is not treated as strategic success.
- The sandbox derives feedback from measured movement toward the selected target, confirmed weapon hit/miss, plant/defuse interaction acceptance, grenade throw acceptance and failed execution. Movement rewards are based on before/after distance, not requested movement.
- GameBrainRuntime.exportLearningState() and its learningState constructor input serialize/hydrate agent profiles. Profiles for agents not currently in the roster are retained, so switching scenarios does not erase another scenario's experience.
- TacticalSandbox.reset() resets tactical/world state but preserves learned policy profiles. The browser page stores the profile set in same-origin localStorage and restores it on scenario load/reload; this persistence is local to that browser origin and is not GitHub cloud storage.
- The public inspector displays each agent's learned action values/sample counts; the status panel displays accumulated feedback samples and trained profile counts.

This is a first feedback-learning slice. It improves preferences for actions with attributable feedback; it does not yet learn full team strategy, personality, social relationships, map topology or long-horizon counterfactual plans. It does not guarantee every match is better than the previous one. Progress must be measured with fixed-seed baseline/candidate batches, objective completion, movement/spacing, combat efficiency, route failures, deadlocks and explainable decision traces. Live SOLO:WG adapters can use the same exported/imported profile contract, but persistent learning in live matches is not claimed until that adapter is wired and validated.

## Individual tactical reasoning and defensive contact coordination — 2026-12-31

The shared Intelligent Core now makes individual combat decisions from evidence available to that agent, then uses verified round context to prioritize objective-critical duties.

- Threat-cluster size is derived from the agent's known visual/relayed contacts, never from unseen live enemy positions. Danger combines known distance, local numerical pressure, health and suppression.
- Retreat is offered only when a reachable position is protected from every currently known threat; a healthy agent does not abandon a manageable position, and a wounded agent does not flee into open ground or another enemy's firing lane.
- A visible opponent outside weapon range can create a flank maneuver. Cover candidates are suppressed after the agent is already occluded from the last-known threat, preventing repeated cover-to-cover camping.
- A confirmed single defuser receives an urgent device route and does not abandon it for a generic flank. Under concentrated visible pressure, the defuser can place a smoke screen across the firing lane, then resume the device route. AgentBrain now preserves ordnance type metadata from candidate selection into the action adapter so smoke/flash/HE choices execute as intended.
- During the attack/plant phases, a confirmed defender contact near either site activates the coordinator's contact roles (lead, support-cover, flank, reserve, observer). This is a bounded response to evidence already observed or relayed by teammates; it does not reveal hidden enemies. Contact assignment updates defender roles without erasing the attacker's bomb-carrier assignment.
- If a carrier is transferred during planting, the round records the interrupted plant before the replacement can retry. Whole-round acceptance counts authoritative round-history interruptions rather than treating a legitimate interrupted retry as a duplicate interaction.

Validation on the public sandbox: World Intelligence Core unit/regression suites, seeded round and agent-behavior batches, and the Chromium public-sandbox acceptance all passed on the same PR head. The browser acceptance exercised cover selection, smoke execution, simulation controls, contact-driven team coordination, and autonomous rounds on both sites. This remains sandbox behavior; it does not claim that production Game runtime bots are already integrated.

## Знания, радио и обучение (#335)

- Агент действует только по тому, что видел, слышал или получил по радио; инспектор показывает источник, время, возраст и доверие каждого факта. Контакт живёт 30 с и опровергается, если позиция видна и пуста.
- Раз в 1,5 с и при обстреле агент сообщает команде позицию, намерение и просьбу о помощи (задержка 0,25 с). Решение, помогать ли, принимает получатель.
- Обучение — ограниченная policy-learning по подтверждённым исходам (выстрел, сбой, прибытие, ранение, гибель, итог раунда), а не обучение нейросетевых весов. Подтверждённый урон снижает оценку того же приёма в сопоставимом контексте на любой карте; память о конкретных местах между картами не переносится.
- Все длительности песочницы заданы в секундах.


## Verified learning and event-quality correction — 2026-12-31

- Plain navigation (`move`, `team-move`, `approach`, `reposition`, `walk`, `run`, `sprint`) is excluded from cognitive policy samples and round-win credit. Distance progress and waypoint arrival are navigation telemetry only; local route failures remain short-lived navigation memory and are not exported as portable cross-map intelligence. A verified damage/elimination consequence can still teach the affected agent about the immediately preceding risky movement decision. Tactical investigation, patrol, flank, retreat, cover and objective decisions are eligible only when a consequential outcome is verified; mere travel is never rewarded.
- If a teammate dies while an agent has an active support decision targeting that teammate, the helper receives a negative sample tied to that support intent. Reaching the requested ally while they remain alive is credited once as verified effective help. Ordinary movement toward a teammate earns nothing.
- Radio reports are trained only on attributable consequences: a report that leads to a confirmed hit earns the original reporter one positive sample. Message volume alone earns nothing.
- Round settlement no longer gives every action a positive/negative reward merely because the team won/lost. Only actions with an attributable local verified reward are eligible; team result is diagnostic context, not causal credit.
- Live adapter no longer rewards routine distance progress or penalizes a bot for simply failing to make route progress. Measured damage dealt, damage received during the decision window, and verified ammunition recovery remain eligible signals.
- Policy EMA uses a 0.35 update weight for new verified evidence in global, role/context and feature preferences (previously 0.20), improving adaptation speed while retaining 0.65 historical weight.
- When a teammate's radio-reported contact leads to a confirmed hit, the original reporter receives one positive `radio-report` learning sample per contact/round. Unverified reports and ordinary message volume do not earn rewards.
- Synthetic ambient noise is disabled by default and removed from the automatic tick loop. Gunfire, grenade detonations, plant/defuse interactions and explicit user triggers remain causal sensory events.
- UI event handling suppresses per-tick heartbeat spam and coalesces unchanged successful decisions; important decision changes, failures and world events remain visible. The event queue is bounded to 120 pending items.
- This correction does not yet claim a measured percentage increase in bot win rate. Compare fresh and trained profiles on paired fixed seeds before reporting learning effectiveness.


## Tactical behavior: first stealth layer

- When a bot has a confirmed visible threat and no critical objective commitment, it evaluates covered firing positions beside cover geometry. A candidate is valid only when it is inside the map, not inside blocking geometry, within the weapon's effective range, and has a clear line of sight to the observed threat. The intended behavior is to move to cover first, then engage from that firing position when the target remains visible.
- The same contact can generate left/right flank routes around the observed threat. Flanking is a deliberate repositioning goal, not a teleport or an omniscient route; geometry and map bounds are checked before the candidate is offered. Critical bomb/objective commitments suppress these optional stealth goals.
- The sandbox emits one transition event when a bot newly commits to a covered firing position or flank route. Repeated ticks on the same goal do not spam the event feed.
- The UI groups events from the same simulation tick and local map cell into one scene row. Individual event types and counts remain available in the row tooltip; the simulation event stream itself is not deleted or rewritten. This keeps causality inspectable while preventing several simultaneous markers/rows from visually flooding one location.


## Learning repair and bomb-carrier handoff — 2027-01-02

The real browser export `solo-wg-localstorage.json` exposed a reward-attribution bias: investigation, retreat, cover and movement profiles had accumulated strong negative values. Those values were not evidence that these actions are intrinsically bad; generic failure penalties and damage/death attribution could punish an action because of a later unrelated consequence.

The core now excludes navigation, retreat, cover, investigation, patrol and capture actions from generic damage/elimination punishment. Loading legacy profiles also clamps negative values for these protective/information actions to neutral while preserving their sample counts and all unrelated learned values. The sandbox no longer applies a blanket negative reward to transient action failures. Verified completed plant/defuse events receive objective credit; a successful start alone does not. Round win/loss is a small contextual term applied only to actions with attributable local feedback, never a blanket team reward.

The LocalStorage payload retains the existing `solo.wg.policy-learning/v1` schema and now additionally exports `strategyMemory` (A/B site outcome history) and a bounded `roundHistory` (last 100 completed rounds with outcome and per-agent credited action aggregates). Old exports remain loadable; existing learned profiles are not reset.

Bomb handoff is optional: a living T carrier can transfer to a nearby, materially healthier teammate only while still in the attack phase, under clear carrier pressure, and while the teammate is suitably positioned. Voluntary handoff is limited to once per round to prevent oscillation. It never occurs during planting or after planting and never transfers to CT. Carrier death succession remains a separate emergency path and can interrupt planting so a living T teammate can inherit the device. The round snapshot and event log expose transfer count and reason.

The browser smoke must validate that the exported JSON reloads both profile data and the A/B strategic memory without clearing the pre-existing learning samples.

Support-failure feedback remains valid when an agent explicitly committed to helping a named living ally; this attributable case is retained even though generic navigation damage penalties are disabled.

Emergency carrier succession is permitted even if a voluntary handoff already occurred; the one-per-round cap applies only to voluntary handoffs.

Regression tests treat combat consequences as attributable to engagement, while movement/search/protective actions stay neutral unless a named support commitment fails.


## Tactical Sandbox match HUD and bomb blast

The Tactical Sandbox HUD displays an authoritative T/CT round score and a visible round-winner banner. The team activity strip is a live two-curve sinusoidal motif: T is represented by a slower, low-frequency bass wave, while CT uses a faster high-frequency wave; amplitude follows the number of living agents.

A planted bomb reaching detonation resolves a radial blast in the simulation core. Agents inside the configured/default radius receive distance-falloff damage; solid geometry attenuates blast damage. Actual eliminations are emitted as simulation events and included in the visual blast payload, so the canvas can show the expanding shockwave and brief death markers. The round score increments once when the authoritative round result settles and survives automatic intermission/restart.


## 2027-01-02 — Victory HUD acceptance synchronization fix

- Follow-up PR #438 merged to main as 0a96111baae6006e6e12b19613e0df794642312c.
- Root cause of the earlier browser timeout: the smoke test directly advanced the simulation after injecting a terminal round state, bypassing the UI's synchronous render path. The simulation correctly settled the score, but the test assumed a RAF render would occur after the round stopped.
- The smoke test now drives the terminal result through the visible single-step control, which advances the authoritative result, pauses, and synchronously renders the HUD before checking the winner banner and score.
- Syntax and all World Intelligence / sandbox Node test suites passed on main commit 0a96111. Chromium installation and public-browser acceptance were still running when this note was prepared.
- This is a test synchronization correction; no production simulation, map geometry, or blast logic changed.


## One evolving polygon and passive event analytics

The director decision is to keep **one** Tactical Sandbox map until its useful event and behavior space has been explored. The analytics collector observes the actual event stream only. It must not force actions, inject triggers or create situations to fill catalog gaps. Catalog concepts without matching telemetry remain unobserved. Novelty is evaluated across event types, stable event signatures and ordered two-/three-step motifs; bot IDs, coordinates and timestamps do not manufacture novelty. Fifty consecutive completed rounds without new novelty marks only preliminary saturation. It does not automatically create or switch to another map. See [WORLD_INTELLIGENCE_EVENT_ANALYTICS.md](WORLD_INTELLIGENCE_EVENT_ANALYTICS.md) for the broad event taxonomy and review criteria.


## Underground Blacksite single-map rebuild — 2027-01-02

The public Tactical Sandbox now has exactly one authored training world: `subterranean-blacksite-v2`. The previous city/daylight preset and map selector have been removed rather than retained as a fallback. The replacement layout is asymmetric and underground: decontamination airlocks, a dog-leg west ingress, a north power hall with machine rows, a reactor chamber, east generator wing, server vault, flooded service trench, maintenance workshop and offset cross-corridors. Each wing has different occlusion and cover geometry; darkness volumes do not block movement.

All 16 agents carry working flashlights. The default beam is 18 degrees wide and 25 world units long; the renderer clamps it to the same narrow cone. In blackout volumes, the observer must actually face the target and illuminate it to see beyond close range. The flashlight is not an omnidirectional sight-radius bonus.

Mobile simulation now uses a 50 ms fixed step and a 30 Hz canvas target instead of a 100 ms / 18 Hz constrained-device cadence. Fighter gait and breathing use a continuous wall-clock animation clock between simulation ticks; movement positions remain interpolated between authoritative simulation steps. This improves visual continuity but does not claim a native 3D character animation system or guarantee 30 FPS on every phone.

Regression coverage verifies the one-map policy, the new geometry, narrow-beam visibility and the continuous animation/render cadence. The page remains an abstract 2.5D tactical simulation, not a fully rendered 3D FPS level.


### 3D presentation layer

`world-intelligence-sandbox-3d.mjs` renders the same kernel state through Babylon.js. It creates a 3D industrial floor, full-height reinforced walls, room and corridor floors, containers, vehicles, server racks, pillars, machinery, rubble, water, elevation, blackout volumes, emergency lamps and overhead conduits. Each agent is a multi-part 3D soldier with torso, plate carrier, pack, helmet, arms, articulated legs, boots, rifle, health indicator and a narrow flashlight cone. Gait and idle breathing interpolate continuously from wall-clock time; the tactical kernel remains the source of agent position, facing, health and decisions.

The 3D renderer loads Babylon.js from the local vendor path first and then public CDNs. If all renderer sources fail, the existing canvas tactical view remains as a compatibility fallback. The simulation kernel itself remains independent of Babylon and retains its existing deterministic tests.


### Navigation and rendering hardening — 2027-01-02

- The server-vault east wall is split around the airlock so the B objective is physically reachable; a regression test checks a route from the T spawn to the vault objective.
- Added an operable workshop security gate for training editor interactions.
- Babylon rendering batches static geometry by material, uses one selected-agent spotlight instead of one light per bot, and shares selection/health overlays. This reduces draw calls and lighting work while keeping 16 articulated agents and individual flashlight cones.
- The 3D renderer uses adaptive hardware scaling (1.6 on constrained devices, 2.0 on desktop) and disables MSAA to prioritize frame continuity. Performance telemetry is updated from the actual 3D render cadence, not only the 2D fallback.
- Live Chromium acceptance now requires the single underground map, an initialized Babylon renderer, the editor movement/export/import flow, and a minimum render cadence. The old urban preset and its smoke-test path are removed.
