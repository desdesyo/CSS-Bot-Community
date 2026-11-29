# WG 2.1 — основной план работ: камеры, городская геометрия и производительность

Дата фиксации: 2026-11-29  
Основание: технический разбор отчёта WG 2.0 от 2026-11-29 15:33:53 (Красноярск)  
Базовая сборка отчёта: `2026-11-29-wg2-camera-city-perf-r1`  
Статус документа: **единый источник задач, прогресса и критериев приёмки**.

> Это основной рабочий план следующего цикла. При команде пользователя «реализуй ТЗ» сначала открыть этот документ и связанные отчёты, проверить фактическое состояние `main`, сборки и свежих пользовательских материалов. Выполненные и доказанно принятые пункты пропускать; продолжать с первого незакрытого пункта. Не начинать работу заново и не объявлять пункт готовым по наличию кода или успешной сборке.

## Цель обновления

Добиться заметно другого результата в самой игре: все 30 камер показывают предназначенные им участки; улицы окружены цельной, детализированной городской средой Детройта; изображение сохраняет исходное качество; производительность измеримо улучшается. Изменения должны быть реальными в опубликованной версии, а не только в JSON-счётчиках.

## Исходная диагностика отчёта 15:33:53

| Показатель | Зафиксировано |
|---|---:|
| FPS | 24 |
| Камеры со смещением более 5 м от своей точки сетки | 15/30 |
| Импортированные фасады | 0 |
| Импортированные двери | 0 |
| Загруженные текстуры по аудиту | 149 |
| GPU-текстуры по аудиту | 114 |
| Игровое разрешение рендера | 1118×491 |
| Аппаратный масштаб | 0,8 |
| Исходное разрешение JPG-отчёта | 960×540 |
| Фоновые здания | 58 |
| Импортированные городские здания | 4 |
| Арочные проходы (archPortals) | 0 |

Эти значения — исходная точка именно данного отчёта, а не доказательство текущего состояния после последующих изменений. Расхождение 1118×491 и 960×540 требует трассировки всего пути рендеринга/захвата; само по себе оно ещё не доказывает растягивание JPG.

## План реализации и контрольный список

Статусы меняются только при наличии проверяемого доказательства. Использовать: **[ ] НЕ СДЕЛАНО**, **[~] В РАБОТЕ / ЕСТЬ ИЗМЕНЕНИЯ В SOURCE, НО НЕТ ПРИЁМКИ**, **[x] СДЕЛАНО И ПРОВЕРЕНО**. На момент создания все пункты ниже не приняты для отчёта 15:33:53; более ранние исходные реализации не засчитываются как приёмка этой версии без повторной проверки.

### Этап 0. Восстановление фактической базы

- [x] Открыт текущий `main`; зафиксирован HEAD `9795f600614f5f3034f36c0258aa916e1fe049fa`, проверены исходники, история сборок и активная ветка публикации.
- [x] Отчёт 15:33:53 сопоставлен с JSON `logs/30/2026-11-29T08-33-53-840Z-map-ground-report-mx1l1gvk.json` и исходным build id `2026-11-29-wg2-camera-city-perf-r1`.
- [x] Найдены 30 индивидуальных JPG `zone-01`…`zone-30` и контактный лист `...ground-views.jpg`; пути сверены с JSON-манифестом.
- [x] Контактный лист успешно декодирован и визуально просмотрен: на нём непосредственно подтверждены многочисленные кадры в упор в стены/фасады и неудачные ракурсы. Индивидуальная приёмка всех новых кадров остаётся обязательной после следующей сборки.

### Этап 1. Система 30 камер — блокирующий приоритет

- [~] Реализованы отдельные границы каждой ячейки 5×6; альтернативная позиция ограничена собственной ячейкой, а не только общим прямоугольником карты.
- [~] Локальный поиск расширен до 11,5 м с 16 направлениями на каждом радиусе; исходные точки, попадающие в здание, могут смещаться в доступную улицу внутри той же зоны.
- [~] Добавлена проверка свободного пространства и требование не менее 14 м обзора вперёд и 1,2 м бокового просвета.
- [~] При отсутствии безопасного ракурса съёмка теперь завершается ошибкой, а не выдаёт кадр из заблокированной исходной точки как успешный.
- [~] Сохранены высота 1,72 м, горизонтальный горизонт и индивидуальные JPG 960×540.
- [~] В манифесте добавлены счётчики принятых/невалидных позиций и минимальные forward/side clearance.
- [~] Добавлены автоматические тесты границ зоны, запрета заблокированных кандидатов и выбора направления.
- [ ] Получить новую опубликованную сборку, снять 30/30 и индивидуально проверить все JPG. До этого камеры НЕ ПРИНЯТЫ.

