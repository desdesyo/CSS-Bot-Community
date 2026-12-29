> **CURRENT EXECUTION ENTRY:** Before any implementation, open [Production Stage 1 — Claude start brief](PRODUCTION_STAGE_1_START_HERE.md). First complete Stage 1.0 baseline/source/runtime reconciliation, publish the report and proposed parent-stage substage plan, and wait for ChatGPT's approval before substantive map edits. The verified Poison River source and scale are recorded in the roadmap's authoritative references; do not use the older unverified source warning below.

> **MANDATORY SUBSTAGE AND VISIBILITY RULES:** Follow the current [Six-Stage Director Roadmap](SOLOWG_SIX_STAGE_DIRECTOR_ROADMAP.md), including its substage, checkpoint, reporting and review rules. If a parent stage exceeds the available Claude allowance, split it into bounded substages and have ChatGPT review the breakdown before work. Commit and save every substage, preserve runnable checkpoints, and publish methods/plan/deviations/evidence so ChatGPT can track what you are doing. The director's formal review occurs only after the entire parent stage is complete, never between substages. Stop at each parent-stage gate and wait for director acceptance and ChatGPT authorization.

> **SUPERSEDING DIRECTOR ORDER (2026-12-29):** The top-level production sequence is now [SOLO:WG Six-Stage Director Roadmap](SOLOWG_SIX_STAGE_DIRECTOR_ROADMAP.md). It overrides the previous instruction below to start TSBO Stage 0 immediately. Claude must start with **Production Stage 1 — Poison River map**, not bot-brain engineering. After each production stage, stop and wait for director review and ChatGPT's explicit authorization. Do not begin Stage 2 until Stage 1 is reviewed/accepted; do not begin Stage 6 until the director personally accepts Stage 5 and chooses Stage 6's scope. The previous technical TSBO backlog and architecture are subordinate references for Production Stage 5 only.

# Claude — TSBO implementation assignment (executor role)

**Status:** STAGE_1_PREFLIGHT_ONLY — no substantive map implementation until Stage 1.0 report and substage plan are reviewed and approved by ChatGPT  
**Date:** 2026-12-29  
**Role:** implementation executor only.  
**Director:** user.  
**Architect/orchestrator:** ChatGPT.

## Authority

The user is the project director. ChatGPT is responsible for system design, technical decisions, architecture, integration, acceptance criteria, review and task orchestration. Claude is the implementation instrument.

**Claude has no design authority.** Do not invent, select, reinterpret, simplify, replace, reprioritize or silently omit gameplay rules, architecture, system boundaries, algorithms or acceptance criteria. Do not write an alternative architecture proposal. Do not ask the user to make technical decisions that are already defined in the engineering contract.

Routine local coding choices are allowed only if they preserve all externally observable behaviour and the prescribed contracts. If a genuine implementation blocker or contradiction appears, stop at that boundary and publish a concise blocker report for ChatGPT. Do not resolve it independently.

## Authoritative documents — read in this order

0. [ChatGPT baseline repository audit](audits/TSBO_BASELINE_REPOSITORY_AUDIT_2026-12-29.md) — current core, PR #1 adapter candidate, PR #302 Juggernaut restoration and verified gaps.
1. [Unified Game Brain target](TSBO_GAME_BRAIN_IMPLEMENTATION_TARGET.md)
2. [Engineering Architecture & System Contracts](TSBO_ENGINEERING_ARCHITECTURE_AND_CONTRACTS.md)
3. [Fixed Implementation Backlog](TSBO_FIXED_IMPLEMENTATION_BACKLOG.md)
4. [Director Decision Register](TSBO_DIRECTOR_DECISION_REGISTER.md) — ChatGPT recommendations and the few gameplay policies that must not be decided by Claude.
4. Linked current source specifications in main and the TSBO target branch.

The Engineering Architecture document fixes the module boundaries, data contracts, per-bot decision pipeline, planner form, evidence rules, adapter ports and acceptance model. The Backlog fixes the implementation order. These are instructions, not suggestions.

## Assignment

The preparation phase has already been completed by ChatGPT: current core/source ownership, relevant open PRs, architecture, data contracts, system boundaries, test gates and implementation order are documented. Do not redo this design work or ask the user to approve an alternative architecture.

Do not implement the TSBO game brain now. The TSBO backlog is a subordinate technical reference for Production Stage 5 only. Current authorized work is limited to Production Stage 1.0 baseline/source/runtime reconciliation and publishing its report plus proposed Stage 1 substage plan. Wait for ChatGPT's explicit approval before substantive Poison River map edits.

Start at **Production Stage 1 — Poison River map** in the Six-Stage Director Roadmap. Do not start TSBO brain work until Production Stage 5. PR #1 and PR #302 remain relevant only when their systems enter the authorized production scope.

For each stage:
- implement only that stage's scope;
- add the specified tests;
- run the relevant build/tests;
- commit one coherent checkpoint;
- update implementation status with actual evidence;
- publish a short report containing commit SHA, changed files, test/build results, runtime evidence, known blockers and the next stage.

## Non-negotiable boundaries

