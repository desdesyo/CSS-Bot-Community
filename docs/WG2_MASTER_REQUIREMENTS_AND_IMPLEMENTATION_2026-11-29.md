# WG 2.0 — consolidated master requirements and implementation record

Date: 2026-11-29  
Project: SOLO: Wet Ground / WG 2.0  
Repository: `desdesyo/CSS-Bot-Community`

This document consolidates the user's recurring corrections and acceptance requirements. It replaces treating each repeated correction as an isolated task.

## Non-negotiable visual target

WG 2.0 must read as a playable fragment of a much larger, believable city — not a floating arena, a decorative diorama, or a street that visibly ends at the map boundary.

The target is Detroit, Michigan — specifically a believable West Village / east-side neighborhood fragment opening toward the Detroit riverfront skyline. The background must read as Detroit, never Krasnoyarsk or a generic anonymous city. Use Detroit's recognizable urban vocabulary: early-20th-century brick duplexes and apartment blocks, clapboard porches, flat-roofed industrial/commercial buildings, detached garages, service alleys, utility poles and overhead wires, with a distant riverfront skyline referencing the Renaissance Center, Penobscot Building and Guardian Building. Preserve the quiet blue-hour mood immediately after rain: deep blue/grey architecture, wet stone and asphalt, restrained warm street lamps, a clearly visible orange/copper sunset at the horizon, and atmospheric depth. Keep the orange sunset; do not flatten it into a generic night sky. Do not use Viking/Norse-style houses or unrelated decorative filler.

## Consolidated requirements

1. **Continuous city context**
   - A layered Detroit skyline beyond the playable block, including riverfront high-rise silhouettes and a distinct mix of industrial, commercial and residential rooflines.
   - The city must continue behind and beyond the local street façades; no obvious empty edge or sky-only horizon.
   - Distant buildings should have real 3D depth and subtle occupied windows, with atmospheric separation.
2. **Street and architecture**
   - A readable network of intersecting streets, sidewalks, kerbs, drains, alleys and connected routes.
   - Buildings need believable depth: recessed entrances, dimensional doors, glazing, window reveals, sills, cornices, rooflines, pipes, cables and lived-in details.
   - The street-level area around player deployment should feel like a coherent 20–30 m photographed street fragment.
   - Bridges, arches and tunnels must have clear, passable approaches and exits; no black wall/dead-end presentation.
3. **Rain and lighting**
   - Wet road, visibly distinct standing-water puddles and reflections.
   - Puddle highlights/reflections must read more clearly than broad asphalt glare.
   - Keep the orange atmospheric sun/horizon, cloud haze, cool shadows and warm practical lamps.
4. **Street props**
   - Parked cars should have coherent proportions, integrated wheels, glass, lamps, grille and surface detail.
   - Benches should have convincing rounded timber/metal construction, not primitive flat slabs.
   - Lamps, signs, drainage, vegetation and street furniture should support the lived-in city impression.
5. **First-person weapon**
   - A convincing weapon/viewmodel with visible hands/arms and separate moving parts.
   - Recoil, firing, switching, reload and magazine/arm movement must be checked as animations, not inferred from a still screenshot.
6. **Bots**
   - Bots remain fully disabled for this current map-preview/editor acceptance pass.
   - No bot models, entities, AI, hidden roster, background 6v6 simulation or spectator takeover.
7. **Map editor**
   - Separate editor entry, clearly labelled as bot-free.
   - Place walls, doors, lamps, benches and puddles on visible ground; prevent placement through buildings.
   - Undo, local save and JSON export must work; editor mode must freeze combat/round controls.
8. **Verification and reporting**
   - Keep the binary JPG recovery/decoder workflow stable and inspect the newest upload only when the user supplies a new report.
   - Capture a city-facing panorama, wet-road/puddle close-up, car, door/window, bench, editor state, and a same-road CT/T comparison.
   - Include runtime diagnostics for `activeBotCount: 0`, `botModelsLoaded: false`, `botAIEnabled: false`, FPS and p95 frame time.
   - Never call a source change visually verified until a fresh browser capture from the deployed build confirms it.

## Implemented in source as of this record

- Existing WG2 map source already contains a connected multi-street quarter, detailed façades/openings, wet road/cobblestone materials, puddle meshes and water normal texture, rain impacts, orange sunset panorama, street trees, parked vehicles and refined bench geometry.
- Existing engine source hard-disables the bot system and provides a dedicated map-editor mode with placement, collision checks, undo, local persistence and JSON export.
- Existing weapon-viewmodel module provides a first-person weapon/arms rig and firing/reload/switch animation paths; those still require a live animation capture to accept.
- **New in this update:** added a Detroit riverfront identity layer: Renaissance Center-inspired cylindrical towers, Penobscot-inspired Art Deco setbacks and a Guardian-inspired copper crown, repeated on both opposing sightlines as non-colliding 3D background geometry. The panorama carries the same landmark silhouettes.
- **New in this update:** exposed `cityBackdrop3D` and `cityBackdropBuildingCount` in the WG2 runtime audit metadata.
- **New in this update:** added a regression test that checks the 3D residential/industrial backdrop geometry and runtime audit fields.
- **New in this update:** enlarged the sky panorama dome to keep the new distant geometry correctly layered in front of the sky.
- **New in this update:** refreshed both the HTML bootstrap and engine module cache keys so clients request the new map module instead of a stale cached copy.