**Критерий приёмки:** 30/30 кадров соответствуют назначенным зонам и показывают осмысленный уличный ракурс. Ноль камер в чужой зоне, внутри геометрии или направленных непосредственно в стену. Высота 1,72 м подтверждена манифестом.

### Этап 2. Полноценная геометрия улиц и кварталов

- [x] Проведён аудит исходной геометрии: 8 жилых фасадов и 4 коммерческих корпуса уже создаются процедурно; 58 фоновых зданий не равны 58 полноценным street-level фасадам.
- [~] Четыре коммерческих фасада расширены до более детальных storefronts: отдельные входные двери, верхние/боковые окна, откосы, подоконники, перемычки, витрины, signage и HVAC на крышах.
- [~] Добавлены два каменных арочных прохода на въездах в сервисные аллеи; runtime audit теперь должен показывать `archPortals: 2`.
- [~] Существующие 3D кварталы, жилые фасады, пожарные лестницы, гаражи и skyline сохранены.
- [ ] Визуально проверить опубликованные панорамы и крупные планы; проверить, что арки действительно проходимы и не пересекаются с коллизиями. Геометрия не принята до этой проверки.

**Критерий приёмки:** с уровня игрока видна непрерывная городская среда, а не набор отдельных коробок на пустом фоне. Детали фасадов читаются на крупных планах; здания отличаются архитектурой и материалами. Счётчики сопровождаются визуальными доказательствами.

### Этап 3. Материалы, дождь, лужи и освещение

- [ ] Развести визуально мокрый асфальт и отдельные лужи.
- [ ] Сделать отражения в лужах читаемыми, локальными и зависящими от поверхности; убрать сплошной чрезмерный блеск дороги.
- [ ] Сохранить холодную синюю атмосферу после дождя и тёплое оранжево-медное свечение горизонта.
- [ ] Улучшить материалы кирпича, дерева, металла, стекла и дорожного покрытия без однообразного повторения текстур.
- [ ] Проверить освещение окон, фасадов, фонарей и глубину теней на мобильном устройстве.
- [ ] Сделать крупные планы дороги/луж, фасадов, дверей и окон для визуальной приёмки.

**Критерий приёмки:** лужи визуально отличаются от асфальта и дают читаемые отражения; материалы различимы; сохранена заданная цветовая атмосфера.

### Этап 4. Производительность без потери качества

- [~] Проверено по исходникам: статическая геометрия объединяется по материалу и пространственным ячейкам 36 м; GLB не принудительно активируются вне камеры; мобильный режим не запускает дорогой planar reflection pass.
- [ ] Снять воспроизводимую исходную базу в одинаковой сцене/устройстве: средний FPS, 1% low (если доступен), frame time P50/P95, разрешение, GPU/CPU нагрузка и число видимых объектов.
- [ ] Проверить spatial batching: объединять геометрию по пространственным ячейкам, не создавать гигантские bounds, сохранять frustum/occlusion culling.
- [ ] Проверить все импортированные GLB: лишние активные объекты, материалы, текстуры, тени, коллизии, размеры и повторяющиеся ресурсы.
- [ ] Удалить принудительную активность объектов вне камеры, если она не нужна; подтвердить, что невидимые объекты не остаются постоянно в render set.
- [ ] Внедрить LOD для дальних зданий, автомобилей и мелких объектов; ближние фасады не упрощать.
- [ ] Сократить дублирование материалов/текстур и корректно учитывать GPU-память. Нулевой расчётный объём памяти считать ошибкой аудита, а не нулевым потреблением.
- [ ] Профилировать тени, освещение, прозрачность и overdraw; оптимизировать по измерениям, не вслепую.
- [ ] Проследить цепочку размеров: CSS/viewport, render target, аппаратный масштаб, canvas и экспорт JPG. Не допускать размытия, растягивания или искусственного снижения исходного разрешения отчёта.
- [ ] Сохранить фотоотчёт 960×540. Не снижать качество картинки ради FPS без явного согласования.
- [ ] Повторить замеры в тех же условиях после оптимизации и приложить сравнение до/после.

