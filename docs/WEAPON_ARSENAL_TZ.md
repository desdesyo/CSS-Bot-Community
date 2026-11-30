# Weapon Arsenal — Tactical Overhaul (CS:S v34)

Status: design specification / implementation backlog. This document defines the target arsenal; it does not claim that the weapons, assets, or animations are already implemented.

## 1. Goals and hard constraints

- Native Counter-Strike: Source v34 GameDLL implementation; no SourceMod dependency.
- Preserve stock CS:S weapons, maps, buy zones, bomb/hostage modes, round flow, and player compatibility.
- Every added weapon is a distinct weapon with its own identity, not a reskin.
- Low-spec-first: reuse shared materials/audio where sensible, keep effects bounded, avoid expensive per-frame work.
- Bots must understand weapon range, role, ammo, reload state, penetration, and situational suitability. No aimbot-like reaction or perfect accuracy.
- Do not ship placeholder models or silent weapons as finished content. Missing assets must be clearly marked and the weapon hidden/disabled in normal play until complete.

## 2. Target roster

### Sidearms
- Five-seveN — high-capacity, controllable sidearm; moderate per-shot damage.
- Beretta 92 — reliable, balanced semi-automatic sidearm.
- Retain stock USP and Glock as the baseline faction pistols.

### SMGs
- UMP45 — slower firing, controllable, stronger per-hit close/medium-range option.
- MP7 — high rate of fire, low recoil, weaker per-hit damage; expensive ammunition economy.
- Retain stock MP5/MP5 Navy if present in the selected v34 branch; do not duplicate an existing class under a new name.

### Assault rifles
- G36C — compact, controllable rifle; slightly shorter effective range than full-size rifles.
- FAMAS — burst-capable identity; keep burst behavior consistent with the engine's existing firing model.
- Retain stock AK-47 and M4A1 as primary balance anchors.

### Shotguns
- Benelli M3 — pump/semi-auto mode identity only if the animation and input state can be implemented reliably; otherwise ship one consistent firing mode first.
- SPAS-12 — semi-automatic, faster follow-up shots, higher spread/recoil.
- Retain stock XM1014 and M3 where available; avoid duplicate weapon roles.

### Precision rifles
- Steyr Scout — light bolt-action sniper, lower damage, fast movement and handling.
- Barrett M82 — heavy anti-materiel-style rifle adapted for game balance: very slow handling, strong recoil, low reserve ammunition, high price, and no guaranteed one-shot through every surface/armor state. Do not model real-world destructive capability.
- Retain stock AWP as the high-damage reference and stock Scout if present; prevent class/name collisions.

### Support weapons
- RPK — mobile support rifle with a limited belt/magazine capacity, slower handling than assault rifles.
- M249 — sustained-fire support weapon, heavy movement penalty, long reload, strong suppression identity without screen-shaking spam.

### Melee
- Tanto — short reach, quick recovery.
- Kukri — heavier swing, slower recovery.
- Karambit — quick handling, short reach.
- Butterfly — inspect/idle flourish is cosmetic only; attack timing and hit registration remain fair and deterministic.
- Retain stock knife as the default fallback.

## 3. Balance framework

All values below are tuning targets, not final constants. Final values must be tested against stock CS:S weapons and adjusted from telemetry.

| Weapon family | Intended strength | Intended cost/trade-off |
|---|---|---|
| Sidearms | Reliable backup and eco-round choices | Lower range and damage than rifles |
| SMGs | Close-range mobility and economy | Damage/range falloff and weaker armor performance |
| Assault rifles | General-purpose primary weapons | Cost, recoil, and movement accuracy trade-offs |
| Shotguns | High close-range burst | Severe range falloff, pellet spread, low capacity |
| Precision rifles | Deliberate long-range picks | Slow cycling, low mobility, expensive ammunition |
| Support weapons | Area denial and sustained fire | Heavy handling, reload downtime, reduced movement |
| Knives | Silent close-range fallback | Must close distance; no unfair reach or hitbox |

