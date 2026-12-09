# WorldForge — единый реестр инструментов моделирования

**Назначение:** постоянный список обязательных операций синего универсального модельера. Этот файл объединяет требования из `WORLDFORGE_MODELING_STANDARD.md`, `WORLDFORGE_ULTIMATE_TZ.md`, `WORLDFORGE_REMASTER_TZ.md`, `WORLDFORGE_IMPLEMENTATION.md`, `MODELER_CARTOGRAPHER_UNIFIED_WORKSHOP_TZ.md` и пользовательского MFG pipeline. Повторяющиеся формулировки сведены к одной задаче. Само наличие пункта в ТЗ не считается реализацией.

**Единые статусы**
- **ГОТОВО** — реальная операция подключена, имеет профильные тесты и не маскирует отсутствующие функции.
- **ГОТОВО С ОГРАНИЧЕНИЯМИ** — операция существует, но перечисленные ограничения остаются открытыми.
- **В РАБОТЕ** — есть частичная реализация, однако критерии полного инструмента не выполнены.
- **НЕ РЕАЛИЗОВАНО** — отсутствует рабочая операция в пользовательском интерфейсе/командном мосту.
- **ТРЕБУЕТ ПРОВЕРКИ** — исходники/тесты показывают реализацию, но сквозная работа на отдельной тестовой модели или live browser не подтверждена.

Статусы ниже относятся к проверенному исходному `main` SHA `a3f2a43a56d1b0675fb28934491cc1385d3009ce`, кроме помеченной первой реализации Voxel Remesh в текущей рабочей ветке.

## P0 — базовые геометрические операции

| Инструмент | Статус до этой ветки | Фактическое состояние / критерий |
|---|---|---|
| Voxel Remesh | ГОТОВО С ОГРАНИЧЕНИЯМИ | В этой ветке добавлен CPU voxelization + заполнение внутреннего объёма flood-fill + извлечение voxel boundary mesh. Это отдельная обратимая геометрическая копия; источник остаётся сохранённым. Ограничения: поверхность остаётся блочной; UV0 и source material regions проецируются с ближайших исходных треугольников, UV seams/material boundaries разделяются на выходных вершинах и material submeshes пересобираются. Это не SDF. Требуется browser acceptance и проверка качества projection на сложных UV seams. |
| SDF Remesh | ГОТОВО С ОГРАНИЧЕНИЯМИ | Добавлен bounded signed-distance field, parity sign test и marching tetrahedra; создаётся отдельная гладкая треугольная поверхность. Есть лимиты sample/work/triangle budgets, closed-manifold preflight и перенос UV0/material regions с разбиением швов и пересборкой submeshes. Тонкие детали уже одного шага могут теряться; dedicated browser acceptance на временном mesh пройдена; thin-feature preservation и topology quality на production-моделях требуют отдельной QA. |
| QEM Decimate | ГОТОВО С ОГРАНИЧЕНИЯМИ | Добавлен собственный bounded greedy QEM edge-collapse, target ratio, UV interpolation и блокировка boundary edges, hard edges, обнаруженных UV seams и material boundaries; face material IDs группируются в Babylon submeshes. Результат создаётся отдельной копией. Silhouette error не является отдельным бюджетом; dedicated browser acceptance на временном mesh пройдена; silhouette error не является отдельным бюджетом, production manifold/quality regression остаётся открытой. |
| Quad Remesh / Retopology | ГОТОВО С ОГРАНИЧЕНИЯМИ | Добавлен bounded SDF surface-nets quad remesh: поле расстояний извлекается в виде связанной all-quad сетки, resolution задаёт размер ячейки, UV0/material regions проецируются на исходные треугольники с разделением швов и пересборкой submeshes. Пока нет пользовательского edge-flow field и semantic crease guides. |
| Boolean CSG | В РАБОТЕ | Добавлен отдельный BSP CSG kernel для union / difference / intersection; команда `GEOMETRY.BOOLEAN` подключена к typed command bridge и UI Workbench. Операция принимает два закрытых manifold triangle mesh, преобразует их в общий parent-space, создаёт отдельный результат и скрывает, но не изменяет исходники. Есть лимит полигонов, проверки degenerates/open/non-manifold и перенос material region по operand. Ограничения: UV0 не переносится; self-intersections/thin-wall/coplanar edge cases требуют профильных регрессий и browser acceptance. До зелёного CI и отдельного live-прогона статус не повышать. |
| Bevel | ГОТОВО С ОГРАНИЧЕНИЯМИ | Реальная геометрическая фаска для закрытой manifold-сетки; текущий результат не переносит UV0 и имеет ограничения на топологию/материалы. |
| Extrude / Inset | ГОТОВО С ОГРАНИЧЕНИЯМИ | Реальное выдавливание и inset одной связной почти плоской области выбранных треугольных граней: выбор кликом в viewport с подсветкой, bounded distance/inset, боковые стенки, UV0 и отдельный обратимый mesh; исходник скрывается, но не изменяется. Профильные unit/typed/UI тесты и live browser smoke на временной модели пройдены (480/480 PASS в текущем pipeline; 9 операций в dedicated browser smoke). Ограничения: выбор должен быть топологически связан общими индексами; нормали региона должны быть почти параллельны; сложные криволинейные/несвязные selection regions блокируются. |
| Bridge Edge Loops | ГОТОВО С ОГРАНИЧЕНИЯМИ | Автоматическое обнаружение ориентированных boundary loops, выбор двух контуров в UI, циклическое выравнивание вершин по минимальной дистанции, создание bridge-полосы с проверкой winding/degenerate faces и отдельного обратимого mesh; UV0 переносится, исходник сохраняется скрытым. Unit + typed command + UI tests и browser smoke на временных мешах PASS (480/480 тестов; 9 операций в smoke). Ограничения: контуры должны быть замкнутыми manifold boundary loops с одинаковым числом вершин; автоматического resampling и UV unwrapping пока нет. |
| Weld / Merge Vertices | ГОТОВО С ОГРАНИЧЕНИЯМИ | Отдельный пользовательский Weld/Merge по spatial hash и tolerance: compact remap, пересчёт нормалей, опциональная защита UV seams, material boundaries и boundary vertices; блокирует схлопывание треугольников и появление дублирующихся faces. Отдельный обратимый mesh, исходник сохраняется скрытым. Unit + typed command + UI tests и browser smoke на дублированном кубе PASS (36→8 вершин, 28 объединено; 480/480 тестов). Ограничения: не заменяет Remesh и не чинит произвольные self-intersections; при включённой защите seams соответствующие вершины намеренно не объединяются. |
| Fill Holes | ГОТОВО С ОГРАНИЧЕНИЯМИ | Поиск ориентированных boundary loops, выбор одного или нескольких отверстий в UI, заполнение веерной триангуляцией с проверкой плоскости/выпуклости и вырожденных граней; UV0 переносится, исходник сохраняется скрытым, результат — отдельный обратимый mesh. Unit + typed command + UI tests и browser smoke на открытом тестовом tube PASS (2 отверстия закрыты, 8 cap faces добавлено; 480/480 тестов, 9 операций smoke, pageErrors=[]). Ограничения: только выпуклые плоские контуры; concave/non-planar/collinear holes блокируются, для них нужен другой метод triangulation/remesh. |
| Split / Join Components | В РАБОТЕ | Компоненты анализируются в QA, а меши можно создавать раздельно, но нет полного пользовательского набора выделить компоненту / отделить / объединить с сохранением материала и идентичности. |

