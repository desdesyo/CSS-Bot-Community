# SOLO:WG — Director-approved six-stage production roadmap

**Date:** 2026-12-29  
**Status:** AUTHORITATIVE_PRODUCTION_SEQUENCE  
**Director:** user  
**Architect / orchestrator / reviewer:** ChatGPT  
**Implementation executor:** Claude  
**Primary project:** `desdesyo/CSS-Bot-Community`  
**Working branch:** `claude/tactical-smart-bots-overhaul-blueprint`

This roadmap supersedes the earlier ten-stage TSBO engineering backlog as the top-level production order. The earlier technical contracts remain subordinate references for Stage 5 and for reusable infrastructure; they do not authorize Claude to start bot-brain work before Stages 1–4 are accepted.

## 1. Authority and execution rules

- The user is the director and makes product/gameplay decisions.
- ChatGPT owns architecture, technical planning, decomposition, acceptance criteria, review and integration.
- Claude is an implementation executor only. Claude must not redesign the game, reinterpret the director's requirements, choose gameplay policy, reorder phases, or start Stage 6.
- Claude must implement only the currently open stage. A later stage is locked until the director has entered the actual working game, reviewed it, supplied feedback, and ChatGPT has explicitly opened the next stage.
- At each gate, publish a playable build, exact commit, direct launch link, concise change list, known issues and test/performance evidence. A code-only milestone is not an accepted stage.
- Keep one coherent implementation checkpoint per stage where practical. Do not spend the allowance on repeated status reports, speculative alternatives, broad rewrites or duplicated research.
- Claude should batch implementation and tests into coherent units, use existing project assets/code where valid, and report a concrete blocker once rather than repeatedly retrying. Do not sacrifice quality or silently omit requirements to save tokens.
- No month-long open-ended development loop: each stage has a bounded scope, explicit acceptance checklist and one director review gate. ChatGPT should keep follow-up corrections focused on observed defects and requested changes.
- Work on the authorized feature branch; do not merge to MAIN or publish a release without explicit approval.

## 2. Stage 1 — Poison River: complete playable map layout

**Purpose:** establish Poison River as the foundational game map and bring its gameplay concept close to final before visual polish.

### Scope
1. Make Poison River the primary map and the only map in the active playable map selection for this production line.
2. Inventory other maps and their assets/dependencies first. Remove low-value maps from the active game selection; preserve reusable unique assets and keep a recoverable archive until references are checked. Do not destroy shared assets or unrelated projects.
3. Reconcile the known world-scale discrepancy before building more geometry: the production brief states 1000 × 2000 m, while existing implementation coordinates were reported around 176 units. Establish and document one consistent scale and coordinate convention.
4. Implement the approved Poison River production layout: forest industrial complex, laboratory approximately +2–3 m, hill above the tunnel, rockfall near T, river and its three approved crossings, tactical routes and the confirmed site/spawn relationships.
5. Build the actual traversable terrain and spatial composition: riverbanks, elevation, landforms, hills, low ground, cliffs where specified, paths, bridges/fords/crossings, tunnel approach and connection, buildings and interiors where required, cover, trees, vegetation, rocks and industrial structures.
6. Ensure T/CT spawn areas, A/B, mid, chokepoints, flanks, rotation routes and sightlines are playable and do not become blocked by decorative assets.
7. Make all three crossings functional and navigable. Check path width, headroom, collision, slopes, entry/exit and tactical exposure.
8. Preserve established exclusions: no diagonal river, no double collector, no underwater tunnel, no invented +300/-300 m extreme terrain, no forest wall that blocks the intended view, and no blocked CT spawn. Do not revive previously rejected variants.
9. Add a simple map validation route / traversal checklist and fix obvious collision or navigation holes.

### Exit criteria — director must be able to
- launch the game and load Poison River reliably;
- walk the full map, visit both spawns and A/B, cross the river by each of the three crossings, and inspect the tunnel and key buildings;
- evaluate the tactical layout, route choices, cover, sightlines and vertical relationships;
- identify layout defects without needing to inspect source code.

**Stage 1 is not complete** if only a screenshot, static render, graybox preview or code commit exists. The map must be loaded and traversable in the working game.

## 3. Stage 2 — Full visual production

**Purpose:** transform the accepted Stage 1 map into a coherent, high-quality finished environment.

