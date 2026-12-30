# Poison River Stage 1 — SOLO:WG game integration

**Status:** MERGED into `main`; GitHub Pages deployment completed.  
**PR:** https://github.com/desdesyo/CSS-Bot-Community/pull/301  
**Implementation branch:** `codex/poison-river-stage1-game-integration`  
**Implementation head:** `f52b061b1709942483e22f4e6fead46c7e792025`  
**Merge commit:** `bc51359935b78fa347b05a00eca85fae19844ff3`  
**Post-merge test-trigger correction:** `c3217db2a1347323d56468452bb38a2b7fbb98a0`  
**Runtime smoke report fix:** `2ff5ad14a396efcd647f4e2c6947b69b598435cb`

## Implemented

- Added `poison-river-stage1` as a separate selectable Babylon.js game map; original `poison-river` remains available.
- Integrated Stage 1 terrain, toxic river, bridges, tunnel, four cube platforms, objectives, spawns and traversal routes.
- Added the Stage 1 player motor and jump/landing physics.
- Connected the first-person AK-74 viewmodel and hands, recoil, reload/magazine motion, shell ejection, tracers and impact marks.
- Stage 1 starts as CT player versus one hostile T bot, with bot navigation and traversal QA hooks.
- The runtime uses the existing SOLO game scene; it does not launch a second engine or iframe.

## Confirmed checks

- **Poison River Stage 1 Game Smoke #49 — SUCCESS:**  
  https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52482404279  
  Browser runtime loaded; player input and Space jump/landing were verified; AK-74, firing/reload, bot behavior and bridge/tunnel/cube traversal checks completed; evidence uploaded.
- **Validate mobile render patch — SUCCESS:**  
  https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52482404348
- **Report Storage Validation — SUCCESS:**  
  https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52482404216
- **Pages build/deploy + post-deploy runtime QA — SUCCESS:** latest build, live game runtime/actor alignment/all three traversals, deploy, and published-page verification all passed.  
  https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52483606984
- **Poison River and City V3 Map Tests:** the first post-merge run exposed a stale assertion expecting only three map options. The test was corrected to require all four maps, explicitly including Stage 1. The workflow path filter was also expanded to include the map contract test files. The rerun completed successfully: 219 Node tests passed, all 30 visual review captures completed, and live gameplay/noclip/traversal smoke passed. Evidence artifact: [poison-river-browser-evidence-676](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52483607066). The separate post-deploy runtime QA also passed, including actor alignment and all three traversals.  
  Initial run: https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52482936409  
  Rerun: https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52483203795

## Play the map

https://desdesyo.github.io/CSS-Bot-Community/engine/v2/?map=poison-river-stage1

## Not yet measured

FPS on a physical Redmi 12 has **not** been measured. Browser/CI success is not a substitute for the requested device test or a claim of 30 FPS. Capture average FPS, 1% low, p95 frametime and thermal throttling on the phone before declaring the performance target met.

## Rollback

Select `poison-river` in the map selector to return to the original WorldForge map. Stage 1 has its own map ID and runtime adapter.
