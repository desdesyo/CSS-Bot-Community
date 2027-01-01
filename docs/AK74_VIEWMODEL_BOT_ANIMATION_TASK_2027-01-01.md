# SOLO:WG — AK-74 viewmodel, bot weapon animation and hit physics

> **Launch method:** Kimi must be started only through the repository-wide `/kimi` dispatcher in `KIMI.md`. On `/kimi`, fetch `docs/KIMI_ACTIVE_TASK.md` from the latest `main`, verify that this file is the exact ACTIVE task pointer target, then read and execute this task. Never select this task from memory or from an old `/go` instruction. The active pointer supersedes the previous optimization assignment. First acknowledge only `понял`, then execute.
**Owner / phase 1:** Kimi  
**Phase 2:** Claude reviews Kimi's implementation, fixes defects, improves animation quality and completes acceptance.  
**Target:** the actual playable SOLO:WG game runtime in this repository. This is NOT Tactical Sandbox.

## Scope lock — read first
Work only on the actual game runtime and the existing Poison River playable map context. Preserve the approved Poison River map and its geometry. Do not touch Tactical Sandbox / World Intelligence, its map, UI, agents, tests, workflows or Pages entry. Do not touch other maps, modes, projects or unrelated PRs.

WorldForge Modeler is a separate authoring project. Use only the already-authored AK-74 asset as a standalone exported game asset. The existing game-side asset reference is `engine/v2/worldforge-ak74.mjs` (verify current contents and dependencies before use). Do NOT import, embed, link, bundle or run Modeler UI, editor, bridge, services or runtime inside the game. Do not modify the Modeler repository.

## Mandatory reading
1. `AGENTS.md`
2. `docs/AI_OPERATING_BIBLE.md`
3. `docs/CHARACTER_VIEWMODEL_ANIMATION_SPEC.md` — required technical and acceptance contract.
4. `docs/POISON_RIVER_MASTER_CURRENT_2026-12-31.md` — map constraints only; do not redesign geometry.
5. Current game-side weapon, player, bot, skeleton, animation, damage, hitbox and physics implementation. Trace real runtime paths before changing anything.

## Goal
Replace the current crude weapon presentation with a coherent, convincing AK-74 first-person viewmodel and give third-person bots the same AK-74 as a correctly held, animated weapon. Bots must no longer appear to fire from their chest / Tony Stark style. Add believable character locomotion, weapon handling, hit reactions and death physics.

## Required implementation

### A. Player first-person viewmodel
- Use the existing Modeler-authored AK-74 as a standalone runtime asset; verify scale, axis, pivot, materials, muzzle and attachment positions.
- Build/attach a believable pair of first-person arms and hands with correct two-handed AK-74 grip. Do not leave a floating rifle or disconnected hands.
- Calibrate weapon placement, camera/FOV framing and sight/muzzle alignment; avoid clipping and hand drift.
- Implement smooth idle/breathing, walk/run bob, equip/draw if supported, firing recoil/recovery, and tactical + empty reload animations.
- Reload animation must visibly coordinate support hand, magazine removal/insertion and charging/bolt action where represented by the model. Gameplay ammo state remains authoritative and synchronized to animation events.
- Add firing muzzle flash/recoil response and casing ejection only if supported by the actual model/runtime; no fake visual events that disagree with gameplay.
- Preserve existing shooting, damage, ammo, reload input and weapon-switch behavior.

### B. Bot AK-74 and third-person animation
- Equip every applicable bot with the same AK-74 game asset, correctly attached to hands using explicit weapon/hand sockets or a stable rig attachment.
- Weapon must point along the bot's aim direction; muzzle must be at the barrel, not the chest. Shots, muzzle flash and tracers must originate from the actual muzzle.
- Add/retarget credible idle, walk, jog/run, aim/ready, fire/burst, reload and weapon-switch poses as supported by the current rig.
- Use upper-body weapon animation layered over lower-body locomotion; preserve foot contact and avoid skating, snapping, floating or weapon detachment.
- If the current bot models/rigs cannot support a requested clip, report the exact missing rig/asset capability and implement the best valid compatible fallback. Do not fake a completed animation.

