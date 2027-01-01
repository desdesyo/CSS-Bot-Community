# SOLO — действующая Библия инструкций

**Версия:** 1.1 · **Дата:** 2026-12-31 · **Статус:** обязательный источник правил для всех моделей ИИ и всех автоматизированных агентов, работающих с репозиторием.

## 1. Правило приоритета
Этот документ — единый индекс и точка входа. Перед любой задачей в репозитории исполнитель обязан прочитать этот файл и связанные с задачей первоисточники ниже. Если старый документ противоречит этому файлу или более позднему прямому поручению пользователя, действует более позднее прямое поручение пользователя и настоящая Библия. Исторические документы не удалять: фиксировать их устаревание явно.

## 2. Пользовательские инструменты и модели
- Единственная пользовательская среда для всех 3D-моделей — синий универсальный модельер: `engine/v2/worldforge-reference.html`.
- Любая модель (ручка, вилка, оружие, машина, старые и новые объекты) должна быть доступна в этой общей среде. Не создавать отдельные пользовательские viewer-страницы под отдельные модели.
- Пользователь должен иметь возможность вращать, приближать, осматривать, редактировать и проверять модели в единой среде.
- Картограф — только внутренний инструмент ассистента для карт, высот, ландшафта, дорог и размещения. Не предлагать пользователю открыть его, не давать его ссылку как пользовательский инструмент и не требовать от пользователя действий в нём.
- Передача готовой модели картографу выполняется ассистентом внутри рабочего процесса и не меняет единую пользовательскую точку входа.

## 3. Постоянная процедура перед работой
1. Проверить актуальный `main`, последние коммиты и относящиеся к задаче отчёты/загрузки.
2. Прочитать `docs/SOLO_ERROR_REGISTER.md` и найти похожие ошибки до изменения кода.
3. Прочитать соответствующий тематический стандарт и тесты; не делать выводов по одному фрагменту.
4. Установить причину, записать гипотезу и доказательства, затем менять код.
5. Проверить исходный дефект и регрессии. Не ослаблять проверки ради зелёного CI.
6. Для визуальных моделей проверить реально отрендеренный объект, силуэт, материалы, детали и ракурсы; тест геометрии не заменяет визуальную приёмку.
7. Не заявлять, что опубликовано/готово/исправлено, пока это не подтверждено результатами.
8. Сохранять историю и исправления в `main`, если пользователь не разрешил иную ветку. Не ломать рабочие части интерфейса и игры.

## 4. Канонические документы
- Общие правила репозитория и выполнения: `AGENTS.md`.
- Реестр подтверждённых ошибок и повторяемых решений: `docs/SOLO_ERROR_REGISTER.md`.
- ТЗ и архитектура Error Intelligence: `docs/SOLO_ERROR_INTELLIGENCE_TZ_2026-11-30.md`.
- Общий стандарт разработки SOLO: `docs/SOLO_WG_DEVELOPMENT_STANDARD.md`.
- Визуальный стандарт интерфейса: `docs/UI_VISUAL_SPEC.md`.
- Стандарт модельера и запреты на примитивный мусор: `engine/v2/worldforge-modeling-standard.md`.
- Архитектура модельера/картографа с актуальным пользовательским разграничением: `engine/v2/AUTHORING_TOOLS_SEPARATION.md`.
- Журнал взаимодействия с WorldForge: `engine/v2/WORLDFORGE_INTERACTION_LOG.md`.
- Карта/ландшафт и агентские правила WG2: `docs/WG2_BASELINE_AND_AGENT_RULES.md`.
- Исполнительное задание Poison River: `docs/POISON_RIVER_CLAUDE_TASK_CURRENT.md`.
- Единственный актуальный мастер требований Poison River: `docs/POISON_RIVER_MASTER_CURRENT_2026-12-31.md`. Старые спецификации, концепции и acceptance-файлы — исторические; не использовать их как активные требования.
- Приёмка текущих моделей: соответствующий файл в `engine/v2/modeling-jobs/`.