**Критерий приёмки:** минимум 30 FPS в сопоставимом сценарии на целевом устройстве; цель 40–50 FPS. Это критерии, а не обещание. Разрешение и визуальная чёткость не хуже исходной базы. P95 frame time и условия теста опубликованы рядом с FPS.

### Этап 5. Регрессионная и игровая проверка

- [ ] Убедиться, что управление, загрузка, редактор и игровой экран не сломаны.
- [ ] В режиме редактора боты полностью отключены: `activeBotCount: 0`, `botModelsLoaded: false`, `botAIEnabled: false`.
- [ ] Проверить отсутствие зависания загрузки и понятный статус длительных операций.
- [ ] Проверить коллизии, проходимость улиц/арок, отсутствие провалов и застреваний.
- [ ] Сверить runtime-аудит с фактической сценой; не принимать одни счётчики вместо кадров.

### Этап 6. Публикация и окончательная приёмка

- [ ] Собрать и запустить все автоматические тесты.
- [ ] Опубликовать сборку и проверить именно опубликованный URL после очистки/обновления кеша.
- [ ] Получить новую матрицу 30 JPG в 960×540 и проверить каждый кадр.
- [ ] Получить панорамы города и крупные планы фасадов, дверей, окон, луж и автомобилей.
- [ ] Получить runtime JSON, FPS и P95 frame time с указанием устройства, разрешения, сцены и условий теста.
- [ ] Сверить опубликованную сборку с commit SHA и манифестом отчёта.
- [ ] Только после всех проверок перевести соответствующие пункты в **[x] СДЕЛАНО И ПРОВЕРЕНО**.

## Обязательный формат журнала прогресса

После каждого рабочего цикла обновлять таблицу ниже в этом же документе. Не удалять историю: добавлять дату, commit SHA, сборку, доказательства и изменения статусов.

| Этап | Статус на момент создания | Что требуется для закрытия |
|---|---|---|
| 0. Восстановление базы | [x] СДЕЛАНО | JSON, 30 JPG и контактный лист найдены; контактный лист визуально проверен |
| 1. 30 камер | [~] В РАБОТЕ | Код и unit tests прошли CI; требуется новая 30/30 съёмка и индивидуальная визуальная приёмка |
| 2. Геометрия города | [~] В РАБОТЕ | Фасадные детали и 2 арки опубликованы; требуется визуальная/коллизионная приёмка в игре |
| 3. Материалы и свет | [ ] НЕ СДЕЛАНО | Крупные планы дороги/луж/фасадов |
| 4. Производительность | [~] В РАБОТЕ | Spatial batching/GLB culling проверены; измерения FPS/P95 и дальнейшая оптимизация ещё не выполнены |
| 5. Регрессии | [~] В РАБОТЕ | Все автоматические CI-проверки пройдены; runtime/gameplay/коллизии ещё не проверены на устройстве |
| 6. Публикация и приёмка | [~] В РАБОТЕ | Сборка опубликована; свежая матрица 30 JPG, FPS/P95 и визуальная приёмка ещё отсутствуют |

## Правило продолжения в новом чате

1. Найти этот документ в `main` по пути `docs/WG2_1_CITY_CAMERA_PERFORMANCE_ROADMAP_2026-11-29.md`.
2. Прочитать его полностью, затем открыть связанные документы:
   - `docs/WG2_CAMERA_CITY_PERFORMANCE_2026-11-29.md`
   - `docs/WG2_MASTER_REQUIREMENTS_AND_IMPLEMENTATION_2026-11-29.md`
3. Проверить текущий HEAD, актуальную опубликованную сборку, свежие отчёты и реальные файлы.
4. Сопоставить фактическое состояние с таблицей прогресса. Не доверять статусам без подтверждения.
5. Пропускать только пункты **[x]**, у которых есть конкретные доказательства и актуальный commit/build.
6. Продолжать с первого незакрытого пункта. Не повторять уже принятые изменения и не подменять реализацию переписыванием документа.
7. После каждого цикла обновить этот roadmap: статусы, что именно изменено, что проверено, что не удалось проверить, commit SHA, URL сборки и ссылки на отчёты.
8. Не сообщать «готово», пока опубликованная версия не прошла критерии. Если визуальных JPG или замеров нет — статус остаётся незакрытым.
9. В ответе пользователю давать только актуальную опубликованную версию игры и, если идёт проверка, ссылку на конкретный процесс/отчёт. Не отправлять список коммитов вместо ссылки на игру.

