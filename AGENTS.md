# Repository working instructions

These rules govern every automated or assistant-driven change in this repository.

## 1. Start from verified repository state
- Before editing, inspect the current `main` head, relevant branches, open and recently merged PRs, review comments, CI results, issue reports, and uploaded screenshots.
- Search the whole repository for existing implementations and assets before creating replacements. Do not ask the user to repeat paths, branches, or project decisions already present in GitHub.
- Treat user screenshots and bug reports as primary acceptance evidence. Do not claim a visual issue is fixed merely because code compiles.

## 2. Active product mode and integrated gameplay
- The active product is a playable Babylon.js FPS, not a map-authoring preview or a static technology demo. The current runtime has `MAP_EDIT_MODE=false`; keep that true unless the user explicitly asks for a dedicated map-authoring session.
- The standalone map workbench/editor is a separate tool. Do not conflate it with the playable game or silently replace the game runtime with editor mode.
- Preserve the user-facing bot ON/OFF selector. Bot-enabled mode must load, instantiate, render and simulate bots; bot-free mode must remain a clean free-roam experience.
- The user has explicitly prioritized a genuinely playable game. Do not use the old map-preview-only restriction to defer gameplay systems, AI, combat, round flow or player feedback.
- Build gameplay, AI, map design, visuals, animation, audio, diagnostics and performance as coordinated workstreams. Avoid finishing one in isolation while the others remain unusable.
- Every significant feature should advance a playable vertical slice: player can enter a match, understand the objective, move through a meaningful map, encounter opponents, fight, receive clear feedback, and reach a round outcome.
- Do not claim the game is fun or complete based on bots merely moving, a scene loading, or a successful unit test. Real playability requires observable combat decisions, meaningful match flow and user-facing validation.

## 3. Visual acceptance priorities
- Fix the visible defect the user reported, not a nearby cosmetic detail. For the sunset: the solar disc must be modest, centered in the playable street-facing view, and must not create a giant rainbow/ring/arc at the edge of the map.
- Prioritize coherent street geometry, believable road/sidewalk junctions, curb height, building silhouettes, facade depth, props, lighting, reflections, and readable scale. A texture-only pass is not a geometry/detail rebuild.
- First-person weapons must use a real detailed model asset where available, with PBR materials and correct first-person scale/orientation. Keep a local/procedural fallback so model hosting failure does not prevent the scene from loading.
- Record third-party asset source and license in `engine/v2/ASSET_CREDITS.md`.

## 3.1. Integrated game, AI and performance standard
- Read `docs/SOLO_WG_DEVELOPMENT_STANDARD.md` before substantial map, gameplay, AI, rendering, animation or performance work. It is the canonical implementation and acceptance playbook.
- Maintain three concurrent quality tracks: playable gameplay; visual/map/asset quality; and technical performance/stability. Changes may focus on one track, but must record effects and regressions on the others.
- AI must have distinct roles, goals, routes, spacing, target selection, cover/engagement decisions and recovery behavior. Avoid shared destination points that make squads collapse into a single crowd. Validate route and role distribution with deterministic tests.
- Automated long-run tests must execute representative match scenarios (movement, target acquisition, combat, reload, deaths, round transitions and respawns) rather than merely moving bots in circles. A synthetic idle loop is not evidence of gameplay stability.
- The user must not be required to manually play for 30 minutes after every code change. Automate source/unit/browser/simulation checks wherever possible; request real-device play only for acceptance that automation cannot prove.
- A 30-minute soak test is a release/stability gate for a sufficiently complete build. Record average FPS, 1% low, frame-time percentiles, CPU/GPU timing where available, memory trend, errors, and device temperature/throttling when available. Keep automated and physical-device results separate.
- Redmi 12 is a required target for adaptive testing, not a reason to replace proper assets with primitive placeholders or to reduce quality without profiling evidence.
- Never claim CS:S-level quality, stable 30 FPS, no lag, complete gameplay, or device compatibility without evidence from the corresponding build and test environment.