## Current verification state

- Source writes to `main`: **committed**.
- WG2 map validation: **passed** (run 46215856607).
- SOLO Engine V2 source checks: **passed** (run 46215856655).
- Pages build, engine unit tests, map-report pipeline tests and deployment: **passed** (run 46215856606).
- Detroit riverfront backdrop and landmark geometry: **implemented in source; CI and fresh visual acceptance are pending**.
- Existing bot-off and editor systems: **present in source; fresh runtime diagnostic still required**.
- Puddle/road balance, props, doors, car, bench: **source refinements present; fresh screenshots still required**.
- Weapon animations: **source paths present; video/gameplay log required**.
- Redmi/mobile FPS and controls: **not accepted until measured on-device**.
- No claim is made here that the new appearance has already been visually verified on the user's device.

## Acceptance capture order

1. Launch the new Pages build with a hard refresh.
2. Capture a panorama from street level showing nearby façades, the 3D distant city and orange sunset together.
3. Capture road close-up proving puddles are readable and brighter/more reflective than asphalt glare.
4. Capture car, dimensional doorway/window and bench close-ups.
5. Open editor mode and capture the editor controls plus zero-bot runtime audit.
6. Record firing and full reload animation.
7. Capture CT and T comparison on the same road segment.
8. Attach FPS/p95 frame-time and collision/route diagnostics; repeat on Redmi 12.

A source commit or green CI run is not a substitute for these visual and on-device acceptance checks.


## 2026-11-29 Detroit / spawn correction

- The active setting is Detroit, Michigan. Remove accidental Krasnoyarsk references and local-city substitutions from the WG2 concept and visual source.
- The four unexplained half-circle artifacts were traced to the free-standing rain-impact torus meshes on the asphalt/puddle line. Those meshes are removed; water movement is now carried by the puddle normal map.
- Both six-slot team formations have moved off the carriageway onto covered sidewalk forecourts: CT around (-10.3, 37), T around (10.3, -37).
- Each forecourt has raised wet-stone paving, a canopy, posts, brick planter screens, an entrance sign and warm practical lighting.
- Runtime audit exposes `detroitSkyline`, `cityBackdropStyle`, `spawnCompounds`, `spawnSurface`, `roadArcArtifacts` and `puddleRippleMode`.
- Do not mark the correction visually accepted until a fresh deployed capture confirms the skyline, forecourts and road surface.


## 2026-11-29 — основной roadmap WG 2.1

Единый источник задач, статусов и порядка продолжения работ по отчёту WG 2.0 от 15:33:53:
[WG 2.1 — City, Camera & Performance Roadmap](WG2_1_CITY_CAMERA_PERFORMANCE_ROADMAP_2026-11-29.md).

При продолжении работы в новом чате сначала прочитать roadmap и сверить фактический main/deployment. Выполненные пункты пропускать только при наличии актуальных доказательств. Не считать source changes или CI достаточной визуальной/мобильной приёмкой.


## 2026-11-29 — обязательное дополнение по резкости изображения и реальной производительности

Пользователь отклонил последнюю мобильную оптимизацию: изображение стало заметно размытым, как при низкокачественном видеозвонке, а общий FPS существенно не вырос. Это провал итерации, не компромисс, который можно оставить.

Свежий лог `logs/logs/2026-11-29T14-29-34-489Z-v2-mx1xqvfd-game-diagnostics.json` (build r9) зафиксировал масштаб 0.48 и canvas 429×188 при viewport 895×393. P95 кадра 133.6 мс, P95 рендера 123 мс; в тяжёлых ракурсах 380–626 активных мешей и 7–8 FPS. В более лёгких ракурсах при 134–224 мешах наблюдалось 31–43 FPS.

Обязательное решение: прекратить скрытое снижение render scale как главный способ оптимизации; сохранить минимум 1.0 от CSS viewport для обычной игры и устранять стоимость тяжёлых ракурсов геометрией, spatial batching, LOD, draw calls, материалами, текстурами и overdraw. Проверять одинаковый маршрут и 30 ракурсов при одинаковом разрешении. Резкость и производительность — равноправные критерии приёмки; размытая сборка не принимается даже при росте пикового FPS. Подробная диагностика и порядок работ внесены в основной roadmap и обязательные правила.