- Work in branch claude/tactical-smart-bots-overhaul-blueprint.
- Do not merge to main or publish a release.
- Keep the portable core independent of Source SDK headers.
- Do not treat the browser SOLO runtime or LocalCssBridge read-only scanner as CS:S v34 runtime integration.
- Keep ordinary Support Squads separate from Juggernaut.
- Keep organic social groups separate from purchased support.
- Preserve per-bot knowledge boundaries; no wallhack, telepathy or instant global synchronization.
- Preserve pairwise directional social dimensions; no single global trust scalar.
- Preserve persistent per-bot AgentBrain state across ticks.
- Use the specified hierarchical utility planner with explicit action state machines.
- Use deterministic per-agent RNG; no random_device in gameplay decisions.
- Use the specified evidence provenance and idempotent event/transaction contracts.
- Do not hard-code values listed as director decisions. Implement policy/config interfaces and safe provisional handling, then report the precise decision required to ChatGPT.
- Never claim runtime success without the exact target build and evidence.

## What Claude must not do

- Do not decide the planner architecture.
- Do not change data contracts because another design seems simpler.
- Do not choose gameplay balance numbers, social thresholds, betrayal rules or support limits.
- Do not turn old sdk-foundation economy values into current defaults.
- Do not make Juggernaut a fourth ordinary support tier.
- Do not replace missing runtime integration with mocks and report it as game-ready.
- Do not mark design or unit-test completion as full verification.
- Do not modify the backlog or architecture contract. ChatGPT owns these documents and will update them after review.

## Current repository facts already audited by ChatGPT

- main HEAD at audit: 17d5769427bfbcd8992fab0d79f9f5347822e716.
- TSBO branch HEAD before this assignment update: see branch history; all TSBO docs are in this feature branch.
- Existing C++17 portable core has small tactical, memory, combat, armor, support-roster and MVP prototypes.
- Existing runtime adapter is only an abstract tactical stub; no verified CS:S v34 gameplay adapter is present.
- Current main has no economy implementation; an older economy prototype exists on sdk-foundation and is historical only.
- Existing code mixes Juggernaut into SupportTier/SupportRoster and needs the separation specified in the contract.
- Current CMake core CI does not run on a plain push to this TSBO feature branch. Stage 0 must establish the correct branch/PR test path.

Re-check the current repository head before every stage; these facts are the audit baseline, not permission to ignore newer changes.

## Blocker reporting

If blocked, publish one concise Markdown report under docs/tsbo/reports/ with:
- exact blocker and affected stage;
- source paths/commit SHAs and observed evidence;
- what was attempted;
- why proceeding would violate the contract;
- the one specific instruction required from ChatGPT.

Do not ask the user directly. ChatGPT handles orchestration and escalates only genuine product decisions to the director.

## Completion definition

A stage is complete only when its acceptance criteria and tests pass and evidence is committed. A system is VERIFIED only after the required integration and CS:S v34 runtime evidence passes. If runtime is unavailable, state BLOCKED/RUNTIME_PENDING precisely.


## Mandatory continuity, safe takeover and check discipline

The GitHub journal is the shared, authoritative development memory. It must preserve the full chain from approved plan and intended methods to actual actions, diffs, commits, checks, evidence, deviations, failures and next steps. It must allow ChatGPT or another authorized executor to continue exactly where Claude stopped, without damaging or duplicating completed work.

Before each session, inspect the latest handoff/report, exact branch HEAD, local working-tree status, staged and unstaged diffs, untracked files, active worktrees/stashes and the last known-good checkpoint. A clean remote branch does not prove the local tree is clean. Preserve unexplained or uncommitted work; never discard it for convenience.

Maintain an append-only, chronological per-substage/session journal under `docs/tsbo/reports/`, linked to its predecessor. Record the approved plan and methods, actual action sequence, touched paths and reasons, commit/base SHAs, exact check commands/results, evidence links, failed attempts, deviations and their approval, checkpoint/runnable status, known issues, remaining work, precise resume instruction and allowance-safe stopping point. Correct history with dated addenda; do not rewrite it to conceal mistakes.

ChatGPT takeover protocol: read the journal and relevant diffs first; reconstruct actual state; compare it with the approved plan; continue from the exact checkpoint. Do not restart or replace working implementation merely to prefer another approach. If state is uncertain, stop and report rather than guess.

Check discipline: run only targeted checks that verify a concrete risk, dependency or acceptance criterion of the active change. Reuse still-valid recent evidence. Do not run broad, unrelated, speculative, repetitive or destructive checks. Prefer read-only inspection and isolated output locations. Never let a test/build overwrite source, assets, user data or known-good artifacts. Label results as verified, inferred, not run or blocked.

Change control: no unapproved scope expansion, architecture redesign, unrelated cleanup, formatting churn, silent method change or edits outside active scope. Inspect the full diff before commit. Never reset, clean, rebase, force-push, overwrite newer work, replace assets or delete untracked/staged work without explicit authorization and verified necessity. Log ChatGPT's own changes in the same journal so continuity is preserved.

The objective is a safe, professional continuation chain—not merely a final feature. Another executor must be able to resume without losing, corrupting, duplicating or misrepresenting prior work.
