# SOLO:WG — Six-stage director production roadmap

**Date:** 2026-12-29  
**Status:** AUTHORITATIVE_PRODUCTION_SEQUENCE  
**Product/design authority:** user  
**Technical analysis and implementation:** Claude  
**Task handoff and requirements verification:** ChatGPT  
**Working branch:** `claude/tactical-smart-bots-overhaul-blueprint`

This is the controlling production order. It supersedes the older ten-stage TSBO technical backlog as the top-level schedule. The older technical contracts remain subordinate references for Production Stage 5.

## 1. Authority and non-negotiable workflow

- User is director and owns product/gameplay decisions.
- The user defines the desired product/gameplay outcome and approves product/design direction.
- Claude is the developer and owns technical analysis and implementation. Claude independently inspects the relevant project state, selects architecture, technologies and methods, makes technical decisions, and decides whether work should be split into bounded sessions. Claude must not silently change the user's desired outcome or the six-stage production order.
- ChatGPT does not own architecture, technical planning, implementation decomposition, or technical decisions. Its role is to translate the user's requirements into clear GitHub handoffs and verify Claude's reports and results against those requirements. ChatGPT must not invent implementation details or turn its own assumptions into approved requirements.
- Claude should make useful implementation progress in the same session where safely possible, rather than spending limited allowance on redundant plan-only work or repeated audits. If a task is too large, Claude explains the concrete dependency and defines a useful checkpoint boundary.
- Claude publishes progress through GitHub: coherent commits, concise reports, actual test results, relevant evidence and exact build identity. ChatGPT checks these artifacts against the user's requirements; it does not direct Claude's technical approach.
- The durable plan, status and evidence live in GitHub. Never imply Claude has started or that ChatGPT has observed progress until repository evidence confirms it.

## 2. Stage / substage / review rules

- The six numbered stages are the only director review gates.
- A stage may be split into internal substages or work packages whenever its scope is too large for one coherent implementation cycle. Claude determines the technical breakdown and explains concrete dependencies; the breakdown must preserve the user's stage goal and product acceptance requirements.
- Claude chooses the technical scope, files, methods and checks for each implementation unit. ChatGPT may clarify the user's desired outcome but must not prescribe technical details or approve its own invented implementation plan.
- **No director gameplay review is requested between substages.** The director's formal review happens only after every substage of the parent stage is complete and the complete stage is runnable.
- After every substage, save all work: commit source, assets, configuration, docs and tests; preserve a runnable checkpoint where possible; publish exact commit SHA, changed paths, completed checklist, tests, known issues and the next substage. Never leave important work only in Claude's transient context.
- At substage boundaries Claude must stop cleanly before allowance exhaustion, commit and report. Next session resumes from the latest GitHub checkpoint and report; no reconstruction from memory. Do not create status-only commits or a separate plan-only commit when an approved task is ready to execute.
- A parent stage is complete only when all its substages are integrated, tests pass, required evidence exists and the complete game build can be launched.
- After the complete stage is published, Claude stops. The director enters the working game and reviews the whole stage. ChatGPT converts feedback into a bounded correction package. Claude fixes it and republishes. Only after director acceptance may ChatGPT open the next numbered stage.
- Preserve every accepted stage as a known-good checkpoint. Never overwrite or destroy the last working build while developing the next stage.
- Do not use the director as a tester of half-finished substages unless the director explicitly asks for an early preview.

## 3. Resource discipline

- Protect Claude's usage allowance. Use concise, high-information task briefs and reports.
- Do not reread the entire repository at every substage. Reuse the roadmap, last checkpoint report, relevant diffs and only the necessary source documents.
- Batch implementation, tests and documentation into coherent units. Avoid repeated speculative design, alternative proposals, status-only commits and broad unrelated refactors.
- Use existing code/assets when valid, but verify their suitability. Do not substitute placeholders or mocks for required working functionality.
- If blocked, record exact error, environment, commit, attempted minimal diagnosis and smallest required decision. Avoid repeated identical retries.
- Never save tokens by silently dropping requirements, weakening tests or falsely declaring completion.
- Keep a clear remaining-work estimate and allowance-risk note in each substage report. If the remaining allowance is insufficient to finish a coherent unit, stop at a safe checkpoint rather than run out mid-change.

