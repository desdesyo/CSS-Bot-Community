# SOLO:WG integrated game development standard

**Status:** active project standard  
**Engine:** Babylon.js  
**Target device:** Redmi 12 (MediaTek Helio G88, Mali-G52 MC2)  
**Visual reference:** Counter-Strike: Source is the minimum quality direction, not a hard ceiling.

This document governs implementation decisions for the playable SOLO:WG FPS. It is not a promise that the targets below have already been achieved.

## 1. Product goal

Build a complete, attractive, responsive 3D FPS that is genuinely enjoyable to play. Do not optimize toward a minimal demo, empty city block, or technology showcase.

The user expects:
- A coherent playable match loop, not only a map preview.
- High-quality environments, weapons, soldiers, materials, lighting and animation.
- Tactical opponents and teammates that make independent decisions.
- Meaningful objectives, combat feedback, deaths, round outcomes and restarts.
- Stable controls and performance on the target phone.

Use Babylon.js as the current foundation. Do not switch engines because of one poor FPS result. Reconsider the engine only after repeatable profiling demonstrates a structural limitation that cannot reasonably be fixed in the current architecture.

## 2. Integrated development tracks

Develop these tracks concurrently and verify their interactions:

1. **Playable game:** input, movement, objective, teams, combat, weapon handling, damage, deaths, round flow, HUD, sound and restart.
2. **AI and simulation:** role assignment, perception, target selection, navigation, spacing, cover, combat decisions, squad behavior, stuck recovery, animation and diagnostics.
3. **Maps and visuals:** authored geometry, readable routes, interiors, props, PBR materials, textures, lighting, atmosphere, foliage, weapon/character assets and animation quality.
4. **Performance and reliability:** CPU/GPU frame cost, draw calls, geometry, memory, loading, physics, AI scheduling, error handling, thermal behavior and long-session stability.

A feature is not complete merely because its code exists. It must work in the playable loop and must not silently break another track.

## 3. Playable vertical slice

Every milestone should move toward a real end-to-end match:
- Start from the normal game menu and select map, team, loadout and bot mode.
- Spawn safely with working first-person controls and readable HUD.
- Navigate a meaningful map with routes, cover and usable spaces.
- Encounter opponents that perceive, move, engage, reload, retreat/reposition and recover from blocked paths.
- Register player and bot hits consistently, with clear damage/death feedback.
- Resolve round win/loss conditions and start the next round without stale state.
- Keep the bot-free mode available for exploration and diagnostics.

Do not call a scene playable just because the player can walk and shoot stationary targets. Do not call AI complete just because bots walk between waypoints.

## 4. Map authoring standard

Maps must be coherent playable spaces, not flat floors with scattered primitive boxes.

Plan visual composition and gameplay together:
- Clear team spawns, objectives, rotations, flank routes and readable landmarks.
- Multiple viable approaches, sightlines and counter-sightlines.
- Cover that supports tactical decisions without sealing routes.
- Interiors and exteriors with correct scale, collision, navigation and vertical clearance.
- Consistent geometry, believable facade depth, road/sidewalk transitions, props, surface variation and lighting.
- Forest/vegetation where required by the approved map concept, with both intact and partially ruined buildings.
- Approved objective concept: Site A is a laboratory with chemical/lab-industrial equipment and barrels; Site B is a server facility with server infrastructure and a technical delivery van similar in type to a Gazelle.
- Preserve previously approved map-specific decisions. Do not silently replace the requested environment with generic assets.

Use modular assets, instancing, batching, LOD, frustum/occlusion culling and spatial partitioning where appropriate. Keep collisions and navigation consistent with visible geometry. Do not use primitive placeholders as the final visual standard; temporary placeholders must be explicitly marked and tracked for replacement.

## 5. AI and match behavior

AI must produce believable team behavior, not a synchronized waypoint procession.

Required behavior:
- Assign stable, deterministic tactical roles and individual objectives.
- Give each bot distinct ingress lanes and post-arrival sectors. Do not send a whole squad to one shared hold point.
- Maintain spacing and local avoidance without pushing soldiers through walls or causing doorway oscillation.
- Detect opponents using range, line of sight and relevant perception state; do not grant omniscient awareness.
- Use role-appropriate approach distances, cover, flanking, support and repositioning.
- Choose weapons and manage ammunition/reloads consistently.
- Recover from blocked paths and stuck states with logged reasons.
- Coordinate with match rules, player death/spectating, round end and respawn/reset.
- Keep AI updates bounded and profile their CPU cost; use sensible update cadence and distance/visibility levels without destroying tactical responsiveness.

Every role/route change must have deterministic unit coverage where possible. Runtime logs should include bot id, faction, role, current state, target, goal, path failures and relevant transition reason.

## 6. Visual quality and assets