## P1 — редактирование, модификаторы и топология

| Инструмент | Статус | Фактическое состояние / критерий |
|---|---|---|
| Live Modifier Stack | ГОТОВО С ОГРАНИЧЕНИЯМИ | Есть порядок, включение, обновление исходника, apply/discard и сохранение состояния; доступны Bevel, Loop Subdivision, Mirror, Array и локальная деформация. Boolean, Solidify и Remesh пока не являются полноценными live modifiers. |
| Undo / Redo геометрии | В РАБОТЕ | Undo существует для текстурной покраски и отдельных sculpt strokes; полноценная общая история геометрии/трансформов/команд с redo и checkpoint отсутствует. |
| Topology Audit | ГОТОВО С ОГРАНИЧЕНИЯМИ | Есть проверка компонентов, boundary/non-manifold edges и ориентации; self-intersections и семантическая проверка отверстий не универсальны. |
| Normals tools | В РАБОТЕ | Нормали вычисляются после ряда операций; нет полного UI для recalculate outside/inside, weighted normals, harden/split normals и нормального редактирования по группам. |
| Sculpting | ГОТОВО С ОГРАНИЧЕНИЯМИ | Есть кисти inflate/deflate/raise/lower/smooth/flatten и отмена strokes; требуется полноценная симметрия, маски, multires и тесты качества топологии после деформаций. |
| Solidify | ГОТОВО С ОГРАНИЧЕНИЯМИ | Реальная толщина для открытой manifold-поверхности с отдельной геометрией; требуется интеграция в общий modifier stack и расширенная работа с UV/material submeshes. |

## P2 — UV, запекание, материалы и экспорт

