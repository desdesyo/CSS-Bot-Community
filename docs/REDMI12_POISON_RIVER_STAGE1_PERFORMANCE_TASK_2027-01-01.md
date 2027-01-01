# SOLO:WG — глубокая диагностика и оптимизация Poison River Stage 1 для Redmi 12

Дата: 2027-01-01  
Статус: диагностика и governor-fix опубликованы; следующий этап — измерения на физическом Redmi 12 и A/B оптимизации  
Область: только игровой runtime `engine/v2/`, единственная активная карта — Poison River · Stage 1.

## Цель

Устранить сильные фризы и вернуть стабильные 20–30 FPS на реальном Redmi 12, сохранив текущую и будущую визуальную планку карты. Целевой бюджет кадра: 33,3 мс для 30 FPS; предельно допустимый рабочий уровень — 50 мс для 20 FPS.

**Не считать задачу выполненной по прохождению CI или FPS на ПК.** Нужны замеры на физическом телефоне, с указанием точной модели Redmi 12 (4G/5G), объёма RAM, браузера, разрешения, DPR и температуры/состояния прогрева.

## Ограничения, обязательные для исполнителя

1. Не менять художественную геометрию, планировку, силуэт горы, реку/водопад, мост, тоннель, здания, маршруты, точки появления и коллизии.
2. Не удалять и не упрощать текстуры, материалы, цветовые слои, осеннюю листву, туман, отражения, воду или видимые детали ради цифры FPS.
3. Не уменьшать количество деревьев, кустов, травы, камней, объектов и дальность прорисовки как первый способ ускорения.
4. Не снижать качество через постоянный low-quality preset, уменьшение DPR или отключение эффектов без доказанного A/B результата и отдельного согласования.
5. Сначала измерять, затем менять по одному узкому месту. После каждой правки сравнивать производительность и визуальный baseline.
6. Не выполнять полный дорогой аудит всей карты после каждой локальной правки. Запускать только затронутые unit/runtime/browser проверки, затем финальную Stage 1 acceptance.
7. Не заявлять «100% причина найдена», если нет синхронных CPU- и GPU-замеров на телефоне. Статический анализ выявляет кандидатов, но не заменяет измерение на устройстве.
8. Не трогать World Intelligence Core, Tactical Sandbox, WorldForge Modeler или Cartographer. Это отдельные системы.

## Подтверждённая конфигурация устройства

Название «Redmi 12» неоднозначно:

- **Redmi 12 4G:** MediaTek Helio G88, GPU Mali-G52, экран 2460×1080, до 90 Гц, варианты RAM 4/8 ГБ и eMMC 5.1. Официальные спецификации: https://www.mi.com/global/product/redmi-12/specs/ и https://www.mi.com/uk/support/faq/details/KA-78048/
- **Redmi 12 5G:** Snapdragon 4 Gen 2, Adreno GPU, тот же класс разрешения экрана, LPDDR4X/UFS 2.2. Официальные спецификации: https://www.mi.com/global/product/redmi-12-5g/specs/

Не подменять неизвестную модификацию предположением. Перед итоговым выводом зафиксировать, 4G это или 5G, и сколько физической RAM.

## Что уже подтверждено чтением исходников

### 1. GPU timing and frame telemetry — implemented, device validation pending

`engine/v2/performance-diagnostics.mjs` now creates Babylon `EngineInstrumentation` only when `?perf=1` is enabled and `engine.getCaps().timerQuery` is available. It reads `gpuFrameTimeCounter.current` as an asynchronous GPU frame-time sample. If timer-query support is absent, the HUD explicitly reports `GPU unavailable`; it never substitutes `scene.render()` JavaScript wall time.

The HUD now separates:
- browser frame interval p50 / p95 / p99 and a cumulative count of frame gaps over 250 ms;
- JS update CPU;
- JS render-submit CPU;
- GPU frame time, only when Babylon timer queries are available;
- draw calls, active/total meshes, materials, textures, render/canvas resolution, DPR and hardware scaling.

The profiler is opt-in. Normal gameplay does not instantiate EngineInstrumentation. CI/SwiftShader still does not provide physical Redmi 12 GPU measurements; actual device validation remains mandatory.

Do not use `renderCpuMs` as GPU time.

### 2. Мобильное разрешение начинает с полного DPR и адаптируется поздно

