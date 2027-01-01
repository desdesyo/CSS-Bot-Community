## Poison River — authoritative task routing (2026-12-31)
- For any Poison River work, read `docs/POISON_RIVER_CLAUDE_TASK_CURRENT.md` and `docs/POISON_RIVER_MASTER_CURRENT_2026-12-31.md` first. They are the only active task/spec sources.
- All older Poison River guides, master specs, plans, production handoffs and task lists are historical. Do not execute their queues or restore superseded requirements.
- Preserve approved A/B/T/CT, geometry, routes and exactly three crossings: wooden bridge, four central zigzag chemical cubes, dry tunnel beneath the large mountain.
- Current approved direction: blue-green water; large mountain/waterfall/tunnel; mixed autumn forest extending beyond the playable perimeter; twilight after rain; no birdsong; restored T/CT/A/B environmental story and independent exploration goal.
- Do not require a 30-camera audit or exact reproduction of every reference.
- Tactical Sandbox is separate and must not block Poison River/game release. Do not change AgentBrain, sandbox UI/tests, weapons or unrelated systems during map-only work.
- Distinguish implemented in source, verified in game runtime, and published/live-verified. Unverified does not mean absent.
- User permits auto-merging in-scope PRs after checks pass; preserve unrelated work and never force-push.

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


## 4.3. Assistant error-intelligence protocol — mandatory on every repository task
- Before diagnosis, code edits, test reruns or release actions, read docs/AI_OPERATING_BIBLE.md and the relevant task-specific instructions. Consult the matching cards/entries in docs/SOLO_ERROR_REGISTER.md, tools/error-intelligence/known-errors.json and tools/error-intelligence/incidents.jsonl using exact fingerprints, errors, workflow/job/step and affected source/test names. For a narrowly scoped task, retrieve only relevant records/ranges rather than dumping entire large registries into context; no task may skip relevant Error Intelligence.
- For every failed workflow, retrieve the complete failed-job log and artifact first. Identify the earliest actionable failure, not the final exit code. Match it against the register and knowledge base before editing.
- Before the corrective code edit, append the incident to incidents.jsonl, update/create the matching known-errors.json record and append a human-readable card to docs/SOLO_ERROR_REGISTER.md. Record exact run/job URL, commit, step, error, proven cause vs hypotheses, attempted fix and verification state. Reuse existing records for repeats; increment occurrences/attempts and mark regressions rather than duplicating.
- After fixing, rerun the exact failed scenario and relevant regressions. Update the same record with the successful run and test step. Core CI does not verify browser smoke, Pages deployment, visual model audit or live runtime unless that exact gate passed.
- Never mark an incident verified-fixed before the exact regression check passes. Preserve unsuccessful attempts; never weaken/delete assertions to get green CI.

- Every known-errors.json record must include the validator-required sources array, even when empty; run both Error Intelligence validation commands before committing registry changes.