Balance rules:
- Use the existing CS:S damage, armor, hitgroup, penetration, and falloff pathways wherever possible.
- Avoid arbitrary damage multipliers that bypass armor or hitgroup rules.
- Recoil/spread must be deterministic within the existing weapon simulation and must not depend on client-only visuals.
- Rate of fire, reload duration, magazine size, reserve ammo, price, movement speed, and range falloff must live in one authoritative weapon definition table.
- Do not increase overall player damage output simply by adding more choices; new options should create trade-offs.

## 4. Required implementation per weapon

1. Native weapon class / stable weapon ID and registration.
2. Server-authoritative firing, ammo, reload, recoil, spread, damage, hitgroups, armor, penetration, and drop/pickup behavior.
3. Buy-menu integration, team/economy rules, weapon limits, kill-feed name, HUD icon, and localization.
4. World model, viewmodel, player-held model, materials, textures, and LOD/texture-size budget.
5. Viewmodel animations: draw, idle, fire, reload, inspect (optional), and weapon-specific transitions.
6. First-person sound set: draw, fire, mechanical action, reload, empty click; world-distance firing sound and impact sounds.
7. Correct muzzle flash, shell ejection where applicable, tracer policy, and impact feedback.
8. Bot weapon evaluation and switching logic, including role/range/cover/ammo/economy suitability.
9. Automated tests and an in-game smoke-test checklist.

No weapon is considered complete if it only appears in the buy menu or only renders a model.

## 5. Bot integration

- Add weapon metadata: family, preferred range, minimum engagement range, mobility class, suppression capability, armor effectiveness, reload vulnerability, and ammo scarcity.
- Selection score must include current weapon, distance, visible/last-known enemy state, role, team plan, money, ammo, and whether the bot is exposed while reloading.
- Bots may choose to keep a familiar weapon rather than switch for a tiny score gain; add a switching hysteresis threshold.
- Do not let bots know hidden enemy positions. Use visible enemies and the existing team-memory / last-known-position system.
- Accuracy and reaction time remain governed by bot skill and difficulty; weapon choice must not grant perfect aim.
- Support roles may prefer RPK/M249 when assigned to hold a lane; entry roles may prefer G36C/UMP45; precision roles may prefer Scout/AWP. These are preferences, not hard locks.

## 6. Asset and animation pipeline

- Create a manifest for every weapon: source asset, license/redistribution status, author, format, scale, origin, skeleton, material paths, sound paths, and conversion notes.
- Prefer original or explicitly redistributable assets. Do not import random web models without checking license and attribution requirements.
- Convert source assets to formats supported by the pinned CS:S v34 toolchain (models/materials/sounds); Blender/FBX is an intermediate source, not a runtime-ready asset.
- Establish one shared first-person rig and consistent hand/weapon attachment points. Each weapon gets its own grip offsets and animation set.
- Validate muzzle position, shell ejection, magazine alignment, hand intersections, clipping, and viewmodel FOV at multiple resolutions.
- Reuse common hand animations only where the grip and reload mechanics genuinely match. Knives require distinct attack timing and animation.
- Keep audio normalized and distance-attenuated; test for missing files, channel saturation, and overlapping automatic-fire loops.

## 7. Implementation order

### Phase A — foundation
- Audit existing weapon classes, IDs, buy menu, ammo definitions, bot inventory and SDK hooks in the pinned v34 source.
- Produce a weapon registry and asset manifest.
- Add automated checks for duplicate IDs, missing assets, invalid ammo definitions, and missing localization.

### Phase B — vertical slice
- Implement one weapon end-to-end: G36C (class, buy menu, firing/reload, view/world models, animations, sounds, HUD, bot selection).
- Build and run native Win32 GameDLL tests.
- Validate multiplayer replication and compatibility with stock weapons.

### Phase C — families
- Add the remaining rifles and SMGs, then sidearms, shotguns, precision rifles, support weapons, and melee.
- Add each weapon only after its asset and test checklist is complete.
- Tune prices and stats with repeatable bot-match scenarios.