## 4. Stage 1 — Poison River: complete playable map layout

**Purpose:** establish Poison River as the foundational game map and bring its gameplay concept close to final before visual polish.

### Scope
1. Make Poison River the primary map and only map in the active playable map selection for this production line.
2. Inventory other maps and their assets/dependencies first. Remove low-value maps from active selection; preserve reusable unique assets and a recoverable archive until references are checked. Do not destroy shared assets or unrelated projects.
3. Reconcile map scale and coordinate conventions against the canonical Poison River production brief before adding geometry. Do not guess missing dimensions.
4. Implement approved terrain and layout: river, banks, elevations, hill/tunnel relationships, forest industrial complex, laboratory, rockfall near T, tactical routes and the three approved crossings.
5. Build traversable terrain, landforms, paths, bridges/fords/crossings, tunnel approaches, buildings/interiors where required, cover, trees, vegetation, rocks and industrial structures.
6. Implement T/CT spawn areas, A/B, mid, chokepoints, flanks, rotation routes and sightlines. Keep decorative objects from blocking tactical play.
7. Make all three crossings functional: validate width, headroom, collision, slopes, entry/exit and tactical exposure.
8. Preserve established exclusions: no diagonal river, no double collector, no underwater tunnel, no invented extreme terrain, no forest wall that blocks intended views and no blocked CT spawn. Do not revive rejected variants.
9. Add map traversal and collision validation.

### Exit criteria
The director can launch Poison River, walk the whole map, visit both spawns and A/B, cross the river by all three crossings, inspect the tunnel and key buildings, and evaluate routes, cover, sightlines and vertical relationships. A screenshot, static render, graybox preview or code-only commit is not completion.

## 5. Stage 2 — Full visual production

**Purpose:** transform the accepted layout into a coherent, high-quality environment.

### Scope
1. Complete PBR materials/textures for terrain, water, concrete, metal, wood, glass, vegetation, structures and props.
2. Improve albedo, normal, roughness and metallic response; remove major placeholder and repetitive surfaces in primary play spaces.
3. Complete sky, atmosphere, fog/depth, environmental colour and distant silhouettes.
4. Implement deliberate lighting, soft shadows, ambient occlusion, contact shading and suitable baked/realtime combinations.
5. Improve water appearance/reflections while preserving the approved toxic-water identity and combat readability.
6. Add vegetation and prop detail without obscuring routes, player silhouettes, entrances or sightlines.
7. Apply the director's visual requirements recorded 2026-12-28 where relevant: procedural surface variation/noise; tire-track normal detail where tracks exist; differentiated ice/rubber roughness where those materials exist; AO; HDRI/environment lighting; soft forest shadows; planar water reflections where viable; subsurface scattering for snow only where snow exists; wheel particles and volumetric headlight beams only where vehicles/headlights exist; motion blur only if combat readability is preserved; final colour grading.
8. Work in layers: geometry/silhouette, material response, lighting/shadows, then atmosphere/post effects. Effects cannot disguise missing geometry.
9. Capture fixed visual review positions: spawns, A, B, mid, all crossings, industrial complex, laboratory, tunnel and long sightlines.

### Exit criteria
The director can launch and inspect the complete visual map. Major play spaces have finished material families, readable lighting/shadows, coherent water and environment, and no major placeholder surfaces.

## 6. Stage 3 — Deep performance optimization

**Purpose:** maximize stable FPS while preserving Stage 2 visual quality.

### Scope
1. Establish reproducible baseline benchmarks: target devices/resolutions, average FPS, 1% lows, frame time, CPU/GPU bottlenecks, memory and load time.
2. Apply current Babylon.js recommendations and APIs appropriate to the project's actual Babylon version. Verify against official documentation.
3. Profile and optimize draw calls, mesh/material counts, shader variants, texture memory, geometry, scene traversal and per-frame JavaScript work.
4. Use appropriate instancing/thin instances, batching/merging only when culling and material behaviour remain correct, and reuse immutable resources.
5. Apply frustum/occlusion culling and spatial partitioning where effective.
6. Implement LOD and distance-based detail with unobtrusive transitions.
7. Optimize shadows, reflections, AO, post-processing, particles, volumetric effects and texture formats/resolutions individually. Prefer cheaper equivalent techniques over simply disabling visual features.
8. Avoid per-frame allocations, redundant transforms, repeated scene searches, excessive observers and unnecessary physics/collision work.
9. Optimize loading, compression, asynchronous preparation, disposal and lifecycle to prevent leaks/stutter.
10. Benchmark the same scenes before/after each major optimization and retain evidence.