## 4.4. GitHub Actions run orchestration — mandatory
- Batch related source, test, instruction and registry edits into one coherent commit whenever possible. Avoid chains of tiny commits that repeatedly start and supersede expensive workflows.
- cancel-in-progress: false preserves an active run, but GitHub concurrency retains only one pending run per group; a newer pending run can replace an older one. Check active/pending run IDs and SHAs before every push, then confirm the surviving run targets current main.
- WorldForge Direct Control must keep `cancel-in-progress: false`. Submit one task JSON per inbox commit, inspect active/pending run IDs and SHAs, and wait for the exact task run to finish before submitting a dependent task. Each task is limited to 24 commands; split larger work into sequential checkpoints and verify the result JSON plus persisted project GLB/metadata before continuing.
- A workflow commit made with GITHUB_TOKEN does not automatically trigger ordinary push workflows. Generated assets require a trusted workflow_run follow-up (or explicit dispatch) that checks out latest main. Never assume a bot commit triggered downstream QA or publishing.
- A release must carry one exact source SHA through build, artifact, deploy and live verification. Record the actual checked-out SHA as a job output and use it for module versioning and post-deploy checks. A stale queued run is not current publication.
- Required pre-deploy acceptance for the game, WorldForge modeler, map runtime and export pipeline is a blocking release gate. Never use `continue-on-error: true` on a required acceptance step; use `if: always()` only for later independent diagnostics while preserving the failed job, and keep artifact/deploy steps gated on success.
- For an intermittent browser timeout, compare repeat runs on the same source SHA before changing behavior. Keep real user interactions in smoke tests; do not add API shims or synthetic clicks unless the failure is reproducible and the shim is separately validated.
- For a game START action that successfully dispatches input but times out waiting for navigation completion, verify the visible/enabled/topmost hit target with elementFromPoint, send page.mouse.click at its center, then assert gameplay.started separately. Never replace browser input with DOM click() or synthetic events.
- Any shell manifest that enumerates runtime modules must have a regression test that parses the actual manifest, includes the final command line, and verifies every referenced file exists and is non-empty.
- Do not repeatedly rerun unchanged jobs. Resolve the root cause or gate first; replace obsolete pending runs with a run on latest main and verify its exact SHA.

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
- **Provider-independent execution is the default.** Never make Meshy, another paid 3D API, a vendor key, or a hosted inference endpoint a prerequisite for a WorldForge task unless the user explicitly requests that provider. A missing optional provider is not a blocker.
- Before declaring a modeling task blocked, inspect the existing local geometry, reference reconstruction, topology audit, GLB export and modeler↔cartographer bridge modules. Prefer local authored geometry and the allowlisted offline task runner; use external providers only as optional accelerators.
- Local geometry tasks must be reproducible and provider-free: no hidden network calls, API keys, shell execution, eval, or arbitrary code in task payloads. Persist queued/running/completed/failed state locally and recover interrupted work without losing the task.
- If browser-local inference is unavailable, continue deterministic geometry construction, validation, scene placement, export preparation and report generation wherever possible. Clearly separate tasks that genuinely require new semantic reasoning from tasks that deterministic tools can complete.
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


## Authoritative user operating bible (2026-12-03)
- The current user-facing 3D workspace is ONLY the blue universal modeler at `engine/v2/worldforge-reference.html`. Every 3D asset, old or new, must be opened and inspected there. Do not expose per-asset viewers.
- The map cartographer/workbench is an assistant-internal tool ONLY. Never direct the user to it, never present it as a user-facing destination, and never require the user to operate it. The assistant may use it internally for maps, terrain and placement.
- For every task, load and obey `docs/AI_OPERATING_BIBLE.md` first. It indexes authoritative requirements, interaction rules, error register, map rules, modeling standard and release gates. This file supersedes conflicting legacy wording in older docs.
- Before changing code: inspect current main, relevant source, latest reports/uploads and `docs/SOLO_ERROR_REGISTER.md`; diagnose before editing. Do not repeat known failed approaches. Preserve history in the error register.
- Do not claim a visual/model fix based on source code or unit tests alone. Verify the actual rendered asset and its required views. Never call an asset accepted until it passes the user-defined visual criteria.
- Work on `main` only unless the user explicitly authorizes otherwise; preserve working UI and unrelated game controls. No stale links or unverified deployment claims.
- The operating bible is repository-persisted so every available model/intelligence mode can read the same active instructions from GitHub rather than relying on model-local conversational memory.