## 4.1. Failure register — mandatory
- Before diagnosing a repeated CI/UI failure or any `Process completed with exit code 1`, consult `docs/SOLO_ERROR_REGISTER.md`.
- After diagnosing a new failure, append a dated incident card with run/job URL, branch, commit SHA, exact failing step and error, observed circumstances, proven cause versus hypotheses, reusable fix, and rerun/deployment result.
- Never mark an incident resolved until the relevant regression check passes again. Do not disable or weaken the failing test to obtain a green run.

## 4.2. UI Acceptance — обязательный протокол
- Перед запуском сверить selectors/IDs и ожидаемые состояния теста с фактическим DOM и обработчиками на проверяемом commit; не переносить ожидания от старого HUD на новый.
- Проверять интерфейс через реальный Playwright click/tap и наблюдать конечное состояние DOM: видимость панели, классы состояния, ARIA-атрибуты, фактический hit-target и ошибки страницы. Одного наличия элемента или успешного вызова click недостаточно.
- Для переключателей проверять полный цикл: закрыто → открыть → закрыть; отдельно проверить кнопку закрытия. После pointer lock сначала штатно снять блокировку и дождаться её снятия.
- Выполнять desktop, mobile portrait и mobile landscape сценарии, когда интерфейс адаптивный; проверять реальные доступные размеры, отсутствие перекрытия/обрезания, доступность кнопок и ключевые действия.
- Разделять функциональные проверки и скриншоты: таймаут композитора может помешать снимку, но не должен подменять функциональный результат; предупреждение о пропущенном снимке явно отражать в отчёте.
- При падении читать полный лог failed job и report/artifact, фиксировать точный сценарий и контекст. Не делать повторный запуск без изменения кода/условий или документированного transient-обоснования.
- После исправления повторять именно упавший сценарий и затем весь UI Acceptance. Не удалять assertion, не подменять пользовательское действие искусственным изменением DOM и не отключать desktop/mobile контекст ради зелёного CI.
- Итог считать принятым только при зелёном workflow и проверенном отчёте; это не подтверждает физическое устройство, GPU/FPS или опубликованную версию без отдельных проверок.

## 4. GitHub execution protocol
1. Create a focused feature branch from the latest verified `main`.
2. Make the smallest coherent set of changes and add regression tests for each reported defect.
3. Run the repository's relevant tests and inspect the diff for accidental gameplay changes.
4. Open a PR to `main`; report its exact URL and changed files.
5. Do not merge or publish until required CI checks pass. If a check fails, inspect logs, fix the cause, and rerun.
6. After merge, verify the GitHub Pages deployment run and the deployed cache-busting version.
7. Distinguish automated checks from real-device visual/FPS validation. Never claim the user-facing screenshot, mobile GPU performance, or runtime asset download was verified unless it was actually observed.

## 5. GitHub screenshot and binary-image retrieval — mandatory
- The user uploads screenshots and photos directly into this repository, normally under `logs/`. Treat GitHub repository files as the source of truth. Do not ask the user to attach the same image to chat again.
- Do not rely on `fetch_file` or the generic GitHub `fetch` for large binary files. They may return empty content or reject non-UTF-8 bytes even when the GitHub blob exists. A SHA or file listing is metadata, not image access.
- Use the existing `Decode GitHub JPG report images` workflow (`.github/workflows/decode-github-jpg.yml`) and `tools/github-image-decoder.mjs`. The decoder reads the recursive Git tree, requests each Git blob as GitHub JSON/Base64, strips Base64 whitespace, decodes bytes without UTF-8 conversion, validates JPEG SOI/EOI markers, and records SHA-256 hashes in `manifest.json`.
- After a new upload commit, find the matching workflow run by repository, branch, and head SHA. Confirm the decoder job and its `Test decoder`, `Decode GitHub binary JPEG blobs`, and `Verify recovered files and manifest` steps all succeeded. Do not infer success from the presence of the workflow file.
- Fetch the run's artifact list, download the `cssbc-decoded-jpg-<run_number>` ZIP artifact, extract it in the working runtime, and inspect the actual image bytes. The artifact is temporary (30-day retention); download it promptly.
- Inspect the newest requested image first, then every other relevant image in the same upload batch. Preserve source filenames and use `manifest.json` to map each decoded file to its repository path and SHA-256.
- If the automatic run is absent or failed, inspect workflow/job logs and fix or manually rerun the existing workflow. Do not fall back to asking for chat attachments.
- Rotate images for readability when needed, but preserve the original bytes and report any rotation as a viewing transform. OCR/contact sheets are aids only; visually inspect the original image before making acceptance claims.
- Distinguish what the image visibly proves from what requires runtime testing. A still image cannot prove control simultaneity, collision behavior, bot AI state, navigation, or FPS stability.

