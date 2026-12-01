# WorldForge — архитектура и текущий этап реализации

## Цель
Внутренний исполнитель картографа получает простое текстовое описание мира и использует специализированные средства авторинга. Его задача — не раскладывать примитивы, а собирать сцену из полноценных авторских моделей, ландшафта, PBR-материалов, света, растительности, архитектуры и инфраструктуры.

## Реализованный базовый инструментальный слой
- Отдельная Babylon.js Authoring Studio: `engine/v2/worldforge.html`.
- Импорт локальных GLB/glTF-моделей, включая skeletal meshes и animation groups.
- Обязательная фиксация источника, автора и лицензии каждого ассета.
- Heightmap terrain с управляемой плотностью сетки и высотным диапазоном.
- PBR pipeline: albedo, normal, AO, metallic/roughness.
- Seeded placement, slope sampling и mesh instancing для больших наборов повторяющихся объектов.
- LOD-назначение, базовый frustum/culling friendly setup и scene metrics.
- Версионированный JSON recipe для повторного открытия/воспроизведения сцены.
- Отдельные Node regression tests.

## Следующие инженерные этапы
1. Ассет-менеджер: библиотека, превью, хеши, лицензии, версии и dependency graph.
2. Материалы: texture atlases, splat/blend maps, triplanar projection, decals, terrain biome masks.
3. Environment authoring: spline roads/rivers, erosion-aware terrain, vegetation biomes, architecture kits, scatter masks и density painting.
4. Моделирование: Blender headless worker/Geometry Nodes и собственные mesh-generation workers; импорт результата в WorldForge с проверкой топологии, UV, normals, rig и материалов.
5. Освещение: HDR environment, sky/atmosphere, probes/light baking и time-of-day profiles.
6. QA: UV, duplicate faces, non-manifold, z-fighting, material coverage, collision/nav consistency, screenshot views and automated visual diffs.
7. Экспорт: Babylon GLB для браузерного runtime; отдельный Source export/compiler path с VBSP/VVIS/VRAD/VTF/VMT и QC/SMD.

## Ограничения текущей поставки
Это первый работающий слой инструментов, а не готовый автономный AI-генератор любых объектов по тексту. Никакой Blender worker или text-to-3D backend пока не подключён. В браузере доступны локально загружаемые модели; внешний ассет не скачивается автоматически. Экспорт JSON не является GLB, BSP или готовой картой CS:S. Реальное визуальное качество и FPS должны проверяться на собранной сцене.