## 8.1. WorldForge persistent learning and cross-model acceptance — mandatory
- Read `engine/v2/worldforge-learning-system.mjs`, `engine/v2/worldforge-modeling-standard.md`, `docs/WORLDFORGE_KNOWLEDGE_BASE.md` and `docs/WORLDFORGE_MODEL_REWORK_TRACKER.md` before modeler changes.
- The eight user-reviewed cases are protected training references: key, stump, handle (positive), SOLO sign, monitor, wheel, bottle and cat. Do not overwrite these source assets when applying training-only feedback.
- Apply all relevant cross-object rules to every new candidate; repeating a known defect is a pipeline regression, not an isolated cosmetic miss.
- Run learning acceptance together with geometry/material/14-view QA. Include the learning report in batch evidence and export metadata.
- Preserve accepted colours/materials/shape traits while fixing defects. Keep scale contracts explicit; do not infer target dimensions where none are specified.
- Record feedback in IndexedDB for the active browser and promote durable lessons to the versioned GitHub knowledge base. Do not claim neural weight training; this is a persistent rule/evidence layer.
- Poison River visual acceptance follows only the current master and active task: blue-green water, large mountain/waterfall/dry tunnel, mixed autumn forest, twilight after rain, and approved geometry/routes. Do not apply superseded toxic-yellow-water or grey-overcast-sky requirements. Inspect the actual playable game runtime; preview/metadata alone are not acceptance.


## 9. Persistent assistant execution protocol — mandatory for every task
- Treat this repository's existing automation, modeler, viewer, test, export and deployment mechanisms as reusable infrastructure. Never redesign or recreate a mechanism before inspecting the current implementation and its latest execution evidence.
- At the start of every task, read this file and `docs/AI_OPERATING_BIBLE.md`, then inspect the relevant existing workflow, scripts, control inbox/outbox, artifacts, recent runs and exact source SHA. Search for prior implementation before proposing new code.
- The user gives the goal once. The assistant owns the full feasible workflow: plan, issue commands through the existing control API, wait/check execution, inspect returned evidence, correct failures, export, publish/update the existing viewer and provide the final working link. Do not turn internal steps into a sequence of questions or manual instructions for the user.
- Reuse the existing WorldForge Direct Control Bridge and the single blue universal modeler at `engine/v2/worldforge-reference.html`. Do not create per-asset viewers, parallel modelers, duplicate command formats or competing pipelines when the existing interface can be extended.
- For model work, preserve the prior accepted/source version immutably. A new version (for example TEC-9 R4) must be a genuinely separate candidate with a distinct project ID and output; never overwrite or relabel R3. Keep the candidate's control request, execution result, exported GLB, audit evidence and viewer selection linked by the same candidate ID and source SHA.
- Do not treat a committed JSON command, queued workflow, successful preflight, or workflow start as proof that the modeler executed. Confirm the command acknowledgement, successful geometry operations, export artifact, GLB re-import/round-trip and viewer loading before calling the result ready.
- If an execution is asynchronous, inspect and resume/poll the existing run rather than asking the user to send “continue”. If the platform cannot keep a run alive or resume it, report the exact blocker honestly and leave a durable checkpoint so the next turn resumes from that point without repeating completed work.
- Maintain one concise status record: completed stages, current running/blocked stage, run URL and SHA, last verified artifact, and next automatic action. Update the record instead of generating parallel status files.
- User-facing response should contain the result or one concrete blocker, not a narrated internal checklist. Never claim completion or provide a stale/unverified viewer link.
- Before any new implementation, explicitly check whether an existing workflow/script/tool already performs the required step. Extend the existing mechanism when possible; create a new one only when a documented capability gap proves it necessary.


