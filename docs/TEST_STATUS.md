# Состояние проверок

Обновлено: 2026-12-07. Только фактические результаты; незавершённые runs не считаются успехом. Проверенный кодовый HEAD: `7e448456`.

## Последние результаты

| Проверка | Run / commit | Результат | Что доказано / ограничение |
|---|---|---|---|
| Offline Assets Smoke #642 | [47746560384](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47746560384), `532e3ca6` | **failure** | Blue Modeler smoke прошёл: TEC-9 direct launch, UV painting, browser errors 0. Natural GLB handoff завис на ожидании кнопки «ПЕРЕДАНО КАРТОГРАФУ» до 90 секунд. End-to-end handoff не доказан. |
| WorldForge Pipeline #1818 | [47746560323](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47746560323), `532e3ca6` | **success** | Выбранная regression suite прошла; не доказывает художественное качество или handoff. |
| WorldForge Pipeline #1825 | [47748603190](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47748603190), `772b9227` | **success** | Регрессия после разделения structural QA и художественной оценки. |
| Native Modeler tests #50 | [47748604012](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47748604012), `772b9227` | **success** | Acceptance tests на честные QA-метки и подключение reference critic прошли. |
| WorldForge Pipeline #1828 | [47748672616](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47748672616), `01afbc3c` | **success** | Pipeline прошёл с threshold-параметром critic и тестом тёмного силуэта. |
| WorldForge Pipeline #1829 | [47748734134](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47748734134), `2f0a14f2` | **success** | Pipeline прошёл после добавления обратимого UV bake UI. |
| WorldForge Pipeline #1830 | [47748744398](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47748744398), `b4e5479c` | **success** | Pipeline прошёл после фильтрации скрытых мешей в QA/export. |
| Native Modeler tests #51 | [47748664504](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47748664504), `bfa79c0d` | **failure** | Ошибка acceptance assertion: тест ожидал вызов critic без threshold, после изменения кода появился `{threshold:10}`. Продуктовый browser smoke в этом run не был пройден. Исправленный assertion записан в `d6f702a7`; повтор #55 завершился success. |
| Native Modeler tests #55 | [47748775486](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47748775486), `d6f702a7` | **success** | Повтор после исправления threshold-aware critic assertion прошёл. |
| WorldForge Pipeline #1832 | [47748775436](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47748775436), `d6f702a7` | **success** | Pipeline прошёл после подключения Reference Critic, dark-silhouette threshold и UV bake contract. |

| WorldForge Pipeline #1834 | [47749011171](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47749011171), `44aafc32` | **success** | Контракт multi-view GLB handoff и сохранение provenance прошли. |
| Native Modeler tests #56 | [47749011138](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47749011138), `44aafc32` | **success** | Multi-view handoff contract test прошёл. |
| WorldForge Pipeline #1835 | [47749055022](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47749055022), `9007314f` | **success** | Regression suite после добавления UV bake browser-smoke assertions прошла. |
| Offline Assets Smoke #653 | [47749055055](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47749055055), `9007314f` | **pending** | Browser smoke с обратимым UV bake и natural GLB handoff ожидает запуска/результата. |

| WorldForge Pipeline #1840 | [47758210276](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47758210276), `906108c0` | **success** | Production Agent routing + specialist regex correction прошли regression pipeline. |
| WorldForge Pipeline #1841 | [47758428688](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47758428688), `9a30bc65` | **success** | Production Agent contract suite прошла после добавления UV bake compatibility fixture. |
| Native Modeler tests #58 | [47758058916](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47758058916), `49343724` | **failure** | Выявлена ошибка regex-границ для TEC-9 specialist; исправлено в `906108c0`, последующие Pipeline #1840/#1841 прошли. |
| Offline Assets Smoke #654 | [47757895093](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47757895093) | **failure** | UV bake smoke запускался на TEC-9, чьи защищённые материалы намеренно несовместимы с bake; заменено на известный совместимый UV0 PBR fixture в #658. |
| Offline Assets Smoke #657 | [47758210296](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47758210296), `906108c0` | **in_progress** | Browser run до fixture correction; не использовать как финальную приёмку. |
| Offline Assets Smoke #658 | [47758428692](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47758428692), `9a30bc65` | **pending** | Browser run с совместимым UV0 PBR fixture; ожидает результата. |

