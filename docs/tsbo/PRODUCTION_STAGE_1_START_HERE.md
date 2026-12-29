# SOLO:WG Production Stage 1 — Claude start brief

**Date:** 2026-12-29  
**Status:** READY_FOR_CLAUDE_PREFLIGHT — implementation starts only after ChatGPT reviews the proposed substage plan  
**Parent stage:** 1 — Poison River map  
**Director:** user  
**Architect / reviewer:** ChatGPT  
**Executor:** Claude  
**Target repo / branch:** desdesyo/CSS-Bot-Community / claude/tactical-smart-bots-overhaul-blueprint

## Read first

1. [Six-stage director roadmap](SOLOWG_SIX_STAGE_DIRECTOR_ROADMAP.md) — controlling production order and review gates.
2. [Poison River master contract](https://github.com/desdesyo/CSS-Bot-Community/blob/main/docs/POISON_RIVER_MASTER_SPEC.md) — authoritative map concept and object relationships.
3. [Current approved XY source image](https://github.com/desdesyo/CSS-Bot-Community/blob/main/logs/IMG_20261206_133022.jpg) and the existing traces/layout data on the relevant branches.
4. Existing relevant reports under docs/poison-river-knowledge/ and the separate claude/poison-river-build branch, if they exist. Inspect and reuse valid work; do not assume preview code is integrated or accepted.

Do not load the full historical Poison River archive. Follow links only when the current audit demonstrates they are needed.

## Authority

Claude executes. Claude does not change the six-stage order, map concept, architecture, acceptance criteria or user decisions. ChatGPT reviews the technical plan, resolves conflicts and approves substage boundaries. Do not start Stage 2, Stage 3, Stage 4 or TSBO Stage 5.

## First work unit — Stage 1.0: baseline and source/runtime reconciliation

This is a bounded preflight substage. Its purpose is to establish what already exists and prevent duplicate or incorrect implementation.

### Required method

1. Verify the current branch HEAD and working tree. Record exact SHA. Do not modify main, merge a PR, publish a release or overwrite another branch.
2. Identify the actual SOLO:WG game entry page and runtime route. Distinguish the playable game from map viewer, Workbench, editor, preview and test harness.
3. Trace the authoritative map data flow end to end: source geometry → transforms/scale → rendered terrain/structures → collision and walk surface → navigation → toxic-water/hazard mask. Identify whether these systems share one coordinate transform and data source.
4. Inspect existing map implementation and prior Poison River branch/report artifacts. Build an inventory of reusable work, missing work, conflicting work and unverified claims. Do not recreate already completed structures without checking them.
5. Reconcile source semantics with the master contract. Current accepted XY basis is the 2026-12-06 digitization, saved traces/provenance and current layout dataset. Keep the 35×70 grid candidate confidence at 0.85 and landmark-centre confidence at 0.55–0.75. Do not turn uncertain centres into exact boundaries.
6. Runtime scale is 1000×2000 plan units × 0.15 m/unit = 150×300 m. Keep authoring-grid coordinates distinct from physical metres. Do not reopen the superseded 2026-12-29 comparison that treated those as directly comparable.
7. Record a small baseline: current game launch status, screenshots or video of the actual game route, current map state, relevant tests, known defects and whether player traversal/collision can be exercised. No synthetic viewer screenshot as proof of playable game.
8. Propose the complete bounded substage breakdown for Parent Stage 1. For each substage state goal, dependencies, exact files/modules expected to change, method, test/evidence, checkpoint and allowance estimate. ChatGPT must approve this breakdown before substantive Stage 1 implementation.

### Stage 1.0 deliverables

Commit a concise report under docs/tsbo/reports/ containing:
- branch and exact baseline HEAD;
- game entry URL/route and runtime entry files;
- map data-flow diagram or concise path trace;
- verified source files and source confidence;
- coordinate transform and scale findings;
- inventory of existing/reusable map work and gaps;
- tests/build commands and actual results;
- screenshots/logs where available;
- proposed Stage 1 substages with dependency order and acceptance evidence;
- blockers and exact questions for ChatGPT;
- Claude allowance-risk estimate and next bounded action.

Stage 1.0 is complete only when this report is committed and ChatGPT has reviewed/approved the proposed breakdown. Do not treat it as map completion.

## Parent Stage 1 map target

Implement the master-contract map layout, not a generic arena and not the later visual-polish pass:

- predominantly level natural forest industrial site;
- A: laboratory on a local 2–3 m rise, with walkable perimeter, paths, chemical yard and barrel transport van;
- B: terrorist server facility, server/network rooms and separate hacker van;
- distinct T and CT spawn bases, distinct from A/B objectives;
- yellow toxic river crossing the map between upper and lower halves;
- exactly three distinct crossings: bridge; four low chemical cubes in zigzag; dry tunnel beneath a small local earth mound;
- authored paths, forest boundaries, cover, sightlines, routes, fence/perimeter, and the scene-defining T/CT story props from the master contract;
- walkable ordinary-player routes and consistent geometry/collision/navigation/hazard coordinates.

The current production target excludes the superseded giant mountain/ravine interpretation, diagonal river, double collector and underwater tunnel. Do not add them. Do not invent exact spawn/objective/path coordinates from prose; use the approved drawing and accepted digitization with their stated confidence.

## Suggested substage structure for ChatGPT review

This is a proposal to review, not permission to start all work:

- **1.0 Baseline/source/runtime reconciliation** — described above.
- **1.1 Geometry and spatial layout** — reconcile and implement the approved terrain, river channel, path network, A/B, T/CT and perimeter layout using one source of truth.
- **1.2 Functional crossings and traversal** — bridge, four-cube crossing, dry tunnel; collision, walkability, slope/headroom and toxic hazard boundaries.
- **1.3 Structures and gameplay-relevant dressing** — required lab/server/base/interior and story objects, cover and sightline validation; keep visual material polish for Stage 2.
- **1.4 Integrated map validation** — launch actual game, traverse all routes and crossings, verify collision/navigation/hazard alignment, capture full map evidence and preserve a runnable checkpoint.

ChatGPT may alter these substage boundaries or sequence to fit the actual architecture and Claude allowance, without changing Parent Stage 1 acceptance criteria.

## Save/checkpoint protocol

At the end of every substage:
- commit all source, assets, configuration, docs and tests;
- report exact SHA, changed paths and completed/remaining checklist;
- provide actual test commands/results and artifact links;
- preserve a runnable checkpoint where possible;
- state known issues and next action;
- stop before Claude allowance becomes unsafe.

No director gameplay review between substages. The director reviews only after all of Parent Stage 1 is integrated and runnable. Claude then stops for director review and waits for ChatGPT's correction package/authorization.

## Out of scope

- Stage 2 PBR/material polish, final lighting/atmosphere and post-processing.
- Stage 3 deep performance optimization (except record current baseline and avoid knowingly introducing severe regressions).
- Stage 4 arsenal, weapon handling and first team battles.
- Stage 5 AgentBrain, social systems, minimap intelligence, economy, ordinary support squads and Juggernaut.
- Stage 6 is reserved and must not be scoped or started.
- Do not use the older gameplay-polish handoff as permission to pull all weapon, roster, bot, animation or combat defects into Stage 1. Those are retained as later-stage references unless a narrowly scoped map dependency is approved by ChatGPT.
