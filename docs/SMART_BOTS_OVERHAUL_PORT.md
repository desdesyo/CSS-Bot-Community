# Smart Bots Overhaul → CSSBC weapon logic port record

Status: source provenance audit required; no upstream code has been copied.

## 1. Source identity and licensing gate

- Requested behavioral reference: Smart Bots Overhaul.
- Exact upstream repository/package URL: NOT VERIFIED.
- Exact version/commit: NOT VERIFIED.
- Relevant upstream source files/functions: NOT VERIFIED.
- License and redistribution permissions: NOT VERIFIED.
- The repository desdesyo/modhaul@main is a CSSBC staging/package workspace. It is not treated as the Smart Bots Overhaul upstream source.
- No third-party source code, models, animations or sounds are claimed as reused.

Before a direct code port, attach the exact upstream URL, pinned commit/version, file/function references and license evidence here. If the original implementation is not redistributable, document behavior and implement an independent compatible design.

## 2. Behavior-to-CSSBC traceability

The following are CSSBC implementation points and intended behavioral requirements. They are not yet verified as one-to-one copies of upstream Smart Bots Overhaul code.

| Behavior to preserve/adapt | Current CSSBC implementation | Missing work |
|---|---|---|
| Choose a weapon appropriate to engagement distance | src/CSSBC_WeaponArsenal.cpp — ChooseArsenalWeapon, distanceFit | Expand context with visible threat state, weapon ownership and minimum/maximum useful range; validate against source behavior |
| Prefer weapons suited to bot role | RoleFit and WeaponSpec::preferredRole | Connect role assignment from live bot state and verify all role mappings |
| Account for money and weapon price | WeaponChoiceContext::money and WeaponSpec::price | Native buy-zone/freeze-time/economy transaction and purchase result |
| Account for ammunition availability | WeaponChoiceContext::reserveAmmo and ammoFit | Live clip/reserve snapshot, reload state, ammo scarcity and weapon inventory |
| Avoid vulnerable long reloads while exposed | currentlyExposed and exposurePenalty | Live exposure/cover data and authoritative reload state |
| Preserve mobility for objective carriers | hasObjective and objectivePenalty | Live bomb/objective carrier state and squad task |
| Avoid unnecessary weapon cycling | Not implemented | Add switching hysteresis and minimum hold/cooldown; test decision stability |
| Use weapon-specific firing/recoil behavior | Separate portable spray logic exists in the bot runtime | Verify weapon IDs and route to actual native firing/recoil state |
| Respect skill and information limits | Existing bot architecture requires perceived/remembered threat data | Wire only visible/last-known threat data; preserve native reaction/accuracy skill limits |

## 3. Required native runtime path

Verified target call chain:

v34 CCSBot update / weapon-selection hook
→ build authoritative BotWeaponSnapshot
→ CSSBC portable weapon scorer
→ validate candidate against live inventory, money and buy rules
→ GameDLL performs purchase or switch
→ read back authoritative weapon/inventory state
→ update bot selection cache.

The chain is NOT currently verified as live. The current repository documentation states that the custom CS:S v34 GameDLL provider and a proven native bot weapon-selection hook are absent. Portable scoring must not be reported as live bot weapon behavior.

## 4. Source audit checklist

- [ ] Identify the exact Smart Bots Overhaul project/package and upstream maintainer.
- [ ] Pin immutable release/version/commit and archive source provenance.
- [ ] Read the license and verify code/assets can be adapted and redistributed.
- [ ] Locate weapon choice, purchase/economy, ammo/reload, recoil/spread and role logic.
- [ ] Map each source function/configuration to the table in Section 2.
- [ ] Add regression tests for every adopted mechanic.
- [ ] Connect the scorer to a verified CS:S v34 GameDLL bot hook.
- [ ] Verify purchase, switch, fire, reload and weapon state in an actual v34 match.
- [ ] Attach logs, build ID and gameplay evidence.

## 5. Non-negotiable constraints

- No SourceMod-only implementation.
- No VSP fake weapon entities or client-only visual weapons.
- No Source SDK 2013 / CS:GO / CS2 ABI substitution.
- No hidden enemy information, perfect aim or instant reactions.
- No live buy-menu exposure until native class, compiled assets, animations, sounds and in-game tests pass.
- Update this record whenever Smart Bots Overhaul-derived behavior changes.
