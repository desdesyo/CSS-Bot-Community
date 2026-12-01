# SOLO: Wet Ground

Game title: **SOLO: Wet Ground**. Engine: SOLO Engine V2.

A parallel browser-FPS engine track. The legacy client remains untouched except for a separately committed adaptive-rendering correction. The active V2 map is a connected old-quarter district with perpendicular cross streets, corner tenements, a market court and canal crossings, rather than a single spawn alley.

## Why a separate engine
The previous client is a 150 KB monolithic Three.js page with coupled rendering, AI, physics, HUD and input. V2 starts from a clean runtime boundary using Babylon.js' WebGL renderer, PBR materials, explicit shadow budget, isolated AI cadence and measured dynamic resolution.

## Current vertical slice
- WebGL rendering with device-aware antialiasing and shadow-map budgets.
- Image-based PBR lighting from a real CC0 night-street HDR panorama (with a compact environment fallback); scanned albedo, OpenGL normal, roughness and ambient-occlusion maps for wet cobblestone and facade masonry, generated fallback relief, individually layered slate roof courses, reflected-sky glazing, a bounded continuous rain particle field, and animated raindrop impact rings.
- PBR material pipeline and the Wet Ground rain-soaked old-quarter map with low-rise blue-gray buildings, a multi-street block layout, cross-street corner tenements, a market court fountain, narrow alleys, a canal, three stone bridges, wet cobblestone, puddles and warm lanterns. Both CT and T player deployment points now have bespoke 26m spawn-quarter street fragments with illuminated shopfronts, awnings, deep glazing, street furniture, parked vehicle/bicycle dressing, crosswalks, overhead cables and additional facade normal/roughness maps.
- Real third-party skinned soldier meshes (roughly 13k–15.5k triangles each, 80-bone rigs, embedded PBR textures), bundled locally in the Pages artifact; no primitive body-part stand-ins.
- First-person desktop input and mobile dual-stick/fire input.
- Procedural high-detail first-person M4-style rifle, detailed 9mm service pistol and full-tang combat knife, with separate moving parts, controls, magazines, sights and materials.
- First-person arms use the CC0 WRAD ARMS skinned GLB rig (about 1,196 triangles / 50 bones). Sleeve and glove regions are split by the actual glTF skin weights and colored as cold-graphite combat fabric / dark tactical gloves. The M4 has explicit right-grip and left-handguard targets; two Babylon BoneIKControllers solve the bicep/forearm chains, and the left target follows the moving magazine during reload before returning to the handguard. The rig is loaded locally from the Pages artifact. M4, pistol and knife meshes remain separate; weapon mechanics stay connected to the existing projectile, ammo and reload systems. Hand orientation and final visual alignment still require in-game screenshot acceptance. Bots use rifle/pistol/knife loadouts, manage ammunition and reloads, switch to pistol when rifle ammunition is exhausted, and use melee at contact distance.
- Eleven humanoid NPCs using six rigged, textured soldier GLB variants (male and female), with shared idle / walk / run Biped animation clips: five teammates and six opponents around the human player (6v6 total).
- CT/T team selection; both choices preserve the same five-ally/six-opponent roster. Player deployment is faction-correct, five allies hold the spawn compound during a 10-second protection window, and enemy spawn is kept across the full map approach.
- AI decisions are stepped at 8 Hz; rendering remains independent.
- Adaptive resolution uses 2-second frame-time windows and a 95th-percentile frame-time target. Mobile scale is bounded to 72–100%; desktop 78–135%.
- Minimal HUD telemetry: FPS, render scale and p95 frame time.


## Surface relief

The four outer landscape shoulders now use deterministic displaced heightfields instead of near-flat sinusoidal noise: paired broad ridges, a shallow drainage swale and smooth edge falloff. Peak relief is approximately 1.3–1.5 m above the shoulder base, with a lower secondary ridge and a shallow depression. The urban carriageways, bridge decks, sidewalks and combat lanes remain level for predictable movement and the existing AABB navigation/collision model. The relief is decorative perimeter terrain (non-colliding) and does not add per-frame work or extra terrain meshes.

## Deployment

The default-branch workflow publishes the exact V2 revision only after `SOLO Engine V2 source checks` succeeds. It downloads the six licensed soldier GLBs and three matching Biped clips into the Pages artifact, then deploys through the `github-pages` environment. The publisher workflow lives on `main` so GitHub Pages branch/environment policy is evaluated against the default branch while the tested game source remains isolated on `feature/solo-engine-v2`.

## Map workbench

A standalone 3D authoring viewer/editor is available at [`map-workbench.html`](./map-workbench.html). It loads the same `buildWetGroundMap` function as the game in an unbatched authoring mode, with orbit/top-down views, wireframe mode, category isolation, object picking, position/rotation/scale gizmos, precise XYZ fields, undo/reset and JSON transform import/export. It does not start gameplay, spawn bots or modify the game HUD. Exported transforms are a separate JSON patch and are not yet automatically baked into the game map source.

## Assistant visual bridge