### Phase D — polish and release
- Check all maps and game modes, buy zones, dropped weapons, death/respawn, round restart, and reconnect.
- Run low-spec performance tests and monitor entity count, network traffic, memory, sound channels, and frame time.
- Publish a complete weapon matrix and known limitations.

## 8. Acceptance criteria

- Existing stock weapons still work and retain their original behavior.
- Every enabled added weapon can be bought, picked up, dropped, fired, reloaded, and replicated correctly.
- No missing model/material/sound warnings; no invisible or silent weapons.
- Viewmodel hands, sleeves, gloves, weapon grip, muzzle and reload animations align correctly.
- Kill feed, HUD, ammo display, team restrictions, prices, and localization are correct.
- Bots select the new weapons sensibly and do not exploit hidden information or bypass skill limits.
- No regression in round flow, bomb/hostage objectives, map compatibility, or low-spec performance.
- CI build and portable tests pass; in-game smoke-test evidence is attached before marking a weapon complete.

## 9. Progress tracking template

For every weapon, track these separately:
- [ ] Native class and weapon ID
- [ ] Server-authoritative behavior and balance
- [ ] Buy menu / HUD / kill feed / localization
- [ ] Viewmodel and world/player models
- [ ] Materials and textures
- [ ] Draw / idle / fire / reload animations
- [ ] First-person and world audio
- [ ] Bot evaluation and tactical use
- [ ] Automated and in-game tests
- [ ] Performance and compatibility sign-off

## 10. Implementation status (2026-11-30)

Implemented in the portable core:
- [x] Stable typed arsenal registry for 15 entries (sidearms, SMGs, rifles, shotguns, precision, support, melee).
- [x] Weapon stat metadata: price, damage, RPM, magazine, reload, effective range, mobility, accuracy, armor effectiveness and preferred bot role.
- [x] Context-aware bot weapon scoring using role, engagement distance, available money, reserve ammunition, exposure during reload and objective mobility.
- [x] Regression tests for registry lookup, invalid input, economy constraints and role/range selection.
- [x] Balance configuration entries for the added firearms.

Not yet implemented / not verified in-game:
- [ ] Native CS:S v34 weapon entities, buy-menu registration, ammo, server-authoritative firing, damage and replication.
- [ ] Compiled Source .mdl view/world models, rigged hands, animations, materials and final sound assets.
- [ ] Live bot inventory integration and in-game purchase/selection tests.
- [ ] Win32 v34 GameDLL build and runtime smoke test.

The current change is a real portable gameplay implementation, not a finished in-game arsenal. Do not expose the new entries in live buy menus until the native v34 weapon path and complete assets exist. The repository's documented architecture currently lacks the custom v34 GameDLL provider required to own native player weapon lifecycle; do not fake that integration through VSP or SourceMod.

## 11. Native CS:S v34 implementation and Smart Bots Overhaul logic source

This section is mandatory and extends Sections 4–9. The portable weapon registry is only the decision/data layer; it must be connected to the real CS:S v34 weapon lifecycle before any added weapon is exposed in a live match.

### 11.1 Required native weapon implementation

For every enabled weapon, implement a real server-side CS:S v34 weapon entity/class in the matching custom GameDLL source:
- Stable classname, weapon ID, slot/position, ammo definition, clip/reserve limits, deploy/holster/drop/pickup/remove lifecycle.
- Server-authoritative primary/secondary attack, cadence, recoil, spread, reload state machine, empty-clip behavior, damage, hitgroups, armor, penetration, range falloff and kill attribution.
- Correct prediction/replication boundary: server owns gameplay state; client receives the authoritative weapon state and renders the matching viewmodel/HUD.
- Precache all models, materials, sounds and effects before use; validate resource existence at map start. Missing required assets fail closed: weapon remains disabled and is not purchasable.
- Buy menu, team/economy restrictions, weapon limits, HUD/ammo, kill feed, localization and round reset must use the normal CS:S v34 pathways. Preserve all stock weapons and their IDs.

