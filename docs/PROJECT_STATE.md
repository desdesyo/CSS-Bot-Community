# Текущее состояние проекта

Обновлено: 2026-12-07. Сведения о Production Agent сверены на code HEAD `7e448456`.

## Источник истины и релиз

- Основная ветка: `main`.
- Игровой проект SOLO: WG 2.0: `engine/v2/`.
- Релизная публикация: только `main`, правила — `docs/RELEASE_CHANNELS.md`.
- Синий модельер: `engine/v2/worldforge-reference.html`.
- WorldForge редакторы и контрольные страницы — отдельные инструменты, не игровое меню.
- Не смешивать статус WorldForge, SOLO Engine и CSSBC C++ core.

## WorldForge — текущий аудит качества

- Полный аудит сравнения с профессиональными инструментами: `docs/WORLDFORGE_GTA6_QUALITY_AUDIT.md`.
- WorldForge остаётся браузерным Babylon.js набором авторов/редакторов, не универсальным AI 3D generator и не эквивалентом Blender/Houdini/Substance.
- Learning system — детерминированные правила и сохранённая обратная связь, не обучение весов нейросети.
- Структурный QA больше не должен трактоваться как художественный score.
- Подключён Reference Critic для сравнения фронтального силуэта с изолированным исходником. Это одноракурсный silhouette check, не экспертная художественная приёмка.
- В синем модельере добавлен обратимый UV atlas bake Base Color + ORM для совместимых статичных мешей. Браузерный bake/restore/GLB smoke добавлен, Offline Assets Smoke #653 ожидает результата.
- QA и экспорт фильтруют неактивные/скрытые меши, чтобы не дублировать источники после bake.
- Multi-view visual hull получил передачу GLB через общий bridge с provenance; отдельная страница приведена к синей схеме. Следующий шаг — встроить multi-view reconstruction в универсальный маршрут синего модельера, а не оставлять только отдельным экраном.
- Production Agent встроен в синий модельер (`worldforge-production-agent.mjs`): выбирает allowlisted authored specialist, выполняет structural/14-view material QA, GLB round-trip и shared bridge handoff.
- Поддерживаются P90 (MFG candidate), TEC-9, АК-74, MP5A3, cat figurine, cottage, Tarrhun bottle, monitor, wheel, diamond fork и ballpoint pen.
- Маршруты по референсам: 2+ фото — Multi-view visual hull; одно фото — reference workbench; неизвестные/неоднозначные запросы блокируются без примитивной заглушки.
- Подробности и ограничения: `docs/WORLDFORGE_PRODUCTION_AGENT.md`.
- UV bake исправлен: источник DynamicTexture теперь берётся из настоящего canvas, добавлен cache-bust и тест контракта.
- WorldForge Pipeline #1843, #1844, #1845 и Native Modeler tests #60: success.
- Offline Assets Smoke #659 выявил DynamicTexture source-wrapper bug; исправлен в #1843. Smoke #660/#661 ожидают повторного runtime результата.
- Browser runtime acceptance Production Agent ещё ожидается; не объявлять end-to-end успех до Offline Assets Smoke.

## Проверки и ограничения

- Offline Assets Smoke #642: failure на natural GLB handoff; Blue Modeler smoke прошёл, но передача в картограф не подтверждена.
- WorldForge Pipeline #1830: success.
- WorldForge Pipeline #1834 и #1835: success.
- Native Modeler tests #55 и #56: success.
- Offline Assets Smoke #653: pending.
- Native Modeler tests #55 и WorldForge Pipeline #1832 на коммите `d6f702a7`: success. Последующие изменения на HEAD — только документационные.
- Offline Assets Smoke #651: ожидает результата на предыдущем HEAD `b4e5479c`.
- TEC-9 telemetry mismatch остаётся: UI 2,076 tris, direct rendered-index audit 1,740 tris.
- Этап 2 WorldForge Remaster остаётся открытым. GLB round-trip должен сохранять category, geometry и provenance.
- Физический FPS на Redmi 12 не подтверждён headless Chromium.

## SOLO:WG 2.0

- Карта по умолчанию и релиз определяются `docs/RELEASE_CHANNELS.md` и `engine/v2/release-manifest.json`.
- Не объявлять ботов/раунды работающими без отдельной реализации и тестирования.
- Не считать визуальный редактор частью игрового runtime.
- Не публиковать из feature/fix/backup веток.

## Последние изменения

- `2f7e7e6d` — аудит WorldForge против AAA production pipeline.
- `f2ceb938` — разделение structural QA и художественного качества.
- `d7007d08` / `3989440c` — подключение reference critic и привязка референса к создаваемой модели.
- `ab0e2fbd` / `bfa79c0d` / `01afbc3c` — threshold-aware silhouette comparison и dark silhouette test.
- `2f0a14f2` — обратимый UV atlas bake UI.
- `b4e5479c` — экспорт и QA только активных видимых мешей.
- `d6f702a7` — исправление acceptance assertion для threshold-aware critic; проверки ожидают завершения.

## Правило актуализации

Перед каждой следующей задачей проверять актуальный HEAD и runs. Не переносить незавершённые статусы как успех. Не объявлять художественную или runtime-приёмку по unit tests.

## WorldForge MFG / P90 update — 2026-12-07

