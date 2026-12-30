# SOLO:WG World Intelligence Core

**Status:** first executable foundation; adapter integration is a separate task.  
**Product:** SOLO:WG independent game project.  
**Runtime:** Babylon.js game adapter with an engine-independent JavaScript core.

## Purpose

This module establishes reusable decision and knowledge contracts for SOLO:WG. It is not a port of another game's AI. The game adapter owns authoritative world state, physics, collision, visibility, damage, spawning and all physical mutations.

## Implemented contracts

- Persistent per-agent brains managed by GameBrainRuntime.
- Deterministic per-agent random streams.
- Immutable evidence records with observer, source, receive time, confidence and relay provenance.
- Bounded per-agent memory with deduplication, expiry and age pruning.
- Knowledge-boundary enforcement: an agent accepts only its own observations or reports addressed to it.
- Directional social beliefs, including separate task competence.
- Explainable tactical candidate scoring with hard feasibility and safety vetoes.
- Voluntary team-proposal arbitration; no central commander and no requirement for a leader.
- Typed action intents separated from adapter-confirmed outcomes.
- Bounded pending-intent lifecycle with expiry and configurable capacity.
- Validated decision weights and proposal thresholds.
- Deep immutable snapshots of communication payloads, action targets and adapter outcome data; non-finite numeric payloads are rejected.
- Atomic dynamic-state updates and outcome resolution that retains pending intents when outcome validation fails.
- Locale-independent candidate tie-breaking, validated recipient IDs and evidence expiry, and team-consistent agent registration.
- Runtime verification that team proposals originate from registered same-team agents; direct AgentBrain calls cannot self-assert proposal provenance.
- Bounded message transport with latency, loss, expiry and original-report provenance.
- Explicit traversal recovery selection: changed retry, alternate traversal, detour or blocked/replan.

## Canonical adapter cycle

1. The game adapter reads current SOLO world state and builds an individual observation for each bot.
2. The adapter sends that observation only to the corresponding persistent brain.
3. The brain updates its own evidence, memory and beliefs.
4. Existing game-specific tactical logic or a future candidate generator supplies feasible candidate actions and named score dimensions.
5. The brain chooses an action and returns an intent. It does not move, fire, buy, spawn or mutate the world.
6. The adapter executes the intent and reports the actual result.
7. Only the result event resolves the pending intent; requested actions are never assumed successful.

## Deliberate boundaries

This is a foundation, not a finished game AI. It does not yet implement the complete game perception adapter, map-aware pathfinding, weapon tactics, objective strategy, social learning policy, minimap projection, economy, support or Juggernaut lifecycle. Those systems must extend existing owners, not create duplicate planners. Current runtime files including bot-tactics.mjs, bot-cover.mjs, bot-suppression.mjs, poison-river-tactics.mjs and engine.js must be inspected before replacement or integration.

The weights and memory bounds are versioned defaults for deterministic tests, not final game-balance decisions. The core is still intentionally a single small engine-independent module; splitting it into independently versioned packages should wait until the adapter boundary and runtime ownership are proven. Current evidence fusion is a simple confidence update, not a fully calibrated Bayesian model. Social learning policy, evidence conflict resolution, persistence across matches and long-running load behavior remain future work.

## Verification

Run: node --test engine/v2/world-intelligence-core.test.mjs

Tests cover provenance, knowledge isolation, direct memory re-validation, memory bounds, message loss/latency and recipient validation, finite immutable payloads and intent-target snapshots (including prototype-sensitive keys), directional social state, verified same-team proposal handling and rejection of unverified proposals, safety vetoes, configuration validation, pending-intent expiry/capacity and late-outcome rejection, atomic state updates, deterministic tie-breaking, typed intent/outcome separation, traversal recovery status integrity and persistent brain lifecycle.

## Hardening in this revision

- Re-validate incoming evidence even when callers supply the schema marker.
- Reject invalid decision weights and thresholds at construction.
- Expire pending intents, reject late outcomes and cap their number per agent.
- Snapshot and freeze message payloads, intent targets and reported actual results; reject non-finite payload numbers.
- Keep pending intents intact when outcome snapshot validation fails.
- Make state updates atomic and recovery statuses authoritative over caller-provided option fields.
- Use locale-independent tie-breaking; validate recipient IDs, evidence expiry and duplicate agent team consistency.
- Re-validate records at the public AgentMemory.ingest boundary; a schema marker alone is not trusted.
- Use an unforgeable in-module verification marker for proposals accepted through GameBrainRuntime; direct AgentBrain calls cannot claim sender registration or team membership.
- Verify proposal sender registration and team membership at the runtime boundary; unverified direct brain proposals are declined.