Do not implement native weapons as SourceMod-only weapons, VSP-created fake entities, client-only props or visual-only replacements. No live buy-menu entry until the native class and all required assets pass the acceptance checks.

### 11.2 Source models, first/third person and shared hands rig

Each weapon requires distinct runtime-ready assets:
- First-person viewmodel (v_*.mdl) with weapon-specific grip/attachments.
- Third-person/player-held and dropped world model (p_*.mdl / w_*.mdl, according to the pinned v34 conventions); correct attachment points and readable silhouette.
- Shared first-person arms rig with compatible skeleton, sleeve/glove variants matching CSSBC military art direction, correct skin/material groups and no visible wrist/weapon intersections.
- QC/SMD source, compiled MDL/VTX/VVD, VMT/VTF materials, documented scale/origin/bones/attachments and source/license attribution.
- Verify muzzle, shell ejection, magazine, bolt/charging handle and hand alignment in HLMV and in-game at multiple FOV/resolutions.

OBJ/FBX/Blend files are authoring sources only. They are not runtime Source models. Never rename them to .mdl. Compile with the exact pinned CS:S v34-compatible StudioMDL/Crowbar toolchain and record tool versions and hashes.

### 11.3 Animation requirements

The shared hands rig and each weapon must provide compatible sequences:
- draw/deploy, idle, fire (single and automatic as applicable), reload (including tactical/empty variants where the weapon supports them), holster and optional inspect.
- Weapon-specific pump, bolt, charging, magazine and fire-selector actions must visibly match the gameplay state machine.
- Melee weapons require separate draw, idle, slash, stab/alternate attack and recovery sequences; cosmetic inspect must not change hit timing.
- Animation events must align with authoritative reload/fire timing. No animation may grant extra shots, cancel required reload time or desynchronize ammo.
- Test transitions, interruption on death/round end/weapon switch, viewmodel FOV and third-person player animation.

### 11.4 Audio requirements

Every weapon must have a complete, mapped and precached sound set:
- deploy/draw, idle/mechanical handling where applicable, fire, suppressed fire where supported, distant/world fire report, reload, magazine insertion/removal, bolt/pump/slide, empty click, shell/ejection cues where applicable, and impact/material feedback.
- Separate indoor/outdoor or near/far variants only where the engine sound system supports them without channel spam.
- Use normalized levels, correct attenuation/channel selection and bounded concurrency. Automatic weapons must not create stuck loops or drown out other weapons.
- Automated manifest validation must fail on missing files, invalid paths, duplicate event mappings or silent enabled weapons. Add a per-weapon audio smoke-test checklist.

### 11.5 Live bot inventory and weapon choice

The existing portable ChooseArsenalWeapon / weapon registry must be called from the real bot weapon-selection path, not only from tests or an unused adapter:
1. Build a BotWeaponSnapshot from authoritative live state: current/owned weapon, ammo and reload state, money/buy-zone/freeze-time state, team, role, distance to a visible or remembered threat, cover/exposure, objective task and current squad plan.
2. Evaluate candidate weapons with the portable scoring logic and a switching hysteresis threshold. Respect purchase rules and actual inventory capacity.
3. Convert the result to a validated native weapon purchase/switch request. The GameDLL performs the real transaction and reports success/failure; update bot inventory only after success.
4. During combat, select from owned weapons using range, ammo, reload vulnerability, armor effectiveness and tactical role. Do not attempt purchases outside legal buy conditions.
5. Preserve native CCSBot navigation, aiming, firing, traces and skill/difficulty. No omniscient enemy coordinates, instant reaction, perfect accuracy or bypass of native weapon rules.
6. Reset cached selection and inventory state on death, respawn, disconnect, team change, round/map transition and entity-slot reuse.

The live call chain must be documented as: v34 bot update/weapon-selection hook → authoritative snapshot → portable arsenal scorer → validated GameDLL action → observed inventory/weapon state. If the exact GameDLL hook/provider is absent, mark this integration BLOCKED; do not describe the portable scorer as live bot behavior.