### Exit criteria
The director can play the same scenes and compare measured performance. There is no major visual regression from Stage 2. Report actual frame-time/FPS evidence and remaining bottlenecks; do not invent targets or claim unmeasured gains.

## 7. Stage 4 — Arsenal and first team battles

**Purpose:** create a basic playable team shooter before advanced bot intelligence.

### Scope
1. Expand the usable arsenal with distinct weapon data, handling, fire modes, reload, ammunition, recoil/spread and audio/visual feedback supported by the runtime.
2. Implement hit detection, hitgroups where supported, damage, armour interaction, death and round reset.
3. Add CT/T teams, spawn and team lifecycle.
4. Give bots simple deterministic routes and route goals on Poison River. This is a baseline, not final AI.
5. Implement basic perception and engagement: visible opponent detection, approach/hold/retreat, firing, damage and death.
6. Implement round start/end, win conditions and the minimum repeatable objective loop.
7. Keep weapon/combat foundations separate from future AgentBrain so Stage 5 can replace simple decisions without rewriting combat.
8. Ensure a human can enter and play/test, not only observe a simulation.

### Exit criteria
The director can launch a complete Poison River match. Both teams spawn and navigate without systematic stuck routes; weapons, damage, deaths, rounds and win conditions work; bots fight with simple routes and basic combat logic.

## 8. Stage 5 — Full TSBO game brain and approved mechanics

**Purpose:** replace baseline bot logic with the complete unified, individual and socially aware game brain.

### Scope
Implement the approved TSBO target and engineering contracts:
- persistent per-bot AgentBrain and deterministic decision state;
- bounded local perception, evidence provenance, personal memory, decay and contradiction handling;
- communication delivery, relays, latency/loss and recipient-specific knowledge;
- personality traits separate from temporary state;
- tactical assessment, hierarchical utility planning and explicit action state machines;
- pairwise directional social graph, trust, authority, competence confidence, respect, affinity, rivalry, resentment, reputation and suspicion as distinct dimensions;
- emergent leadership and voluntary groups; captain proposals influence but do not absolutely command;
- arbitration among own tactical assessment, relationship to issuer/captain and current personal state;
- minimap spatial knowledge, event markers and allied overhead role/trust markers as specified;
- economy ledger and only director-approved economic policies;
- ordinary support squads separate from Juggernaut;
- global CT/T Juggernaut controller with confirmed gates, shared cooldown, tactical spawn selection, six independently damageable plates and physical deployment lifecycle;
- diagnostics, deterministic scenarios, replayable logs and performance budgets.

Use detailed TSBO architecture and game-brain documents as source of truth. Do not invent values where the Director Decision Register requires a director decision. ChatGPT resolves design dependencies before Claude implements those policy branches.

### Exit criteria
Stage 4 remains playable. The director can observe and test integrated bot behaviour in live matches. Major systems are integrated rather than disconnected demos, with repeatable scenarios/tests. No omniscient information leaks, hidden wallhack or unexplained random obedience. The director can complete a full gameplay review.

**Critical gate:** Stage 6 must not be drafted or started until the director has personally tested and accepted Stage 5.

## 9. Stage 6 — Reserved for director

No scope, design, implementation or preparatory coding is authorized now. After Stage 5 is complete and personally reviewed, the director chooses the next direction.

## 10. Mandatory status/report template

Every substage report must include:
- parent stage and substage ID; status (planned / active / checkpointed / complete / blocked);
- implementation plan and methods used, including any deviations and reasons;
- exact branch and commit SHA; changed files/assets;
- completed and remaining checklist items;
- build/test commands and actual results, with logs/artifact links;
- playable checkpoint link and exact build identity where available;
- known defects, risks and blockers;
- Claude allowance-risk estimate and next bounded work unit.

