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
