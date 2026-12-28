# PR-KB-07 — источники, достоверность, нерешённое
Источник: desdesyo/pamyat, WORLD_FORGE/POISON_RIVER_KB/07_SOURCE_SCOPE_AND_AUDIT_LEDGER.md @ ae90e02
Дефекты — 06, правила достоверности — 00.

## Что проверил ChatGPT (не я)
57 bug-JSON, 8 обзоров/30 камер, 27 диагностических логов (по метаданным и выборкам), 2 манифеста скриншотов, 1 named point. Картинки по одной не открывались: при воспроизведении дефекта открыть 3–5 нужных.
Каталог `logs/REPORTS_CATALOG.json` (ветка `feature/solo-engine-v2`): 230 записей; старая проза говорит 231 — расхождение не решено. Полные формулировки: pamyat `WORLD_FORGE/POISON_RIVER_GAME_EVIDENCE_INDEX.md`.

## Достоверность
- A: отчёты с `mapId: poison-river` — 01.12 `mx4trn21`; 02.12 `mx6ahrln, mx6aiq9d, mx6akh12, mx6alkdb, mx6amrrb, mx6ankti, mx6ap5qd` (прицеливание — вне карты); `logs/map-problem-points/poison-river.json`.
- B: старые `SOLO: Wet Ground` — уроки качества. C: оружие, HUD, управление, City V3, общий движок. U: пустые и неясные заметки.
- Три скриншота 28.12 (17:19:38, :50, :54) в `main/logs/` не привязаны к дефекту — разобрать отдельно.

## Старое, не использовать
- Все 8 обзоров/камер: `mx01tds8, mx0595fr, mx07m3lo, mx0glkkj, mx2913jd, mx2yq8h2, mx43cb1u, mx4udv6t` (последние два — City V3). Нужен новый 30-камерный отчёт после реализации.
- v1/v2: A/B на западном/восточном берегах, подводный тоннель, диагональная река.
- `docs/POISON_RIVER_SPEC.md` (профиль гор; оси — где согласуются), `POISON_RIVER_10_ITERATION_PLAN.md`, `POISON_RIVER_COMPLETION_PLAN.md`. Порядок работ — `POISON_RIVER_CLAUDE_TASKS.md` и `POISON_RIVER_PROD.md`. Указания коммитить в MAIN игнорировать.
- `POISON_RIVER_GEOMETRY_QA.md` и `POISON_RIVER_GAMEPLAY_ACCEPTANCE.md` — чек-листы, где не спорят с контрактом.
- `mapStats.geometry.passed: true` соседствовал с застрявшими ботами, `navNodes: 0`, коллизией портала и низким FPS — флаги проверять отдельно.

## Нерешённое
- Реальный масштаб 1000×2000.
- Такт урона воды (см. 04).
- Расхождение 230/231.

## Что учесть в коде перед работой (проверено мной на MAIN, 29.12)
- `engine/v2/poison-river-worldforge.mjs`: `orientation` и `bounds` объявляют метры (стр. 13–14); переправы в локальных координатах (мост x=−58); id `right-mountain-tunnel` — старое имя сухого тоннеля под насыпью. По источнику, локальный диапазон около ±82/±88.
- Метку «meters» и id жёстко проверяют `engine/v2/poison-river-map.test.mjs` и `engine/v2/engine.test.mjs`. Менять только вместе с доказанным transform этапа 0, не заменой строки.
- Модуль используют также `engine/v2/engine.js`, `poison-river-workbench.html`, `tools/poison-river-browser-smoke.test.mjs`, `tools/solo-map-photo-audit-contract.test.mjs`, `tools/ui-smoke.mjs`.