Target the visual quality direction of CS:S or better in selected areas:
- PBR materials with believable roughness/metalness and correct texture maps.
- Detailed environment and weapon assets with correct scale and orientation.
- Consistent character proportions, skeletons, locomotion, weapon poses and hit reactions.
- Coherent lighting, shadowing, reflections and atmosphere.
- Quality must come from actual in-game assets and rendering, not reference images or marketing screenshots.

Use baked/static lighting where it provides a good quality/performance tradeoff. Limit expensive dynamic shadows, transparency and post-processing based on measurements, not guesswork. Record every third-party asset and license in `engine/v2/ASSET_CREDITS.md`.

## 7. Performance engineering

Treat Redmi 12 as the target adaptation device, not as a reason to abandon quality.

Profile before optimizing. Track at minimum:
- Average FPS, frame-time distribution, P95/P99 and 1% low where sample size permits.
- CPU update time and GPU/render time when available.
- Draw calls, active/total meshes, triangles, materials, textures and texture memory.
- AI update time, physics/collision time, animation cost and projectile count.
- JavaScript errors, long tasks, memory trend, load times and asset failures.
- Device temperature and throttling when the platform exposes reliable telemetry.

Use appropriate techniques: instancing, batching, merged static geometry, LOD, frustum/occlusion culling, spatial indexes, frozen static transforms, optimized materials/textures, compressed assets, asynchronous loading and bounded AI update cadence.

Do not reduce render resolution, remove visual effects, disable gameplay or replace models with primitives merely to hide a regression. First isolate the bottleneck and compare before/after measurements in the same controlled scenario. If a quality/performance tradeoff is necessary, record what changes, why, and the measured impact.

### Provisional Redmi 12 acceptance targets

These are targets, not measured claims:
- Average gameplay frame rate: 30–40 FPS.
- 1% low: at least 25 FPS.
- No critical freezes or loss of control.
- No unbounded memory growth or progressive degradation during the soak test.

Record the actual browser, device, render resolution/scale, quality profile, scene, bot count and test duration. Keep headless/SwiftShader CI metrics separate from real-device GPU results.

## 8. Test strategy

Use three equally important acceptance tracks:

### A. Visual verification
Capture actual build screenshots:
- First-person view.
- Top-down/full-map view.
- Wide panoramas.
- Important map fragments and interiors.
- Weapons/characters and their animations.

Reference art is not proof. Inspect the rendered build.

### B. Gameplay and AI verification
Exercise:
- Spawn safety and team distribution.
- Navigation, collisions, doorways, obstacles and stuck recovery.
- Target perception and line of sight.
- Bot spacing, roles, flanking, cover, firing, reload and weapon switching.
- Player damage, bot damage, deaths, spectator behavior and round transitions.
- Jumping and landing for both player and bots.

For jumping, retain full diagnostics of state, velocity/physics, obstacle detection, collision, navigation decision, trajectory, landing and the reason for success/failure. Provide visual debug overlays and structured logs.

### C. Performance verification
Run controlled load stages to isolate cost:
1. Empty baseline.
2. Map geometry and textures.
3. Lighting and shadows.
4. Player, weapons and character models.
5. Physics and collision.
6. Bot AI and animation.
7. Combat, projectiles, audio and effects.
8. Full representative match.

Use the same scene/settings for before-and-after comparisons.

## 9. Thirty-minute soak test

A 30-minute soak is a stability gate for a sufficiently complete build, not a demand that the user manually play after every code change.

Automate the representative match where possible. The scenario must include actual game-like activity: navigation, target acquisition, movement, combat, firing, reloads, deaths, round outcomes, respawns and transitions. An idle loop or bots walking endlessly without combat is not an adequate substitute.

Record FPS/frame time, memory trend, errors, CPU/GPU cost where available, and thermal/throttling data when accessible. The test must report whether it exercised real gameplay, what was simulated, and which human-only checks remain.

Use short focused tests during development. Run the full soak on a milestone/release candidate. Request real-device user play only for evidence that automation cannot provide, and do not ask the user to repeat a 30-minute test after every small commit.

## 10. Agent execution and reporting

Before work:
- Reconstruct the latest confirmed repository, branch, commit, open PRs, test state, screenshots and prior decisions.
- Read this document, `AGENTS.md`, relevant design specs and the error register.
- Inspect existing code/assets before creating replacements.

During work:
- Work on a focused branch from the latest verified `main`.
- Reproduce the issue and measure it before changing code.
- Make coherent changes and add regression tests.
- Run the narrowest relevant tests, then broader required CI.
- Inspect the diff for regressions and unintended mode/feature changes.
- Do not weaken or delete failing assertions to obtain green CI.

Report only verified facts:
- What changed and exact commit/PR.
- What tests ran and their exact outcomes.
- What screenshots/artifacts were actually inspected.
- Actual performance measurements and environment.
- What remains unverified or blocked.

Never claim deployment, real-device performance, visual acceptance, fun/gameplay quality or completion without corresponding evidence. A successful source test is not a successful game release.
