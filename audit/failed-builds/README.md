# Неуспешные сборки — архив аудита

Срез GitHub Actions на 2026-12-05. Это индекс запусков, а не копии бинарных артефактов: оригинальные логи и artifacts остаются в GitHub Actions по ссылкам ниже. Включены все 20 запусков со статусом failure из первой страницы API (последние 100 запусков). Отменённые запуски перечисляются отдельно, потому что cancellation не равна ошибке теста.

| Run ID | Workflow | Commit | Диагностика |
|---:|---|---|---|
| [47485917687](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485917687) | Publish SOLO Engine V2 | `4334b9e2` | Сборка публикации завершилась failure; точная причина требует лога. |
| [47485917656](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485917656) | SOLO browser interface audit | `4334b9e2` | UI-аудит завершился failure; точная причина требует лога. |
| [47485289209](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485289209) | Poison River and City V3 Map Tests | `afe574b6` | Проверить runtime smoke и геометрию. |
| [47485289169](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485289169) | SOLO Engine V2 source checks | `afe574b6` | Проверить источник/контракты тестов. |
| [47485289164](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485289164) | WG 2.0 Map Validation | `afe574b6` | Проверить валидатор карты. |
| [47485234762](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485234762) | Publish SOLO Engine V2 | `f5f866ec` | Сборка публикации failure. |
| [47485234731](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485234731) | WG 2.0 Map Validation | `f5f866ec` | Валидация карты failure. |
| [47485234722](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485234722) | SOLO Engine V2 source checks | `f5f866ec` | Source checks failure. |
| [47485234712](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485234712) | Poison River and City V3 Map Tests | `f5f866ec` | Map tests failure. |
| [47485231532](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485231532) | Poison River and City V3 Map Tests | `b7d77ff1` | Map tests failure. |
| [47485227935](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485227935) | Poison River and City V3 Map Tests | `f5f9bde1` | Map tests failure. |
| [47485146555](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485146555) | SOLO Engine V2 source checks | `7d12e76a` | Source checks failure. |
| [47485146517](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485146517) | Publish SOLO Engine V2 | `7d12e76a` | Publish failure. |
| [47485146446](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485146446) | WG 2.0 Map Validation | `7d12e76a` | Map validation failure. |
| [47485146440](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485146440) | Poison River and City V3 Map Tests | `7d12e76a` | Map tests failure. |
| [47485140865](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485140865) | Poison River and City V3 Map Tests | `c3f91c3c` | Map tests failure. |
| [47485137482](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485137482) | Poison River and City V3 Map Tests | `f190a00d` | Map tests failure. |
| [47485051225](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485051225) | Publish SOLO Engine V2 | `3c9acfb8` | Publish failure. |
| [47485051215](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485051215) | Poison River and City V3 Map Tests | `3c9acfb8` | Map tests failure. |
| [47485041769](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485041769) | Poison River and City V3 Map Tests | `d1d56fe3` | Map tests failure. |

## Уже извлечённые первопричины из логов
- UI-аудит: тест обращался к кнопке `#cameraModeQuick`, перекрытой canvas/слоем HUD; попытка клика завершалась timeout. Отдельный сценарий был изменён на клавишу F3.
- Source checks: тест HUD требовал старый cache query `20261205-noclip-camera-r1`, тогда как актуальная страница уже использовала другой идентификатор версии. Это рассинхронизация теста и HTML.
- Poison River visual workbench: проверка получила `sky:false`; в то же время runtime geometry report сообщал `sky.passed:true`. Это противоречие в диагностике, требующее проверки реального scene graph.
- Для остальных строк выше первопричина намеренно не выдумана: требуется разбор полного job log и точного упавшего шага.

## Правило
Каждый запуск получает отдельную карточку с job log, commit SHA, failed step, первопричиной, исправлением и повторным прогоном. Failure и cancelled учитываются раздельно.