### Scope
1. Complete PBR material and texture work for terrain, water, concrete, metal, wood, glass, vegetation, structures and props.
2. Improve surface response using physically sensible albedo, normal, roughness and metallic maps; avoid flat or repetitive placeholder materials.
3. Build the environmental look: sky, atmosphere, fog/depth, environmental colour, distant silhouettes and a consistent art direction.
4. Implement deliberate lighting, soft shadows, ambient occlusion, contact shading and baked/real-time lighting choices where appropriate.
5. Improve water appearance and reflections in a way that fits the approved Poison River toxic-water identity; preserve readable gameplay silhouettes and navigation.
6. Add vegetation and prop detail without obscuring important routes, player silhouettes, entrances or sightlines.
7. Apply the director's visual-quality requirements recorded on 2026-12-28 where appropriate to this map and its materials: procedural surface variation/noise; tire-track normal detail where tire marks exist; differentiated ice/rubber roughness where those materials exist; AO; HDRI/environment lighting; soft forest shadows; planar water reflections where viable; subsurface scattering for snow only where snow is actually part of the scene; wheel particles and volumetric headlight beams only where vehicles/headlights exist; motion blur only if it does not impair combat readability; and final colour grading.
8. Quality must be layered: geometry and silhouettes first, material response second, lighting/shadows third, atmosphere and post effects last. Effects must never disguise missing or incorrect geometry.
9. Maintain a visual review capture set from fixed positions: both spawns, A, B, mid, all crossings, industrial complex, laboratory, tunnel and long sightlines.

### Exit criteria
- launch and inspect the visually complete map in-game;
- no major placeholder surfaces or inconsistent material families remain in primary play spaces;
- lighting and shadows support navigation and combat readability;
- water and environment match the approved visual direction;
- the director can inspect the complete map and submit visual corrections.

## 4. Stage 3 — Deep performance optimization

**Purpose:** maximize stable frame rate while preserving the accepted visual quality from Stage 2.

### Scope
1. Establish reproducible performance baselines before changes: target devices/resolutions, scene complexity, average FPS, 1% lows, frame time, CPU/GPU bottlenecks, memory and load time.
2. Apply the current Babylon.js performance recommendations and APIs appropriate to the project's actual Babylon version. Verify recommendations against official Babylon.js documentation rather than relying on memory.
3. Profile and optimize draw calls, mesh count, material count, shader variants, texture memory, geometry complexity, scene traversal and per-frame JavaScript work.
4. Use appropriate instancing/thin instances, batching/merge only where it preserves culling and material behaviour, and reuse immutable geometry/material resources.
5. Apply frustum/occlusion culling and spatial partitioning where effective; do not disable visibility of objects that should be visible.
6. Implement LOD and distance-based detail for suitable objects, with transitions that do not visibly pop in primary gameplay views.
7. Optimize shadows, reflection probes/planar reflections, AO, post-processing, particles, volumetric effects and texture formats/resolutions individually. Preserve the visual result through cheaper implementations where possible.
8. Avoid per-frame allocations, redundant transforms, repeated scene searches, excessive observers and unnecessary physics/collision work.
9. Optimize loading, asset compression, asynchronous preparation and disposal/lifecycle to prevent memory leaks and stutters.
10. Measure each major optimization against the same benchmark scenes and capture before/after evidence.

### Exit criteria
- director can play the same map and compare stable measured performance;
- no major visual regression from Stage 2;
- bottlenecks and optimizations are documented with evidence;
- performance targets are stated from measured results, not invented or claimed without a test.

## 5. Stage 4 — Arsenal and first team battles

**Purpose:** turn the map into a basic playable team shooter before introducing advanced bot intelligence.

### Scope
1. Expand the usable weapon arsenal with distinct weapon data, handling, fire modes, reload, ammunition, recoil/spread and audio/visual feedback as supported by the current runtime.
2. Implement reliable hit detection, hitgroups where supported, damage, armour interaction, death and round reset.
3. Add initial CT and T teams and basic spawn/team lifecycle.
4. Give bots simple deterministic navigation routes and route goals on Poison River. Keep routes readable and testable; this is intentionally a baseline, not the final AI.
5. Implement basic perception and engagement: detect visible opponents, approach/hold/retreat using simple rules, fire, take damage and die.
6. Implement round start/end, team win conditions and the minimum objective loop required for a repeatable match on this map.
7. Keep weapon and combat systems separate from the future AgentBrain so Stage 5 can replace simple bot decisions without rewriting the combat foundation.
8. Ensure a human can enter and play/test the match, not only observe bots in a simulation.

### Exit criteria
- director can launch a complete match on Poison River;
- both teams spawn and navigate without systematic stuck routes;
- weapons, damage, deaths, rounds and win conditions work;
- bots fight using simple routes and basic combat logic;
- the director can assess weapon feel, team combat and map balance.

## 6. Stage 5 — Full TSBO game brain and today's approved mechanics

