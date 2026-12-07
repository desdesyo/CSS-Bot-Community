# WorldForge — аудит качества AAA / GTA VI target

Дата: 2026-12-07  
Базовая ветка: `main`  
Проверенный HEAD: `7fe2f15d45f9682e5a723ee7f155aee8c52c782c`  
Область: только синий модельер `engine/v2/worldforge-reference.html` и его производственный контур. Игровой runtime и картограф не переписывать.

## Вывод

Текущий WorldForge — полезный браузерный набор геометрических авторов, редактор контуров, скульптинг, процедурные PBR-материалы, UV-рисование, проверка мешей и GLB handoff. Но это **не эквивалент профессиональному DCC-пакету или AI image-to-3D системе**, и текущий код не обеспечивает качество GTA VI / AAA автоматически.

Главная причина неудовлетворительного результата — архитектура не имеет универсального production authoring pipeline. Новые возможности существуют как разрозненные модули и отдельные UI-сценарии. Их наличие не означает, что универсальный маршрут создания объекта действительно использует их.

## Подтверждённые факты по коду

1. `worldforge-reference-modeler.mjs` предоставляет Catmull-Rom sweep, выдавливание 2D-полигонов и масок, lathe, relief и fitting простых примитивных силуэтов. Это полезные строительные операции, но не полноценная реконструкция произвольного объекта.
2. Главный UI импортирует авторов отдельных ассетов, инструменты скульптинга, материал-авторинг, UV painting, quality gate, reference critic, learning system и agent orchestrator. Однако универсального маршрутизатора, который по классу объекта/референсам/требованиям собирает правильную цепочку этих инструментов, в проверенном UI-контуре нет.
3. `worldforge-learning-system.mjs` прямо описывает себя как deterministic rules/evidence layer, а не neural-network weight training. Замечания и эталоны дают правила проверки, но сами по себе не меняют способность геометрического автора создавать более сложные формы.
4. `worldforge-agent-orchestrator.mjs` содержит безопасный tool registry и последовательный runner. В UI проверенный автономный план специализируется на кошке; отдельно есть архитектурный цикл коттеджа. Это не универсальный агент для произвольных ассетов.
5. До текущей итерации `runWorldForgeVisualQA()` делал 14 рендеров для проверки видимости/материалов, но не сравнивал их с референсами. В текущей итерации подключён `worldforge-reference-critic.mjs`: один фронтальный кадр сравнивается с изолированным изображением, из которого построен объект. Это только single-view silhouette IoU; 14 кадров по-прежнему не означают 14-view semantic/artistic comparison.
6. `evaluateModelMeshes()` оценивает топологию, число треугольников, компоненты и материалы. Его score — структурный показатель, не художественная оценка. Значение 99/100 не подтверждает сходство, реализм или AAA-качество.
7. TEC-9 — специальный авторский модуль с 11 компонентами; в CI direct-launch было измерено 1,740 треугольников по фактическим индексам мешей, тогда как UI-строка сообщала 2,076. Это отдельное расхождение телеметрии, которое нужно устранить.
8. Offline Assets Smoke #642 завершился failure не на запуске TEC-9: Blue Modeler smoke прошёл, включая direct launch, материал/UV painting и отсутствие browser errors. Следующий natural GLB handoff smoke завис на ожидании до 90 секунд. Следовательно, передача природного ассета остаётся неподтверждённой.
9. WorldForge Pipeline #1818 завершился success. Это подтверждает выбранные автоматические регрессионные тесты, но не художественное качество и не завершение end-to-end handoff.

## Сопоставление с профессиональными системами

