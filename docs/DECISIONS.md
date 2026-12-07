# Зафиксированные технические решения

Добавлять сюда только устойчивые решения, влияющие на будущую работу.

1. **MAIN — единственная релизная ветка.** GitHub Pages публикует только проверенный `main`; остальные ветки не являются источником релиза. Подробности: `RELEASE_CHANNELS.md`.
2. **Не дублировать существующие инструменты.** Перед разработкой искать текущую реализацию и тесты; расширять их, если это соответствует архитектуре.
3. **Состояние проекта хранится в репозитории.** Документация состояния и прогресса обязательна; контекст чата не является источником истины.
4. **Зелёный CI не равен полной приёмке.** Визуальное качество, реальное устройство, опубликованный сайт и интеграционные сценарии требуют своих доказательств.
5. **Не ослаблять проверки ради прохождения.** Исправлять первопричину и добавлять регрессионное покрытие.
6. **Не выдавать предположение за факт.** Статус каждой задачи должен соответствовать реально доступным commit/test/deploy/evidence.
7. **WorldForge modeler is a persistent workspace, not a per-model rebuild.** Keep one stable blue-modeler entry point. New/edited user assets live in separate shared projects with versioned snapshots; never overwrite or replace the built-in object library as a side effect of a model task.
8. **Shared model review is non-destructive.** The user may open a saved project/version in read-only viewer mode at any time and orbit/zoom it. Viewing must not mutate geometry, editor state, or the active production task. Review comments identify semantic component IDs/aliases (for example, magazine/обойма), not vague screen coordinates.
9. **Model changes are semantic and geometry-grounded.** The assistant must resolve the named component, inspect its current geometry and model coordinate frame, then perform the requested edit on that component/surface. Surface labels must use the model's declared coordinate frame and actual geometry, never camera-relative guessing.
10. **Assistant-directed authoring, not placeholder automation.** Shared production projects are controlled through the explicit command bridge; autonomous production-agent execution and placeholder primitives are blocked by default. Procedural/blockout geometry is allowed only when explicitly requested and clearly marked.
11. **Every accepted model change is a saved version with evidence.** Persist snapshots separately, retain version history, and report which version was changed and which checks actually passed. A smoke-test project is not a finished production asset; built-in library preservation is mandatory.