## 2026-11-29 — обязательный стандарт разработки на основе исследования Babylon.js / WebGL

Все последующие изменения карты, графики и механик обязаны проектироваться с учётом производительности Redmi 12 с самого начала, а не оптимизироваться постфактум.

- Технологический стандарт: закреплённая версия Babylon.js; инструментирование CPU/GPU/сцены; повторяемые route benchmarks; профилирование 30 ракурсов.
- Повторяющиеся статические объекты — Instances/Thin Instances; совместимая геометрия — пространственно ограниченные batches; octree — только после замеров; дальние здания и пропсы — настоящие LOD/impostor уровни.
- Материалы и текстуры — совместное использование, атласы, mipmaps по назначению, KTX2/Basis при проверенной поддержке; контроль дублирования и GPU-памяти.
- Эффекты дождя, стекла, листвы, луж и прозрачности — отдельный бюджет overdraw и ограничение мобильных render passes.
- Механики — spatial queries, pooling, ограничение частоты второстепенных обновлений, fixed-step для игровой симуляции, предсказуемая очистка ресурсов.
- Никаких универсальных магических значений для размера ячейки, LOD-дистанций, количества полигонов или FPS: все параметры подбираются по измерениям на одинаковом маршруте.
- Запрещено принимать размытую картинку ради неподтверждённого прироста FPS. Нативная чёткость и целевые 40 FPS — совместные критерии приёмки.
- Полная методика, текущий аудит исходников и порядок экспериментов находятся в `docs/WG2_BASELINE_AND_AGENT_RULES.md` §15 и в основном roadmap.


### Реализация кода — контрольная точка 2026-11-29

В `main` внесён первый кодовый проход: мобильный render scale зафиксирован на 1.0 (без падения до 0.48 и размытия), Babylon.js и glTF loader закреплены на 7.54.3, в отчёты добавлены раздельные Scene/CPU/GPU counters (GPU — только при поддержке таймера), добавлен A/B-переключатель static selection octree через `?sceneIndex=octree`. Режим по умолчанию остаётся `baseline`, пока одинаковый маршрут на Redmi 12 не покажет реальную пользу octree. Это не объявляется достижением 40 FPS: приёмка требует свежего одинакового прогона baseline и octree плюс визуальной проверки всех 30 ракурсов.


## 2026-11-29 — обязательная единая сессия 30 камер + gameplay/performance log

- Кнопка отчёта 30 камер теперь связывает визуальный аудит и журнал прохождения одной сессии: если запись уже идёт, она продолжается во время съёмки; после 30 кадров запись закрывается и включается в тот же атомарный Git commit.
- В пакет входят отдельный JSON gameplay diagnostics, 30 JPEG (либо явно отмеченные пропуски), контактный лист и JSON-манифест. Манифест содержит путь и session ID связанного журнала, длительность, число событий/срезов, performance frame counts и режим scene index.
- Журнал дополнен последними 90 секундными CPU/GPU/scene samples и итоговым performance audit. GPU time остаётся null, если таймер GPU недоступен; CPU wall time не подменяет GPU.
- Порядок пользовательского теста: начать запись логов → пройти одинаковый маршрут и проблемные места → нажать отчёт 30 камер. Отдельно отправлять gameplay log после этого не нужно: успешная отправка общего отчёта публикует всё одним commit.
- При ошибке съёмки/загрузки локальная запись не очищается; неуспешный пакет не должен считаться принятым. Новая сборка: 2026-11-29-wg2-unified-30-log-r10.
- Изменения исходников сами по себе не подтверждают runtime: перед тестом требуется дождаться публикации Pages и проверить фактическую сборку на устройстве.


## 2026-11-29 — автоматический старт и стоп логов вместе с 30 камерами

- Отчёт 30 камер сначала выполняет GitHub preflight и проверяет все 30 пользовательских слотов; до начала реальной съёмки запись не идёт.
- Непосредственно перед первым кадром автоматически создаётся чистая gameplay/performance-сессия. Пользователю не нужно нажимать отдельную кнопку логов.
- Логи записываются на протяжении всей съёмки 30 камер. Сразу после получения и проверки 30 слотов запись останавливается, затем снимки, контактный лист, журнал этой сессии и JSON-манифест уходят одним атомарным Git-коммитом.
- Если съёмка завершается ошибкой, запись автоматически останавливается и остаётся локально; она не очищается и не считается отправленной.
- Если уже запущена отдельная запись или остались неотправленные данные кнопки «Логи», запуск 30-камерного отчёта блокируется с понятным сообщением, чтобы не смешивать две сессии.
- Отдельная кнопка «Логи» сохраняет самостоятельный режим записи/отправки. Текущая версия кода: 2026-11-29-wg2-auto-30-log-r11.
- Отдельная пользовательская сессия «Логи» пока остаётся журналом игрового маршрута/событий; фото 30 камер входят в автоматический 30-камерный отчёт. Не заявлять, что отдельная кнопка «Логи» сама снимает 30 фото.


