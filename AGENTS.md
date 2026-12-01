# Repository working instructions

These rules govern every automated or assistant-driven change in this repository.

## 1. Start from verified repository state
- Before editing, inspect the current `main` head, relevant branches, open and recently merged PRs, review comments, CI results, issue reports, and uploaded screenshots.
- Search the whole repository for existing implementations and assets before creating replacements. Do not ask the user to repeat paths, branches, or project decisions already present in GitHub.
- Treat user screenshots and bug reports as primary acceptance evidence. Do not claim a visual issue is fixed merely because code compiles.

## 2. Map-authoring mode is the active project mode
- The published SOLO Engine V2 build is currently a map-authoring preview, not a playable bot match.
- Keep `MAP_EDIT_MODE=true` in `engine/v2/engine.js` until the user explicitly asks to return to gameplay.
- In map-authoring mode, bots must not be downloaded, instantiated, rendered, simulated, or ticked by AI. Do not use hidden/invisible bots as a substitute for disabling them.
- Do not turn bot spawning or bot AI back on to test map rendering, FPS, camera, or weapons.
- Keep the existing bot systems and assets in the repository; disabling them for map work must not delete or rewrite gameplay implementation.
- Do not add gameplay rounds, combat logic, bot behavior, or spectator automation while the active task is map quality unless the user explicitly requests it.

## 3. Visual acceptance priorities
- Fix the visible defect the user reported, not a nearby cosmetic detail. For the sunset: the solar disc must be modest, centered in the playable street-facing view, and must not create a giant rainbow/ring/arc at the edge of the map.
- Prioritize coherent street geometry, believable road/sidewalk junctions, curb height, building silhouettes, facade depth, props, lighting, reflections, and readable scale. A texture-only pass is not a geometry/detail rebuild.
- First-person weapons must use a real detailed model asset where available, with PBR materials and correct first-person scale/orientation. Keep a local/procedural fallback so model hosting failure does not prevent the scene from loading.
- Record third-party asset source and license in `engine/v2/ASSET_CREDITS.md`.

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
