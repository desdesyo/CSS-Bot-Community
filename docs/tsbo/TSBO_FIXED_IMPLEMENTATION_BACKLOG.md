> **SUPERSEDED AS TOP-LEVEL SCHEDULE (2026-12-29):** Do not start or follow this ten-stage technical sequence as the project's production order. The controlling sequence is [SOLO:WG Six-Stage Director Roadmap](SOLOWG_SIX_STAGE_DIRECTOR_ROADMAP.md): map → visuals → optimization → arsenal/first battles → TSBO brain → director-selected Stage 6. This document is retained as a technical implementation reference for Production Stage 5 only. Its old Stage 0–10 numbering does not authorize work before Production Stage 5.

# TSBO — Fixed Implementation Backlog for Claude

**Date:** 2026-12-29  
**Status:** IMPLEMENTATION_SEQUENCE  
**Authority:** user = director; ChatGPT = architect/orchestrator; Claude = executor only.  
**Primary contract:** TSBO_ENGINEERING_ARCHITECTURE_AND_CONTRACTS.md  
**Gameplay target:** TSBO_GAME_BRAIN_IMPLEMENTATION_TARGET.md

Claude must execute the stages in this order. It may not reorder, merge, skip or redefine them. If a stage is blocked by a real dependency, report the exact blocker and wait for ChatGPT's next task. Do not start a later stage to conceal a blocked prerequisite.

## Stage 0 — Baseline and build gate

**Goal:** make the existing portable core a reliable, reproducible baseline before changing behaviour.

Tasks:
1. Confirm the current main and TSBO branch heads and capture them in the report.
2. Read the ChatGPT baseline audit, including open PR #1 (v34 adapter candidate) and PR #302 (Juggernaut restoration notes). Do not merge either PR or blindly transplant code.
3. Build the current C++17 core with CMake and run both existing CTest targets.
4. Record warnings, test results and exact compiler/toolchain.
5. Add a branch/PR CI path for the TSBO implementation branch. Preserve existing main/sdK-foundation behaviour; do not broaden triggers to unrelated workflows.
6. Add a small deterministic test harness utility for fixed match/bot/round seeds.
7. Do not modify gameplay logic in this stage.

Acceptance:
- clean configure/build;
- all existing tests pass unchanged;
- CI runs against the TSBO branch or its PR and reports exact SHA;
- baseline report and artifacts are committed.

## Stage 1 — Core identity, state and typed contracts

**Goal:** replace underspecified shared structs with the canonical data model, without yet changing live tactical outcomes.

Tasks:
1. Add fixed-width identity aliases and monotonic simulation-time type.
2. Add PersonalityProfile and AgentState as separate types.
3. Remove semantic dependence on one scalar global trust field; retain compatibility only through an explicitly named migration field if needed.
4. Add Observation, EvidenceRecord, TeamMessage, SocialEdge, TacticalIntent, DecisionResult and stable ReasonCode enums.
5. Add BrainTuningConfig with version field and explicit provisional/approved parameter metadata.
6. Add validation/clamping helpers for IDs, ranges, timestamps and non-finite numeric values.
7. Keep existing API compatibility wrappers only where tests/other code require them; mark wrappers deprecated and schedule removal.

Acceptance:
- compile and existing tests pass;
- unit tests cover valid/invalid ranges, NaN/infinity, IDs and enum bounds;
- no new gameplay outcome is claimed.

## Stage 2 — Evidence ledger, bounded per-agent memory and communication

**Goal:** make knowledge personal, traceable and non-omniscient.

Tasks:
1. Implement stable EventId/MessageId deduplication.
2. Implement per-agent evidence and memory stores with provenance fields from the architecture contract.
3. Refactor TeamMemory into a bounded event archive plus CommunicationBus delivery queue; do not let bots read the archive as a shared knowledge list.
4. Implement recipient-specific delivery, message expiry and relay-chain preservation.
5. Preserve original event identity through relays so duplicate relays never count as independent evidence.
6. Implement evidence freshness/decay and contact lifecycle: fresh → aging → stale last-known/probable/investigate → expired/disproven.
7. Update Mind::ShouldHeed to evaluate source trust separately from evidence truth, plus age, confidence, duplication and contradictions. Do not make random yes/no acceptance the only model.
8. Keep communication range/latency/loss values configurable and provisional until director approval.

Acceptance:
- unit tests prove bot A cannot read bot B's unseen evidence;
- a relayed message retains original source and ID;
- duplicate relays do not increase corroboration count;
- stale contacts cannot remain live;
- delayed/lost/contradictory messages produce explainable results.

## Stage 3 — Persistent AgentBrain and tactical planner

**Goal:** replace the fixed if/else decision chain with the agreed persistent hierarchical utility planner.

Tasks:
1. Add persistent AgentBrain owned by GameBrainRuntime for every active bot.
2. Persist state, evidence, memory, plan commitment and deterministic RNG across ticks.
3. Implement objective layer, candidate generation, feasibility checks, normalized utility scoring and explicit action state machines.
4. Move all tuning weights and thresholds into versioned BrainTuningConfig; no hidden magic constants in planner code.
5. Add interrupt/re-evaluation rules for immediate threats, objective changes, invalid routes and newly received critical evidence.
6. Keep TacticalBrain as the tactical planner implementation or migrate its public API in a controlled way; do not keep two competing tactical brains.
7. Ensure no known enemy count or location is inferred from authoritative hidden world state.

