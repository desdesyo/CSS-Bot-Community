# Juggernaut — standalone project restoration

**Status:** isolated recovery branch; specification and source inventory recovered. Not yet a finished game plugin, model, or playable build.

## Separation boundary

Juggernaut is restored as its own feature project/module. It is **not** a player transformation, not a member of the SOLO:WG 27-character roster, and must not be merged into Poison River gameplay or WorldForge Modeler work as an incidental task.

The historical parent concept was the CS:S Tactical Overhaul / CSS Bot Community support system. The implementation must remain independently buildable and testable, with any CS:S or SOLO integration supplied later through explicit adapters.

## Recovered design contract

- A separately deployed heavy NPC support unit; the player never transforms into it.
- Purchase price: **$16,000**.
- Call-in condition: at least **3 allied deaths**.
- Historical match example: a 6v6 round can become a 6v16 situation after support deployment. This is a balancing example, not a promise that every call creates ten units.
- Support economy tiers remain distinct: $1,000 / $3,000 / $9,000 squad / $16,000 Juggernaut.
- Juggernaut is a heavy specialist, not merely a bot with inflated HP.
- Armor is split into individually damageable zones: helmet, chest, left/right arms, left/right legs. Plates can crack/break; damage and exposure must change accordingly.
- The unit is durable but **not immortal**. Broken armor exposes the underlying body; health and armor are separate systems.
- Heavy movement, weapon handling, hit reactions and animation must communicate weight. Prototype weapon reference: M249; final weapon can be validated during the asset phase.
- Resistant to suppression compared with ordinary units, but still affected by damage, tactics and positioning.
- AI must use cover, pressure, target selection and team context; it must not behave as a stationary health sponge.
- Deployment is physical: enter through a designated safe spawn/approach and follow a traversable route. Never spawn directly in front of the player. The approach can be intercepted.
- Call-in, arrival, armor damage, plate break, weapon fire, death and outcome need clear HUD/log feedback.

## Recovered source inventory

The current CSSBC repository already contains an early engine-independent C++ core:
- `src/CSSBC_Juggernaut.h/.cpp`: six-zone armor state and the $16,000 / 3-deaths purchase gate.
- `src/CSSBC_SupportRoster.h/.cpp`: support-tier deployment; Juggernaut is currently represented as one autonomous 500-health roster entry.
- `src/CSSBC_Types.h`: support tiers, plate states, callout/event types and shared configuration.
- Root `CMakeLists.txt`: compiles the Juggernaut and support-roster sources into `cssbc_core`.

This is a partial rules/core implementation only. The existing source does **not** prove that a working CS:S NPC, model, armor visuals, weapon, animations, deployment route, adaptive AI, or playable build exists. Historical ZIP names were recorded in conversation (`CSSBC_Juggernaut_Mod_v1.zip`, `CSSBC_Juggernaut_v2.zip`, `CSSBC_Juggernaut_v2_Expanded.zip`), but their binary contents have not yet been recovered or verified.

## Restoration milestones

1. **Forensics:** inventory every Juggernaut-related source, tests, historical archives, screenshots and commits; identify the last coherent prototype. Do not overwrite or delete the current core.
2. **Standalone core:** give the Juggernaut its own build/test target and explicit state machine: unavailable → purchasable → called → deploying → active → armor damaged/depleted → dead/withdrawn. Add tests for price/death gate, all six plates, exposure, damage, death and repeat-call limits.
3. **Combat behavior:** implement heavy-unit tactics, cover use, suppression resistance, target selection, weapon/ammo/reload state, and fair counterplay.
4. **Physical deployment:** implement safe entry points, approach path, arrival timing and interception; test that the unit never materializes in the player's immediate view.
5. **Character/asset production:** create a distinct heavy silhouette, layered visible armor plates, heavy weapon, rig, locomotion, hit reactions, firing/reload and death animations. Do not substitute a generic existing soldier model.
6. **Game adapter:** connect the standalone core to CS:S only after core tests pass. Keep the adapter optional so the core remains independent.
7. **Playable acceptance:** capture a real match showing purchase gate, deployment route, armor zones breaking, combat behavior, death and round outcome. CI alone is not playable acceptance.

## Non-negotiable verification

- Preserve the existing CSSBC core and history; work on this isolated branch.
- No claims of a recovered ZIP unless the archive bytes are found and inspected.
- No claims of a functional NPC based only on compiling the rules core.
- No integration into SOLO:WG/Poison River or the 27-model player/support roster without a separate explicit decision.
- Every milestone ends with build/test evidence and a commit; playable claims require a real in-game capture.

## First next action

Complete the source/history/archive forensics, then extract the Juggernaut rules into a separately testable target without changing the existing CSSBC runtime behavior.