## 5. Независимость от выбранной модели ИИ и запуск Claude /go
GitHub является постоянным источником истины для инструкций проекта. Ни одна модель ИИ не должна полагаться только на собственную память, резюме диалога или переключаемый уровень интеллекта. При начале каждой новой сессии/задачи агент должен загрузить этот документ и связанные файлы из актуального `main`. Если модель не имеет доступа к GitHub, она должна честно сообщить, что не может подтвердить актуальную редакцию, и не выдавать догадки за действующие правила.

Для короткой команды Claude `/go` единственный актуальный указатель — `docs/POISON_RIVER_CLAUDE_TASK_CURRENT.md` в последнем `main`. Claude обязан перечитать этот файл при каждом `/go`, проверить Task ID и ACTIVE status и выполнить только первый незавершённый этап. История чата и старые task/handoff файлы не могут переопределять этот указатель. После завершения этапа Claude обновляет статус этого же файла и только затем переходит к следующему этапу. Текущий активный Task ID: `SOLO-WG-AK74-PLAYER-THEN-BOTS-20270101`.

## 6. Обновление Библии
Любое новое постоянное поручение пользователя, которое меняет архитектуру, workflow, критерии приёмки или запреты, должно быть добавлено сюда и в профильный документ/AGENTS.md в том же изменении. Не заменять историю реестра ошибок: добавлять новые записи в конец.


## 7. WorldForge mobile interface pattern (2026-12-03)
- The universal blue modeler uses a full-screen 3D viewport with a bottom collapsible tool drawer. Default state is collapsed: only the tool name and a right-pointing arrow are visible; no tool controls are visible. Tapping the header expands the drawer to approximately half the viewport, changes the arrow to point down, and exposes a vertically scrollable tool panel. Tapping again collapses it.
- The fullscreen control must remain visible in the top-right overlay, immediately below the Verts counter. It must not be hidden inside the bottom drawer.
- Do not modify the in-game HUD when changing the WorldForge modeler UI.
\n\n## 8. Transfer accepted visual feedback into future modeling\n- A user acceptance score and explicit visual notes are training criteria for subsequent assets. Preserve accepted assets when the user says not to revise them.\n- Fit every local detail to the actual cross-section of its host surface; rings/ribs must not float or exceed the host diameter. Apply the dimensional-fit rules in `engine/v2/worldforge-modeling-standard.md`.\n

## 9. Mandatory assistant interaction with Error Intelligence and CI
- Every repository request starts by loading this Bible, AGENTS.md and the active task/spec. Consult relevant error-register cards, known-errors.json and matching incidents.jsonl entries. For narrowly scoped tasks, retrieve only matching records/ranges instead of dumping entire large registries; never skip relevant Error Intelligence. Conversation memory is not a substitute for current GitHub state.
- Search exact failure signatures and related tests before code changes. If new, record first; if repeated, attach the new run to the existing record and mark regression. Never skip the register.
- Trace every failed Actions run to its failed job and first actionable step using full logs/artifacts. Separate proven cause, hypothesis and noise; never diagnose from generic exit code.
- Maintain three linked records: append-only JSONL incident, structured known-error entry and human-readable register card. Preserve attempts and link exact fix commit and exact successful verification run.
- The same failing test/scenario must pass on the corrected commit. Browser, visual, deployment and live checks require their own evidence.
- Batch related edits; inspect concurrency groups and active/pending runs before pushing. After pushing, verify the latest surviving run uses latest main SHA.
- Generated-file workflows using GITHUB_TOKEN must have a trusted workflow_run release/QA follow-up that checks out current main.
- Every status states exact changes, registry IDs, passed checks, remaining failures/pending checks and latest tested/deployed SHA. Never claim more than the evidence.
- Validate structured registry records against the real CLI schema before commit; every known-error record requires a sources array (use an empty array when no external source was consulted).


## 10. Обязательная база обучения WorldForge (2026-12-04)

