# Character, weapon viewmodel, animation and hit-physics engineering specification

**Status:** required engineering playbook and acceptance contract. This teaches the coding agent how to design, implement, validate and optimize the character-and-weapon presentation stack. It does not claim these systems are already implemented.

## 1. Mission and quality bar

The agent must be able to take any supported weapon and permitted source assets, build a complete first-person viewmodel from a clean import, bind it to a compatible rig, create or retarget polished animations, integrate the weapon definition with third-person characters, and validate the result in the target runtime.

Priorities:
1. Correct silhouette, scale, grip, alignment, materials and readable motion.
2. Smooth animation without snapping, clipping, hand drift or weapon detachment.
3. Credible hit reactions and deaths driven by the actual damage event and hit region.
4. Stable frame time and memory use on the minimum supported device.
5. Reusable pipelines and data-driven weapon support, not one-off hard-coded hacks.

"Top quality", "lag-free" and "any weapon" are goals, not guarantees. Define measurable budgets for actual target hardware and report measured results. Unsupported formats/rigs must produce useful conversion errors, not silently broken substitutes.

## 2. Two animation domains

### First-person viewmodel
- Dedicated arms/hands plus weapon, rendered in first-person camera space.
- Must remain correctly framed across supported FOV and aspect ratios.
- Weapon alignment uses explicit grip/hand sockets and per-weapon calibration.
- Use a deliberate near-plane/depth strategy to avoid wall clipping; do not hide geometry as a workaround.
- Recoil, sway, bob, inspect, reload and equip are layered, bounded presentation effects. They must not change authoritative gameplay values.

### Third-person character
- Full-body rig with locomotion, aiming, weapon handling, hit reactions and death.
- Use world-space movement and collision; animation must not unexpectedly move the authoritative collision capsule.
- Gameplay state is independent of animation state. Animation reads state/events; it never decides health, hit results or death.

The rigs may differ. Share weapon metadata, event names, timing markers and attachment definitions, but do not force first-person arm clips onto a full-body skeleton.

## 3. Asset intake and build a viewmodel from zero

Before creating assets:
1. Search repository, current branches and local user-provided asset inventory for existing models, rigs, materials, clips and converters.
2. Record provenance, license/permission, source path/hash, units, coordinate system and toolchain version.
3. For CS:S content, follow the SOLO Engine compatibility contract. Use the user's local installation or assets with redistribution rights. Never commit Valve/third-party proprietary assets or extracted archives to the public repository.
4. Identify format: Source MDL/VVD/VTX/PHY, FBX, glTF/GLB, static mesh or another supported type. Explicitly list unsupported features.

### Reproducible pipeline
1. Inspect mesh parts, materials, UVs, normals, scale, pivot, bone hierarchy, weights, clips and collision.
2. Normalize units/axes, apply transforms, fix normals/tangents, remove degenerate geometry and preserve useful material separation.
3. Model/adapt weapon components with correct proportions. Separate moving parts only where animation needs them.
4. Rig stable arm/hand bones and weapon attachments. Define documented sockets: weapon root, right-hand grip, left-hand support, muzzle, ejection port, magazine and sight. Specify axis and local-transform conventions.
5. Skin with clean weights; prevent elbow/wrist collapse; preserve wrist twist and finger contact. Add corrective shapes only when deformation tests justify them.
6. Build plausible metal, polymer, rubber, glass and emissive materials. Validate under neutral and gameplay lighting.
7. Calibrate per-weapon first-person transform, grip pose, sight line, muzzle position and support-hand target. Do not compensate for a bad model with arbitrary camera offsets.
8. Export/import a manifest: asset ID/version, source hash, runtime path, skeleton ID, clips, sockets, bounds, materials and conversion warnings.
9. Validate neutral pose, animation extremes, muzzle/sight alignment, reload contact, clipping, LODs and frame-time cost.

Every weapon is data-driven: its definition references viewmodel, world model, rig, animation set, sockets, fire/reload events, audio and gameplay script. Adding a weapon should require data/assets, not rewriting the animation state machine.

## 4. Animation authoring and retargeting

The agent must create original keyframed/procedural clips or retarget permitted clips. It must map source skeletons to a canonical rig with explicit bone maps and bind-pose correction, preserve root-motion policy and hand/foot contacts, and validate clips at slow and normal speed.

### First-person weapon clips
- Equip/draw and holster where supported.
- Idle breathing and subtle settle.
- Walk/run bob and sprint pose.
- Fire/recoil recovery for each fire mode.
- Tactical and empty reload where supported.
- Aim/sight alignment if ADS exists.
- Inspect, melee and weapon-specific actions where applicable.