## 6. User interaction
- Work in the order the user specified. Do not silently expand scope or switch the active project mode.
- Keep status messages short and factual. State what changed, what passed, what remains unverified, and provide the current test/deploy link.
- Never say a build is ready before its Pages deployment succeeds.

## 7. Character, weapon-viewmodel, animation and hit-physics specialist
- For first-person viewmodels, weapon/player models, skeletons, animation, hit reactions or ragdolls, read [docs/CHARACTER_VIEWMODEL_ANIMATION_SPEC.md](docs/CHARACTER_VIEWMODEL_ANIMATION_SPEC.md) before editing.
- Treat it as the engineering playbook: inspect existing assets/code first, preserve source-game identity, build reusable data-driven pipelines, and prove behavior with tests and visual/runtime reports.
- Do not claim a model, animation, hitbox, ragdoll or FPS target is complete based only on file existence, successful conversion or CI. Require in-engine visual and performance acceptance on the target device/resolution.
- Keep first-person viewmodel animation and third-person character animation as separate presentation rigs. Share weapon definitions and event timing, not necessarily skeletons or clips.
- For damage/death, use deterministic damage events and authored hit reactions blended with bounded physical impulses. Never apply an unbounded raw bullet impulse to a whole ragdoll; clamp energy, enforce collision bounds and test edge cases so bodies cannot launch off-map.
- Preserve the active product mode. The active runtime is the playable Babylon.js FPS; map-authoring tools remain separate. This specification does not itself enable or disable bots, rounds or combat, and must not switch the game into editor mode.


## 8. WorldForge mesh quality and blocked Actions — mandatory diagnostic playbook
- Preserve the last accepted weapon silhouette, proportions and details. For the MP5 task, only smooth hard edges and fill the volume between sides; do not redesign the model.
- A closed-shell audit must count undirected edge incidence on the final exported triangle indices: count=1 is boundary, count=2 is manifold candidate, count>2 is non-manifold. Zero boundary edges alone is not sufficient.
- Inspect local face fans at every shared grid corner. Diagonally touching cells can create non-manifold edges even if their silhouettes reconnect elsewhere; split disconnected local fans, not merely global connected components. Test diagonal-only and locally diagonal contacts.
- Enforce `maxCells` before mesh allocation. If the occupied-cell count exceeds the cap, use deterministic adaptive coarsening that preserves silhouette and holes, or fail explicitly. Never report a cap as respected when the measured count exceeds it.
- Rebuild the actual reference image after unit tests. Require: tests pass; 0 boundary edges; 0 non-manifold edges; cell/triangle budgets respected; GLB parses; preview is visually inspected. All evidence must refer to the same head SHA.
- GitHub Actions `action_required` with no jobs is a run gate, not a source-code failure. Inspect run/check-suite metadata and repository approval/protection state first. Do not guess the gate reason, do not debug application code without a running job, and do not loop reruns before the gate is resolved.
- Do not publish a stale generated GLB or claim success based on an old artifact. A failed or gated build leaves the last accepted artifact intact and clearly marked as old.


