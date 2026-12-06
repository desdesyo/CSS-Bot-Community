# WorldForge Remaster — журнал выполнения

**Команда:** `тз ремастер`  
**Текущий этап:** 1 из 7 — Blueprint Engine  
**Последнее обновление:** 2026-12-06  
**Ветка:** `main`

## Сводка этапов

| Этап | Название | Статус |
|---:|---|---|
| 0 | Аудит архитектуры | Завершён |
| 1 | Blueprint Engine | В работе |
| 2 | Контракты авторов | Ожидает |
| 3 | Scene Assembler | Ожидает |
| 4 | Runtime Adapter | Ожидает |
| 5 | QA и инкрементальные workflow | Ожидает |
| 6 | Контрольный проект | Ожидает |

## Этап 0 — результат

- Создан `docs/WORLDFORGE_REMASTER_AUDIT.md`.
- Инвентаризированы ключевые редакторы, авторы, pipeline, bridge, runtime handoff, тесты и workflow.
- Выявлено отсутствие единого provenance-aware Blueprint между чертежами, картографом, модельером, сборщиком и runtime.
- Зафиксированы текущие рабочие возможности, которые нельзя удалять при миграции.
- Определена безопасная последовательность этапов 1–6.

## Этап 1 — выполненная часть

Коммиты реализации ядра: `cdd0018f0c062bdfbeadd0aa41b9e88df18bb5ab` (модуль), `1398778b0125c9a8baca95d5caf6049f14600a93` (первый набор тестов), `e38731a3a14fca5dc1f29c07d4f9573da0a8443d` (правило явного override), `b6dc1405fb2fa5f05c8c6bac9e1604f52b31c8d5` (тест override).

- Добавлен `engine/v2/worldforge-blueprint.mjs`: Blueprint v1, источники и приоритеты, provenance параметров, конфликты, build-readiness, преобразование координат author XYZ ↔ Babylon XZY.
- Добавлен `engine/v2/worldforge-blueprint.test.mjs`: проверки схемы, происхождения параметров, конфликтов, приоритетов источников и round-trip координат.
- Добавлен `engine/v2/worldforge-blueprint-adapters.mjs`: совместимое преобразование старого cartography plan в Blueprint v1 без удаления legacy-формата и без ложной маркировки сгенерированных координат как пользовательских чертежей.
- Добавлен `engine/v2/worldforge-blueprint-adapters.test.mjs`: проверка преобразования плана, сохранения размеров/целей, provenance и координат.
- `worldforge.html` создаёт черновой Blueprint после сборки картографа, сохраняет его в проект и scene export, а при загрузке проверяет документ через Blueprint validator.
- `worldforge-editor-ui.test.mjs` проверяет интеграцию Blueprint с редактором и сохранением проекта.
- Workflow `worldforge-pipeline.yml` запускает syntax checks и regression tests нового модуля и адаптера.

## Оставшаяся приёмка этапа 1

- Завершить подключение визуализатора чертежей к структурированным источникам/пояснениям и параметрам Blueprint. Текущая итерация подключила только cartography plan и persistence Blueprint.
- Подключить существующий cartography plan и scene document через совместимые адаптеры, не удаляя старые форматы.
- Проверить round-trip на реальных контрольных точках и параметрах карты.
- Получить успешный GitHub Actions run для нового теста.

Первый интеграционный CI run `47607193204` выявил две ошибки в regression assertions Blueprint (explicitOverride и ожидаемое смещение origin по переставленным осям). Исправлено в commit `85a5c4b1a04b1bee2a04cafc31debeeb5a56b323`. Повторный GitHub Actions run `47607279406` завершился **success**: syntax checks пройдены, regression tests — **234/234 passed, 0 failed**.

Этап 1 нельзя считать завершённым до выполнения всех пунктов выше.

## Правило продолжения

Следующий запуск `тз ремастер` продолжает этап 1 с оставшейся интеграции; этап 0 повторно не выполняется, если не изменились его исходные данные.