### C. Hit reactions, death and ragdoll
- Make hit detection identify body region and impact position/direction from real hitboxes (head, torso, abdomen, pelvis, arms and legs as supported by the rig).
- Keep authoritative damage separate from presentation. Animation/physics must never decide whether a hit is lethal.
- Add differentiated non-lethal reactions: head/neck flinch, chest/abdomen recoil, arm flinch and leg stumble, selected from hit region and incoming direction.
- Add multiple believable death responses, including direction-aware falls and a rear-head reaction where applicable.
- Add stable ragdoll transition on death with per-bone mass/joint constraints/collision filtering, bounded impulses and safe settling. Avoid explosive physics, floor tunnelling, body jitter, map escape and uncontrolled CPU cost.
- Apply impact near the actual hit location and distribute it through the rig; do not use one generic chest impulse for every hit.
- Preserve map collision, round logic, respawn and corpse cleanup. Pool/cap ragdolls and sleep settled bodies.

## Work sequence
1. Audit existing runtime and asset pipeline. Identify the exact current player weapon/viewmodel path, bot weapon attachment path, rig/animation capabilities, hitbox/damage path and physics engine.
2. Write a short evidence-based implementation plan with file paths and risks; then implement a coherent first vertical slice. Prioritize a correct player AK-74 + hands + firing/reload, then bot AK-74 attachment/fire, then locomotion/hit/death/ragdoll.
3. Add focused regression tests for asset loading/attachment, muzzle origin, ammo/reload synchronization, hit-region mapping, lethal/non-lethal event routing, ragdoll bounds and cleanup.
4. Validate in the actual playable game browser runtime, not a sandbox or preview. Capture screenshots/video evidence for first-person idle, firing, reload, bot firing with muzzle origin, bot walking, regional hit reactions and death/ragdoll.
5. Kimi keeps the patch isolated on the feature branch and opens/updates the PR; Kimi must not merge it. Claude reviews and completes the same PR. After all focused checks and real-runtime acceptance pass, Claude MUST merge the PR into main and complete the existing game publication/deployment path. Publication is a required deliverable, not an optional recommendation. Verify the published game URL/version actually serves the new build and include that URL plus commit/merge SHA in the final report. If publication is blocked by a concrete external failure, report the exact blocker and keep working on the fix; do not mark the task complete.

## Hard prohibitions
- Do not touch Tactical Sandbox / World Intelligence in any way — including its map, code, tests, UI, workflow or deployment.
- Do not modify Poison River map geometry, terrain, routes, buildings, objectives, spawns, bridges, tunnel, collisions or navigation. This task is character/weapon/combat presentation only.
- Do not integrate WorldForge Modeler into the game. No editor, UI, bridge, services, dependencies or runtime imports.
- Do not change unrelated game systems, bot decision-making/AgentBrain, round rules, other weapons or other maps unless a minimal compatibility change is strictly required and documented.
- Do not delete, skip or weaken tests to get green CI. Do not claim visual acceptance without actual runtime evidence.
- Kimi must not write directly to main, merge, deploy or publish; it must hand off a reviewable PR. Claude is responsible for final merge and mandatory publication after acceptance.
- Strict quota economy applies to BOTH agents: inspect only relevant files, use targeted searches, avoid rereading unchanged files, avoid broad refactors and repeated unrelated test suites, batch GitHub operations, and prioritize working implementation over long explanations. Keep at least 10% of available quota untouched as a reserve; stop optional polishing before consuming that reserve.
- Publication is mandatory: a PR alone, local completion, or an unpublished main-branch commit does NOT satisfy completion. Claude must verify the live published game build.

## Phase handoff to Claude
When Kimi finishes, leave a concise handoff in the PR description or a dedicated report containing:
- implemented features and exact files;
- asset/rig/clip assumptions and known limitations;
- tests and actual browser evidence;
- unresolved defects ranked by severity;
- exact head SHA.
Claude must first inspect Kimi's diff and evidence, then independently review animation quality, attachment alignment, hitbox mapping, ragdoll stability and performance. Claude should fix/refine only within this same scope, add missing focused tests, update the handoff, then merge and publish the accepted result. Claude must follow the same strict quota economy and preserve at least 10% reserve. No new unrelated work.

## Completion standard
A feature is complete only when it is visibly demonstrated in the real playable game, its focused tests pass, and the accepted build is merged to main and verified live after mandatory publication. A static weapon mesh is not a viewmodel; a weapon placed near a bot is not a held weapon; a death animation without physical settling is not ragdoll; and an unverified screenshot is not runtime acceptance.