- The MFG hard-surface game-asset pipeline in engine/v2/worldforge-modeling-standard.md section 17 is now the controlling rule and is indexed in docs/AI_OPERATING_BIBLE.md.
- Added an authored, non-functional P90 exterior game-prop specialist: engine/v2/worldforge-p90.mjs; added it to the sole blue modeler engine/v2/worldforge-reference.html.
- Production Agent routes P90 creation to the new specialist and runs an MFG evidence gate before final publication. The legacy blanket creation block was removed for supported authored specialists; unsupported objects remain explicitly blocked.
- MFG gate now applies to P90, TEC-9, AK-74 and MP5A3. It blocks final publication until reference intake, approved/preserved blockout, final high-poly, low-poly, validated UVs, baking, final PBR and export round-trip have concrete evidence.
- P90 is IN_PROGRESS, not accepted: only an initial authored exterior geometry candidate and UV0 generation exist. The reference is logged as URL-only; reference set and blockout are not approved/preserved; low-poly, UV validation, bake, final PBR and export acceptance remain open.
- Automated syntax/unit tests and live browser/Page deployment are not yet verified for the latest main SHA.


## 2026-12-07 — Executable MFG workbench

- Added `engine/v2/worldforge-mfg-workflow.mjs`: hard-surface/organic/reference-driven method routing; actual mesh-buffer UV0 inspection; PBR instance inspection; separate Low Poly generation via Babylon Quadratic simplification; geometry snapshots with recoverable IndexedDB persistence and geometry fingerprints.
- Added a visible MFG Workbench to the blue modeler: confirm 2+ stored references, save approved Blockout, save a distinct High Poly Master, generate/toggle Low Poly, validate UV0, bake Base Color+ORM, inspect PBR.
- Replaced metadata-string MFG acceptance with stage-specific evidence from the workbench. A separate post-export gate requires successful GLB round-trip.
- Current limitations are explicit: UV island overlap/seams/padding/texel density are not yet checked; the current baker does not produce true Normal/AO maps; full Subdivision/Boolean operations are not claimed. The gate stays closed while these are missing.
- CI for the new MFG module and blue-modeler integration is pending; no browser visual QA or Pages deployment has been confirmed yet.

## 2026-12-07 — Persistent WorldForge shared-project workflow

- Stable blue-modeler entry point remains `engine/v2/worldforge-reference.html`; model tasks do not rebuild or replace the modeler page.
- Shared projects are stored separately under `engine/v2/generated/worldforge-projects/` with a catalog and versioned project assets. Current smoke fixture: `wf-smoke-project`, display name `TEC-9 — тестовая сессия`, catalog version 4. This is a technical fixture, not a finished or approved TEC-9 asset.
- Read-only project viewer supports opening a chosen saved version via project/version selection or URL parameters. It hides editing controls; camera orbit/zoom is for inspection only.
- The control bridge exposes explicit semantic operations: component tagging/resolution, model coordinate frame, dimension edits, geometry-grounded surface labels, project open/inspect and persistence. Semantic aliases allow a user to refer to the same part by names such as «магазин» and «обойма».
- Surface-label placement uses the declared model coordinate frame and actual triangle geometry. It does not infer left/right from the current camera view.
- Shared-project policy blocks autonomous production-agent runs and placeholder primitives by default. Existing built-in library assets are not overwritten by shared-project edits.
- Browser smoke evidence: Direct Control Bridge run [47847663976](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47847663976) completed successfully; object-relative frame/label smoke report recorded no browser errors. Viewer smoke [47845869908](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47845869908) completed successfully with read-only open and semantic alias resolution. Latest semantic frame smoke [47846708526](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47846708526) completed successfully.
- The newest Direct Control Bridge run [47848091552](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47848091552) was still in progress at the last status check; do not treat it as passed until its conclusion is available.
- This confirms the persistent workspace and semantic edit/viewer plumbing only. It does not establish a finished production TEC-9, complete engineering validation, live Pages deployment, or artistic acceptance.

## 2026-12-07 — New TEC-9 authored project (separate from the preset)

- Created a genuinely separate WorldForge project: `tec9-new-master`. Creation used a blank workspace (`resetState: true`) and direct `create_mesh_geometry` commands; it did not call `open_model`, import the old smoke project, clone the built-in TEC-9, or use placeholder primitives.
- Current saved project version: **3**. It contains **16 authored meshes**, **3,136 triangles**, and **15 semantic mesh records**. The project GLB and metadata are stored under `engine/v2/generated/worldforge-projects/tec9-new-master/`; the catalog points to this project separately from `wf-smoke-project`.
- Authored components include a new rounded receiver shell, front shroud, rail and ribs, front/rear sights, curved polymer grip and panels, curved magazine and floorplate, trigger guard, side controls/fasteners, magazine/grip junction collars, and a solid exterior muzzle rim.
- Authored PBR materials are assigned per mesh through the direct-control geometry operation. The built-in object library and old `wf-smoke-project` remain separate and unchanged by this model task.
- Direct browser-control runs: R1 [47850544654](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47850544654), viewport/clipping fix [47852377324](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47852377324), R2 [47852608382](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47852608382), R3 [47852918527](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47852918527). R3 completed with no browser errors; 17 active meshes were rendered in the browser preview.
- A camera near-plane defect initially hid the model in screenshots (camera `minZ=1m` while the asset is sub-metre). This was corrected in the blue modeler; fit-to-bounds now lowers the near clip plane for small assets.
- Status: **authored prototype R3 saved; not final user-approved asset**. The browser render confirms the mesh set is visible, but does not establish artistic acceptance, full MFG acceptance, or physical-device performance. The Pages build and deploy succeeded in run [47853469139](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47853469139); the live shared-project verification job was still running at the last check. User review remains the acceptance authority.
