# Состояние проверок

Обновлено: 2026-12-07. Это индекс проверок, а не заявление, что все перечисленные сценарии сейчас зелёные.

## Общие правила

- Перед задачей проверять актуальные GitHub Actions runs для текущего HEAD `main`.
- В таблицу вносить только завершённые runs с фактическим conclusion и ссылкой.
- `queued`/`in_progress` обозначать как ожидающие, не как успех.
- Отдельно указывать unit, integration, visual, deploy/live и device проверки.

## Последние результаты

| Проверка | Run / commit | Результат | Что доказано / ограничение |
|---|---|---|---|
| Offline Assets Smoke #641 | [47738103620](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47738103620), `5f29f446` | **failure** | Control landscape passed: 9 natural categories, 398 placements, no asset/path issues, 12/16 estimated draw calls. Blue modeler direct TEC-9 audit failed из-за чтения устаревшего metadata triangleCount=0; actual UI сообщал 2076 tris. GLB handoff был skipped. |
| Offline Assets Smoke #642 | [47746560384](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47746560384), `532e3ca6` | **in_progress** | Проверяет исправленное измерение rendered mesh indices; итог не подтверждён. |
| WorldForge Pipeline #1818 | [47746560323](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47746560323), `532e3ca6` | **in_progress** | Regression suite ожидает завершения. |

## Остальные критерии

- GLB category/geometry/provenance handoff: не подтверждён новым успешным run; #641 не дошёл до этого шага.
- Cottage 14-view QA и offline cat regression: #641 пропустил из-за раннего падения modeler step.
- Poison River published/runtime QA: проверять отдельными runs; результат не выводить из control-landscape smoke.
- Redmi 12 physical FPS: не измерен; headless browser не является физическим устройством.

## Формат записи нового результата

- Workflow/run ID и URL:
- Commit SHA:
- Conclusion:
- Jobs/steps:
- Artifacts/screenshots изучены:
- Что именно доказано:
- Что не доказано:
- Следующая проверка:

См. подробный журнал: `WORLDFORGE_REMASTER_PROGRESS.md`.
