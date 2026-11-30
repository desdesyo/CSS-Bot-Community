# WG 2.0 — review of the newest upload (2026-11-29, 08:41–08:42)

**Source upload:** commit [4e45afea5792a0c7066c3725a9516e5bd1684dda](https://github.com/desdesyo/CSS-Bot-Community/commit/4e45afea5792a0c7066c3725a9516e5bd1684dda)

**Scope:** exactly the five JPG files added by that upload. Earlier batches are not substituted for this review.

## User's instructions in the upload commit

- Realistic parked cars.
- A real-looking first-person weapon model with animations.
- A city background that makes the playable district feel like part of a larger city.
- Wet road and clearly readable puddles; puddles must reflect more convincingly than the broad road surface.
- A distant, atmospheric sun rather than a flat, obviously drawn disc.
- A road view that allows the two teams to be compared.
- A separate map-editing mode.
- No invisible bots / no background 6v6 round simulation.
- More natural building textures and dimensional doors and benches.

## Decoder and image integrity

The five new JPGs were recovered through the GitHub Git-Blobs JSON/Base64 route. They were included in the complete 33-image recovery artifact. The decoder's Node tests passed; the workflow verified JPEG SOI/EOI markers, file lengths and manifest entries, then uploaded the archive successfully. Each new file opens as a 2460×1080 RGB JPEG.

## Five-image inspection

| File | Visible evidence | Finding |
|---|---|---|
| `Screenshot_2026-11-29-08-41-14-490_com.yandex.browser.jpg` | First-person view near a large dark facade/edge; 27 FPS and P95 48 ms. No convincing distant city skyline or clearly visible orange sunset in this view. | **FAIL / PARTIAL** — edge presentation still reads as a dark wall and the background does not yet sell a continuous city. |
| `Screenshot_2026-11-29-08-41-37-431_com.yandex.browser.jpg` | Long wet street, bright narrow orange reflection, dark road; 35 FPS and P95 48 ms. Minimap shows several red/blue dots. | **FAIL / UNVERIFIED** — road glare is more prominent than visible puddle water. Dots are visible, but a still frame cannot establish whether they are live bot entities or stale/static markers. |
| `Screenshot_2026-11-29-08-41-49-076_com.yandex.browser.jpg` | Close facade with door and multiple windows; 39 FPS and P95 35 ms. | **FAIL** — door and window treatment still reads as flat slabs/openings, without enough depth, hardware or convincing glazing. |
| `Screenshot_2026-11-29-08-42-13-695_com.yandex.browser.jpg` | Close parked-car view; 26 FPS and P95 51 ms. | **PARTIAL** — car is recognizable and has glass, grille, lamps and wheels, but proportions, wheel integration and surface detailing still look stylized/low-poly. |
| `Screenshot_2026-11-29-08-42-24-512_com.yandex.browser.jpg` | Bench beside the road; 31 FPS and P95 40 ms. | **FAIL / PARTIAL** — separate seat/back slats exist, but the bench remains visually primitive. The road reflection is still stronger than any readable puddle. |

The screenshots show a first-person rifle, but a still image cannot verify recoil, bolt movement, magazine removal, reload timing or other animation. They do not show a clear CT-versus-T comparison lineup on the road, so that requirement remains unverified.

## Code changes made after inspecting this batch

1. Hardened the binary JPEG decoder: strict Base64 validation, bounded retries for transient/rate-limit failures, path safety, collision-free folder preservation, byte counts and SHA-256 manifest.
2. Added automatic decoding for new `logs/**/*.jpg` and `*.jpeg` uploads. The artifact is retained for 30 days.
3. Removed the stale 6×6 menu claim. Runtime bot assets, entities and AI remain hard-disabled; the minimap only draws live bot markers from the runtime roster.
4. Added a dedicated `РЕДАКТОР КАРТЫ · БЕЗ БОТОВ` entry and real prop-placement tools for walls, door blocks, lamps, benches and puddles. Placement is one-shot click/tap on visible ground, snapped to quarter-unit coordinates, collision-tested against building geometry, saved locally, undoable and exportable as JSON. Edit mode freezes round rules, disables firing/reload controls and hides combat HUD controls.
5. Bumped the engine and WG2 map module cache keys so the browser cannot keep using the previous module URL after these changes.
6. Reduced broad asphalt clearcoat/specular response and brightened the water albedo/normal detail; strengthened the orange horizon band and softened/enlarged the sun's atmospheric halo.
7. Increased vehicle shell, cabin and wheel tessellation, and changed bench seat/back slats to rounded timber geometry while retaining a low-draw-call prop layout.
8. Added automated regression tests for bot shutdown, editor entry, water material, sunset settings and vehicle/bench geometry.

## Verification status

- Decoder unit tests: **passed**.
- Recovery workflow: **passed**; 33 JPGs recovered and archived.
- WG2 source changes: **committed**.
- Browser deployment: **SUCCESS** — Pages build, engine tests, map-report tests and deployment completed for the bot-free editor plus vehicle/bench refinement build (run 46214163320). The app is published at [SOLO: WG 2.0](https://desdesyo.github.io/CSS-Bot-Community/engine/v2/).
- New visual appearance after cache refresh: **not yet verified on the user's device**.
- Runtime zero-bot count, collision, map editing controls and weapon animations: **not proven by still images**; require a fresh browser diagnostic report and movement test.

## Next acceptance capture

After the Pages deployment finishes, reload the app once so the new module URLs are fetched. Capture:
1. A city-facing panorama with the orange sunset visible above the roofline.
2. A road close-up showing the water/puddle highlights brighter and more textured than the asphalt glare.
3. The car, door/window and bench close-ups again.
4. The map editor open, with diagnostic evidence `activeBotCount: 0`, `botModelsLoaded: false`, `botAIEnabled: false`.
5. A weapon firing/reload sequence (video or gameplay log; a still image is insufficient).
6. A CT/T comparison view on the same road section.
