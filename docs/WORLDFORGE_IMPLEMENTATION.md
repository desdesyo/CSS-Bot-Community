# WorldForge — архитектура и текущий этап реализации

## Цель
Внутренний исполнитель картографа получает простое текстовое описание мира и использует специализированные средства авторинга. Его задача — не раскладывать примитивы, а собирать сцену из полноценных авторских моделей, ландшафта, PBR-материалов, света, растительности, архитектуры и инфраструктуры.

## Реализованный базовый инструментальный слой
- Отдельная Babylon.js Authoring Studio: `engine/v2/worldforge.html`.
- Импорт локальных GLB/glTF-моделей, включая skeletal meshes и animation groups.
- Обязательная фиксация источника, автора и лицензии каждого ассета.
- Heightmap terrain с управляемой плотностью сетки и высотным диапазоном.
- Interactive sculpting of the segmented heightfield: real-time raise/lower brush, smooth/linear falloff, bounded heights and recomputed normals.
- PBR pipeline: albedo, normal, AO, metallic/roughness.
- Seeded placement, slope sampling и mesh instancing для больших наборов повторяющихся объектов.
- LOD-назначение, базовый frustum/culling friendly setup и scene metrics.
- Версионированный JSON recipe для повторного открытия/воспроизведения сцены.
- Отдельные Node regression tests.

## Первый собственный органический объект\n- Добавлен генератор розы `engine/v2/worldforge-rose.mjs`: отдельные высокоплотные индексированные поверхности лепестков, центральные сложенные лепестки, чашелистики, листья, изогнутый сужающийся стебель и шипы. Геометрия создаётся в сцене с нуля; готовая модель не загружается.\n- В Authoring Studio добавлены создание розы с высокой/очень высокой детализацией и экспорт выбранной модели в GLB.\n- Добавлены Node-тесты геометрии лепестка, листа и стебля. Это первый узкий генератор органической модели, а не заявление о завершённом Blender-уровневом пакете или фотореалистичном качестве.\n\n## Следующие инженерные этапы
1. Ассет-менеджер: библиотека, превью, хеши, лицензии, версии и dependency graph.
2. Материалы: texture atlases, splat/blend maps, triplanar projection, decals, terrain biome masks.
3. Environment authoring: spline roads/rivers, erosion-aware terrain, vegetation biomes, architecture kits, scatter masks и density painting.
4. Моделирование: Blender headless worker/Geometry Nodes и собственные mesh-generation workers; импорт результата в WorldForge с проверкой топологии, UV, normals, rig и материалов.
5. Освещение: HDR environment, sky/atmosphere, probes/light baking и time-of-day profiles.
6. QA: UV, duplicate faces, non-manifold, z-fighting, material coverage, collision/nav consistency, screenshot views and automated visual diffs.
7. Экспорт: Babylon GLB для браузерного runtime; отдельный Source export/compiler path с VBSP/VVIS/VRAD/VTF/VMT и QC/SMD.

## Ограничения текущей поставки
Это первый работающий слой инструментов и первый собственный генератор органического объекта (роза), а не готовый автономный AI-генератор любых объектов по тексту. Никакой Blender worker или text-to-3D backend пока не подключён. В браузере доступны локально загружаемые модели; внешний ассет не скачивается автоматически. Экспорт JSON не является GLB, BSP или готовой картой CS:S. Реальное визуальное качество и FPS должны проверяться на собранной сцене.


## Система референсного интеллекта

Обязательный документ: [`docs/WORLDFORGE_REFERENCE_INTELLIGENCE_SYSTEM.md`](WORLDFORGE_REFERENCE_INTELLIGENCE_SYSTEM.md). Картограф должен распознавать типы объектов по смыслу, искать несколько визуальных и технических референсов, фиксировать происхождение/лицензию и создавать выразительные законченные модели на их основе. Коллектор, проходящий под холмом с ручьём, требует согласованной геометрии русла, входа, ствола и выхода; небольшой вытянутый дом — реального архитектурного типа, проработанной крыши, фасадов и проёмов. Примитивная процедурная сборка не считается финальной моделью.
