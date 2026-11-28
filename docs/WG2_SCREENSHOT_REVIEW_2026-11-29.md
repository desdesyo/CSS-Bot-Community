# WG 2.0 — visual review of every new screenshot in logs (2026-11-29)

**Review status:** all available JPG files decoded and opened; all 23 screenshots from the two map-review uploads were inspected individually. Five earlier files were also checked and classified as historical UI/runtime evidence. This is a visual review of captured frames, not a live gameplay, collision or bot-navigation test.

## 1. Coverage and source batches

The decoder workflow produced 28 valid JPEGs (19,078,314 bytes) and its five automated tests passed.

| Upload commit | Files | Purpose / user description |
|---|---:|---|
| [07edc86](https://github.com/desdesyo/CSS-Bot-Community/commit/07edc86d45e66ccad76b50eb0b8dd9c987aed18c) | 13 | Visual review: replace models for cars, trees, doors, windows, lamps, benches and curbs; restore the preferred sky; make building facades more realistic and less Minecraft-like. |
| [08f79d9](https://github.com/desdesyo/CSS-Bot-Community/commit/08f79d9358abfea0505bd45b382b6a9384e30b17) | 10 | Working build preservation; realistic cars, city panorama instead of perimeter wall, water-like puddles, dimensional doors/windows, lamp repair, strict map boundary, believable buildings, realistic rifle, map-edit mode without background bots, better trees and a clearly visible sunset. |
| Earlier uploads | 5 | Menu, empty-render and portrait/mobile UI states; useful historical evidence but not part of the two latest map-asset review batches. |

The screenshot-upload commits identify the report and its instructions, not the exact source-code commit loaded by the browser. No build SHA is visible in the captured HUD, so the screenshots cannot independently identify the deployed source revision.

## 2. Findings against the latest 10-screenshot report

Legend: **FAIL** = the requested result is visibly absent or still visibly primitive; **PARTIAL** = some improvement is visible but the requested quality is not reached; **UNVERIFIED** = a still image cannot establish the required behavior.

| Requirement | Status | Evidence |
|---|---|---|
| Preserve a playable build / render the scene | VISUALLY PRESENT | All 10 latest frames show the 3D scene, HUD, minimap and weapon. Round 01 and Round 02 are visible. This does not prove that firing, movement, all buttons or the complete 6v6 loop work. |
| More realistic parked cars | PARTIAL | 01:25:35 and 01:25:40 show a more complete car silhouette with body, cabin/glazing, wheels, lights and bumpers. It remains visibly low-poly, with crude wheel/body details and awkward proportions. Better than the cart-like vehicle in the earlier batch, but not a convincing realistic vehicle. |
| Replace the perimeter wall with a city panorama | FAIL | A continuous tall dark perimeter wall remains prominent in 01:25:27 and 01:26:38; it is also visible in the edge views. No continuous distant city skyline is shown. |
| Realistic puddles / water material | FAIL | The earlier close-up 00:44:54 shows a flat uniform oval. In the later street views, dark flat-looking patches and strong streak reflections remain; no screenshot demonstrates irregular water edges, surface texture, ripples or convincing water depth. |
| Dimensional doors and windows | FAIL | 01:25:46 is a close-up: the door reads as a large flat panel with simple trim; the adjacent window reads as a dark flat opening. 01:25:50 shows the same flat treatment across the facade. No visible handles, hinges, deep jambs, glazing or convincing mullions. |
| Repair / improve street lamps | PARTIAL | Lamps are lit and visible (01:25:27); the earlier close-up 00:44:32 shows the crude box-shaped lantern head. The new frames do not establish a convincing detailed lamp model or confirm that the reported lamp defect is fixed. |
| Prevent leaving the playable boundary at corners | UNVERIFIED — VISUAL WARNING | 01:27:03, 01:27:09 and 01:27:18 show large blank perimeter ground, the wall and a conspicuous purple vertical/near-camera surface. These are warning signs of unfinished edge presentation or possible clipping, but screenshots alone cannot prove whether the player crossed the collision boundary. All four corners and the full perimeter still require a movement/collision test. |
| Replace box-like buildings | FAIL | 01:25:50, 01:26:38 and 01:27:29 show large rectangular masses with repeated flat facade patterns and simple rooflines. The Minecraft-like box silhouette remains. |
| Realistic first-person rifle | PARTIAL | The M4 in the latest 10 frames has a more recognizable rifle silhouette and visible receiver/handguard/stock elements, but remains chunky, angular and toy-like in the captured first-person view. |
| Dedicated map-edit mode with no background bots | UNVERIFIED | All latest frames display ROUND HUD and gameplay weapon controls. No visible map-edit label or zero-bot diagnostic is present. The mini-map contains team markers. The screenshots do not demonstrate that bot entities, assets and AI ticks are disabled in edit mode. |
| Replace primitive trees | FAIL | 01:27:18 shows a thin trunk with a small cluster of rounded sphere-like foliage. This is still the primitive tree treatment called out in the report. |
| Strong, clearly visible orange sunset | FAIL | The latest sky is dark blue/purple. No clearly visible orange sunset disc or strong orange horizon glow is present in the inspected frames. |

## 3. Per-image review — upload 07edc86 (13 images)

| Screenshot | Visual observations |
|---|---|
| `Screenshot_2026-11-29-00-43-50-528_com.yandex.browser.jpg` | Main street view; 34 FPS / P95 54 ms. Tall perimeter wall, black sky, boxy facades, flat oval road patch. |
| `Screenshot_2026-11-29-00-44-16-882_com.yandex.browser.jpg` | Long sidewalk/street perspective; 40 FPS / P95 43 ms. Repeated buildings, wall and simple lamps; road remains almost black. |
| `Screenshot_2026-11-29-00-44-32-225_com.yandex.browser.jpg` | Lamp close-up; 54 FPS / P95 32 ms. Box lantern head and thin pole, bright light but primitive fixture. |
| `Screenshot_2026-11-29-00-44-42-720_com.yandex.browser.jpg` | Building facade; 51 FPS / P95 32 ms. Repeated square wall pattern, dark flat window holes and slab-like door. |
| `Screenshot_2026-11-29-00-44-54-669_com.yandex.browser.jpg` | Puddle close-up; 37 FPS / P95 48 ms. Large uniform oval with no visible water texture or irregular shoreline. |
| `Screenshot_2026-11-29-00-45-06-090_com.yandex.browser.jpg` | Decorative arch; 41 FPS / P95 48 ms. Repeated block segments and solid box building behind it; not realistic architecture. |
| `Screenshot_2026-11-29-00-45-16-105_com.yandex.browser.jpg` | Edge/open area; 41 FPS / P95 40 ms. Large empty ground, wall and isolated building masses; boundary behavior not proven. |
| `Screenshot_2026-11-29-00-45-25-248_com.yandex.browser.jpg` | Sky/weapon view; 39 FPS / P95 43 ms. Sky is nearly black; no sunset visible. |
| `Screenshot_2026-11-29-00-45-33-524_com.yandex.browser.jpg` | Tree close-up; 35 FPS / P95 58 ms. Sphere-cluster foliage on a straight cylindrical trunk. |
| `Screenshot_2026-11-29-00-45-49-539_com.yandex.browser.jpg` | Car close-up; 33 FPS / P95 50 ms. Angular cart-like body and crude cylindrical wheels; major vehicle-model work still needed. |
| `Screenshot_2026-11-29-00-45-58-299_com.yandex.browser.jpg` | Bench/curb/street; 42 FPS / P95 39 ms. Bench is a few flat blocks; curb is oversized; flat dark road patch remains. |
| `Screenshot_2026-11-29-00-46-04-277_com.yandex.browser.jpg` | Door/window close-up; 50 FPS / P95 40 ms. Flat door slab and dark rectangular window opening. |
| `Screenshot_2026-11-29-00-46-24-788_com.yandex.browser.jpg` | Wider street view; 47 FPS / P95 34 ms. Confirms wall, box buildings, black roadway and flat oval patch across the street. |

## 4. Per-image review — latest upload 08f79d9 (10 images)

The following FPS and P95 values are instantaneous HUD readings captured in each image, not a controlled benchmark.

| Screenshot | FPS / P95 | Visual observations |
|---|---:|---|
| `Screenshot_2026-11-29-01-25-27-996_com.yandex.browser.jpg` | 32 / 46 ms | Main street, box lantern, car, dark perimeter wall and rectangular buildings; blue night sky, no strong sunset. |
| `Screenshot_2026-11-29-01-25-35-811_com.yandex.browser.jpg` | 34 / 49 ms | Car front and bright road reflection; vehicle is more complete but still low-poly. Wall remains at street end. |
| `Screenshot_2026-11-29-01-25-40-025_com.yandex.browser.jpg` | 32 / 50 ms | Side view of car; crude wheel hubs and simple body geometry. Adjacent facades remain flat. |
| `Screenshot_2026-11-29-01-25-46-075_com.yandex.browser.jpg` | 36 / 49 ms | Close-up confirms slab-like door and dark flat window opening; no convincing architectural depth. |
| `Screenshot_2026-11-29-01-25-50-315_com.yandex.browser.jpg` | 34 / 48 ms | Whole facade confirms box silhouette, repeated dark window rectangles and flat door. Car visible at right. |
| `Screenshot_2026-11-29-01-26-38-653_com.yandex.browser.jpg` | 33 / 52 ms | Street/facade and street furniture; large perimeter wall remains. Orange road reflection is visible but water material is not established. |
| `Screenshot_2026-11-29-01-27-03-253_com.yandex.browser.jpg` | 50 / 35 ms | Edge view with large blank ground and conspicuous purple surface near camera; requires boundary/clipping test. |
| `Screenshot_2026-11-29-01-27-09-455_com.yandex.browser.jpg` | 59 / 20 ms | Long wall and empty edge area; isolated tree. No city panorama. |
| `Screenshot_2026-11-29-01-27-18-244_com.yandex.browser.jpg` | 41 / 43 ms | Purple-blue sky and primitive sphere-cluster tree; no clearly visible orange sunset. |
| `Screenshot_2026-11-29-01-27-29-936_com.yandex.browser.jpg` | 26 / 50 ms | Close roof/building view; blocky mass, flat ground and dark void-like areas. Lowest FPS in this 10-frame sample. |

Latest 10-frame HUD sample: average 37.7 FPS, median 34 FPS, range 26–59 FPS; P95 frame-time readings range 20–52 ms (mean 44.2 ms). These are screenshot samples and must not be treated as a stable device benchmark.

## 5. Earlier five files — historical context only

- `Screenshot_2026-11-28-01-05-17-003_com.yandex.browser.jpg`: earlier launch/setup screen.
- `Screenshot_2026-11-28-04-46-08-164_com.yandex.browser.jpg`: HUD is present but the 3D scene is blank; historical render failure, not evidence that the latest 01:25–01:27 build is blank.
- `Screenshot_2026-11-28-17-24-15-325_com.yandex.browser.jpg`: main menu with the SOLO: WET GROUND title and visible Play/Settings/Diagnostics controls.
- `Screenshot_2026-11-28-19-04-25-268_com.yandex.browser.jpg` and `Screenshot_2026-11-28-19-29-22-205_com.yandex.browser.jpg`: portrait/mobile gameplay captures; historical orientation/layout evidence, not the latest map-asset review.

## 6. Required next acceptance checks

Do not mark the latest report complete from these screenshots. Preserve the known-good build and address the visible gaps in the actual map source. Then collect a new report with:

1. A full-map overview and street panoramas in both directions.
2. Close-ups of each parked car, at least one door, one window, each lamp type, a tree, a bench, curbs and several puddles.
3. A visible city panorama from inside the playable area, with no perimeter wall in view.
4. A deliberate four-corner and full-perimeter player movement test with collision/boundary diagnostics.
5. A map-edit-mode capture that explicitly shows bots disabled, plus diagnostics proving zero bot entities, zero bot model loads and zero AI updates.
6. A clear sunset capture and a first-person rifle close-up.
7. A controlled performance capture with device/browser, duration, FPS average, P95 frame time and object counts.

Keep the status dimensions separate: source implemented, automated tests passed, deployment succeeded, visually verified, and gameplay/collision verified. A still screenshot cannot prove collision, navigation, bot shutdown or control behavior.