## Журнал изменений

### 2026-11-29 — создание основного плана

- Зафиксирован анализ WG 2.0 от 15:33:53 и исходные показатели.
- Выделены семь последовательных этапов реализации и приёмки.
- Все этапы оставлены незакрытыми: наличие более раннего source-кода не доказывает, что проблемы отчёта 15:33:53 исправлены в опубликованной сборке.
- Следующее действие: восстановить актуальную базу и перейти к этапу 1 — системе 30 камер.


### 2026-11-29 — первый цикл реализации WG 2.1 (PR #176)

- Восстановлена фактическая база: исходный отчёт 15:33:53 и все 30 кадров найдены; контактный лист просмотрен. Он подтверждает, что предыдущая версия камеры действительно часто смотрела в фасады/стены.
- Исправлена логика выбора ракурса: ячейки 5×6 имеют собственные границы; камера не может перескочить в соседний сектор. Радиус поиска увеличен до 11,5 м, выбор направления учитывает боковой просвет и минимум 14 м видимого коридора.
- Съёмка теперь fail-closed: если зона не имеет безопасного ракурса, отчёт прерывается и не помечает плохой кадр успешным.
- Добавлены тесты для локальных границ, blocked candidates и выбора направления; CI запускает также `map-report-pipeline.test.mjs`.
- Коммерческие фасады получили отдельные входные двери, глубину окон, боковые окна, подоконники, перемычки, вывески и rooftop HVAC.
- Добавлены два service-alley arch portals; runtime audit считает созданные порталы, а не фиксирует ноль.
- Обновлены cache keys HTML/engine/pipeline/map и build identity до `2026-11-29-wg2-camera-city-perf-r3`.
- Изменения собраны в PR: https://github.com/desdesyo/CSS-Bot-Community/pull/176
- Последний commit ветки на момент записи: `aa1b5db55b16eb108553b165e58709458c0af5bc`.
- Проверка GitHub Actions: run `46245302873` (WG 2.0 Map Validation) и `46245302914` (CSSBC Core CI) запущены; результаты ожидаются.
- **Не принято:** новая 30-камерная матрица, визуальное качество фасадов/арок, мобильный FPS/P95, runtime collision и опубликованная сборка. Не заявлять, что игра уже исправлена.


### 2026-11-29 — PR #176 принят и опубликован

- PR #176 успешно объединён в `main`: merge commit `ad2fd2baab72a4aa15a375a078a8dea5af522a61`.
- GitHub Actions на PR: WG 2.0 Map Validation — **success** (run 46245457226); CSSBC Core CI — **success** (run 46245457234).
- GitHub Actions на main: WG 2.0 Map Validation — **success** (run 46245498405); SOLO Engine V2 source checks — **success** (run 46245498435); CSSBC Core CI — **success** (run 46245498357).
- Публикация GitHub Pages — **success**, run 46245498390. Build, все тесты, requirements ledger и загрузка CC0 model library прошли.
- Опубликованный source commit: `ad2fd2baab72a4aa15a375a078a8dea5af522a61`; build id: `2026-11-29-wg2-camera-city-perf-r3`.
- **Что это доказывает:** изменения находятся в main, проходят автоматические проверки и попали в успешный Pages deploy.
- **Что это НЕ доказывает:** что все 30 новых ракурсов уже удачны, что фасады/арки визуально приняты, что арки свободно проходимы, что FPS вырос до 30–50 или что качество рендера не ухудшилось. Для этого нужен свежий runtime-отчёт из опубликованной игры и замер на целевом мобильном устройстве.
- Следующее действие пользователя: открыть опубликованную игру, нажать «ОТПРАВИТЬ 30 СНИМКОВ» и загрузить новый отчёт; затем проверить 30 отдельных JPG и runtime-показатели. Не закрывать этап 1/2/4/5/6 до этих доказательств.


### 2026-11-29 16:21 +07:00 — визуальная приёмка r3 провалена, начат r4

