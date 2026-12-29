# SOLO:WG Production Stage 1.0 — baseline and source/runtime reconciliation

**Date:** 2026-12-29  
**Parent stage:** Production Stage 1 — Poison River  
**Status:** REMOTE_PREFLIGHT_CHECKPOINTED — ChatGPT plan review complete; local working-tree verification remains required before code edits  
**Executor context:** ChatGPT remote GitHub inspection  
**Target branch:** `claude/tactical-smart-bots-overhaul-blueprint`

## 1. Exact repository baseline

- Target branch HEAD: `b0e01d7ffcc90ce06e099e06386365fd36c35b20` — [Clarify Stage 1 preflight-only authorization](https://github.com/desdesyo/CSS-Bot-Community/commit/b0e01d7ffcc90ce06e099e06386365fd36c35b20).
- Main baseline / merge base: `17d5769427bfbcd8992fab0d79f9f5347822e716`.
- Branch comparison: target branch is **29 commits ahead, 0 behind** main. The compare endpoint reports nine added documentation files and no changed runtime/source/assets/tests. The branch is a planning/handoff branch at this checkpoint, not a map implementation branch.
- The target branch's latest commit changes only `docs/tsbo/CLAUDE_UNIFIED_GAME_BRAIN_HANDOFF.md` and explicitly limits Claude to Stage 1.0 preflight; substantive map implementation must wait for ChatGPT review.
- No PR or merge is required for this report. This report is committed only to the target branch. `main` is untouched.
- **Local working tree is not observable through the remote GitHub connector.** No claim is made that Claude's local tree is clean. Before any code edit, the next executor must run and record `git status --short --branch`, tracked/staged diffs, untracked files and any worktree/stash state, preserving all unexplained work.

## 2. Actual game entry and runtime route

- Playable game entry: `engine/v2/index.html`.
- It bootstraps the existing game and imports `engine/v2/engine.js`; this is not the Workbench, standalone map preview, or camera-only viewer.
- Stage 1 game route: https://desdesyo.github.io/CSS-Bot-Community/engine/v2/?map=poison-river-stage1
- `engine.js` registers `poison-river-stage1` as a separate map option and calls `buildPoisonRiverStage1Map(B, scene, mobile)` inside the existing Babylon scene. The runtime does not create a second engine/iframe for this map.
- The original `poison-river` map remains a separate option and rollback path. The current selector also contains `city-v3` and `stable-wg2`; the Stage 1 roadmap requires Poison River to become the only active map in this production line, after auditing shared dependencies and preserving reusable assets.

## 3. Map source and end-to-end data flow

```text
index.html
  -> engine.js (existing SOLO:WG Babylon scene and game loop)
     -> poison-river-stage1-runtime.mjs
        -> poison-river-layout.mjs  [plan, transforms, zones, trails, crossings, heights]
        -> poison-river-stage1.mjs  [terrain mesh + toxic river mesh]
        -> poison-river-crossings.mjs [bridge + four cubes + dry tunnel]
        -> poison-river-tactics-view.mjs / poison-river-tactics.mjs [routes + cover]
     -> Stage 1 adapter functions used by engine.js:
        spawn/objectives, walkHeight, walkability, water/channel/tunnel,
        jump platforms/links and route queries
     -> collision mesh collection + navigation grid
        (groundHeightAt = activeMapWalkHeight;
         isWalkableAt = activeMapWalkable;
         jumpLinks = getStage1JumpRoute().links)
     -> player/bot movement and toxic-water checks
```

Verified source responsibilities:

- `poison-river-layout.mjs` is the shared source for plan-to-world conversion, zone/trail/crossing coordinates, height profile, walk height, walkability, cube positions and toxic-water sampling.
- `poison-river-stage1-runtime.mjs` calls the terrain, river, crossings and tactics builders; it tags map collision/projectile-blocker meshes and publishes Stage 1 metadata on the scene.
- `engine.js` uses Stage 1-specific adapters for walk height, walkability, water/channel/tunnel and jump links. The navigation grid receives those same Stage 1 height/walkability functions and the authored jump links.
- This is a shared coordinate/data path at the adapter level. However, the actual player collision solver, mesh colliders, bot navigation and hazard timing still need an end-to-end in-game traversal audit; common source functions alone do not prove all runtime consumers are aligned.

## 4. Coordinate system and confidence

- Authoring plan: 1000 × 2000 plan units.
- Transform: `x = (u - 500) × 0.15`; `z = (v - 1000) × 0.15`; `y` is world elevation.
- Runtime footprint: 150 × 300 metres. Authoring plan units must not be confused with physical metres.
- Accepted source: 2026-12-06 digitization `logs/IMG_20261206_133022.jpg`, saved traces and current layout dataset.
- Preserve the 35 × 70 grid candidate confidence of 0.85 and landmark-centre confidence of 0.55–0.75. These are provenance/confidence values, not exact building boundaries.
- Keep existing accepted XY `ZONES`, `TRAILS` and `CROSSINGS` as the working dataset unless a documented source comparison or direct user decision justifies a change. Do not silently rescale or rederive the plan.

## 5. Critical contract conflict found — must resolve in Stage 1.1

The current integrated `engine/v2/poison-river-layout.mjs` still contains the older terrain interpretation:

- `HEIGHTS.mountainM = 12` and a generated mountain/crest around the right tunnel;
- `RIVER.gorgeDepthM = 8`, with the river bed reaching approximately -10.6 m on the gorge side;
- zone elevations `T=-10, CT=+10, A=+10, B=-10`;
- `mountainHeight()`, `gorgeFactor()` and the terrain builder implement that mountain/gorge profile.

This conflicts with the controlling current `docs/POISON_RIVER_MASTER_SPEC.md` and the 2026-12-29 six-stage roadmap, which require a predominantly level natural forest industrial site, A on a local 2–3 m rise, only a small local earth mound above the dry tunnel, and explicitly reject giant mountains/deep ravines/extreme terrain. The old `docs/poison-river-knowledge/13_ORIGINAL_TERRAIN_AND_CROSSINGS.md` records the superseded mountain/gorge interpretation and must not override the newer master contract/roadmap.

**No geometry was changed in this preflight.** Stage 1.1 must reconcile this conflict against the master contract while preserving accepted XY provenance. Do not choose a new elevation scheme or move zones by guesswork. Any remaining ambiguity must be returned to ChatGPT before implementation.

## 6. Existing work inventory

### Reusable and already integrated

- PR #301, [Integrate Poison River Stage 1 into SOLO:WG](https://github.com/desdesyo/CSS-Bot-Community/pull/301), is merged. Its integration report is `docs/reports/poison-river-stage1-game-integration.md`.
- Integrated modules include `engine/v2/poison-river-stage1-runtime.mjs`, `poison-river-layout.mjs`, `poison-river-stage1.mjs`, `poison-river-crossings.mjs`, `poison-river-tactics.mjs` and `poison-river-tactics-view.mjs`. Do not recreate them.
- Existing game entry, Babylon scene, player motor, bot runtime, navigation grid, HUD and map selector are already wired to Stage 1.
- The old `poison-river` WorldForge map remains separate; preserve it as rollback until all references/dependencies are checked.
- The source branch `claude/poison-river-build` is **diverged** from main (65 commits ahead, 104 behind; common base `335566cb447c115502b01ed095fe37776cbdf86f`). It contains earlier preview sources, tests, reports and screenshot evidence. Treat it as read-only; do not merge/cherry-pick wholesale. Its Stage 1 source modules were already ported into the integrated runtime.
- Prior source-branch reports `08_STAGE0_REGISTER.md`, `09_STAGE2_CROSSINGS.md`, `10_COORDINATE_RECONCILIATION_AUDIT.md`, `13_ORIGINAL_TERRAIN_AND_CROSSINGS.md` and `13_GAME_ARCHITECTURE_AND_CI_AUDIT.md` are useful historical evidence, but their old preview-only claims and terrain decisions must be checked against the newer master contract and current runtime.

### Gaps / not yet proven against the current master contract

- Current active map selector still exposes four map choices; Stage 1 roadmap requires Poison River to be the only active map for this production line. Dependency/reference audit and reversible cleanup are still needed.
- The integration report verifies map geometry, river, bridge, four cubes, tunnel, spawns/objectives and routes, but does not by itself establish that the full master-contract lab/server buildings, interiors, T/CT bases, perimeter, vehicles and story props are complete.
- The integrated Stage 1 code still contains the mountain/gorge and ±10 m height interpretation described in section 5.
- Full player traversal/collision for every crossing, all route approaches, slope/headroom, hazard boundary alignment and absence of bypasses must be tested against the actual game build. Do not infer this from a preview or from bot-only navigation.
- Current integration report explicitly says FPS on a physical Redmi 12 has not been measured. Do not claim the 30 FPS target is met.
- A 30-view browser evidence run is reported below, but its artifact images were not downloaded/visually inspected during this remote preflight. The required current 30-user-camera review must be checked for correct capture provenance and coverage before it is treated as accepted visual evidence.

## 7. Existing tests and evidence (inherited, not rerun in this preflight)

The merged Stage 1 integration report records:

- Poison River Stage 1 Game Smoke #49 — SUCCESS: https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52482404279
- Engine/mobile regression — SUCCESS: https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52482404348
- Report Storage Validation — SUCCESS: https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52482404216
- Post-deploy runtime QA — SUCCESS: https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52483606984
- Browser evidence rerun — SUCCESS; report states 219 Node tests passed, all 30 visual review captures completed, and live gameplay/noclip/traversal smoke passed: https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52483607066

Relevant focused source tests include:

- `node --test engine/v2/poison-river-layout.test.mjs engine/v2/poison-river-tactics.test.mjs`
- `node --test engine/v2/engine.test.mjs`
- Actual browser smoke: `node tools/poison-river-stage1-game-smoke.mjs`

These results are inherited evidence for their recorded commits/environments. They were **not rerun** in this preflight. CI/browser success is not a physical Redmi 12 performance measurement. The screenshot/artifact contents were not independently inspected in this session.

## 8. Proposed bounded breakdown for Parent Stage 1

ChatGPT review: **APPROVED WITH THE GATES BELOW.** This breakdown preserves the Stage 1 goal and acceptance criteria; it does not authorize implementation until the local working tree is inspected and this report is checkpointed.

### 1.1 — Canonical geometry, coordinate contract and active-map scope

**Goal:** align the existing integrated source with the current master contract without losing accepted XY provenance or duplicating completed work.

- Dependencies: this report; master contract; six-stage roadmap; accepted 2026-12-06 digitization and trace provenance; current layout/runtime modules.
- Expected files: initially `engine/v2/poison-river-layout.mjs`, its focused tests and only directly required map-selection/dependency files in `engine/v2/engine.js`; docs/report updates. Exact paths must be confirmed before edits.
- Method: create a source-to-contract reconciliation table; preserve XY data and confidence; resolve vertical terrain conflict; define the small tunnel mound and A local rise; inventory other map references/assets before changing selection; preserve rollback and reusable assets.
- Acceptance: map coordinate round-trip tests; terrain profile samples at MID/A/T/CT/B/tunnel/river; no rejected mountain/gorge interpretation; active selection is Poison River-only for this production line without deleting shared assets; old map/assets remain recoverable.
- Checkpoint: one coherent commit with tests and profile evidence; no unrelated engine refactor.

### 1.2 — Three crossings and ordinary-player traversal

**Goal:** make bridge, exactly four zigzag low cubes and dry tunnel fully traversable in the real player runtime.

- Dependencies: accepted 1.1 geometry/height source.
- Expected files: `engine/v2/poison-river-crossings.mjs`, `poison-river-stage1-runtime.mjs`, focused layout/crossing tests and only necessary player collision/navigation adapter code.
- Method: verify approach continuity, deck/top heights, collision bounds, jump links/landing, tunnel width/headroom/floor, dry hazard masks, bank access and no bypasses. Keep geometry, collision, walkability, navigation and hazard sampling on the same transform/source.
- Acceptance: actual game player completes bridge, cube chain and tunnel both directions; no falling, trapping, invisible wall, false hazard or walk-through solid; automated regression and browser evidence.
- Checkpoint: commit code, tests, route/collision logs and ground-level screenshots.

### 1.3 — Required structures, bases, objectives and story dressing

**Goal:** complete the master-contract industrial forest site and gameplay-readable story spaces.

- Dependencies: stable 1.1 layout and 1.2 traversal corridors.
- Expected files: only existing/new map structure modules and their focused tests/assets; exact paths to be named after inventory. Avoid editing general game systems unless an approved map dependency requires it.
- Method: implement/verify A laboratory and walkable perimeter/chemical yard/barrel van; B server facility/interior and separate hacker van; distinct T/CT bases; fence/gates; paths, forest edges, cover/sightlines and required story props. Do not confuse objectives with spawns or the two different vans.
- Acceptance: each required location and story prop is physically represented, reachable where required, has correct collision and does not block intended routes/sightlines; evidence from the actual game.
- Checkpoint: commit structures/assets/tests and a concise location checklist.

### 1.4 — Integrated Parent Stage 1 acceptance and runnable checkpoint

**Goal:** prove the complete map as a playable game stage and preserve a known-good release candidate.

- Dependencies: 1.1–1.3 integrated.
- Expected files: only acceptance tests, smoke/capture tooling if gaps exist, evidence and final Stage 1 report; avoid source changes unless a specific acceptance defect is demonstrated.
- Method: launch the actual game entry; verify T/CT, A/B, paths, all crossings, collision, navigation, hazard boundaries, perimeter and story props; audit console/errors; capture the required 30-user-camera report; verify deployment identity and runnable link.
- Acceptance: full-stage checklist passes, all evidence tied to exact commit/build, 30-camera evidence reviewed, and rollback remains available. Do not claim physical-device FPS without a Redmi 12 measurement.
- Checkpoint: exact SHA, all relevant CI results, direct playable URL and report; then stop for director review.

## 9. ChatGPT review, blockers and next safe action

- **Substage breakdown:** approved as 1.1 → 1.2 → 1.3 → 1.4, with dependencies and acceptance evidence above.
- **No map implementation was started by this preflight.** No source, asset, configuration or test file was changed.
- Before the next code edit, the executor must verify and append the actual local working-tree/stash/worktree state. Preserve any uncommitted/untracked work. If it differs from the remote branch or contains unexplained work, stop and reconcile.
- The primary design conflict to address in 1.1 is the integrated legacy mountain/gorge/±10 m terrain profile versus the current master contract's predominantly level forest site, local A rise and small tunnel mound. Do not silently select the old terrain notes over the current master contract.
- Claude allowance estimate: keep each substage as a separate bounded session/checkpoint. 1.1 and 1.2 are medium-risk; 1.3 is potentially high-risk due to structures/assets; 1.4 is medium-risk. Exact remaining Claude Free allowance is not observable here. Stop after each coherent checkpoint rather than attempt the full parent stage in one session.
- Next bounded action: verify local working tree, then submit the 1.1 implementation plan/file list and wait for ChatGPT approval of any material geometry interpretation before editing.

## 10. Explicitly not run / not verified

- No local `git status`, diff, stash or worktree inspection (no Claude local filesystem in this environment).
- No fresh Node test run, local build, browser launch or screenshot capture.
- No direct visual inspection of the 30-view artifact images.
- No physical Redmi 12 FPS/thermal test.
- No changes to `main`; no merge, deployment, release or substantive map edits.


## 11. Dated execution correction — 2026-12-29 (SUPERSEDED)

The earlier instruction in this section claiming that the ChatGPT-authored Stage 1.1A task was approved is withdrawn. That task contained technical terrain values, implementation scope and test prescriptions invented by ChatGPT without user approval or independent Claude analysis. It was not authorized and must not be executed. See the dated correction below.


## 12. Role-boundary and authorization correction — 2026-12-29

This correction is authoritative and supersedes Sections 8, 9 and the earlier Section 11 wherever they conflict.

- The Stage 1.1A task at [STAGE_1_1A_EXECUTION_TASK.md](../STAGE_1_1A_EXECUTION_TASK.md) is **SUPERSEDED / NOT AUTHORIZED**. Its numerical terrain values, technical choices, file scope and prescribed tests were authored by ChatGPT and were not approved by the user or independently selected by Claude. Do not execute or treat them as requirements.
- User owns the desired map outcome and product/design decisions. The master contract and the user's explicit instructions are the product/design source of truth.
- Claude owns technical analysis and implementation: inspect relevant current code, choose architecture/technologies/methods, resolve technical issues, choose relevant checks, and decide whether the work should be split into coherent sessions. Claude proposes its own technical solution when encountering a technical problem.
- ChatGPT's role is limited to translating the user's requirements into GitHub handoffs and checking Claude's reports/results against those requirements. ChatGPT must not direct development, invent technical values, prescribe implementation details, or represent its own assumptions as user/Claude decisions.
- Preserve the useful Stage 1.0 findings above; do not repeat the repository-wide audit. Before edits, Claude must inspect its actual local branch/HEAD and working tree and preserve all local/uncommitted work. Remote GitHub state cannot establish local cleanliness.
- Protect Claude Free allowance: avoid redundant plan-only sessions, unnecessary preparatory stages, repeated audits and restating approved requirements. Claude should make a useful implementation result in one session when safe; if scope genuinely exceeds one session, Claude decides the split and records the concrete dependency and checkpoint.
- Every completed session must leave a coherent commit, concise report of actual actions and state, exact test commands/results, relevant evidence and a clear next step. No invented results or unsupported completion claims.

No map source implementation was performed by the ChatGPT documentation corrections recorded in this report.