## 8. WorldForge professional modeling — mandatory
- Before changing the reference modeler, read `engine/v2/worldforge-modeling-standard.md`. It defines method selection, image segmentation, geometry construction, surface smoothing vs bevel vs normals, material preservation, topology/export gates, multi-view reconstruction and performance policy.
- The modeler must select its reconstruction method from the evidence available. One photo means a textured shallow shell/relief unless additional geometric constraints exist; multiple overlapping views can use SfM/MVS. Never describe inferred hidden surfaces as photographically recovered.
- Preserve silhouette, holes, disconnected details, source colours and material regions. A lower mesh count is not an improvement if it loses visible colour/detail or changes the object's recognizable shape.
- Make contour smoothing, vertex smoothing, beveling and normal smoothing separate explicit stages. Never globally smooth hard-surface mechanical objects.
- Final export must pass edge-incidence topology audit (closed shell: every undirected edge occurs exactly twice), index/finite-coordinate/degenerate-face checks, and GLB parse/material/UV checks. Test diagonal-only contacts and disconnected components.
- Required MP5 acceptance: compare against the last accepted silhouette and proportions; preserve the source colour regions and recognizable parts; fill the gap between front/rear surfaces; add controlled bevels only where the reference shows softened edges; inspect the actual exported GLB from front, rear, both sides and oblique angles. Do not redesign it.
- Keep WorldForge authoring separate from the published FPS runtime. Do not merge or publish the authoring branch until tests pass and the exported model is visually accepted.


## 9. MP5 rebuild from scratch — mandatory
- A user request to rebuild MP5 from scratch means a genuinely independent candidate: do not copy, deform, remesh, recolour, or use the accepted MP5 GLB or `createMP5GameProp` geometry as the new model's base. The accepted model is read-only comparison/rollback evidence only.
- Give the rebuild a new candidate ID and keep its source images, source manifest, intermediate reconstruction stages, master mesh, runtime GLB, viewer and QA report separate from every previous MP5 candidate.
- Search for and validate references before geometry work. Keep exact MP5 variants/configurations separate (MP5A3, A4, SD, K, fixed/retractable stock, handguard variants). Do not fuse unrelated examples into a false photogrammetry set.
- Use true SfM/MVS only when the photographs are a coherent overlapping capture of the same physical object. Otherwise use constrained reconstruction from compatible multi-view references, explicitly marking unseen surfaces as inferred. A visual hull, orthographic fit, single-photo relief, or procedural model must never be labelled SfM/MVS.
- Build the receiver, stock, handguard, barrel/front sight, rear sight, grip, trigger guard, magazine and visible openings as independent, proportionally constrained geometry. Preserve negative spaces and component boundaries. Do not replace the object with boxes/cylinders or a generic smooth silhouette.
- Apply contour cleanup, feature-preserving surface smoothing, geometric bevels and normal smoothing as separate stages. Fill the actual volume between sides; do not leave a textured sheet or two disconnected flat skins.
- Produce a rotatable viewer for the actual exported GLB and inspect front, rear, left, right, top, bottom and oblique views. Verify colour/material regions, silhouette, component alignment, holes, topology, UVs and GLB round-trip.
- The new candidate is not accepted merely because CI passes or a GLB exists. Keep the old accepted MP5 active until the user visually accepts the new candidate. Never auto-publish or overwrite the baseline.


## 8. WorldForge cartographer — mandatory world-design knowledge
- Before any substantial map/world-generation task, read `docs/WORLDFORGE_WORLD_DESIGN_KNOWLEDGE_BASE.md` and the map-specific brief.
- The knowledge base is the mandatory design/engineering reference for urbanism, street layout, construction, architecture, interiors, landscape, terrain, planting, water/hydrology, drainage, lighting, public furniture, environmental storytelling, gameplay-space design, asset authoring and Babylon.js optimization.
- Do not treat a generic procedural scatter or primitive blockout as a finished world. Build a coherent site plan and spatial hierarchy first; justify object placement by function, context, scale, circulation, ecology and visual composition.
- For each task, cite the relevant knowledge-base sections in design notes and define measurable acceptance criteria before implementation.
- Research current authoritative references for the specific climate, jurisdiction, material, discipline or Babylon.js API involved. Record source, date/version, applicability and caveats; do not claim the document contains all internet knowledge.
- Capability is demonstrated by a complete authored scene, actual viewport inspection, gameplay/collision/navigation validation, and measured performance—not by reading documentation or green CI alone.