- Перед каждым созданием, переработкой и приёмкой модели загружать `engine/v2/worldforge-learning-system.mjs` и `engine/v2/worldforge-modeling-standard.md`.
- Использовать восемь контрольных кейсов: ключ, пенёк, ручка (положительный пример), табличка SOLO:WG, монитор, колесо, бутылка и кошка. Исходные модели защищены; обучение не означает их перезапись.
- Переносить универсальные правила между классами объектов. Повтор известного дефекта — регрессия генератора/пайплайна.
- До переработки фиксировать принятые свойства; после — проверять их сохранение. Нельзя устранять блики ценой потери цвета, улучшать кольцо ценой потери масштаба или улучшать фронт ценой разрушения задней геометрии.
- Пользовательские замечания записывать структурированно: объект, категория, наблюдение, ожидаемый результат, серьёзность и применимые rule IDs. Не терять замечания после перезагрузки модельера.
- Learning gate является частью визуального QA и экспорта. Его отчёт сохраняет blockers, warnings, matched rules и обязательность ручной семантической приёмки.
- IndexedDB feedback store — локальное долговременное хранение в этом браузере; проектные постоянные правила должны также фиксироваться в GitHub. Это не переобучение весов нейросети.


- Дополнительное правило WorldForge: не сводить визуальную непрозрачность к alpha. Для органических объектов проверять металлический блеск, roughness, отражения, толщину и непрерывность оболочки; при пользовательском замечании о полупрозрачном виде проводить отдельную визуальную проверку даже при alpha=1.

## 11. Mandatory MFG hard-surface game-asset pipeline (2026-12-07)

- The controlling workflow for hard-surface game props is the MFG pipeline recorded in `engine/v2/worldforge-modeling-standard.md` section 17, based on https://render.ru/ru/MFG/post/24876.
- Required order: reference intake -> high-poly blockout -> high-poly primary forms/detail -> low-poly from the preserved source -> UV unwrap and validation -> baking -> PBR texturing -> final render/export and round-trip inspection.
- Temporary primitives are allowed only as editable blockout aids; they must be replaced by authored final geometry. The prohibition on primitive-only final assemblies remains active.
- Remove the legacy generic planner behavior that rejects every creation request as "from-scratch unavailable" when a supported authoring specialist exists. Supported specialists must create an inspectable candidate and route through the ordered MFG gates. Unknown objects with no implemented authoring specialist may still be blocked with a concrete capability reason.
- An incomplete MFG stage blocks final publication and DONE status, not creation or inspection of an in-progress candidate. Never fabricate stage evidence or claim documentation alone implements a missing tool.
- P90 is the first required end-to-end MFG test asset. It is a non-functional exterior game prop only. Current P90 status must be read from its code, modeler QA report and latest Actions run; the current initial candidate is not yet a finished game-ready asset.
- MFG gate applies to P90, TEC-9, AK-74 and MP5A3. The blue modeler remains the sole user-facing modeling environment.


### 11.1 Executable MFG workbench behavior (2026-12-07)

- MFG is an executable workflow in the blue modeler, not a documentation-only checklist. The page loads `worldforge-mfg-workflow.mjs` and exposes real actions: reference-set confirmation, geometry snapshots, separate Low Poly generation, UV0 inspection, Base Color/ORM bake and PBR material inspection.
- Reference approval requires at least two locally stored images and an explicit user confirmation. Do not treat a URL string or a non-empty reference count alone as approved evidence.
- Blockout and High Poly Master snapshots store actual vertex/index/normal/UV arrays in IndexedDB. The High Poly snapshot must have a different geometry fingerprint from the preserved Blockout; copying the same geometry cannot pass.
- Low Poly is a separate Babylon mesh set generated with the Quadratic simplifier. A missing simplifier, failed callback, zero output, or no triangle reduction is a hard failure; never substitute the original mesh and call it Low Poly.
- UV0 inspection reads the actual mesh buffers and checks presence, vertex count, finite values, 0..1 bounds and degenerate UV triangles. It does not yet prove island overlap, seam quality, padding or texel density; these remain open requirements.
- The current atlas baker outputs Base Color and ORM only. It does not create a true high-to-low tangent-space Normal map or geometric AO map. The MFG acceptance gate therefore remains blocked until those required bake outputs are implemented and inspected; do not relabel ORM defaults as AO or normals.
- PBR inspection reads actual Babylon PBRMaterial instances and their parameters/textures. It is technical validation, not artistic approval.
- Final export acceptance runs only after the preflight stages and a separate GLB export/re-import round-trip. The final gate must use the same active model and fresh evidence.
- The MFG method router distinguishes hard-surface, organic/sculpt and reference-driven polygonal approaches. Photogrammetry is not claimed: the current multi-view visual hull is not photogrammetry, and any unavailable method must remain explicitly unavailable.
- Do not claim that this first implementation provides a full Blender-equivalent Subdivision/Boolean/sculpting suite. Use the existing authored mesh and editing tools where available; missing operations remain implementation work.


