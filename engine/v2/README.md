# SOLO: WG 2.0 — актуальная сборка

Обновлено: 2026-11-30.

## Единственный источник релиза

- Публикуемая ветка: `main`.
- Игровая точка входа: `engine/v2/index.html`.
- Единственная активная игровая карта: Poison River · Stage 1.
- Параметры `?map=...` и устаревшие значения выбора карты в localStorage не переключают игровой runtime на другие карты.
- Старые ветки `feature/**`, `fix/**`, `backup/**`, `rollback/**`, `deploy/**`, `preview/**` и промежуточные `release/**` сохраняются для истории, но не являются источниками публикации.
- Старый preview-публикатор отключён. Единственный Pages-публикатор — `.github/workflows/publish-solo-engine-v2.yml`.

## Что входит в текущую сборку

### Карта Poison River · Stage 1
- Единственная карта, доступная в игровом меню и по умолчанию в релизном runtime.
- Сохраняются авторский рельеф, река и водопад, тоннель, мост, лес, лабораторный комплекс, окружение и игровые маршруты.
- Старые City V3, Stable WG2 и legacy Poison River builders остаются в репозитории как исторический исходный код, но больше не доступны игроку через меню или `?map=`.

### Меню и интерфейсы
- Кинематографичный экран загрузки с обложкой и индикатором прогресса.
- Компактное меню с вкладками «Играть», «Карты», «Настройки», «Диагностика».
- Вкладка «Карты» показывает только Poison River · Stage 1. Выбор других карт отключён; устаревшие URL-параметры и localStorage не могут изменить активную карту.
- Отдельная проверка портретной и альбомной ориентации телефона; элементы меню не должны обрезаться.
- Настройки чувствительности обзора, FOV и мини-карты.
- Диагностика: запись игрового лога, JSON-экспорт, подготовка отчёта об ошибке и обзор карты.
- Редактор геометрии карт доступен только отдельной страницей `map-workbench.html`; он не встроен в игровой runtime. Отдельно в игре доступен инструмент ручной расстановки 30 камер: 5×6 зон, высота 1,72 м, ограничение 6 м от центра зоны, локальное сохранение, переход к сохранённой точке и экспорт JSON. На ПК панель открывается клавишей F6; на телефоне — кнопкой в HUD. Визуальный отчёт снимает 30 независимых JPEG 960×540 с точных позиций, формирует контактный лист и JSON-манифест. Дополнительно сохраняется отдельный кадр активной вьюмодели 960×540 и диагностика источников освещения/неба. Для отправки отчёта в GitHub нужен Fine-grained token с Contents: Read and write; экспорт раскладки JSON на устройство токена не требует.

### Арсенал и вид от первого лица
- Выбор стартового оружия только в главном меню: нож, пистолет, винтовка.
- Старые кнопки переключения оружия внутри раунда удалены.
- Вьюмодели M4, 9-мм пистолета и боевого ножа подключены к системе выбора оружия.
- По умолчанию включены процедурные анимированные руки. Rigged GLB рук включён в пакет, но оставлен в отдельном preview-режиме до калибровки правильной позы удержания оружия.

### Звук
- Подключены звуковые профили выстрелов винтовки и пистолета.
- После выстрела работает затухающее эхо с задержкой и фильтрацией.
- Отдельная акустика помещений пока не включена: она запланирована после появления игровых интерьеров.

## Текущие ограничения — не выдавать за готовые функции

- Poison River · Stage 1 — единственная активная игровая карта. Для Stage 1 используется отдельный облегчённый матч с одним вражеским AI-бойцом. Физический тест производительности на Redmi 12 и 30-минутный thermal soak ещё не подтверждены.
- Rigged GLB рук пока не является моделью по умолчанию; используются процедурные руки.
- Автоматический браузерный прогон использует программный WebGL-рендерер. Его FPS не является замером производительности на реальном телефоне.
- Звуки выстрелов в помещениях не реализуются до появления помещений.

## Проверки перед публикацией

Публикация блокируется при любой ошибке. Обязательные проверки:

