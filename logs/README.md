# SOLO: Wet Ground — report storage

**Current report sink:** `desdesyo/CSS-Bot-Community`, branch `feature/solo-engine-v2`. The game source is published from `main`; in-game uploads target this report branch. Searching only `main` will miss the actual uploaded reports.

**Master index:** [REPORTS_INDEX.md](REPORTS_INDEX.md)

## Canonical date-first layout

New reports are stored under `logs/by-date/YYYY-MM-DD/` with separate categories:
- `30/` — 30-camera audits, individual zone captures, contact sheet and viewmodel.
- `logs/` — gameplay diagnostic JSON.
- `bugs/` — exact user wording and runtime context.
- `points/` — immutable map-point creation/closure events.
- `screenshots/` — user-selected images, bug screenshots and manifests.

Existing historical records are intentionally preserved in their original paths: `logs/30/`, `logs/logs/`, `logs/bugs/`, `logs/map-problem-points/`, and `logs/manual-screenshots/`. Do not move or rewrite these records when adding the new date-first structure.

# SOLO:WG report archive

All tester reports are stored in three command-addressable categories.

- `logs/logs/` — command **Логи**: gameplay diagnostics, input/control sessions, performance samples and event traces.
- `logs/bugs/` — command **баг**: player-marked defects, JSON scene context and associated screenshots.
- `logs/30/` — command **30**: full top-down map image, 30-tile bot-area atlas and visual-audit JSON.

The command names are intentional: when a developer asks for one of these commands, search only the matching directory first. Do not substitute reports from another category. Each report's JSON image paths point to the same category directory.

Legacy files were reorganized without dropping report payloads. The previous `logs/controls/`, `logs/gameplay/` and `logs/issues/` folders are retired.