Every completed parent-stage report must additionally include a direct playable link, full-stage evidence and an explicit statement that Claude has stopped for director review.

## 11. Authoritative references

- **Poison River master contract (verified):** [docs/POISON_RIVER_MASTER_SPEC.md on main](https://github.com/desdesyo/CSS-Bot-Community/blob/main/docs/POISON_RIVER_MASTER_SPEC.md). This is the current author concept dated 2026-12-07 and overrides older technical interpretations. It defines the predominantly level forest industrial site, A laboratory on a local 2–3 m rise, B server facility, separate T/CT bases, yellow toxic river and three crossings: bridge, four low chemical cubes in a zigzag, and dry tunnel beneath a small local earth mound. The master contract is authoritative for map semantics and object relationships.
- **Approved working XY source and scale (verified in desdesyo/pamyat MAIN.md, 2026-12-29):** the user accepted the 2026-12-06 digitization (CSS-Bot-Community/logs/IMG_20261206_133022.jpg), saved Claude grid traces/provenance and current layout dataset. Preserve the 35×70 grid candidate confidence of 0.85 and landmark-centre confidence 0.55–0.75; do not present uncertain landmarks as exact boundaries. Runtime scale is 1000×2000 plan units × 0.15 m/unit = 150×300 m. Do not compare authoring-grid units directly with physical metres.
- **Supplementary drawing:** 2026-12-05 sheet is a supporting reference; do not use it to reopen the already accepted 2026-12-06 coordinate decision. 2026-12-04 sheet may clarify crossing/terrain semantics only where consistent with the master contract.
- **Existing work and reports:** inspect the current target branch and relevant docs/poison-river-knowledge/ files before recreating anything. A preview or implementation on claude/poison-river-build is not automatically integrated or accepted; compare its commits, reports and code before deciding whether any work can be reused. Do not cherry-pick or overwrite blindly.
- **Stage 1 baseline is recorded:** see [Stage 1.0 report](reports/2026-12-29-STAGE-1-0-BASELINE.md). Do not repeat its repository-wide audit. The prior [Stage 1.1A task](STAGE_1_1A_EXECUTION_TASK.md) is superseded and unauthorized because it contains unapproved ChatGPT-authored technical decisions. Claude must independently determine the next useful technical implementation unit from the user's requirements and current code, preserve local work, and record its own method and evidence.
- [TSBO Unified Game Brain target](TSBO_GAME_BRAIN_IMPLEMENTATION_TARGET.md)
- [TSBO Engineering Architecture & Contracts](TSBO_ENGINEERING_ARCHITECTURE_AND_CONTRACTS.md)
- [TSBO Director Decision Register](TSBO_DIRECTOR_DECISION_REGISTER.md)
- [Baseline repository audit](audits/TSBO_BASELINE_REPOSITORY_AUDIT_2026-12-29.md)


## 12. Role-boundary correction — 2026-12-29

This correction supersedes any conflicting instructions elsewhere in this roadmap or linked Stage 1 handoff documents.

- User: owns the desired outcome and product/design decisions.
- Claude: owns technical analysis, architecture, implementation choices, technical problem-solving, validation strategy, and decisions about splitting work into coherent sessions. Claude proposes its own technical solution when blocked.
- ChatGPT: helps formulate and transmit the user's requirements through GitHub, then checks Claude's reports and delivered results against those requirements. ChatGPT does not lead development, invent technical decisions, assign arbitrary numerical design values, or prescribe architecture/file scope/test commands.
- Protect Claude Free allowance: avoid redundant audits, plan-only loops, unnecessary preparatory stages, and repeated restatement of already recorded decisions. Claude should implement a useful bounded result in the current session when safe; Claude decides and explains when a split is genuinely necessary.
- Every completed work session must leave a coherent commit, a concise report of actual work and state, actual test results, relevant evidence, and exact next step. Preserve all local/uncommitted work; never claim remote GitHub state proves Claude's local worktree is clean.
- [Stage 1.1A](STAGE_1_1A_EXECUTION_TASK.md) is explicitly superseded and must not be executed. Its terrain values and technical prescriptions were invented by ChatGPT and were not approved by the user or independently chosen by Claude.