Use animation events for magazine release/insertion, bolt/slide action, shell ejection and return-to-ready. Event timing must match the clip; never spawn parts from guessed frame counts.

### Third-person character clips
- Idle, walk, jog/run, sprint, directional starts/stops.
- Crouch idle/walk and stand-crouch transitions.
- Jump start, airborne loop, fall and landing.
- Aim/weapon-ready, fire, burst, reload and weapon switch.
- Turn-in-place and directional turn while moving.
- Hit reactions by body region/severity.
- Multiple death/fall variants; get-up only if revival is a gameplay feature.

### Blending and motion quality
- Use locomotion blend spaces driven by velocity/direction, not binary walk/run switching.
- Blend upper-body weapon handling over lower-body locomotion with masks; preserve pelvis/spine continuity.
- Use IK for support-hand contact, foot placement and aim targets. Clamp reach and blend out unreachable targets.
- Foot-lock planted phases to prevent skating; release at authored lift-off markers.
- Use additive recoil, breathing and flinch layers with bounded amplitudes.
- Avoid long transitions between incompatible poses that make the weapon float.
- Apply animation LOD/update throttling to distant characters without harming near-player responsiveness.

## 5. Hit regions, armor and authoritative damage

Hit detection must emit a structured event before presentation reacts. Record victim/attacker/weapon IDs, hit region and world/local position, incoming direction and bounded impact magnitude, pre/post health, armor/helmet state, penetration result, damage, lethal result and simulation tick.

Recommended regions: head, neck, upper torso, abdomen, pelvis, upper arms, forearms, hands, thighs, calves and feet. Hit volumes follow the rig but remain independent of visual mesh deformation.

### Damage rules
- Damage is authoritative and deterministic. Multiple shots reduce health by configured damage; animation never decides death.
- Helmet/body armor have explicit durability, coverage and penetration rules. A head hit is lethal only when weapon damage, hit location and penetration rules actually produce lethal damage.
- A rear surprise headshot is not a secret damage multiplier unless a documented gameplay rule defines one. Direction/awareness may select a reaction, not bypass armor.
- Log why each hit was lethal or non-lethal.
- Retain the final damaging hit as the death-cause event.

## 6. Hit reactions and convincing deaths

Never use one generic impulse for every hit. Select presentation from hit region, incoming direction, severity, stance, movement and lethal state.

### Non-lethal examples
- Abdomen: short torso compression/guarding response; optionally hands move toward abdomen; then recover.
- Chest: torso recoil and brief aim disruption while feet remain grounded.
- Arm: affected-arm flinch and temporary handling disturbance; no weapon detachment.
- Leg: stumble/knee buckle; apply movement penalty only if gameplay rules define it.
- Head: brief head/neck response with controlled recovery.

### Lethal abdominal hit
1. Play an authored abdominal hit/death lead-in selected for facing and movement.
2. Contract torso and move hands toward/holding abdomen when a compatible clip exists.
3. Transfer smoothly into a constrained physical fall, backward or angled when consistent with force and balance.
4. Blend physical response with authored pose so the body does not become a rigid plank.
5. Settle to a stable grounded pose; sleep unnecessary simulation after rest.

### Lethal rear head hit
- Confirm lethality after helmet/armor penetration and damage calculation.
- Use incoming direction and rear-head hit point to select a brief neck/head reaction. A forward head/neck fold may lead the body response when plausible for the rig.
- Relax the rest of the body progressively; arms and legs must not remain stiffly locked.
- Transition to a bounded ragdoll fall with natural secondary motion and a grounded final pose.
- Use a small set of authored variations with deterministic selection for reproducible tests.

### Ragdoll constraints and safety
- Define per-bone mass, joint limits, damping and collision shapes from the skeleton. Avoid unstable mass ratios and overlapping primitives.
- Apply impact at the hit location and distribute through the body. Clamp impulse, angular velocity and total kinetic energy; scale by mass and tuning.
- Use stable physics timestep/substeps; enable continuous collision only where needed.
- Keep bodies inside map bounds. Detect high-energy outliers, excessive velocity, tunneling and invalid transforms; clamp/recover safely.
- Filter adjacent-bone self-collision to avoid physics explosions.
- Blend animation-to-ragdoll over a controlled window while preserving pose/velocity continuity.
- Sleep settled bodies, cap active ragdolls and define deterministic fallback for excess corpses.

"Hands hold the stomach, fall backward" and "head tips forward, muscles relax" are authored presentation targets, not reasons to apply extreme physical force. Animation establishes readable intent; physics supplies believable secondary motion.

