# Claude handoff — TSBO Unified Game Brain

**Status:** READY_FOR_REVIEW  
**Date:** 2026-12-29  
**Target:** `docs/tsbo/TSBO_GAME_BRAIN_IMPLEMENTATION_TARGET.md`

## Assignment

Use the Unified Game Brain document as the consolidated design target for TSBO. The intent is for Claude to implement this game brain in staged, verifiable work after the architecture and current repository state have been audited.

## First required deliverable — no broad implementation yet

1. Read the complete Unified Game Brain target and all linked source specifications.
2. Audit the latest `main` branch, current TSBO feature branch, actual code, tests, CI and available CS:S v34 runtime/integration.
3. Build a system ownership map: what already exists, where it lives, what is partial, duplicated, obsolete or missing.
4. Identify conflicts between the target, current code and existing specs. Do not silently resolve user-level design conflicts.
5. Propose a concrete architecture and data/event contracts. You may change module boundaries or planner type, but explain trade-offs and show how every confirmed behaviour remains supported.
6. Propose an implementation order based on actual dependencies, with small milestones and explicit acceptance criteria.
7. Provide a risk register and test strategy, including behavioural scenarios and real target-runtime evidence.
8. Publish the audit, conflict report and architecture proposal as coherent Markdown files in this branch under `docs/tsbo/audits/` and `docs/tsbo/proposals/`.

## Scope boundaries

- Do not merge this feature branch into MAIN.
- Do not start a broad rewrite or silently replace existing systems.
- Do not invent final thresholds, prices, probabilities, cooldowns or balance values where the target marks them OPEN.
- Preserve the distinction between ordinary Support Squads and the global Juggernaut.
- Preserve the distinction between organic social groups and purchased support squads.
- Do not grant bots or the minimap omniscient information.
- Treat legacy economy/support values as evidence, not automatically approved balance.
- Do not claim CS:S v34 runtime compatibility without actual evidence.
- Keep Claude chat usage efficient: put analysis, proposals, evidence and questions in GitHub; chat should contain only a short link/status handoff.

## Implementation authorization

The user has requested one unified game brain that Claude will implement. This authorizes Claude to prepare the audit, architecture and staged implementation plan against the consolidated target. It does **not** waive the established review gate for a large architecture or multi-system implementation. After the first deliverables are reviewed, implementation can be approved in bounded stages with explicit acceptance criteria.

## Completion format

Publish:
- repository/runtime audit;
- system ownership map;
- conflict/gap report;
- architecture and contracts proposal;
- staged roadmap;
- decision log;
- risk register;
- test/evidence plan.

Each report must distinguish observed facts, user-confirmed requirements, legacy evidence, Claude recommendations and unresolved decisions. Link exact source paths and commit SHAs.