### 11.2 Production Agent executes MFG tools (2026-12-07)

The MFG stage sequence is now registered as real Production Agent tools, not merely visible UI actions: `verify_mfg_references`, `verify_mfg_blockout`, `verify_mfg_high_poly`, `create_mfg_low_poly`, `validate_mfg_uv`, `bake_mfg_textures`, `inspect_mfg_pbr`, then preflight audit, GLB publication, final round-trip audit and acceptance. P90, TEC-9, AK-74 and MP5A3 plans must include this order. Reference confirmation and source-version approvals remain explicit user actions; the agent must stop if they are absent. The agent itself performs decimation, UV inspection, atlas bake and PBR inspection once approvals exist.


### 11.3 One-request execution and mechanism reuse (2026-12-08)
- Reuse existing workflows and tools before designing replacements. At task start, inspect the current implementation, run state, artifacts and source SHA; do not make the user repeat known setup or decisions.
- The user supplies the goal once. The assistant carries out all feasible planning, control, execution, failure recovery, export, viewer update and verification steps through the existing tools. Do not ask the user to manually relay commands between systems or send repeated “continue/check/save” prompts.
- WorldForge work uses the existing Direct Control Bridge and the single universal blue modeler at `engine/v2/worldforge-reference.html`; no duplicate modeler or per-asset viewer.
- Preserve source/accepted models. TEC-9 R4 is a separate candidate derived from R3, with R3 untouched. Track one candidate ID and exact source SHA through request, modeler execution, export, audit and viewer.
- A command JSON commit or queued/running workflow is not proof of geometry execution. Require acknowledgement, successful operations, actual GLB, re-import/round-trip and a loaded rotatable viewer before reporting “ready”.
- For asynchronous runs, inspect/resume the existing run without asking the user to prompt continuation. If the platform cannot keep/resume execution, state the precise limitation and persist a checkpoint so the next turn resumes rather than restarts.
- Keep one status/checkpoint with completed, active/blocked stages, run URL, SHA, verified artifact and next action. Prefer extending existing state files over creating parallel status files.
- Report only verified results or a concrete blocker; never claim an unverified export/viewer is ready.