| Производственная способность | WorldForge сейчас | Профессиональный ориентир | Разрыв |
|---|---|---|---|
| Полноценное моделирование | Отдельные ручные авторы, sweep/lathe/extrusion, contour reconstruction | Blender: редактирование топологии, скульптинг, remesh/retopology, modifiers | Нет общего полноценного mesh-editing ядра |
| Реконструкция по фото | Одно фото → сегментация/силуэт/relief; multi-view отдельной страницей | Meshy: image-to-3D, multi-image, последующая правка/ремешинг | Нет универсального генеративного image-to-3D backend |
| Ретопология | Есть геометрические проверки и ремонт отдельных дефектов | Blender: voxel/quad remesh и ручная ретопология | Нет производственной retopology pipeline |
| UV | UV-покраска и часть генерации UV | Blender: unwrap, seam workflows, pack и контроль искажений | Нет полноценного UV authoring/validation workflow |
| PBR-текстуры | Процедурные материалы, кисть, слои и некоторые каналы | Substance Painter: многослойная покраска, masks, smart materials, mesh-map baking | Нет полноценного bake-driven texturing и набора карт |
| High → low detail | Не подтверждён полный цикл | Blender Multires bake: перенос деталей высокого разрешения в normal/displacement карты | Нет полноценного bake pipeline |
| Процедурные инструменты | Есть, но применяются как частый основной способ построения | Houdini: управляемые параметрические графы, повторяемые HDA, материалы и masks | Нужен контроль, где procedural уместен, а где нужен authored mesh |
| Проверка | Структурная QA, материалы, 14 кадров видимости, GLB round-trip | Раздельные topology, UV, bake, LOD, visual/reference и runtime acceptance | Нельзя сводить технический score к художественному |

## Что должно стать целевой архитектурой

### A. Универсальный Production Agent

Нужен единый диспетчер задач в синем модельере, а не отдельные сценарии только для нескольких заранее известных моделей.

Вход:
- задача и категория ассета;
- референсы и число ракурсов;
- чертежи, размеры и пользовательские уточнения;
- целевой движок, бюджет геометрии и материалов;
- уровень детализации и требуемые LOD.

Диспетчер обязан выбрать один честный метод:
- authored hard-surface / organic geometry;
- blueprint/parametric construction;
- multi-view reconstruction;
- single-view 2.5D reference shell, только если это действительно допустимый результат;
- import + retopology/UV/material refinement.

Никакой незаметной подмены сложного объекта набором коробок/труб/цилиндров. Если возможностей для корректного построения недостаточно, задача получает статус BLOCKED/NEEDS_INPUT, а не фальшивый SUCCESS.

### B. Авторская геометрия отдельно от процедурной сборки

Процедурные примитивы оставить для:
- блокинга и прототипов;
- коллизий;
- технических направляющих;
- контролируемых повторяемых деталей;
- foliage/scatter и других природных систем, где процедурность уместна.

Финальные уникальные ассеты должны иметь:
- отдельные именованные конструктивные части;
- корректные пропорции и силуэт;
- настоящие фаски/переходы формы;
- корректные отверстия и отрицательные пространства;
- цельную геометрию там, где требуется;
- полноценные задние, боковые, верхние и нижние поверхности;
- материалы, соответствующие физическим свойствам объекта.

### C. Полный production pipeline

1. Reference intake + provenance + multi-view alignment.
2. Blockout с утверждёнными габаритами и силуэтом.
3. High-detail authored geometry / sculpt.
4. Retopology и контролируемый triangle budget.
5. UV unwrap, seams, packing и overlap/distortion report.
6. PBR texturing: Base Color, Roughness, Metallic, Normal, AO; bake high-to-low где нужно.
7. LOD0/LOD1/LOD2 и проверка переходов.
8. 14-view render + reference-view comparison там, где соответствующие референсы существуют.
9. GLB export → re-import → materials/UV/texture/geometry validation.
10. Target runtime performance and visual acceptance.

### D. Честные отдельные оценки

Нельзя выдавать один score за всё. Требуются:
- Geometry score;
- Topology score;
- UV score;
- Material/PBR score;
- Reference similarity score (только при достаточных сопоставимых ракурсах);
- Runtime budget score;
- Artistic review status: NOT_REVIEWED / ACCEPTED / REJECTED.

Технический успех не означает художественный успех.

## Приоритет реализации

### P0 — устранить ложную уверенность и найти реальный маршрут навыков
- Проверить все imports, event handlers и tool registrations синего UI.
- Составить таблицу: навык → модуль → UI action → вызывающий маршрут → тест → доказательство реального использования.
- Отделить структурный QA от визуального/reference QA в интерфейсе и экспортной metadata.
- Исправить расхождение TEC-9 2,076 vs 1,740 triangles.
- Устранить timeout natural GLB handoff #642 и доказать category/geometry/provenance round-trip.