| WorldForge Pipeline #1843 | [47759293496](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47759293496), `44d26043` | **success** | Исправление DynamicTexture source extraction прошло regression pipeline. |
| WorldForge Pipeline #1844 | [47759309986](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47759309986), `c3264572` | **success** | UV baker cache-bust update прошёл regression pipeline. |
| WorldForge Pipeline #1845 | [47759331656](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47759331656), `7e448456` | **success** | UV DynamicTexture acceptance assertion прошёл. |
| Native Modeler tests #60 | [47759331647](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47759331647), `7e448456` | **success** | Native acceptance tests прошли. |
| Offline Assets Smoke #659 | [47759007765](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47759007765), `98e55419` | **failure** | Тест выявил `drawImage` error: Babylon internal source wrapper не является CanvasImageSource; исправлено в #1843. |
| Offline Assets Smoke #660 | [47759293577](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47759293577), `44d26043` | **in_progress** | Browser re-run после DynamicTexture source fix. |
| Offline Assets Smoke #661 | [47759309885](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47759309885), `c3264572` | **pending** | Browser re-run после cache-bust; ожидает выполнения. |

## Открытые проверки

- Offline Assets Smoke #651: [47748744462](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47748744462) — ожидает результата; head SHA `b4e5479c`, перед последним исправлением теста.
- TEC-9 telemetry mismatch: UI 2,076 vs actual rendered indices 1,740 — не исправлено.
- UV atlas bake: наличие UI и unit/contract coverage не равно подтверждённому браузерному round-trip; требуется отдельный runtime smoke.
- Reference critic: измеряет только один фронтальный силуэт при наличии изолированного исходника. Не измеряет semantic correctness, материалы или художественное сходство.
- Artistic acceptance: отдельно не выполнена.
- Redmi 12 physical FPS: не измерен.

## Формат новых результатов

- Workflow/run ID и URL:
- Commit SHA:
- Conclusion:
- Jobs/steps:
- Artifacts/screenshots:
- Что доказано:
- Что не доказано:
- Следующая проверка:

См. `WORLDFORGE_REMASTER_PROGRESS.md` и `WORLDFORGE_GTA6_QUALITY_AUDIT.md`.

## 2026-12-07 — MFG/P90 validation status

| Change | Evidence at check time |
|---|---|
| P90 authored module, blue-modeler integration, MFG gate, planner/tests and docs committed to main | Commits present; latest SHA at implementation check 5e8215d16a39054b5603da62e0fb89ccc893e395 |
| WorldForge Pipeline on latest SHA | No run was visible from the commit-run lookup at check time; not verified |
| Node syntax/unit tests | Not run in this environment; pending CI |
| Browser modeler smoke / P90 visual review | Not run; TinyFish browser run could not start because its separate wallet balance was -$0.70; pending |
| GitHub Pages deployment / live URL | Not verified |
| P90 MFG acceptance | IN_PROGRESS; final publication is intentionally blocked by missing stage evidence |

The P90 model is an inspectable candidate, not a finished game-ready asset. A green unit test alone will not close the visual or pipeline gates.


## 2026-12-07 — Executable MFG workbench implementation

| Change | Evidence / limitation |
|---|---|
| Added `worldforge-mfg-workflow.mjs` and tests | Method routing, actual UV0/PBR inspection, quadratic Low Poly operation, IndexedDB mesh snapshots and geometry fingerprints are implemented; CI pending |
| Blue modeler MFG Workbench | Real buttons added for reference confirmation, Blockout/High Poly snapshots, Low Poly generation/toggle, UV0 validation, Base Color+ORM bake and PBR inspection; browser smoke pending |
| MFG acceptance | Now reads actual stage evidence and uses a separate post-export GLB round-trip gate; no metadata-only pass |
| Known capability gaps | UV overlap/seams/padding/texel density not yet validated; true Normal/AO bake absent; full Subdivision/Boolean suite not implemented; final MFG acceptance intentionally remains blocked |
| Latest implementation commit at doc update | `e3a618a1ee47a8afc9d2ee671497891095901743`; verify the newest Actions run and live Pages deployment separately |

Do not interpret a queued or green unit-test run as browser, artistic, or deployment acceptance.


## MFG Production Agent execution chain

- Registered executable MFG tools in the blue modeler and added them to P90/TEC-9/AK-74/MP5A3 plans.
- Agent verifies approved references and preserved source versions, then creates Low Poly, validates UV0, bakes Base Color+ORM and inspects PBR before preflight.
- User approvals remain manual; all other listed operations are agent-executed.
- Normal/AO bake remains unavailable, so MFG preflight cannot yet pass. CI for the current tool-chain integration is pending.

