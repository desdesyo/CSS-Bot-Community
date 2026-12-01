# Runtime character animation and weapon viewmodel extension

This document describes the implemented extension points. It does not claim that every source-game weapon asset or every animation clip has already been imported.

## Character animation layers

character-animation.mjs provides a Babylon-independent state model:
- crouch and stance blend;
- airborne/jump pose and landing recovery;
- fire impulse;
- reload pose;
- sprint/movement phase.

human-bots.mjs applies these as additive bone offsets after source AnimationGroups evaluate, and removes the previous frame's offsets before the next animation evaluation. This avoids cumulative rotation drift and preserves imported idle/walk/run clips. Hit reactions and death poses take priority over the action overlay.

Current gameplay wiring:
- crouch pose is used by a deterministic subset of bots while they are engaged in a firefight;
- firing pose is triggered from the actual bot shot event;
- reload pose follows the bot's live reload timer;
- the state API accepts airborne and produces a jump/landing pose, but no bot navigation jump trigger is enabled yet.

The fallback low-poly character has no skinned skeleton, so bone-level action overlays apply only when a compatible rig is loaded. Existing fallback behavior remains safe and visible.

## Generic weapon animation

weapon-animation.mjs supplies reusable per-weapon profiles and frame-rate independent samples for recoil impulse/recovery, movement sway/bob, reload dip and equip lift.

A profile can override recoilPosition, recoilRotation, recovery, walkSway, walkBob, sprintSway, reloadDip, reloadDuration, equipLift and equipDuration.

## Registering another weapon model

After the game has created its first-person viewmodel, the runtime exposes:
- window.__SOLO_WEAPON_VIEWMODEL__ — registration/select/reload/fire API;
- window.__SOLO_SCENE__ — active Babylon scene;
- window.__SOLO_BABYLON__ — Babylon namespace.

A custom model can be attached and selected like this (parent your imported/created weapon meshes to customRoot before registration):

    const B = window.__SOLO_BABYLON__;
    const scene = window.__SOLO_SCENE__;
    const viewmodel = window.__SOLO_WEAPON_VIEWMODEL__;
    const customRoot = new B.TransformNode('custom-shotgun-viewmodel', scene);
    const receiver = B.MeshBuilder.CreateBox('shotgun-receiver', {width:.16,height:.18,depth:.48}, scene);
    receiver.parent = customRoot;
    viewmodel.registerWeapon('shotgun', customRoot, {
      transform: {x:.18, y:-.28, z:.72, rx:0, ry:0, rz:0, scale:1},
      animation: {recoilPosition:.16, recoilRotation:.09, recovery:7.5, walkSway:.008, walkBob:.005, reloadDip:.075, reloadDuration:1.8, equipLift:.06, equipDuration:.3}
    });
    viewmodel.select('shotgun');
    viewmodel.fire();
    viewmodel.beginReload(1.8);
    viewmodel.unregisterWeapon('shotgun');

The registration API provides generic first-person transform animation. A weapon-specific model still needs correct geometry, materials, hand/grip alignment, muzzle location and any moving-part animation. Do not register a block placeholder and call it a finished weapon.

## Performance and acceptance

- Animation offsets are bounded and use a fixed maximum delta of 50 ms.
- The action controller is pure JavaScript; the Babylon adapter records only offsets actually applied for safe restoration.
- Test both imported-rig and fallback paths.
- Verify hand/weapon contact, crouch transitions, fire/reload poses and landing in a real browser scene.
- Record FPS, 1% low and frame time on the minimum target phone. CI/unit tests do not establish real-device FPS.

## Explicit remaining work

- Import or author weapon-specific source-quality viewmodels and animation clips for the full weapon roster.
- Add a real bot jump trigger tied to navigation/obstacle traversal.
- Add IK/contact calibration and clip-based crouch/jump/fire/reload packs where source rigs support them.
- Replace the current bounded procedural death fall with a full constrained per-bone ragdoll solver only after profiling and stability tests.
- Run visual acceptance and Redmi 12 performance/thermal soak; do not claim these results until measured.