Acceptance:
- fixed-seed decisions are repeatable;
- the same input produces the same result for the same config/seed;
- high-priority events interrupt ongoing actions correctly;
- bot state persists across decision ticks;
- all objective and survival scenarios have tests.

## Stage 4 — Social graph, leadership and command arbitration

**Goal:** integrate individual tactical judgement, captain relationship and personality/state into one explainable decision.

Tasks:
1. Implement directed A→B social edges with distinct trust, authority, competence confidence, respect, affinity, rivalry, resentment, reputation and suspicion.
2. Implement gradual evidence-linked updates and bounded social memory.
3. Implement distributed candidate-leader evaluation and situational accepted leadership. No central forced captain and no fixed follower quotas.
4. Implement team intent as a proposal with issuer, goal, area, timing, evidence and confidence.
5. Implement Follow, Adapt, PartialSupport, DelayVerify, RefuseIndependent and CounterPropose arbitration outcomes.
6. Implement social subgroup membership as an emergent result of voluntary coordination, not pre-assigned slots.
7. Implement suspicion accumulation from evidence; keep it separate from proof and from trust. Do not implement irreversible traitor labels.
8. Ensure a bot without a captain remains active and uses its own tactical planner.

Acceptance:
- different bots react differently to the same order for reproducible, logged reasons;
- two informal leaders and split groups can emerge;
- high trust does not force unsafe obedience;
- no captain / dead captain does not freeze team behaviour;
- no global trust scalar remains as the authoritative relationship model;
- social learning uses only evidence the observer can know.

## Stage 5 — Minimap and overhead social markers

**Goal:** project the exact shared knowledge model into player-facing UI.

Tasks:
1. Implement event/contact icon model with provenance, freshness and status.
2. Implement the agreed orange→yellow→grey expiry halo, red confirmed status, purple last-known enemy status and temporary green checked-clear status.
3. Implement unknown flashlight-source marker as investigate/unknown-light, never confirmed enemy.
4. Implement one continuous spatial field; round reset is all purple; evidence drives local red/green; stale red/green returns to purple.
5. Apply line-of-sight, facing, obstacle and uncertainty footprint constraints. Nearby movement alone cannot clear hidden cells.
6. Implement allied overhead role icons and glowing trust ring: 👑 leader, 🫂 supporter, 👥 independent, 🔗 mediator, 👿 opponent, 👽 unknown.
7. Keep role, trust and group membership separate. Icons remain visible through geometry; scale compactly nearby/in combat; no constant pulsing.
8. Exclude ordinary social overhead markers from Support Squad and Juggernaut.

Acceptance:
- map tests prove no wallhack and no false clear behind occlusion;
- every round resets spatial field to purple;
- confirmed enemy and checked-clear evidence transition correctly and decay;
- flashlight remains unknown until additional evidence;
- event halos and trust halos are distinct;
- all six role marker states and distance-size behaviour have visual/runtime tests.

## Stage 6 — Economy ledger and policy integration

**Goal:** create safe transaction infrastructure, then apply only director-approved economic policy.

Tasks:
1. Implement portable integer-safe EconomyLedger with idempotent event IDs and transaction journal.
2. Separate wallet balance, debt, spendable amount and premium restriction state.
3. Implement reserve/commit/rollback transaction operations.
4. Implement rewards/penalties/credit/debt/team settlement/voluntary aid behind an explicit EconomyPolicy config.
5. Do not copy sdk-foundation values as defaults. Use policy fixtures only in tests until director approves a policy.
6. Connect money changes to bot candidate evaluation and voluntary aid, never directly to loyalty/trust.
7. Keep intent, decision quality and outcome separate for rewards/penalties.

Acceptance:
- duplicate events cannot double-charge or double-pay;
- failed purchases rollback;
- integer boundaries and credit limits are tested once configured;
- debt does not equal low trust;
- voluntary aid respects giver's available resources and personal needs;
- CT/T symmetry or intentional differences are explicit policy, not accidental code.

## Stage 7 — Ordinary Support Squads

**Goal:** implement only Recon, Tactical and Squad under their own controller.

Tasks:
1. Remove Juggernaut from ordinary SupportTier/SupportRoster semantics.
2. Implement exact ordinary purchase definitions: Recon $1,000 / 1 sniper; Tactical $3,000 / 1 assault; Squad $9,000 / 2 snipers + 2 assault.
3. Implement spawn reservation and atomic charge. Squad per-unit price is exactly $2,250; charge only for successfully created units.
4. Implement owner binding, follow intent and owner/teammate collision avoidance.
5. Implement role behaviour: sniper distance/line-of-fire; assault close/mid-range advance support.
6. Implement navigation recovery and no-teleport/no-geometry-overlap rules.
7. Implement cleanup on unit death, owner death/disconnect, team change and round end according to the approved lifecycle policy.
8. Keep unapproved eligibility/limits/cooldowns as explicit policy gates, not invented constants.