## 2026-12-07 — Persistent shared-project / semantic control smoke

| Check | Run | Result | What it proves / limitation |
|---|---|---|---|
| Read-only shared-project viewer and semantic aliases | [47845869908](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47845869908) | **success** | Opened saved project v1 in read-only mode; alias «обойма» resolved to «Магазин»; latest version open and inspect succeeded. Does not prove production asset quality. |
| Object-relative coordinate frame and surface label | [47846708526](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47846708526) | **success** | Browser smoke completed with no browser errors; restore state, set model frame, place label on actual left-side geometry, describe/inspect and persist project succeeded. |
| Direct Control Bridge contract and workflow | [47847663976](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47847663976) | **success** | Workflow completed successfully after semantic optional-axis metadata fix. |
| Newest Direct Control Bridge attempt | [47848091552](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47848091552) | **success** | Completed successfully on code head `755b07b3`; persistent control workflow run finished. |
| WorldForge Pipeline | [47847797453](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47847797453) | **success** | Regression suite passed on its own head SHA; verify relationship to current main before treating it as latest-head coverage. |
| Native modeler geometry tests | [47847797269](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47847797269) | **success** | Geometry test suite passed on its own head SHA; not a visual/artistic acceptance. |
| Offline Assets Smoke | [47847797254](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47847797254) | **failure** | Browser/runtime smoke failed; inspect run logs before treating asset pipeline as accepted. |

- Saved smoke project catalog currently identifies `wf-smoke-project` at version 4. It remains a test fixture, not a finished production model.
- Built-in object library preservation is a required invariant; the smoke workflow uses a separate shared project.
- Live GitHub Pages deployment and physical Redmi 12 visual/FPS acceptance were not verified in this check.




### Follow-up status refresh

- Direct Control Bridge [47848091552](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47848091552): **success** (code head `755b07b3`).
- Offline Assets Smoke [47847797254](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47847797254): **failure** (code head `a56c3729`). Runtime smoke is not accepted; investigate the failure separately.
- Poison River visualizer publication [47847797149](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47847797149): **success** (code head `a56c3729`); unrelated to WorldForge acceptance.

## 2026-12-07 — New TEC-9 authoring and visible browser render

| Check | Run / commit | Result | What it proves / limitation |
|---|---|---|---|
| First independent TEC-9 geometry creation | [47850544654](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47850544654), task `tec9-new-master-r1` | **success** | 12 new authored meshes created in a blank WorldForge workspace; 8 semantic components tagged; GLB and project version 1 persisted. No preset was opened. |
| First task attempt | [47850322980](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47850322980) | **failure — resolved** | Control-test file had a syntax error. Test was corrected; the next direct-control run passed all contract tests. No model commands ran in this failed attempt. |
| Render readiness and clipping diagnosis | [47852153150](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47852153150) | **success** | Confirmed GLB restore, WebGL2 scene readiness and model meshes. Diagnostic found the model outside the camera frustum because the near clip plane was 1 m. |
| Near-plane fix and visible render | [47852377324](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47852377324) | **success** | Camera fit lowers near plane; 14 active meshes appeared in the viewport, browser errors 0. |
| R2 component-junction refinement | [47852608382](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47852608382) | **success** | Saved version 2 with magazine/grip collars and repositioned external parts; browser errors 0. |
| R3 receiver and exterior refinement | [47852918527](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47852918527) | **success** | Saved version 3; 16 meshes, 3,136 triangles, 15 semantic mesh records; 17 active scene meshes in the browser render; browser errors 0. |
| WorldForge Pipeline | [47852359765](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47852359765), code head `cdb100c4` | **success** | Regression pipeline passed for the control, material, and camera-fit code changes. |
| Native modeler geometry tests | [47852359712](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47852359712), code head `cdb100c4` | **success** | Geometry test suite passed. |
| Offline Assets Smoke | [47852359715](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47852359715) | **pending at last check** | Separate asset pipeline smoke remains open; it does not negate direct-control model persistence, but prevents claiming full MFG acceptance. |

- R3 is an inspectable authored prototype, not a finished or user-approved game asset.
- Artistic acceptance, full UV island/seam/texel-density validation, complete MFG pipeline acceptance, and live Pages deployment were not established by these runs.

| Published shared-project Pages build | [47853469139](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47853469139), release SHA `06d225fe` | **deploy success; live verify in progress at last check** | Static Pages artifact includes the new shared project; the dedicated live R3 viewer smoke is part of the verify-live job and must finish before claiming live acceptance. |