## 12. Карта уже существующих механизмов — сначала использовать, не дублировать
Перед любой задачей определить, какой из действующих механизмов отвечает за этап, и продолжить его:
1. **GitHub / MAIN:** актуальный исходный код, коммиты, история, отчёты `logs/`, Actions, артефакты и Pages. MAIN — каноническая ветка продукта; не плодить параллельные версии и не терять незакоммиченные/ожидающие результаты.
2. **Приём пользовательских доказательств:** сначала последние загруженные отчёты, комментарии и изображения; автоматически разбирать JPG/скриншоты и сопоставлять ракурсы. Категории: `Логи`, `Баг`, `30`. При команде «30» обязателен отчёт 30 камер; точки задаёт пользователь, не подменять их выдуманными зонами. CI не заменяет визуальные отчёты пользователя.
3. **Error Intelligence:** `docs/SOLO_ERROR_REGISTER.md`, `known-errors.json`, `incidents.jsonl`; поиск повторов до исправления, регистрация инцидента, сохранение неудачных попыток, проверка схемы и повтор именно упавшего сценария.
4. **GitHub Actions:** учитывать concurrency, активные/ожидающие запуски, trigger SHA, полный лог job и artifacts. Не считать commit через GITHUB_TOKEN триггером следующего workflow без предусмотренного follow-up. Один SHA должен проходить QA → artifact → deploy → live verification.
5. **WorldForge Direct Control Bridge:** команда через существующий control API/inbox → реальное исполнение модельером → подтверждение операций → сохранённое состояние → GLB → round-trip → проверка вращаемого результата. Запуск workflow или JSON-команда сами по себе не доказывают создание модели.
6. **Единая 3D-среда:** пользователь работает только в синем универсальном модельере `engine/v2/worldforge-reference.html`; картограф/workbench — внутренний инструмент ассистента. Не создавать отдельные viewer для каждого объекта.
7. **Моделирование и обучение:** стандарты WorldForge, learning system, защищённые контрольные модели, knowledge base, rework tracker; для hard-surface активировать MFG-последовательность reference → blockout → high-poly → low-poly → UV → bake → PBR → export/round-trip, не заявляя отсутствующие операции готовыми.
8. **Изоляция версий моделей:** новая версия — отдельный candidate ID и отдельные исходники/результаты; R3 остаётся нетронутым при создании TEC-9 R4. Сравнение с оригинальными референсами и визуальная приёмка обязательны.
9. **Карта и игровой runtime:** картографирование отдельно от играбельного Babylon.js FPS. Для Poison River единственные активные источники — `docs/POISON_RIVER_CLAUDE_TASK_CURRENT.md` и `docs/POISON_RIVER_MASTER_CURRENT_2026-12-31.md`. Текущая визуальная цель: сине-зелёная вода, большая гора/водопад/сухой туннель, смешанный осенний лес, сумерки после дождя. Старые требования жёлтой воды и пасмурного серого неба отменены. Проверять реальный игровой runtime, а не только Preview/metadata. Намеренно выключенные во время работы над картой боты не считать регрессией.
10. **Оружие, персонажи и анимация:** использовать отдельную спецификацию viewmodel/character/animation/hit physics; не смешивать first-person и third-person rigs и не подменять реальные модели примитивами.
11. **Публикация и результат:** не объявлять готовность до прохождения нужных gate; проверить конкретный Pages deployment и актуальную версию. Для игры давать фактическую игровую Pages-ссылку; для 3D — единую модельер-среду с нужным candidate. Автоматические тесты, визуальная приёмка и физическое устройство — разные уровни доказательств.
12. **Продолжение между сессиями:** восстановить checkpoint, run ID, SHA, candidate ID, выполненные стадии и последний артефакт; продолжать с первого незавершённого шага, не просить пользователя повторять команды и не запускать всё сначала.


## 13. WorldForge direct-control execution and continuity (2026-12-08)

- The supported assistant-to-modeler execution path is the repository's WorldForge Direct Control Bridge: task JSON in `worldforge-control/inbox/`, the `.github/workflows/worldforge-control.yml` workflow, and `tools/worldforge-control-agent.mjs`. Do not claim a separate external modeler connection or direct control unless an actual execution result confirms it.
- The shared control workflow must use `cancel-in-progress: false`; a new task must never cancel an active geometry operation. GitHub retains only one pending run per concurrency group, so the assistant submits one task per commit, checks active/pending run IDs and SHAs, and waits for that task's terminal run before submitting dependent work.
- The control contract allows at most 24 commands per task. Split larger operations into sequential, independently saved checkpoints. Never bypass the validator or silently drop operations.
- A task is not complete because its JSON was committed or its workflow was queued. Require a completed result JSON with every command successful, no browser errors, a valid exported GLB, and the expected shared-project version/metadata. Inspect the preview before describing visual quality. A cancelled run or missing result is unfinished work.
- Preserve R3 as immutable when authoring TEC-9 R4. Continue from the saved R4 candidate ID; do not overwrite R3 or silently switch to the unrelated R4-independent candidate.
- After a failed/cancelled run, preserve the original task and incident. Retry under a new task ID only after the cause is addressed; do not repeat a successful operation blindly.