В `engine.js`:
- `renderPixelRatio` равен DPR устройства, ограниченному диапазоном 1–3;
- начальный `state.scale=1`;
- `DYNAMIC_RESOLUTION` включён только для мобильного устройства и отключается через `?res=native`;
- изменение scale запускается только после старта игры;
- сбор окон идёт раз в 2 секунды;
- политика `mobile-resolution.mjs`: floor 0.75, шаг 0.125, slow threshold 40 ms, два медленных окна, два warmup-окна.

На FHD+ телефоне это может означать рендер полного физического разрешения в первые секунды, а нижний предел 0.75 по ширине/высоте всё ещё оставляет много пикселей. Это кандидат на GPU fill-rate bottleneck, а не доказанная единственная причина.

**Исправлено в PR #395:** runtime теперь передаёт `RESOLUTION_POLICY.floor`, а не текущий `state.scale`. Добавлен regression test: shadow fallback не срабатывает на промежуточном масштабе и может сработать только на реальном floor. Изменение слито в main. Не считать это доказанным ускорением: оно устраняет преждевременное отключение теней, а не устраняет первопричину низкого FPS.

Не решать всё дальнейшим снижением разрешения: сначала найти и убрать лишнюю работу GPU/CPU.

### 3. Stage 1 уже содержит значительную сцену, даже в mobile-профиле

Факты из `poison-river-stage1-runtime.mjs`, `poison-river-stage1-forest.mjs`, `poison-river-ground.mjs`, `poison-river-stage1-environment.mjs` и `poison-river-stage1.mjs`:

- Terrain для mobile строится с шагом 1.15 м на области примерно 174×324 м — ориентировочно 43 тыс. вершин и около 86 тыс. треугольников, до добавочных линий тоннеля.
- Mobile forest plan содержит 320 деревьев, 110 кустовых кластеров и 50 камней.
- Внешнее окружение создаёт ещё 420 thin-instance деревьев на mobile.
- Ground detail ограничен суммарно 7 000 tuft/pebble элементов; одна травяная tuft-геометрия состоит из 11 blade и 33 треугольников. Это верхняя оценка для случая, если весь лимит заняла трава; фактическое распределение надо снимать из map stats.
- Для деревьев и камней создаются скрытые collision proxies. Они не должны попадать в render list, но остаются в scene/collision data.
- Статические обычные меши объединяются `batchStage1Map` по ячейкам 40 м. Земляные детали уже группируются по ячейкам 30 м.
- На mobile GlowLayer не создаётся; shadow map создаётся 512, blur/PCF выключены, receiveShadows для основных Stage 1 meshes отключён.

### 4. Самый важный кандидат — крупные глобальные thin-instance группы леса

В `buildStage1Forest` деревья группируются по породе: один thin-instance mesh на trunk/canopy каждой породы содержит экземпляры по всей карте. Кусты и три типа камней тоже представлены крупными группами. В `buildSurroundings` внешние деревья собраны всего в четыре группы по типу кроны.

Это уменьшает draw calls, но может лишать сцену эффективного пространственного frustum culling: если общий bounding box группы пересекает frustum, движок может отправлять на GPU экземпляры всей группы, в том числе находящиеся далеко за камерой. Это структурно подтверждённая возможность лишней отрисовки; её реальный вклад надо подтвердить GPU timer и A/B.

**Приоритетная оптимизация без потери визуала:** оставить те же seed, координаты, породы, масштабы, yaw, материалы и число экземпляров, но разделить thin instances по пространственным ячейкам (начальный эксперимент 32–48 м). Отдельно для деревьев, кустов, камней и внешнего леса. Для каждой ячейки — bounding info только её экземпляров. Не объединять всю карту в один giant mesh. Проверить границы ячеек и отсутствие pop-in на поворотах камеры.

### 5. Возможный fill-rate bottleneck — шейдер естественного грунта

`poison-river-ground.mjs` добавляет к PBR material plugin:
- четыре текстуры слоёв: forest, dirt, gravel, rock;
- `prLayer` делает два texture samples для одного слоя;
- базовый forest читается всегда;
- dirt/gravel/rock читаются условно по splat;
- дополнительно читаются два крупномасштабных sample для big variation;
- рассчитываются производные, смешивание слоёв и модификация нормали.

В пикселях, где присутствуют все слои, это может доходить примерно до десяти texture lookups плюс PBR lighting. На FHD+ Mali это сильный кандидат, особенно если земля занимает большую часть экрана.