- Найден свежий полный отчёт logs/30/2026-11-29T09-19-59-207Z-map-ground-report-mx1moqnb.json: 30/30 JPG, каждый 960×540, отдельные файлы и контактный лист.
- Все 30 индивидуальных кадров просмотрены. Формальные camera accepted 30/30 и positionClear 30/30 не соответствуют визуальному результату: камеры №3, 6, 11, 20 и 30 упираются в глухие стены; №17 и 25 смотрят в тесные проходы; №27 почти полностью чёрный; №1/5 перекрыты деревом/столбом; №2/4/29 загромождены передним планом.
- В том же отчёте HUD показывает 8 FPS, render scale 1.0, 425 active meshes, 1326 total meshes, 149 текстур / 114 GPU textures. estimatedBytes=0 — дефект аудита: код читает несуществующий InternalTexture.getSize().
- r4 кэширует мировые bounds мешей, проверяет AABB и точные пересечения, использует 8 направлений, повышает минимальный обзор до 18 м и боковой просвет до 2.2 м. Камера остаётся внутри своей ячейки; при отсутствии годного ракурса отчёт завершается ошибкой, а не принимает стену.
- Добавлены mobile distance-LOD для импортированных объектов; во время 30-кадровой съёмки LOD ориентируется на временную камеру отчёта. Исходное разрешение 960×540 и render scale не понижаются.
- Добавлены окна на задних и боковых фасадах жилых зданий и задних фасадах коммерческих корпусов; снижена широкая зеркальная засветка асфальта, сохраняя более сильное отражение отдельных луж.
- Добавлен rolling 30-second performance audit: FPS, P50/P95/P99 frame time, 1% low, render target, scaling, active/total meshes. Исправлен расчёт оценки GPU-текстурной памяти.
- Статус не принят: нужны CI, новая опубликованная сборка, свежие 30 JPG и повторная индивидуальная приёмка. FPS 30+ на Redmi 12 нельзя заявлять без нового замера.


### 2026-11-29 20:00 +07:00 — цикл локальной доработки 30 видов и тяжёлых участков (PR #180)

- Восстановлены последние пользовательские данные: полный 30-кадровый отчёт, четыре bug reports и gameplay diagnostics за 19:32–19:37 +07.
- Подтверждено, что ручные камеры в отчёте — утверждённые пользовательские точки. В этой реализации их координаты/направления не меняются и не проходят автоматическую переоценку.
- Добавлен `engine/v2/wg2-view-remediation.mjs`: все 30 точных camera anchors; каждый кадр запускает отдельный луч в реальную геометрию сцены, на найденную глухую кирпичную/каменную поверхность добавляется открытая каменная рамка-рельеф. Результат каждого номера попадает в runtime audit: hit / shared surface / unresolved. Геометрия создаётся до static batching.
- Добавлен отдельный register `docs/WG2_1_30_VIEW_REMEDIATION_REGISTER_2026-11-29.md` с индивидуальными выводами/задачами для всех 30 кадров и общими критериями по фасадам, аркам, дорожному покрытию, пропсам, растительности и оверлеям.
- По bug report о пересечении зданий найдено геометрическое пересечение гаражей при z=±17 с боковыми стенами cross-shop корпусов. Позиции гаражей перенесены на z=[-34,-22,22,34], clearance проверяется регрессионным тестом.
- По жалобе на глянцевый тротуар: roughness мокрого гранита повышен 0.24→0.36, mobile clearcoat снижен 0.34→0.12; puddle water остаётся наиболее отражающей поверхностью.
- По gameplay diagnostics установлено: 532 frame samples / 39.8 s; average render 72.15 ms; при повороте камеры active meshes растут примерно с 187–203 до 330–468, render time достигает 116–155 ms и FPS падает до 5–8. Update time в основном ниже 10 ms. Это view-dependent render load, а не AI/update-loop stall.
- Для мобильного режима сохранены силуэты skyline, но снижена субпиксельная детализация дальних окон до 1/3, уменьшено число дальних fire escapes, четыре hero-tree GLB оставлены, остальные четыре заменяются низкомешевыми процедурными деревьями; четыре дальних импортированных skyline GLB отключены только на mobile.
- Исправлена идентификация сборки в gameplay log: `2026-11-29-wg2-30-view-remediation-r3`; cache keys index/engine/map обновлены.
- Создан PR: https://github.com/desdesyo/CSS-Bot-Community/pull/180 (ветка `wg2-30-view-local-remediation`).
- Источник последних изменений на момент записи: `c4bb91140225543ac3be2aa50b09b1cd90f9e810`.
- Ранее для этой ветки успешно прошли четыре CI checks; после финального ray-pickability/cache r3 изменения запущена повторная PR-проверка, её результат ещё требуется подтвердить.
- **Не закрывать:** фактическое покрытие 30 ray hits, новая матрица 30×960×540, визуальная приёмка каждого места, FPS/P95/P99/1% low на Redmi 12, runtime-проходимость арок и окончательная Pages deployment. Не объявлять 30/30 визуально исправленными по unit tests.


