# Успешные опорные сборки — по версиям

Срез на 2026-12-05. Ниже — подтверждённые успешные GitHub Actions runs из последних 100 запусков. Успех отдельного workflow не означает, что вся игра визуально принята или опубликована.

| Commit | Успешный workflow | Run | Значение как опорная версия |
|---|---|---:|---|
| `b731dde4` | CSSBC Core CI | [47486814960](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47486814960) | Последняя проверка core |
| `b731dde4` | WorldForge Pipeline | [47486814940](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47486814940) | Последняя проверка WorldForge |
| `b731dde4` | WorldForge native modeler geometry tests | [47486814888](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47486814888) | Геометрические тесты модельера |
| `b731dde4` | WorldForge Offline Assets Smoke | [47486814878](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47486814878) | Offline assets smoke |
| `b731dde4` | Poison River and City V3 Map Tests | [47486814839](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47486814839) | Последний успешный map test |
| `5cab73f7` | CSSBC Core CI | [47486429850](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47486429850) | Предыдущая опорная core-версия |
| `5cab73f7` | Poison River and City V3 Map Tests | [47486429906](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47486429906) | Предыдущая опорная map-версия |
| `4334b9e2` | CSSBC Core CI | [47485917679](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485917679) | Core прошёл, несмотря на падение UI audit и publish |
| `4334b9e2` | SOLO Engine V2 source checks | [47485917698](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485917698) | Source checks прошли |
| `4334b9e2` | WG 2.0 Map Validation | [47485917743](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485917743) | Map validation прошла |
| `4334b9e2` | Poison River and City V3 Map Tests | [47485917800](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47485917800) | Map tests прошли |

## Принцип отбора
Опорная версия определяется не числом успешных workflow, а полным набором обязательных проверок на одном SHA, отсутствием незакрытых критических ошибок и подтверждением опубликованного runtime. Нельзя смешивать успешный core одного SHA с успешным map test другого SHA и называть это единой успешной сборкой.