**Рекомендуемый эксперимент:** GPU-time A/B текущего шейдера против заранее запечённого composite albedo/normal материала или оптимизированного шейдера с тем же результатом. Запекание должно сохранять исходную цветовую карту и микродетали; разрешение bake выбрать по визуальному сравнению на телефоне и desktop. Не менять сразу все слои: сначала доказать вклад shader pass.

### 6. Возможный fill-rate bottleneck — procedural sky shader

`buildOvercastSky` создаёт сферу с 64 сегментами и фрагментный shader, который на каждый фрагмент выполняет несколько `sin`, `exp`, `pow`, `smoothstep` и нормализаций для облачной структуры и горизонта. Sky mesh помечен `alwaysSelectAsActiveMesh`, depth write отключён. Это может быть дорого на мобильной GPU, даже если геометрия сферы небольшая.

**Рекомендуемый эксперимент:** сохранить тот же вид облаков/градиента, но перенести дорогой процедурный шум в заранее созданную tileable texture или низкочастотную lookup texture и оставить лёгкое UV-смещение. A/B измерять GPU time. Не убирать облака и не заменять небо однотонным цветом.

### 7. AK-74 не доказан как основная причина

В `engine.js` есть диагностический переключатель `?ak74=off`, который не создаёт новый AK-74 viewmodel. GLB весит около 1.33 MB и содержит 84 исходных primitive, но `ak74-viewmodel.mjs` сводит их в шесть слотов (body/magazine/handle × metal/matte); геометрия рук также batch-ится по владельцу и материалу. Поэтому число 84 само по себе не означает 84 draw calls.

**Обязательный A/B:** сравнить один и тот же кадр с AK-74 и с `?ak74=off`. Если разница мала — прекратить тратить время на оружие. Если велика — отдельно профилировать draw calls, материалы и динамические части viewmodel. Не объявлять AK-74 виновником без этого сравнения.

### 8. CPU/AI менее вероятен, но должен быть отделён экспериментом

Stage 1 создаёт одного вражеского AI-бойца. `updateBotMotion` вызывается каждый игровой кадр, а `updateBotAI` на mobile — с шагом 0.32 с. Это не доказывает, что CPU не bottleneck, но по объёму задачи приоритет ниже, чем у тяжёлого GPU рендера. Измерить update CPU отдельно; не менять тактику или поведение бота ради теста.

## План работ — выполнять строго по порядку

### Этап A — baseline и локализация

1. Зафиксировать точный Redmi 12 (4G/5G), физическую RAM, версию Android, браузер, размер viewport, DPR, частоту экрана.
2. Запустить Pages на Stage 1 с `?perf=1`; затем выполнить одинаковые прогоны:
   - `?perf=1` — штатная сцена;
   - `?perf=1&ak74=off` — без AK-74;
   - `?perf=1&res=native` — без dynamic resolution;
   - штатная сцена с одинаковой камерой и без движения;
   - движение/поворот камеры по одному и тому же маршруту.
3. Перед измерением прогреть сцену 20 секунд (shader compilation/asset warmup), затем записывать не менее 30 секунд; сделать 3 повтора. Отдельно зафиксировать холодный запуск и прогретый телефон.
4. Снимать p50/p95/p99 frame time, JS update, JS render-submit, GPU timer, draw calls, active meshes, render resolution и browser long tasks. Не исключать frame gaps молча: >250 ms должны попадать в отдельный stall counter и отчёт.
5. Отделить GPU-bound от CPU-bound:
   - GPU time близко к frame budget при малом update CPU → GPU/render workload;
   - update CPU высок → CPU/game-loop/collision/AI;
   - render-submit высок при низком GPU timer → CPU draw submission/scene traversal;
   - резкое ухудшение только после прогрева → thermal throttling;
   - ухудшение только с AK-74 → viewmodel-specific.
6. Если GPU timer недоступен, использовать Android GPU/system profiler или доступный удалённый browser profiler. Не подменять это измерением `scene.render()`.

### Этап B — оптимизации с наибольшим ожидаемым ROI

Выполнять каждую отдельно, коммитить/измерять отдельно:

1. Пространственно разбить thin-instance группы Stage 1 forest и outer forest на ячейки 32–48 м. Сохранить каждый исходный instance matrix без изменений. Сравнить draw calls, GPU time, active cells, скриншоты на всех 30 обзорных точках/ключевых игровых направлениях.
2. Измерить и оптимизировать natural-ground shader. Цель — меньше texture fetches и ALU на пиксель при том же визуальном результате. Сначала создать A/B вариант, не заменять baseline до проверки.
3. Измерить и оптимизировать overcast sky shader через precomputed cloud texture/lookup + лёгкую анимацию UV. Сохранить облака, цвет неба и атмосферу.
4. Проверить alpha overdraw листвы и травы. Оставить двустороннюю видимость и визуальную плотность; искать геометрию/шейдерный способ уменьшить overdraw без исчезновения листьев с обратной стороны.
5. Проверить texture anisotropy и PBR lighting только отдельными A/B; не снижать уровень постоянно без доказательства отсутствия видимой разницы.
6. Проверить map static meshes, frozen world matrices/materials и spatial batching. Не объединять большие области в giant meshes, иначе пропадёт culling.
7. Проверить влияние flashlight/spotlight только при нахождении в тоннеле; не менять обычное освещение сцены без профиля.

### Этап C — стабилизация governor

1. **Готово:** `minScale:state.scale` заменён на реальный `RESOLUTION_POLICY.floor`; regression test добавлен и прошёл.
2. Проверить, что scale меняется только по устойчивым окнам, с hysteresis, без oscillation.
3. Не снижать разрешение раньше завершения A/B render optimization. Если emergency fallback нужен, явно показывать scale в HUD и сохранять возможность сравнить native.
4. Не выдавать 20 FPS при 50 ms за 30 FPS; показывать реальные p50/p95/p99 и scale.

### Этап D — верификация

1. Unit tests для forest chunk assignment: каждый исходный instance попадает ровно в одну ячейку; координаты/матрицы/количество совпадают; нет потерь и дубликатов.
2. Stage 1 runtime tests: маршруты, мост, тоннель, водопад/река, walkability, коллизии, спавны, объекты A/B.
3. Browser visual acceptance: одинаковые камера-позиции, сравнение до/после; никаких исчезающих крон, pop-in, мерцания, дыр в ландшафте или изменения силуэта.
4. Browser CI не является замером FPS телефона.
5. Физический Redmi 12: 3 × 30-секундных прогона после прогрева, затем 5–10 минут игры для проверки термотроттлинга. Цель — p95 frame time ≤50 ms, стремиться к ≤33.3 ms; сообщить фактические median/p95/p99 и средний FPS.
6. Проверить portrait и landscape, обычный бой, поворот камеры, стрельбу, перезарядку и нахождение в тоннеле.
7. Только после всех проверок публиковать в main/Pages. В отчёте указать точный commit, workflow runs, live URL и честно отделить автоматические результаты от физического замера.

## Критерий успеха

- Единственная активная карта — Poison River · Stage 1.
- Нет регрессий геометрии, материалов, освещения, воды, растительности и игровых маршрутов.
- Нет критических визуальных pop-in или исчезающих объектов.
- На физическом Redmi 12 достигнуты и подтверждены не менее 20 FPS в устойчивой сцене, целевой уровень 30 FPS; опубликованы p50/p95/p99, GPU/CPU time и scale.
- Любая оптимизация обоснована A/B измерениями, а не предположением.

## Краткий вывод аудита

Самые сильные статические кандидаты — **(1) глобальные thin-instance группы леса без пространственного разбиения, (2) многоступенчатый natural-ground shader с большим числом texture samples, (3) дорогой per-fragment procedural sky shader, (4) полный DPR и поздний/ограниченный dynamic resolution governor**. AK-74 надо изолировать простым A/B, но его 84 GLB primitives уже агрегируются в несколько mesh slots, поэтому обвинять оружие заранее нельзя.

100% причина будет установлена только после GPU timer + CPU timing и одинаковых A/B прогонов на самом телефоне.


## Mandatory Meshy reference gate — added 2027-01-01

Before every AI task in this repository, read `docs/MESHY_BROWSER_GAME_AND_ASSET_OPTIMIZATION_STANDARD.md` and both source tutorials:
- https://www.meshy.ai/ru/tutorials/make-a-3d-browser-game-with-threejs
- https://www.meshy.ai/ru/tutorials/game-asset-optimization

The guidance is mandatory, but its code examples are for Three.js. Apply the portable principles through Babylon.js APIs only. The asset-optimization guide's mobile budgets are planning heuristics, not permission to reduce the accepted Poison River scene. Preserve all accepted visual quality; measure before changing; report CPU and GPU separately. Every PR must attest with `[x] Meshy manuals reviewed`; the Meshy Manual Gate workflow checks the attestation.