### 2026-11-29 20:05 +07:00 — отдельная правка парковой скамьи (view 13)

- Сопоставлен пункт №13 30-кадрового register с кодом парковой зоны.
- Причина: мобильный режим использовал импортированный `modular_street_seating` GLB с uniform scaling по горизонтальному bounding span; на пользовательском ракурсе сиденье визуально выглядело сплющенным.
- На mobile импортированная скамья заменена локальной конструкцией: пять досок сиденья, три доски спинки, ножки, боковые кронштейны, подлокотники и опорные пластины. Доски включены в static batching. Desktop GLB не затронут.
- Runtime audit теперь выводит `proceduralBenches` и `mobileBenchMode`.
- Cache/build identity обновлены до `2026-11-29-wg2-30-view-remediation-r8`.
- Визуальная проверка вида №13 и FPS после замены остаются обязательными; source change не считается визуальной приёмкой.

- Финальная cache/build-версия для следующего runtime-теста: `2026-11-29-wg2-30-view-remediation-r8`; все дальнейшие измерения привязывать к этому build ID.

- Final photo-provenance version: `2026-11-29-wg2-30-view-remediation-r8`; all 30 view records carry their exact source JPG path from the uploaded 30/30 report.

- Report identity unified across map, gameplay and issue attachments at `2026-11-29-wg2-30-view-remediation-r8` to prevent stale-build ambiguity.


### 2026-11-29 21:29 +07:00 — user rejection of low-resolution scaling; latest full-route diagnostics

- User feedback: latest renderer change is unacceptable: image looks blurred/upscaled ("like bad Skype"), and FPS did not improve materially. Treat this as a confirmed visual-quality regression and failed performance iteration.
- Latest gameplay report: `logs/logs/2026-11-29T14-29-34-489Z-v2-mx1xqvfd-game-diagnostics.json`, commit `c1d750bdc69e3e0d028c3f95605d1631b6fcce7a`, build `2026-11-29-wg2-30-view-remediation-r9`, 93.3 seconds, Redmi 12 / Android 14 / Yandex Browser, viewport 895×393 CSS px, DPR 2.75.
- Renderer actually fell to scale 0.48, hardware scaling 2.0833 and canvas 429×188. This is the direct cause of the soft/blurred image. The earlier "native mobile render target" wording does not match the observed runtime state.
- 1,236 frame samples: average 38.41 ms (~26 FPS), P50 28.9 ms, P95 133.6 ms, P99 182.7 ms, max 246.1 ms; 547 frames >50 ms, 538 >100 ms. Average render 30.27 ms, P95 render 123 ms.
- Route evidence: 86 visited cells / 868 walkable (9.9%); 232 saved route points. This is a real moving-player route, not a static screenshot.
- Dense views repeatedly show ~380–626 active meshes with ~110–167 ms render time and 7–8 FPS. Lighter views around 134–224 active meshes reach ~31–43 FPS. The dominant next target is view-dependent rendering cost, not further lowering output resolution. The earlier known high-FPS location is not representative of the whole map.
- Next mandatory implementation order:
  1. Stop/revert the 0.48 adaptive-resolution behavior for normal gameplay; keep at least 1.0 CSS-viewport render scale and no hidden blur/upscale.
  2. Profile the route's worst camera anchors and identify expensive meshes/submeshes, draw calls, triangles, material switches, alpha-tested foliage/transparent overdraw and texture uploads/memory.
  3. Optimize those exact locations with tight spatial batches, tested LODs/impostors for distant geometry, compatible material/texture atlases and foliage overdraw control; preserve near-player detail and all approved 30 views.
  4. Capture CPU update and render/GPU timings separately, with post-render active-mesh/draw-call counters and camera pose. The latest log confirms update/render counters need to be compared per sample, not inferred from FPS alone.
  5. Repeat the identical player route and camera turns at the same output dimensions; compare per-segment P50/P95/P99, worst sustained FPS and hitch counts, plus matching screenshots.