### 11.6 Smart Bots Overhaul — source-of-logic traceability

Smart Bots Overhaul is the behavioral reference for the bot-side weapon logic, not a source of runtime CS:S weapon entities or compiled assets. Port its applicable mechanics into the CSSBC portable core and connect them through the native v34 bot hook.

Required source audit and porting record:
- Pin the exact Smart Bots Overhaul upstream repository/package, version or commit, source files and license before copying or adapting implementation. Record this provenance in docs/SMART_BOTS_OVERHAUL_PORT.md; do not guess an upstream URL or treat the desdesyo/modhaul staging/package workspace as the upstream source.
- For each adopted mechanic, record: upstream file/function or configuration key → behavior description → CSSBC implementation file/function → tests → in-game verification.
- Preserve the behavior principles that are applicable to weapon use: role- and situation-aware weapon choice; range/weapon suitability; ammo and reload awareness; sensible purchase/economy decisions; tactical switching rather than random cycling; weapon-specific firing/recoil handling; and bot skill limits.
- Keep the source mechanics separable from v34 engine calls: portable decision rules in src/CSSBC_WeaponArsenal.*; live state translation and actions in sdk/server and the verified GameDLL provider.
- Do not copy third-party code/assets until license and redistribution terms are verified. Reimplement behavior from documented observation where licensing does not permit code reuse, and credit the upstream project.
- Every future change to Smart Bots Overhaul-derived weapon behavior must update this traceability record and the corresponding tests.

Current provenance status (2026-11-30): the repository contains the CSSBC portable arsenal scorer and a separate desdesyo/modhaul@main staging/package workspace. The latter is explicitly not the upstream Smart Bots Overhaul source. An exact upstream source revision/file map has not yet been verified; therefore no third-party source-code reuse is claimed. This is a required audit gate, not permission to invent attribution.

### 11.7 Integration dependency and build gate

The repository's current architecture states that the custom CS:S v34 GameDLL provider is absent and the VSP bridge alone cannot own player/weapon lifecycle. Therefore:
- Obtain and pin a compatible CS:S v34 GameDLL source fork and matching x86 compiler/toolchain; do not substitute Source SDK 2013, CS:GO or CS2.
- Implement weapon entities, registration, player inventory and CCSBot weapon-selection hook in that verified GameDLL.
- Keep VSP as bootstrap/bridge only. Do not fake weapon registration through SourceMod or VSP.
- Build the exact Win32/x86 GameDLL and verify exports, ABI, dependencies and artifact hash before installing to a disposable game copy.
- If the required GameDLL source or hook is unavailable, leave native weapon work marked BLOCKED and continue only with portable tests, asset authoring and manifest validation.

### 11.8 Mandatory in-game acceptance suite

A weapon is complete only after a clean v34 client/server test demonstrates:
- [ ] Correct first-person model, hands, sleeves and grip; correct third-person/player-held and dropped model.
- [ ] Draw, idle, fire, reload and weapon-specific animations play without clipping or timing mismatch.
- [ ] All expected sounds are audible and mapped; no silent actions, missing-resource warnings or stuck loops.
- [ ] Correct ammo, fire cadence, recoil, spread, damage, hitgroups, armor, penetration and kill feed.
- [ ] Buy, deny, drop, pickup, death, respawn, reconnect and round/map transitions behave correctly.
- [ ] Bots buy/select/switch/use the weapon according to Smart Bots Overhaul-derived rules and live state; no hidden-information advantage.
- [ ] Stock weapons, team/economy rules and objective modes remain unchanged.
- [ ] Server/client logs are clean; entity count, memory, network traffic, sound channels and frame time stay within the project budget.
- [ ] Attach build ID, map, server/client build, test steps, logs and first-/third-person screenshots or video to the test report.

Portable CI is necessary but is not in-game evidence. Report each stage separately: source implemented, unit-tested, native x86 compiled, packaged, installed, loaded and gameplay-verified.