## 7. Performance and stable FPS

Profile instead of guessing. On minimum target hardware report average FPS, 1% low and frame-time percentiles; CPU animation/physics and GPU/render time; draw calls; active skeletons/bones/clips/ragdolls; memory/residency/load time; hitch count and worst frame during firing, weapon switch, bot movement and multiple deaths.

Required practices:
- Pool transient objects, casings, particles and audio voices; avoid per-frame allocations.
- Share meshes/materials and instance where supported.
- Use compressed textures, mipmaps, sensible dimensions and mesh LODs.
- Reduce bone update frequency and animation complexity for distant/off-screen bots.
- Compress clips and remove unused tracks.
- Cap full ragdolls, sleep settled bodies and use low-cost corpse proxies.
- Keep collision shapes simple; avoid unnecessary per-bone collision.
- Avoid synchronous asset parsing/compilation during combat; preload or stream within budgets.
- Separate fixed simulation tick from render interpolation. Never tie damage/recoil/physics to render FPS.
- Provide low/medium/high presets and graceful fallbacks; do not silently degrade quality.

No universal FPS number can be promised without hardware, resolution and scene load. Define and measure the acceptance target per device class.

## 8. Automated and visual acceptance

### Import/model tests
- Runtime file and manifest valid; hashes match.
- Skeleton, bind pose, bone names, weights and sockets valid.
- No NaN transforms, missing materials, invalid bounds or unexpected scale.
- Required clips and event markers exist and have valid duration.

### Animation tests
- Run-to-stop, run-to-crouch, jump-to-land, fire-during-run and reload transitions.
- Foot skating and hand/weapon separation remain within defined tolerances.
- No joint inversion, mesh collapse, weapon clipping or camera obstruction.
- Repeat at different frame rates and FOV/aspect ratios.

### Damage/death tests
- Several torso hits reduce health correctly and retain the final hit region.
- Non-lethal abdomen shot does not trigger death.
- Lethal abdomen hit selects the abdominal response and settles inside map bounds.
- Rear headshot with penetrated helmet produces configured lethal result and forward head/neck response; intact helmet/insufficient penetration follows armor rules.
- Ragdoll remains in bounds on slopes, near walls/stairs and at maximum permitted impact.
- Repeated impacts never create NaN, infinite velocity or physics explosions.
- Excess ragdolls trigger documented performance fallback.

### Visual/performance acceptance
Capture first-person, third-person full-body, side/top and hand/weapon close-ups. Record motion clips for transitions/deaths; screenshots alone cannot prove animation quality or FPS.

Test expected maximum bot count and simultaneous deaths on minimum supported hardware. CI success is not real-device FPS validation. Report hardware, browser/engine, resolution, preset and test scene.

## 9. Agent execution workflow

1. Read this file, AGENTS.md, docs/ARCHITECTURE.md and docs/SOLO_ENGINE_COMPATIBILITY.md.
2. Inspect current main, relevant branches, existing viewmodel/GLB assets, importer, animation code, reports and screenshots. Do not duplicate work.
3. Identify runtime boundary: CS:S v34 adapter, SOLO browser engine or portable core. Do not mix APIs or claim a portable feature is wired into CS:S.
4. Create a focused feature branch from verified main; preserve the playable Babylon.js FPS runtime and keep map-authoring tools separate; switch modes only when explicitly requested.
5. Implement one complete vertical slice first: one weapon, one viewmodel, one character rig, one locomotion set, one hit reaction and one death path.
6. Add manifest/schema validation, automated tests, diagnostics and reproducible visual scenes.
7. Validate on target runtime/device. Fix root causes; never weaken tests for a green CI.
8. Open a PR with changed files, screenshots/video, test results, measured performance and remaining limitations.
9. Do not merge/publish until required checks pass and user-facing result is visually accepted.

## 10. Definition of done

Complete only when assets import reproducibly, rig/clips validate, gameplay events drive animation, hit/death behavior is bounded and repeatable, automated tests pass, visual evidence is attached and performance is measured on stated target hardware. File existence, successful build or one plausible screenshot are not sufficient.


## Dedicated first-person viewmodel master

For first-person arms/hands, reusable hand templates, weapon grip sockets, reload/throw/melee/jam animation authoring, animation-event contracts, Babylon.js integration and the dedicated acceptance gate, follow [`SOLO_VIEWMODEL_MASTER.md`](./SOLO_VIEWMODEL_MASTER.md). That playbook supplements this broader character/viewmodel specification; it does not mark any asset or animation as implemented or accepted by itself.