## 9. Reference intelligence and evidence-led asset authoring
- Before authoring any requested place/object, read `docs/WORLDFORGE_REFERENCE_INTELLIGENCE_SYSTEM.md` in addition to the world-design knowledge base.
- Parse natural-language requests into semantic object types, function, context, scale, components, materials, required views and gameplay constraints.
- Retrieve multiple relevant visual and technical references; distinguish inspected evidence from search snippets; record source, author/publisher, URL, retrieval date, license status and confidence.
- For distinctive assets (buildings, bridges, culverts, vehicles, hero props), use reference-led bespoke modelling or a suitable licensed imported model. Do not substitute generic procedural primitives or primitive stacks for finished assets.
- Procedural methods are permitted for controlled parametric assemblies and context-aware distribution only after the typology/design has been selected.
- Every reference-led asset must be checked from multiple angles and compared with references in the actual Babylon.js viewport; GLB export or CI success alone is not acceptance.
- Preserve reusable concepts, reference records, approved assets and design recipes in their respective catalogues. Never claim automatic visual retrieval, image embeddings, reconstruction, or learning exists until implemented and tested.

## 10. WorldForge World Knowledge Law — binding
- Before any substantial WorldForge map, environment, architecture, landscape, infrastructure, interior/exterior, ecology, soundscape or asset-authoring task, read `docs/WORLDFORGE_WORLD_KNOWLEDGE_LAW.md`. This is the binding charter for the cartographer's professional knowledge branches and world-design reasoning.
- Maintain and consult all applicable branches: regional/urban planning; landscape architecture; geomorphology/geology; hydrology/river/coastal engineering; civil infrastructure; architecture and history; structural/construction technology; interior architecture; exterior/facade design; ecology/biodiversity; botany/arboriculture; zoology/ornithology; public furniture; street/traffic design; lighting; soundscape/acoustics; climate/meteorology; materials/weathering; industrial/product design; cultural heritage; environmental psychology/accessibility; environmental storytelling; game-level design; art direction; surveying/GIS; 3D asset production/reconstruction; digital technical art; construction/maintenance; fire/emergency safety; building services; transportation/logistics; agriculture/forestry; marine/coastal; snow/ice; desert and underground environments.
- Build a context profile and keep the possible-world inventory separate from the selected-scene inventory. The cartographer must know what plausibly belongs in a place without automatically spawning every known object, plant, animal or sound.
- Treat environmental audio as a first-class knowledge domain. Store habitat/species/context, season/time, provenance and license metadata; only use recordings whose rights permit the intended use.
- Use evidence-led research for distinctive objects and places. Record inspected sources, provenance, uncertainty and inferred details. Do not claim a source was inspected when only a search snippet was available.
- Every placed element must have a contextual reason: function, ecology, construction, circulation, narrative, composition or gameplay. Avoid arbitrary scatter and obvious repeated grids.
- Placeholder primitives are greybox only, never finished authored assets. Procedural systems may create controlled parametric assemblies and context-aware distribution after the correct typology has been selected.
- This law defines required knowledge and behaviour; it does not magically implement search crawlers, visual embeddings, audio recognition, photogrammetry or autonomous learning. Claim each capability only after it exists and passes representative tests.
- Validate actual scenes in Babylon.js: inspect representative views, check terrain/water/building/path continuity, collision/navigation, gameplay readability, soundscape and measured performance. CI success alone is not visual or gameplay acceptance.
- Preserve the law as a versioned project standard. Project-specific briefs may add constraints but must not silently weaken it.