1. Синтаксис и unit-тесты движка.
2. Звуковой движок и затухающее эхо.
3. Отчётный конвейер карты.
4. Poison River · Stage 1: геометрия, рельеф, вода, лес, маршруты и игровые коллизии.
5. Наличие и тестирование GLB-ресурса рук.
6. Браузерная проверка ПК, мобильного портрета и мобильного альбомного режима.
7. Проверка загрузочного экрана, меню, выбора оружия, настроек, логов, отсутствия редактора в игре, доступности отдельной страницы workbench и видимого неба по пикселям игрового кадра.

Успешный CI не заменяет отдельную визуальную приёмку карты и замер производительности на реальном устройстве.


## Poison River — рабочая карта Stage 1

- Спецификация: [`docs/POISON_RIVER_SPEC.md`](../../docs/POISON_RIVER_SPEC.md).
- Отдельный просмотр геометрии: [`poison-river-workbench.html`](./poison-river-workbench.html).
- Исходник и проверки: `poison-river-map.mjs`, `poison-river-map.test.mjs`.
- Poison River · Stage 1 подключена к игровому runtime как единственная активная карта. Исторический legacy runtime `?map=poison-river` больше не выбирается. Геометрия включает лесную промышленную зону, реку и водопад, гору с тоннелем, мост, переправы и объекты A/B. После браузерной проверки обязательна ручная проверка движения, коллизий и производительности на устройстве.

## Tactical cover

Critically wounded bots (48 HP or lower) periodically evaluate nearby collision-backed cover candidates. A position is accepted only when it is walkable, reachable through the navigation grid, and blocks the target line of sight. Candidates are scored by travel distance and preferred engagement distance. Bots retain a short last-seen target while moving into cover, hold briefly once concealed, then return to their normal combat loop. The runtime emits `bot-cover-selected` events for QA; this is a first tactical-cover layer, not a complete suppression/peek system.


## Squad suppressive fire

When a soldier is hit by an enemy bot projectile or melee attack, it records the attacker's last known world position. Living teammates can use that report for up to 2.4 seconds and within 24 metres to fire a short, position-held suppressive response. This is not omniscient target tracking: it uses a timestamped position report generated by an actual hit. Reports reset between rounds and emit acquisition/fire telemetry.


## Playable map selection

Only Poison River · Stage 1 is exposed by the live game selector and is the only map built at runtime. City V3, Stable WG2 and legacy Poison River cannot be selected; their builders remain in the repository but are not called by the active release boot path. Map-editor mode remains disabled in the normal game.


## Character asset sources and runtime policy

- Six skinned soldier variants (four male, two female) and shared Biped idle/walk/run clips are loaded from the CodeLove Rigged Professions / Character Animations libraries under the MIT license. Exact source URLs and attribution are recorded in `ASSET_CREDITS.md`.
- The browser acceptance suite requires all six model variants and all three shared clips to load; a silent procedural fallback is not considered visual acceptance.
- The game keeps procedural fallback only for resilience when the upstream host is unavailable. This fallback is not the target visual quality.
- The existing local `fps-arms-rigged.glb` is now requested by default for the first-person viewmodel, with an explicit `?viewmodel=procedural` diagnostic override. Its original provenance/license still requires separate verification before redistribution.
- The external CodeLove host is a runtime dependency. A future self-hosted mirror must preserve the embedded MIT copyright/license notice and pass the same asset and performance checks.


## Poison River (main runtime integration)

Poison River · Stage 1 is the only selectable game world. It uses the shared player, weapon, combat and round runtime with terrain-aware movement, one authored hostile bot, A/B objectives, bridge/tunnel crossings and the central jump route. The legacy Poison River WorldForge builder remains in the repository but is not selected or built by the active release runtime.


## Redmi 12 performance investigation

- Detailed implementation brief: [`REDMI12_POISON_RIVER_STAGE1_PERFORMANCE_TASK_2027-01-01.md`](../../docs/REDMI12_POISON_RIVER_STAGE1_PERFORMANCE_TASK_2027-01-01.md).
- The brief ranks the mobile rendering bottleneck candidates, requires separate CPU/GPU timing and repeated A/B measurements, and prohibits reducing visual quality as a shortcut.