## 10. Existing mechanism inventory — reuse before rebuilding
For every task, identify and reuse the relevant existing system rather than inventing a parallel one:
- **GitHub source of truth:** latest MAIN, commit history, current files, uploaded reports under `logs/`, workflow runs, artifacts and Pages deployment. MAIN is the canonical game branch; do not silently split the working product across branches.
- **Evidence intake:** inspect newest report files and their comments; decode image/JPG reports and compare all supplied views. Report categories are `Логи`, `Баг` and `30`. A `30` camera report is a required source when the user invokes “30”; use the user-set camera positions, not invented fixed zones. Never substitute CI output for user visual evidence.
- **Error Intelligence:** consult and update `docs/SOLO_ERROR_REGISTER.md`, `tools/error-intelligence/known-errors.json` and `tools/error-intelligence/incidents.jsonl`; validate registry schema and preserve unsuccessful attempts.
- **CI orchestration:** inspect active and pending runs, concurrency group, triggering SHA, complete job logs and artifacts; batch related commits; do not assume a GITHUB_TOKEN-generated commit triggers downstream workflows. Follow the exact SHA through QA, artifact, Pages deployment and live verification.
- **WorldForge modeler:** use the Direct Control Bridge, control inbox/outbox, real modeler execution, persistent task state, geometry audit, export and GLB round-trip. Keep the universal blue modeler as the only user-facing 3D workspace; cartographer/workbench remains assistant-internal.
- **Model production:** apply reference intake, authored geometry, topology, materials, UV, MFG high/low-poly, bake, PBR and final export gates where applicable. Keep each new candidate isolated; preserve accepted sources (including TEC-9 R3 when producing R4). Use the learning system, protected reference cases, knowledge base and rework tracker.
- **Maps and game runtime:** keep map authoring separate from the playable Babylon.js FPS. For Poison River, only `docs/POISON_RIVER_CLAUDE_TASK_CURRENT.md` and `docs/POISON_RIVER_MASTER_CURRENT_2026-12-31.md` define current task and visual acceptance. WG2 baseline/development standards may be consulted only for non-conflicting technical implementation guidance; they cannot override the current map master. Current direction: blue-green water, large mountain/waterfall/dry tunnel, mixed autumn forest, twilight after rain. Superseded yellow-water/overcast requirements must not be applied. Verify the actual playable runtime; metadata/counts alone are not visual proof. Do not treat bots being intentionally disabled during map work as a regression.
- **Character/gameplay systems:** use the character/viewmodel/animation/hit-physics spec for weapon viewmodels, rigs, animation and ragdolls. Preserve gameplay/HUD and bot-mode requirements; do not replace the game with an editor or preview.
- **Release and handoff:** publish only after required gates; verify the live Pages build and provide its actual playable URL. For 3D assets, provide the existing universal modeler/viewer entry point with the correct selected candidate, not an invented per-asset viewer. State separately what was automated and what still requires physical-device or user visual acceptance.


## 11. Meshy browser-game and asset optimization gate — MANDATORY / NO TASK EXEMPTIONS
- Before **every** task, every AI agent must read `docs/MESHY_BROWSER_GAME_AND_ASSET_OPTIMIZATION_STANDARD.md` and open/read both canonical Meshy manuals linked there. This includes bug fixes, small changes, handoffs and documentation tasks. For unrelated tasks, record "reviewed; not applicable" rather than skipping the gate.
- The two manuals are mandatory reference material; their portable engineering principles must be translated to this repository's Babylon.js runtime. Never paste Three.js APIs or migrate the engine merely because the tutorials use Three.js.
- Before changing scene/assets/rendering/performance, record applicable budgets and measured baseline: geometry, materials/submeshes, textures/GPU memory, draw calls, triangles, frame-time percentiles and GPU timing when supported. Distinguish CPU render-submit from GPU time.
- Prefer shared geometry/materials, thin instances/instances, spatially partitioned batches, correct local bounds, reuse/caching, compression with verified Babylon loader support, and avoiding hot-loop allocations. Measure tradeoffs; spatial chunking can reduce visible work but can also add draw calls/CPU culling.
- Preserve accepted Poison River Stage 1 visuals and all approved map/gameplay geometry. No silent reduction of geometry, textures, render distance/DPR, shadows, water, reflections, foliage, lighting or object counts. Any such tradeoff requires before/after visual evidence and explicit user approval.
- Every PR must include `[x] Meshy manuals reviewed` plus a short gate note. The `Meshy Manual Gate` Actions check enforces this attestation and checks the canonical files are present. Do not remove, weaken or bypass the gate to obtain green CI.
- This is additive to, not a replacement for, all existing task-specific, error-intelligence, test, merge, publish and live-verification rules.