**Purpose:** replace baseline bot logic with the complete unified, individual and socially aware game brain.

### Scope
Implement the approved TSBO gameplay target and engineering contracts, including:
- persistent per-bot AgentBrain and deterministic decision state;
- bounded local perception, evidence provenance, personal memory, decay and contradiction handling;
- communication delivery, relays, latency/loss and recipient-specific knowledge;
- personality traits separate from temporary state;
- tactical assessment, hierarchical utility planning and explicit action state machines;
- pairwise directional social graph, trust, authority, competence confidence, respect, affinity, rivalry, resentment, reputation and suspicion as distinct dimensions;
- emergent leadership and voluntary groups; captain proposals influence but do not absolutely command;
- order arbitration among a bot's own tactical assessment, relationship to issuer/captain and current personal state;
- minimap spatial knowledge, event markers and allied overhead role/trust markers exactly as specified;
- economy ledger and only director-approved economic policies;
- ordinary support squads, separate from Juggernaut;
- global CT/T Juggernaut controller with confirmed gates, shared cooldown, tactical spawn selection, six independently damageable plates and physical deployment lifecycle;
- diagnostics, deterministic scenarios, replayable logs and performance budgets.

Use the detailed TSBO architecture and game-brain documents as the source of truth for mechanics. Do not invent values where the Director Decision Register says a user decision is still required. ChatGPT will resolve genuine design dependencies before Claude implements those policy branches.

### Exit criteria
- Stage 4's working game remains playable;
- the director can observe and test the new bot behaviour in live matches;
- individual, social, communication, minimap, economy, support and Juggernaut systems are integrated rather than disconnected demos;
- repeatable scenarios and tests support every major claim;
- no omniscient information leaks, hidden wallhack or unexplained random obedience;
- the director can complete a full gameplay review and provide corrections.

**Critical gate:** Stage 6 must not be drafted or started until the director has personally tested and accepted Stage 5. The user alone chooses Stage 6's goal.

## 7. Stage 6 — Reserved for the director

No scope, design, implementation or preparatory coding is authorized for Stage 6 now. After Stage 5 is complete and personally reviewed by the director, the director will choose the next direction. Claude must not pre-empt that decision.

## 8. Mandatory review gate after every stage

1. Claude completes the current stage and publishes a runnable build in the project.
2. Claude publishes the exact commit SHA, direct game link, build instructions only if necessary, changed areas, tests, known issues and evidence.
3. Claude stops. It does not start the next stage.
4. The director enters the working game and evaluates the result.
5. The director sends defects, corrections and wishes to ChatGPT.
6. ChatGPT turns them into a prioritized, bounded correction package and reviews the implementation.
7. Claude fixes the accepted feedback and republishes a verified build.
8. Only after the director's acceptance does ChatGPT open the next stage.

A stage can require more than one correction pass, but keep each pass tightly scoped to actual observations. Never force acceptance because of time or token pressure.

## 9. Resource discipline and anti-drift

- Do not spend Claude's allowance re-reading the entire repository on every stage. Reuse this roadmap, the accepted prior-stage report, current branch diff and only the relevant source docs.
- Do not generate alternative game concepts or speculative redesigns.
- Do not refactor unrelated systems while a stage is open.
- Prefer one coherent implementation batch, one verification batch and one concise report.
- Reuse proven assets and systems, but inspect their suitability; never claim an asset is complete if it is only a placeholder.
- If an upstream technical dependency or toolchain blocks work, report the exact error, environment, commit and smallest required decision.
- Preserve a known-good playable checkpoint for every accepted stage.
- No fake completion: distinguish code compiled, automated tests passed, browser build launched, and director verified in-game.
- The roadmap is the authority for stage order. Detailed TSBO contracts remain binding for Stage 5.

## 10. Authoritative references

- [Poison River production source](https://github.com/desdesyo/pamyat/blob/main/POISON_RIVER_PROD.md) — map geometry, dimensions, routes, structures, crossings, exclusions and prior failure history. If the file path is unavailable to the executor, stop and ask ChatGPT for the exact source location; do not reconstruct it from guesses.
- [TSBO Unified Game Brain target](TSBO_GAME_BRAIN_IMPLEMENTATION_TARGET.md)
- [TSBO Engineering Architecture & Contracts](TSBO_ENGINEERING_ARCHITECTURE_AND_CONTRACTS.md)
- [TSBO Director Decision Register](TSBO_DIRECTOR_DECISION_REGISTER.md)
- [Baseline repository audit](audits/TSBO_BASELINE_REPOSITORY_AUDIT_2026-12-29.md)