Acceptance:
- 0/1/2/3/4 squad spawn charges exactly $0/$2,250/$4,500/$6,750/$9,000;
- no charge on zero spawn or failed transaction;
- duplicate requests cannot double charge/spawn;
- owner follow, role behaviour, navigation and cleanup pass tests;
- support units use AgentBrain with role/owner context and do not replace core team bots.

## Stage 8 — Juggernaut global controller

**Goal:** implement one independent CT/T match-global deployment system.

Tasks:
1. Create JuggernautController and global match state; remove Juggernaut from ordinary support roster.
2. Validate 3 allied deaths, 3:30 elapsed, caller balance ≥$16,000, no active unit and no shared cooldown.
3. Reserve a safe tactical spawn before charge; commit exactly $16,000 only on successful deployment.
4. Enforce one active unit across both teams.
5. Enforce 3 full subsequent rounds of shared cooldown for CT and T.
6. Select spawn points using caller area first, then allied-held area/front, then safe fallback candidates; never random exposed spawn.
7. Implement arrival/deployment and cleanup states; transport-from-cover is the target presentation.
8. Retain six independently damageable plates; connect observed hit/plate evidence to the same communication and memory pipeline.
9. Keep exact body/plate durability, weapon and lifetime configurable until approved.

Acceptance:
- 2 deaths fails; 3 passes if other gates pass;
- 3:29 fails; 3:30 passes;
- $15,999 fails; $16,000 passes;
- CT/T concurrent requests result in one winner and one global active unit;
- both teams blocked for exactly 3 complete subsequent rounds;
- failed spawn costs $0;
- bots do not know unseen plate weaknesses;
- spawn selection is evidence-based and safe.

## Stage 9 — Source adapter and target runtime

**Goal:** connect portable core to a verified CS:S v34-compatible game-side environment.

Tasks:
1. Start from the adapter candidate in PR #1 (fix/core-build-and-v34-plugin), inspect its full diff and pinned SDK rights/build assumptions, and reconcile it with the AgentBrain contracts. Do not cherry-pick or merge the PR wholesale.
2. First prove which exact game-side SDK/fork/runtime can build and load against the user's CS:S v34 installation.
3. Implement the adapter ports defined in TSBO_ENGINEERING_ARCHITECTURE_AND_CONTRACTS.md.
4. Translate actual Source perception, radio, money, round, death, navigation, entity slots and actions into core contracts.
5. Implement bot-specific visibility/occlusion and ensure hidden server state is not exposed to AgentBrain.
6. Implement actual support/Juggernaut spawn, model assignment, owner binding, navigation and lifecycle.
7. Capture repeatable in-game scenarios and structured logs.
8. If a compatible v34 game-side integration cannot be proven, stop and report the exact blocker. Do not substitute browser game or read-only LocalCssBridge.

Acceptance:
- adapter compiles and loads in the exact target;
- bots act in live match;
- money, spawn, radio, navigation and lifecycle are verified;
- no fake adapter result is presented as runtime evidence;
- runtime evidence and exact build identity are committed.

## Stage 10 — Cross-system balance and final acceptance

**Goal:** verify the whole brain as one interacting system.

Tasks:
1. Run multi-bot deterministic scenarios and repeated seeded matches.
2. Test leadership changes, social splits, uncertainty, stale information, economic stress and support deployments together.
3. Profile CPU/memory and cap per-tick work.
4. Check for deadlocks, oscillation, squad clumping, runaway debt, economic farming, permanent suspicion, leader lock and support snowball.
5. Run target-runtime tests across multiple maps and both teams.
6. Update all source specs and status docs with evidence; mark only actually verified items complete.

Acceptance:
- no regression in existing core/UI;
- all behavioural scenarios pass;
- no omniscient knowledge leak;
- stable performance within measured budget;
- target runtime evidence exists;
- no unresolved director decision is silently hard-coded.

## Global rules for every stage

- Work only in claude/tactical-smart-bots-overhaul-blueprint until ChatGPT issues a new branch/PR instruction.
- Do not merge to main.
- One coherent commit per completed stage, not many status-only commits.
- Keep source docs and tests in the same stage commit where practical.
- Report changed paths, commit SHA, tests, build, runtime evidence, known blockers and next stage.
- Do not mark later stages complete because earlier foundations compile.
- Claude does not change this backlog. ChatGPT updates it after user direction or evidence review.


## Additional mandatory source reuse

- PR #1 is the reviewed candidate for the native v34 adapter. It already contains integration/cssv34/CSSBC_GameAdapter.cpp, native build scripts and a pinned source revision. Stage 9 must reuse/repair this foundation where possible, not create a parallel adapter.
- PR #302 is the isolated Juggernaut restoration branch. Stage 8 must preserve its separate-module direction and reconcile the documentation with the newer confirmed gates. Do not treat PR #302 as implemented gameplay.
- The PR #1 build script's catch-and-continue behaviour around CMake/CTest must be fixed before its CI can be trusted as a strict acceptance gate.