- Acceptance: no visible resolution degradation; stable 40 FPS is still the required target across the complete map. Do not declare success from a single open area or a best-position reading.


### 2026-11-29 — Research-backed Babylon.js/WebGL engineering standard (mandatory for next implementation)

Research sources reviewed: Babylon.js official scene optimization and instrumentation docs, octree docs, instance docs, Scene Optimizer docs, MDN WebGL best practices, Babylon KTX2 texture guidance. The research is translated into project-specific requirements in `docs/WG2_BASELINE_AND_AGENT_RULES.md` §15.

Confirmed main-source audit:
- `engine.js` loads Babylon Engine and currently wraps `scene.render()` with CPU wall-clock timing, but does not yet collect the full Babylon EngineInstrumentation/SceneInstrumentation counters.
- `engine-core.mjs` adaptive mobile scale minimum is 0.48 and the engine applies it with hardware scaling; this explains the low-resolution upscale. Keep this rejected behavior out of normal gameplay.
- `wg2-map.mjs` static merge uses material + 18 m X/Z cell. Treat 18 m as an experiment, not a universal optimum; compare multiple sizes using actual draw calls, bounds and route metrics.
- `wg2-model-library.mjs` distance-based model enabling is culling, not multi-level LOD. Implement actual high/medium/low or impostor tiers for far models.
- Static world matrices are frozen after map batching; retain for immutable meshes only.
- Mobile runtime map textures are generated through DynamicTexture; audit duplication, creation/upload hitches and GPU memory; evaluate KTX2/Basis compression for final assets.
- Mobile disables the desktop planar-reflection pass; preserve this unless a targeted mobile experiment proves a bounded alternative.

Next implementation sequence (do not skip measurement):
1. Pin Babylon.js and loader to one tested exact version.
2. Add optional, low-overhead EngineInstrumentation + SceneInstrumentation and structured per-camera profiling, with GPU timing capability detection and CPU/GPU distinction.
3. Run the current build at native viewport dimensions; capture baseline for the full player route and all 30 camera anchors.
4. Profile the worst 3–5 views; identify whether the limiting factor is draw submission/active-mesh evaluation, vertex cost, fragment/overdraw, texture bandwidth, shader compilation or memory/GC.
5. Benchmark static batch cell sizes and bounds (include current 18 m as control); test octree selection for static geometry; compare draw calls and culling, not mesh count alone.
6. Convert repeated static props to hardware/Thin Instances where compatible; author real LOD tiers for imported models rather than on/off distance culling.
7. Audit PBR/material variants, clearcoat, texture duplication, DynamicTexture generation, alpha-tested foliage, glass, rain and wet surfaces; atlas and KTX2-compress where validated.
8. Optimize CPU/gameplay mechanics separately: spatial queries, pooling, staggered noncritical AI/ambient work, fixed-step simulation and lifecycle cleanup.
9. Repeat identical route/camera/action benchmark with unchanged resolution and quality; compare visual captures and all performance counters.
10. Update map-authoring templates so every new building, prop, effect and mechanic has geometry, draw-call, pixel-overdraw, memory and CPU budgets before implementation.

Do not jump directly to implementation of every technique: each one is a hypothesis to test. Keep or revert it based on the same-device route measurements. Record negative experiments to prevent repeated guesswork.


## Implementation checkpoint — 2026-11-29

Committed first code pass: restore mobile render scale floor to 1.0 (no 48% downscale), pin Babylon.js/glTF loader to 7.54.3, add SceneInstrumentation and EngineInstrumentation counters to performance reports, and expose a mobile-only static selection-octree A/B mode through `?sceneIndex=octree`. Default remains `baseline` pending evidence. The new report distinguishes CPU update time, CPU render wall time, scene active-mesh evaluation, render-target time and GPU frame time where supported.

**Next device experiment:** run the existing route and all 30 views once in default mode and once with `?sceneIndex=octree`, with identical resolution and actions. Compare P50/P95/P99, CPU update/render, active-mesh evaluation, GPU time (if available), active meshes and the 30 images. Only then choose the default index mode and proceed to batch-cell-size / instance / true-LOD experiments. The implementation is not yet device-accepted and does not claim that the 40 FPS target has been reached.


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