## 2026-11-29 — одна кнопка «Логи + 30 камер» (r12)

- Основная HUD-кнопка «Логи» запускает полный компактный пакет одним нажатием: GitHub preflight → проверка 30 сохранённых камер → одновременная запись gameplay/performance → 30 кадров → аудит сцены → один атомарный Git-коммит.
- В пакет входят 30 индивидуальных JPEG, контактный лист, JSON-манифест и связанный игровой журнал с FPS/frame time, CPU/GPU/scene counters (GPU только при поддержке таймера), координатами/маршрутом и событиями ввода/ошибок.
- Запись начинается непосредственно перед первым кадром и останавливается после проверки 30 слотов. Ручной запуск записи и обход карты не нужны.
- Кнопка «▦ ОТПРАВИТЬ 30 СНИМКОВ» остаётся как отдельный эквивалентный вход в тот же pipeline. Кнопки в меню «Логи» сохраняют ручной режим для отдельной записи/экспорта.
- Защита от потери данных: если отдельная ручная запись ещё активна или содержит неотправленные данные, единый отчёт не перезаписывает её — он останавливается с явным сообщением. Сначала требуется отправить/очистить старую сессию.
- Сборка: 2026-11-29-wg2-one-tap-logs30-r12; runtime на Redmi 12 требует отдельного подтверждения после публикации.


## 2026-11-30 — Redmi 12 mobile render root-cause pass (r21)

Evidence source: latest complete 30-view audit `logs/30/2026-11-29T17-05-54-253Z-map-ground-report-mx23bwwd.json`, build `2026-11-29-wg2-independent-audit-logger-r19`, Redmi 12 / Android 14 / Yandex Browser, landscape viewport 895×393 CSS px, DPR 2.75.

Measured baseline:
- 800 frame samples / 30.46 s; average 26.23 FPS; P50 17.0 ms; P95 47.7 ms; P99 147.8 ms; 1% low 6.77 FPS.
- The report claimed a no-downscale resolution policy, but actual render scale was 0.72 and render target 644×282 instead of 895×393. This was a real source/telemetry contradiction and a visible sharpness regression.
- 93 active meshes / 78 draw calls; CPU render wall 13.8 ms; scene render 7.1 ms; active-mesh evaluation 6.2 ms; update CPU 0.2 ms. GPU timer was unavailable, so CPU measurements are not presented as GPU time.
- 73 texture objects / 47 GPU textures; estimated GPU texture allocation 106,493,212 bytes.
- Mesh audit identified eight imported street lamps at 17,260 vertices / 90,150 indices each and eight imported transformer poles at 17,719 vertices / 42,924 indices each. Together these two decorative asset families account for approximately 279,832 vertices and 1,064,592 indices (354,864 triangles), before counting trees, cars, buildings or other props.

Root-cause conclusion:
- The 30 saved photo cameras are passive pose records; they do not continuously render.
- A material part of the mobile render budget was spent on desktop-grade GLB street lamps and utility poles. Their high-poly geometry and associated PBR textures are disproportionate to their screen-space contribution.
- Mobile adaptive render scaling also violated the user's explicit native 1× sharpness requirement: the r19 report measured 0.72 despite the manifest claiming no downscale.

Implemented in r21 source:
- Exclude `street_lamp_01` and `transformer_utility_pole` from the mobile GLB load list. They are not downloaded, decoded or uploaded on mobile.
- Use the existing low-poly procedural lamp and transformer-pole assemblies on mobile. Desktop GLB assets remain unchanged. The procedural objects enter the existing material-and-spatial static batching path.
- Lock mobile render scale to 1.0 and `renderPixelRatio=1`; mobile adaptive scaling can no longer silently reduce resolution. Desktop adaptive scaling remains unchanged.
- Add explicit runtime audit fields for the mobile prop policy and report the actual render scale, pixel ratio and resolution policy.
- Bump engine/module cache identities and add regression tests for mobile GLB exclusions, procedural fallback selection and fixed native CSS-pixel rendering.

Acceptance remains pending:
- CI and publication must pass.
- The user must run the new published build on the Redmi 12. Compare the same route and camera turns at 1× CSS-pixel resolution; require active mesh/draw-call counts, P50/P95/P99, 1% low, CPU render/update timings and screenshots.
- Do not claim 40 FPS or a successful performance gain until the same-device runtime report confirms it. If worst views remain below target, next profile the four imported hero trees and per-view active triangle/draw-call budgets before changing geometry or resolution again.
