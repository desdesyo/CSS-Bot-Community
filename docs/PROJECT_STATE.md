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