The workbench now exposes a read-only assistant inspection layer backed by the same live SOLO Engine V2 scene:
- `assistant-vision-bridge.mjs` reads live mesh transforms, world matrices, world-space bounds, vertex/triangle counts, material parameters, texture slots, lights and renderer dimensions.
- **AI AUDIT / 5 VIEWS** captures five perspective render-target views (overview, north, east, south and west) and exports a JSON scene manifest. The broken top-down view and 30-zone atlas are temporarily disabled until camera framing is corrected.
- **SCENE EXPORT** exports the current scene manifest without changing gameplay or map data.
- Browser automation can inspect the live bridge at `window.__SOLO_AI_VISION__`; `captureAudit()` returns the PNG blobs/data URLs and scene manifest, while `getSceneManifest()` returns structured scene data.
- The bridge is observational: it does not mutate geometry, materials, bots, navigation or gameplay. Object editing remains in the existing workbench.

The PNGs and JSON are first downloaded locally. The audit then asks for explicit confirmation before uploading the five PNG perspective views and JSON report to `logs/30/` on `feature/solo-engine-v2`. It reuses the existing browser-local `solo_github_log_token` used by SOLO diagnostics, or asks for a fine-grained token with Contents read/write permission. After upload, the assistant can retrieve the exact report and image files from GitHub. No image is transmitted without confirmation.

## Run
Open `/engine/v2/` on the published Pages site or serve the repository root over HTTP. The engine loads Babylon.js from its official CDN; an internet connection is required.

## Explicit limitations
This is a new engine foundation and greybox vertical slice, not yet a CSS:S content port. It does not yet have final custom-made studio character assets, networking, full collision/physics or verified Redmi 12 performance. The M4/pistol/knife geometry remains a procedural Babylon.js weapon asset; the first-person arms are now based on the externally authored CC0 WRAD ARMS skinned GLB, adapted for SOLO. The imported arm rig and sleeve/glove overlays require final in-game visual acceptance for exact M4 grip alignment. See `ASSET_CREDITS.md` for model and animation licenses. The mobile hardware must be measured before setting acceptance targets.


## Active level: Wet Ground
- Main reference: user-saved visual reference named “Wet Ground”.
- Nighttime blue-hour rain atmosphere, a deliberately asymmetric old-quarter district with a central avenue, cross streets, market court, tram stop, loading yard, inner alleys, a walkable west service tunnel, four curved stone arcades, three masonry arch bridges, low-rise blue-gray buildings with pitched slate roofs, deep-set mullioned windows, curtains, carved doorways, iron balconies, rooftop ventilation, rain tanks, pipes, reflective wet cobblestone, puddles, drainage, overhead cables and layered skyline. Both faction spawn areas receive authored storefronts and street furniture. The target is a coherent lived-in street-level city panorama, not a modular abstract arena.
- A cross-quarter canal divides the map; three stone bridges connect both banks, including a direct continuation of the main avenue. Collision barriers prevent shortcutting across the water, and bridge approaches remain open to players and bots.
- The central objective is now a detailed biosecure facility: a fully enclosed server chamber with eight equipment racks, access portals, airlocks, a control bay, decontamination storage, emergency power, cable trays, HVAC and two opposing approaches. The bomb/interaction pad is centered in the server room; the tactical minimap marks the complex.
- Multiple side streets, short cross alleys, recessed entrances and low cover create alternate routes and sightlines. The walkable atlas uses a new map identity so old industrial-district route data is not mixed into this level.
- CC0 photogrammetry PBR maps load at 1K on mobile and 2K on desktop, including ambient occlusion; procedural albedo/normal/roughness maps remain as a fallback if a remote texture fails. Asynchronous map swaps explicitly invalidate frozen PBR materials. Static level transforms/materials are frozen after build. Dynamic point-light count is capped and disabled on mobile.


## Photographic PBR texture credits
The environment uses CC0 scanned PBR material sets from Poly Haven, loaded at 1K on mobile and 2K on desktop with procedural fallbacks:
- [Cobblestone Pavement](https://polyhaven.com/a/cobblestone_pavement) — street paving albedo, OpenGL normal and roughness.
- [Stone Wall](https://polyhaven.com/a/stone_wall) — aged masonry albedo, OpenGL normal and roughness.
- [Worn Brick Wall](https://polyhaven.com/a/worn_brick_wall) — weathered brickwork albedo, OpenGL normal and roughness.
- [Plastered Wall 05](https://polyhaven.com/a/plastered_wall_05) — worn exterior plaster albedo, OpenGL normal and roughness.

All four materials are released under the Poly Haven CC0 license.
- Night environment panorama: [Cobblestone Street Night](https://polyhaven.com/a/cobblestone_street_night), Poly Haven, CC0; used for lighting/reflections, not as a flat scene background.


## Poison River playable map

Poison River is available in the same Babylon.js runtime as Wet Ground. Open `index.html?map=poison-river` or use the launch link in the menu. The map has its own 176×132 world bounds, terrain-following player and bot movement, six-slot faction spawn formations, a terrain-aware navigation grid, river hazard masking, and map-specific minimap. The bridge, underwater tunnel and central four-cube crossing have dedicated navigation. Player jump physics and bot jump arcs are implemented, with a mobile jump control and a raised east-bank landing pad. The Playwright runtime smoke drives one live bot across the four cubes; same-run full-match evidence is still required before calling the map release-ready.

CI keeps the isolated geometry visual audit and the playable runtime smoke test separate. The runtime smoke test loads the actual game page, requires all 11 AI bots, checks each bot's route to its authored objective, verifies bridge/tunnel/jump-link routes, and runs a live bot across all four jump platforms. The stricter same-match gameplay evidence contract remains pending until a complete match report contains the required logs, screenshots, performance measurements and all crossing results.