## Next integration slice

Integrate one bot end-to-end behind the existing runtime without changing current game behavior by default:
- build its own observation from current visible/known state;
- adapt existing tactical candidates rather than duplicating pathfinding or combat;
- execute one typed movement intent through the existing movement owner;
- feed the actual movement/collision result back as an outcome;
- compare old and new decisions in shadow mode before enabling behavior changes.

## Tactical Intelligence 2.0 integration boundary

The shared core now has a first team/round vertical slice in `world-intelligence-tactical-round.mjs`, currently exercised by the public deterministic sandbox. `TeamTacticalCoordinator` assigns one attack site, bomb carrier, support/entry/flank/reserve tasks and split defensive site coverage. `BombRoundController` owns the abstract round phase, one-device invariant, plant/defuse interactions, countdown and terminal outcome.

This module is policy/state-machine logic for simulation. In live gameplay, the SOLO engine adapter must remain the sole authority for actual device placement, position, collision/proximity checks, damage interruption, defuse completion, explosion and round result. The adapter must report confirmed outcomes back into `GameBrainRuntime`; it must not treat a requested intent as a successful physical action.

Current implementation status: team assignments and demolition lifecycle are integrated in the public sandbox only. Live SOLO:WG bot integration, complete tactical perception, grenade execution, route-risk scoring and batch behavioural acceptance remain open. No Source SDK or CS:S integration is part of this target.


## Tactical ordnance ownership

The public sandbox's TacticalOrdnance service is a simulation-only resolver for timed HE/smoke/flash effects. It consumes per-agent inventory and emits outcomes; it does not become a second agent brain. The adapter boundary remains authoritative for real projectile trajectories, collision, line-of-sight, damage, sensory effects and friendly-fire. Live SOLO:WG integration must translate AgentBrain's typed throw intent into existing game-owned execution and report the confirmed result back to the same runtime.


## Live Team Tactical Coordinator shadow integration

The existing Babylon game adapter now creates per-team TeamTacticalCoordinator instances when live bots acquire visible contacts. It records contact-lead/support-cover/flank/reserve/observer tasks with separated target offsets and 2.5-second target hysteresis. Assignments are isolated by team and exposed as diagnostics through engine.js events named bot-world-intelligence-team-shadow.

This stage is intentionally shadow-only: it does not replace or override legacy movement, navigation, weapons, cover or projectile execution. The purpose is to compare proposed team roles/targets against actual game behaviour before staged activation. It does not yet connect the sandbox's A/B bomb-round controller or grenade effects to live gameplay.


### Live tactical shadow parity telemetry

The Babylon game loop samples each active TeamTacticalCoordinator assignment at most once every two seconds and emits bot-world-intelligence-shadow-sample events. Each sample records the agent's distance to its proposed role target and the distance between that target and the legacy navigation goal when one exists. This allows comparison of proposed team intent with actual legacy movement before any movement override is enabled. Shadow assignments remain diagnostic-only.


### Live Babylon adapter browser acceptance

The Poison River runtime QA now invokes the real WorldIntelligenceGameAdapter against the actual spawned Babylon bot objects with a controlled synthetic visible contact. It verifies an elected leader and at least three distinct role/target assignments. The hook snapshots and restores bot threat/task fields and resets the adapter afterward, so the QA stimulus cannot leak into subsequent gameplay traversal checks. The runtime report includes the shadow coordination result. This validates the live adapter wiring without enabling movement overrides.


### Runtime QA parity report fields

The controlled live-adapter smoke report includes the elected leader, each participating bot's assigned role and target, current world position, distance to the proposed target, legacy navigation-goal alignment when available, mean distance summaries and count of available legacy-goal samples. The test hook restores all mutated bot threat/task fields and resets the adapter in a finally block. The test is diagnostic only and never moves bots to shadow targets.


### Stage 1 roster boundary in runtime QA

The current Claude Stage 1 Poison River game runtime intentionally creates a single opposing AI bot, not the former eleven-bot roster. The runtime smoke therefore requires at least one live bot. Its controlled team-coordination check uses the real Babylon bot roster when it contains three or more same-team agents and an opponent; otherwise it builds a temporary synthetic four-agent roster for adapter validation, reports source=synthetic-fallback, and restores/reset all test state. This is not evidence that squad movement is active in the one-bot live match. Multi-agent squad behavior is validated in the public TacticalSandbox and the shared live adapter remains shadow-only until the Stage 1 roster supports team-scale testing.