### P1 — единый production dispatcher
- Добавить универсальный планировщик authoring method.
- Подключить learning brief до выбора метода и до генерации, а не только после создания root.
- Подключить reference critic для реального сравнения сопоставимых изображений.
- Запретить auto-promotion прототипов и primitive fitting в финальные ассеты.
- Сохранять объяснение выбора метода, provenance и ограничения результата.

### P2 — отсутствующие профессиональные операции
- Настоящий remesh/retopology;
- UV unwrap/seam/packing/overlap validation;
- high-to-low normal/AO bake;
- LOD generation and inspection;
- richer non-destructive mesh editing;
- production material library and texture maps.

### P3 — AAA reference acceptance
- Сначала тестовый ассет с несколькими ракурсами и реальными close-up референсами.
- Сравнение силуэта, ключевых landmark, пропорций и материала по соответствующим ракурсам.
- Человек принимает художественное качество отдельно от технической QA.
- Никакого заявления «уровень GTA VI» без сопоставимых визуальных доказательств.

## Ограничения, которые нельзя скрывать

- Babylon.js в браузере не становится Blender/Houdini/Substance от добавления кнопок.
- Без подключённой генеративной модели/сервиса WorldForge не может выполнять полноценный AI image-to-3D inference. Текущие правила обучения не являются нейросетевым обучением.
- GTA VI — ориентир визуального качества, а не обещание воспроизвести проприетарный пайплайн Rockstar.
- Не подключать платный API или требовать от пользователя ключи/оплату без отдельного согласования. Сначала максимально использовать локальные и бесплатные инструменты.
- Не добавлять готовые скачанные модели в обход авторского процесса. Сохранять provenance и лицензию каждого референса/ресурса.

## Источники сравнения

- Blender UV unwrap: https://docs.blender.org/manual/en/4.5/modeling/meshes/editing/uv.html
- Blender remesh/retopology: https://docs.blender.org/manual/en/4.5/modeling/meshes/retopology.html
- Blender high-to-low bake: https://docs.blender.org/manual/en/4.5/modeling/modifiers/generate/multiresolution.html
- Adobe Substance Painter layer stack: https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/interface/layer-stack/layer-stack
- Adobe Smart Materials and Masks: https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/features/smart-materials-and-masks
- Houdini procedural modeling for Unreal: https://www.sidefx.com/docs/houdini/unreal/meshes/proceduralmodeling.html
- Meshy feature set: https://www.meshy.ai/features
- Meshy post-processing order: https://docs.meshy.ai/en/webapp/guides/choosing/post-processing

## Принцип приёмки

Пока P0 не выполнен, нельзя объявлять навыки подключёнными, модельер улучшенным или результат AAA. Первый контрольный ассет после исправления общего маршрута должен пройти весь production pipeline и отдельную художественную проверку. Все изменения — только в `main`, с малыми проверяемыми коммитами и регрессией существующих инструментов.


## Первые изменения после аудита (2026-12-07)

- `f2ceb938` — UI и GLB metadata разделяют structural QA и художественную оценку; 14-view этап переименован в проверку видимости/материалов.
- `d7007d08`, `3989440c`, `ab0e2fbd`, `bfa79c0d` — Reference Critic подключён к синему модельеру; референс привязан к объекту, построенному из него; сравнивается фронтальный силуэт с threshold=10 для тёмных материалов. IoU <72% блокирует передачу, 72–88% требует review. Это не semantic recognition и не оценка GTA VI realism.
- `2f0a14f2` — в синем модельере добавлен обратимый UV atlas bake Base Color + ORM; оригинальные меши сохраняются для восстановления.
- `07efc56f` — multi-view visual hull передаётся в общую библиотеку WorldForge через bridge с сохранением направлений, имён исходных файлов, alignment и ограничений метода; интерфейс приведён к синей цветовой схеме.
- `9007314f` — browser smoke расширен реальной проверкой bake → visible replacement → restore оригинальных мешей; Offline Assets Smoke #653 ожидает результата.
- `b4e5479c` — QA/export ограничены активными видимыми мешами, чтобы скрытые исходники после bake не попадали повторно.
- Acceptance tests расширены; Native Modeler tests #55 и WorldForge Pipeline #1832 завершились success на `d6f702a7`. Полноценный production dispatcher, retopology, high-to-low normal/AO bake, LOD и multi-view comparison ещё не реализованы.