| Инструмент | Статус | Фактическое состояние / критерий |
|---|---|---|
| UV0 Audit / Atlas Unwrap | ГОТОВО С ОГРАНИЧЕНИЯМИ | Есть UV0-проверка и six-chart projection. Остаются ограничения на folded/self-occluding surfaces, texel density, padding и seam placement. |
| Texture painting / layers | ГОТОВО С ОГРАНИЧЕНИЯМИ | Есть PBR material layers, visibility, opacity, masks, painting и undo последнего штриха; требуется полная history/redo и инструменты UV seam/packing. |
| Base Color / Normal / AO / ORM Bake | ГОТОВО С ОГРАНИЧЕНИЯМИ | Atlas baker создаёт реальные Base Color, tangent Normal, ray-cast AO и ORM карты; требуется cage/projection QA, high-to-low correspondence, seam bleed/padding tests и export round-trip evidence. |
| PBR Material Authoring | ГОТОВО С ОГРАНИЧЕНИЯМИ | Создание и редактирование Base Color, Roughness, Metallic, Normal и AO; требуется полная поддержка Height/Displacement, Opacity, Emissive и проверка прозрачности в целевом runtime. |
| GLB Export / Round-trip | ГОТОВО С ОГРАНИЧЕНИЯМИ | Экспорт и повторный импорт с проверкой мешей/материалов уже присутствуют; нужно подтверждать сохранность всех новых операций, UV, текстур и трансформов на каждом release gate. |
| Project / Version snapshots | ГОТОВО С ОГРАНИЧЕНИЯМИ | Есть локальные и общие проекты, сохранённые версии и MFG snapshots; требуется единая геометрическая undo/redo history и гарантированное восстановление стека на всех типах операций. |

## Последовательность реализации

1. **P0.1 Voxel Remesh** — отдельный инструмент с bounded voxel grid, manifold preflight, сохранением исходника, лимитами и проекцией UV0/material regions с разделением швов. Текущая ветка содержит bounded CPU voxel remesh с UV0/material projection и отдельными output submeshes; закрыть после browser acceptance и сложных seam regression.
2. **P0.2 SDF Remesh** — отдельный bounded SDF + marching tetrahedra уже добавлен в рабочую ветку; закрыть после topology/browser acceptance; UV0/material projection уже подключены.
3. **P0.3 QEM Decimate** — собственный edge-collapse добавлен в рабочую ветку; закрыть после browser/topology acceptance; UV seam и material-boundary protection уже подключены.
4. **P0.4 Quad Remesh** — SDF surface-nets all-quad remesh подключён; dedicated browser acceptance на временном mesh пройдена; остаются user-directed edge-flow fields и semantic crease guides, а также production retopology quality QA.
5. **P0.5 Boolean CSG** — robust boolean и topology validation.
6. **P0.6a Extrude / Inset** — ГОТОВО С ОГРАНИЧЕНИЯМИ; unit, typed command, UI и isolated browser smoke PASS. **P0.6b Bridge Edge Loops** — ГОТОВО С ОГРАНИЧЕНИЯМИ; unit, typed command, UI и dedicated browser smoke PASS. **P0.6c Weld / Merge Vertices** — ГОТОВО С ОГРАНИЧЕНИЯМИ; unit, typed command, UI и dedicated browser smoke PASS. **P0.6d Fill Holes** — ГОТОВО С ОГРАНИЧЕНИЯМИ; unit, typed command, UI и dedicated browser smoke PASS. Весь текущий набор из девяти геометрических операций прошёл dedicated browser smoke.
7. **P1.1 Modifier Stack** — подключить новые операции как non-destructive modifiers там, где алгоритм допускает стабильное повторное вычисление.
8. **P1.2 Geometry Undo / Redo** — единая транзакционная история команд и версий без изменения принятого master.
9. **P1.3 Normals / component editing** — полный UI инструментов нормалей, split/join и selection groups.
10. **P2.1 UV / Baking quality** — seam tools, unwrap/packing, texel density, cage QA, seam padding и round-trip.
11. **P2.2 Materials / export** — расширить PBR channels и доказательства сохранности GLB/runtime.

## Обязательный протокол каждой операции

- Сначала изучить текущий `main`, MFG standard, Error Register, Error Intelligence и профильные тесты.
- Операция должна быть реальным изменением вершин/индексов/данных, а не только UI, названием или metadata-флагом.
- Сначала создать отдельную копию результата; исходный меш и принятый High Poly Master не перезаписывать.
- Каждая операция получает собственные unit tests: валидная геометрия, границы/отверстия, non-manifold, degenerates, бюджеты, UV/material behavior и отказ при неподдерживаемом входе.
- Подключить операцию к синему модельеру и типизированному command bridge; запретить вызов на запрещённой стадии MFG.
- После unit tests запустить профильный WorldForge Pipeline, затем browser smoke на отдельной тестовой модели. Проверить реальные вершины/треугольники и отсутствие console/page errors.
- Статус переводится в ГОТОВО только после зелёных тестов и live acceptance. TEC-9 R4 никогда не используется как тестовая модель.
- Любое изменение геометрии инвалидирует downstream evidence (Low Poly, topology, UV, bake, PBR, export, final visual audit).
