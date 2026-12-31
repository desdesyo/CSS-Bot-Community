## Poison River — current requirements and Claude task (2026-12-31)
- [Current master requirements](docs/POISON_RIVER_MASTER_CURRENT_2026-12-31.md)
- [Single active Claude task](docs/POISON_RIVER_CLAUDE_TASK_CURRENT.md)
These replace older Poison River guides, specs, production plans and handoffs. Do not execute historical queues or combine conflicting versions. The current master restores the omitted external forest, trails/natural details, perimeter barbed wire, independent exploration goal, and detailed T/CT/A/B environmental story.

# CSS Bot Community

Community tactical AI and support systems for a Counter-Strike: Source-compatible Source engine project.

> **Status:** early development. The repository contains an engine-independent C++ gameplay core. It is not yet a replacement CS:S game DLL or a finished bot-AI mod.

## Русская локализация

Концепция локализации меню, HUD, системных сообщений и реплик двух команд описана в [docs/RU_LOCALIZATION.md](docs/RU_LOCALIZATION.md). Словарь и контекстные наборы реплик находятся в CSSBC_Localization.h/.cpp. Подключение игровых панелей Source, стандартных надписей движка и озвучки требует отдельного адаптера к CS:S.

## Core systems

- Support tiers: $1k Recon / $3k Tactical / $9k Squad / $16k Juggernaut. Ordinary support squads and Juggernaut have separate specifications: [docs/SUPPORT_SQUADS.md](docs/SUPPORT_SQUADS.md) and [docs/JUGGERNAUT_SUPPORT.md](docs/JUGGERNAUT_SUPPORT.md).
- Juggernaut purchase and health configuration.
- Six individually damageable armor plates (core/design stage; not wired to CS:S player entities).
- **Juggernaut requirements and behavior:** see [docs/JUGGERNAUT_SUPPORT.md](docs/JUGGERNAUT_SUPPORT.md) for summon gates, shared cooldown, map-aware arrival, armor, adaptive bot AI, and implementation/validation requirements.
- Tactical decision brain (bomb retake, trade, escort, retreat, objective push/rotate) with squad role orders.
- Personality traits and probabilistic callout trust.
- **Mandatory for the bot-AI development phase:** emergent captaincy, directional teammate relationships, voluntary order-following and socially driven tactical distribution. The specification is a required implementation milestone, not an optional enhancement; implementation and in-game validation are pending — see [TEAM_SOCIAL_HIERARCHY_SPEC.md](docs/TEAM_SOCIAL_HIERARCHY_SPEC.md).
- Evidence-weighted weak-plate selection (no omniscient knowledge).
- Retreat probability, cover reward and MVP event scoring.

## Project scope

CSSBC is intended as a broad gameplay and presentation overhaul:

- Bot AI, tactics, personality, memory, morale, communication and teamwork.
- Support units, Juggernaut, armor learning, MVP and tactical systems.
- New weapons and optimized weapon/player models.
- Lighting and flashlight improvements.
- Modern minimal HUD (health, armor, ammo, team and CSSBC status).
- Cinematic tactical main menu and in-game settings UI.
- Preserve stock maps and core bomb/hostage/round scenarios.
- Low-spec-first asset and effects budget; classic compact crosshair.

The visual decisions are recorded in [docs/UI_VISUAL_SPEC.md](docs/UI_VISUAL_SPEC.md). This is a target specification, not a claim that these assets/UI are already implemented.

## Local CSS Bridge

The Windows-side read-only scanner is implemented under [bridge/](bridge/). It polls GitHub Issues for explicit scan tasks, inventories only the configured CS:S v34 directory, calculates bounded SHA-256 hashes, and posts metadata reports back to the originating issue. It does not execute task text and cannot modify the game folder. See [bridge/README.md](bridge/README.md) and [docs/LOCAL_CHAT_BRIDGE_SPEC.md](docs/LOCAL_CHAT_BRIDGE_SPEC.md).

The bridge currently has an initial implementation and a GitHub Actions Windows x64 build workflow. A successful CI build is not a real-machine scan: field verification against the user's installation remains outstanding.

## Build and test

The portable C++ core can be built with CMake:

    cmake -S . -B build
    cmake --build build
    ctest --test-dir build --output-on-failure

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for engine integration requirements.

## SOLO Engine migration contract

The mobile-first SOLO Engine compatibility and migration requirements are documented in [docs/SOLO_ENGINE_COMPATIBILITY.md](docs/SOLO_ENGINE_COMPATIBILITY.md). This defines the Source asset import pipeline, Android browser and gamepad targets, engine boundaries, CSSBC module portability requirements and acceptance criteria. It is a target contract; the engine and importer are not yet implemented.

## GitHub screenshot decoder

Binary JPG files in GitHub are stored as Git blobs. The GitHub connector's text fetch path cannot decode arbitrary binary bytes as UTF-8, so use the dedicated Base64 decoder instead:

- Implementation: [tools/github-image-decoder.mjs](tools/github-image-decoder.mjs)
- Tests: [tools/github-image-decoder.test.mjs](tools/github-image-decoder.test.mjs)
- Workflow: [Decode GitHub JPG report images](.github/workflows/decode-github-jpg.yml)

The decoder reads the recursive Git tree, fetches each JPG through the Git Blobs API (JSON/Base64), decodes bytes with Node.js, validates JPEG SOI/EOI markers, and writes the images plus manifest.json. It fails on truncated trees or invalid images instead of silently skipping them. The workflow runs the unit tests, decodes logs/*.jpg, and uploads a 14-day Actions artifact. It can also be started manually with a different ref or folder prefix.

## Current browser game release

The separate SOLO: WG 2.0 browser prototype is maintained in [engine/v2/](engine/v2/). Its release contract, default City V3 map, menu-only three-category weapon selection, 30 approved street views, articulated procedural arms as the active default with the rigged GLB available in preview, and audio echo requirements are recorded in [docs/RELEASE_CHANNELS.md](docs/RELEASE_CHANNELS.md) and [engine/v2/release-manifest.json](engine/v2/release-manifest.json). Only main is a publishing branch; feature, fix, backup, rollback and preview branches are not release sources.

### SOLO:WG tactical intelligence sandbox

The interactive [Tactical Intelligence Sandbox](https://desdesyo.github.io/CSS-Bot-Community/engine/v2/world-intelligence-sandbox.html) runs the same World Intelligence Core used by SOLO:WG agents. It includes miniature street/crossfire/warehouse scenarios, live CT/T movement, perception halos, observer-specific last-known threat markers, event history, obstacle and gate triggers, and a per-agent decision inspector. Its simulation contract and limits are documented in [docs/WORLD_INTELLIGENCE_SANDBOX.md](docs/WORLD_INTELLIGENCE_SANDBOX.md).

## Persistent development protocol

All SOLO:WG and WorldForge work must follow [docs/DEVELOPMENT_PROTOCOL.md](docs/DEVELOPMENT_PROTOCOL.md). Restore project state from [docs/PROJECT_STATE.md](docs/PROJECT_STATE.md), take the next task from [docs/NEXT_TASK.md](docs/NEXT_TASK.md), and keep [docs/TEST_STATUS.md](docs/TEST_STATUS.md), [docs/DECISIONS.md](docs/DECISIONS.md), and the detailed progress journal current. main is the single source of truth; never report completion without evidence.
