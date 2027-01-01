# SOLO / CSS-Bot-Community — реестр ошибок и повторяемых решений

Постоянный журнал подтверждённых сбоев CI, регрессий и диагностических причин. Новые записи добавлять в конец; историю не перезаписывать. Перед исправлением похожего сбоя сначала искать совпадения здесь и проверять, не повторяется ли уже известная причина.

## Карточка инцидента

### ERR-001 — 2026-11-30 — SOLO UI Acceptance: кнопка-глаз не открывает меню отчётов

**Статус:** сбой подтверждён; точная первопричина обработчика ещё не доказана; публикация заблокирована до исправления и повторного прохождения проверки.

**Контекст запуска**
- Репозиторий: `desdesyo/CSS-Bot-Community`.
- Workflow: `SOLO UI Acceptance`.
- Run: [46444808859](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46444808859).
- Job: `browser-audit`, job ID `141939313183`.
- Дата/время: 2026-11-30, 14:57:55–14:58:50 UTC (21:57:55–21:58:50 Красноярск, UTC+7).
- PR: [#209](https://github.com/desdesyo/CSS-Bot-Community/pull/209), ветка `feature/tactical-hud-report-popover-20261130`.
- Проверяемый commit: `570a286dfbb8acd142adc72d6d45606d5d993684`.
- Проверочная среда: Playwright + Chromium headless, desktop-контекст браузерного аудита.

**Наблюдаемая последовательность**
1. Установка Playwright и Chromium прошла.
2. Локальный HTTP-сервер поднялся; единичное раннее сообщение curl о недоступности порта было частью цикла ожидания и само по себе не стало причиной провала.
3. `tools/ui-smoke.mjs` дождался состояния движка `ready`; структурная проверка HUD/меню отчётов прошла до клика.
4. Playwright выполнил `page.locator('#eyeToggle').click()`.
5. После клика `#reportPopup` остался скрытым; тест упал на проверке около строки 51:
   `Error: desktop: eye button did not open the report menu`.
6. Job завершился `failure`, итог — `Process completed with exit code 1`. Загрузка диагностического artifact после ошибки прошла успешно.

**Что известно по исходнику на момент инцидента**
- В `engine/v2/index.html` присутствуют `#eyeToggle` и `#reportPopup[hidden]`.
- Inline-инициализатор рядом с концом HTML должен назначать click-handler кнопке `#eyeToggle`, переключать `popup.hidden` и обновлять `aria-expanded`.
- Наличие DOM-элементов проверкой подтверждено; успешное выполнение обработчика — нет.
- Поэтому пока нельзя объявлять причиной отсутствие DOM-элемента, проблему запуска движка или сетевую ошибку. Точный участок сбоя — цепочка регистрации/выполнения клика и изменения состояния popup.

**Готовый порядок диагностики при повторении**
1. Открыть полный job log и artifact именно упавшего run; не ограничиваться общей строкой exit code.
2. Сверить SHA проверяемого PR и фактический HTML, который отдаёт локальный сервер в Playwright.
3. В браузерном аудите до и после клика снять: `eyeToggle` существует, `reportPopup.hidden`, `aria-expanded`, `document.activeElement`, ошибки страницы/консоли и фактический hit-target кнопки.
4. Проверить, выполняется ли inline-инициализатор, назначен ли click-listener и нет ли второго обработчика/делегирования, которое тут же возвращает popup в hidden. Проверить порядок выполнения скриптов и возможное перекрытие клика.
5. Исправлять первопричину в одном месте: обеспечить гарантированную инициализацию после наличия обоих DOM-элементов, единый обработчик toggle/close и согласованное состояние `hidden` + `aria-expanded`. Не добавлять второй конкурирующий обработчик и не убирать проверку.
6. Усилить регрессионный тест: клик по кнопке должен открыть popup (`hidden === false`, `aria-expanded === "true"`); повторный клик/кнопка закрытия должны закрыть его; проверить desktop и mobile.
7. Запустить полный `SOLO UI Acceptance` на PR. Только после зелёного результата продолжать PR/публикацию. Отдельно подтвердить Pages deployment после merge в `main`.

**Предупреждение о статусе**
- Это подтверждённый отказ UI acceptance, а не подтверждение того, что опубликованная игра уже сломана: PR #209 не был слит в main.
- Не обходить сбой, не отключать тест, не считать один успешный Core CI достаточным для публикации.
- После фактического исправления дополнить эту карточку commit исправления, новым run ID, результатами desktop/mobile и статусом публикации. До этого первопричина считается не закрытой.

### ERR-001 — контрольное расследование 2026-12-01

**Дополнение по полному логу:** повторно проверен job log run [46444808859](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46444808859), job browser-audit (141939313183). Подтверждён точный отказ: tools/ui-smoke.mjs:51, desktop: eye button did not open the report menu. До отказа Chromium/Playwright установились, сервер ответил, движок достиг ready; следовательно, сбой локализован в проверке перехода UI после нажатия, а не в старте движка/сервера. Artifact solo-ui-acceptance-48 был загружен.

**Улучшенный протокол и текущая повторная проверка:**
- В AGENTS.md добавлен обязательный протокол UI Acceptance: сверка DOM с тестом на точном commit, реальное нажатие, проверка конечного состояния и ARIA, цикл открыть/закрыть, снятие pointer lock, desktop + mobile portrait + mobile landscape, отдельный учёт screenshot timeout и запрет ослаблять assertions.
- На PR [#211](https://github.com/desdesyo/CSS-Bot-Community/pull/211), ветка integration/daily-game-update-20261201, commit fb9ce379aa2186a119fec5a6537ebbcd25334202, запущен обновлённый [SOLO UI Acceptance run 46482186778](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46482186778), job browser-audit ID 142072191796.
- Новая проверка расширена до трёх контекстов и проверяет фактическое состояние HUD/панели, доступность инструментов, закрытие popup, camera panel, Poison River CT spawn и standalone workbench.
- Итог run 46482186778: SUCCESS; job browser-audit (142072191796) завершён успешно. Проверен artifact [solo-ui-acceptance-78](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46482186778/artifacts/15409270851), report.json извлечён и прочитан. В отчёте result=passed, fatalErrors=0, consoleErrors=0. Desktop, mobile portrait и mobile landscape достигли ready; проверены вкладки меню и выбор трёх видов оружия. Desktop/mobile HUD, инструменты, панель 30 камер, desktop export, настройки, запись/экспорт логов, standalone workbench прошли assertions. Poison River: геометрия valid=true, 689 meshes; CT spawn подтверждён на x=0, y=1.76, z=59. В settings-logs сценарии реальное нажатие eyeToggle открыло actions, проверены open-state/ARIA/hit-target и закрытие reportsClose. Это подтверждает работу новой реализации, но не доказывает историческую первопричину старого ERR-001: прежний reportPopup был заменён новой моделью actions.
- Ограничение визуальных доказательств: screenshot capture timed out для desktop-03-game и poison-river-ct-spawn; остальные снимки доступны. На mobile-landscape снимке показано 8 FPS в headless SwiftShader CI — это показатель тестового CPU-рендеринга, не измерение FPS на телефоне пользователя. Реальное устройство/GPU остаётся отдельной проверкой.
- После обновления AGENTS.md и реестра запущен следующий [SOLO UI Acceptance run 46483038276](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46483038276) на актуальном head commit ec03d02efc55f8808478ca797408d9b0655cd2cf; job 142075171172 выполняется. Это повторная проверка актуального дерева после изменений документации; не закрывать PR/публикацию до её результата.

## Правило применения реестра

При каждом `Process completed with exit code 1`:
- открыть соответствующий workflow run и failed job;
- извлечь конкретное сообщение ошибки и соседние строки лога;
- сверить branch, commit SHA, тестовый сценарий и окружение;
- проверить этот реестр на совпадающие симптомы;
- зафиксировать новую карточку либо дополнить существующую;
- записать доказанную первопричину отдельно от гипотезы и приложить повторно используемый порядок исправления;
- закрывать инцидент только после повторного успешного теста, не по факту внесения изменений.


### ERR-002 — отчёт 30 камер падает при сборке performance payload (2026-12-01)

**Симптом:** на скриншоте `logs/Screenshot_2026-12-01-01-44-25-249_com.yandex.browser.jpg` браузер показывает: `Отчёт не завершён: Cannot read properties of undefined (reading 'slice')`.

**Контекст:** мобильный браузер, отправка фотоотчёта 30 камер; перед ошибкой пользователь сохранил камеру №30. Скриншоты и последовательность находятся в коммите загрузки `36593da8cebf362ea0c915704c6e130b5446d6af`.

**Подтверждённая первопричина:** объект `state` не содержит поля `performanceSamples`, но построитель JSON отчёта вызывал `state.performanceSamples.slice(-240)`. Это точно соответствует TypeError при формировании отчёта после съёмки. Сборщик уже имеет корректный ограниченный буфер `issuePerformanceRing`.

**Исправление в ветке `fix/wg2-mobile-hud-camera-report-20261201`:**
- JSON отчёта берёт render/performance samples из `issuePerformanceRing`.
- Добавлены `lastP95`, active mesh count, total mesh count, material/texture counts в секундные диагностические samples.
- Добавлен регрессионный тест, запрещающий возврат обращения к отсутствующему `state.performanceSamples`.

**Статус:** source checks прошли в run `46493398225`; обращение к отсутствующему массиву удалено. Осталась обязательная проверка реальной отправки 30-камерного отчёта с Redmi 12 — до неё инцидент не закрывать.

### ERR-003 — кнопка перехода к камере оставляет центральную панель поверх обзора (2026-12-01)

**Симптом:** после нажатия кнопки перехода к сохранённой точке камера перемещалась, но `#cameraPlacementPanel` оставалась открытой и перекрывала центр экрана.

**Подтверждённая первопричина:** `goToManualCamera()` обновляла позицию/поворот камеры, но не закрывала панель, не сбрасывала `aria-expanded` и `window.__SOLO_CAMERA_PANEL_OPEN__`.

**Исправление в ветке `fix/wg2-mobile-hud-camera-report-20261201`:**
- После успешного перехода панель закрывается.
- Сбрасываются `aria-expanded=false` и флаг открытой панели.
- Обновляется миникарта.
- На мобильной панели короткие неоднозначные подписи заменены на «ПЕРЕЙТИ» и «ПРОПУСТИТЬ».

**Статус:** VERIFIED. UI Acceptance run `46493398273` прошёл на desktop и mobile-landscape: после «ПЕРЕЙТИ» панель скрыта, `aria-expanded=false`, флаг панели false, камера перешла в сохранённую позицию `(0, 1.72, 0)`.

### ERR-004 — три кнопки быстрого выбора оружия перекрывают игровую область (2026-12-01)

**Симптом:** в центре экрана отображается полоса из трёх кнопок M4 / 9MM / НОЖ, несмотря на требование убрать эти рамки.

**Подтверждённая первопричина:** инициализация мобильного ввода и `start()` снимали `hidden`, а более поздний CSS задавал `display:flex!important`.

**Исправление в ветке `fix/wg2-mobile-hud-camera-report-20261201`:**
- Полоса остаётся скрытой и недоступной для касаний.
- Переключение оружия остаётся через отдельные кнопки «предыдущее/следующее» и выбор снаряжения в меню.
- Добавлено завершающее правило HUD CSS и регрессионная проверка.

**Статус:** VERIFIED. UI Acceptance run `46493398273` подтвердил `display:none`, `hidden=true`, `aria-hidden=true`; переключение rifle → pistol → rifle через `weaponNext/weaponPrev` прошло при удерживаемом стике.

### PERF-001 — мобильная сцена: 8 FPS / P95 174 ms (2026-12-01)

**Наблюдение:** `logs/Screenshot_2026-12-01-01-44-52-323_com.yandex.browser.jpg` показывает 8 FPS, P95 174 ms и последнее render/CPU значение около 127.6 ms. В другом кадре отображалось 12 FPS и около 136 ms.

**Первопричина:** пока не установлена. Снимок подтверждает тяжёлый кадр, но не показывает, какая часть времени вызвана геометрией, активными мешами, браузерным композитором или конкретным проходом рендеринга.

**Безопасный следующий шаг:** собрать повторный диагностический отчёт с секундными samples, active/total meshes, материалами, текстурами, render/update time и P95. Сравнить несколько фиксированных направлений на том же устройстве. Не снижать render scale, разрешение или визуальное качество в качестве обхода.

**Статус:** исследуется; оптимизация не объявляется выполненной до измерений и повторного Redmi 12 теста.


### ERR-005 — регрессионный тест требовал вернуть удаляемую панель оружия (2026-12-01)

**Симптом:** после целевого изменения полосы оружия CI завершился с ошибкой в тесте `mobile weapon selector is available during movement...` (run `46490546194`, job `142101640876`; тот же subtest остановил mobile-render и map validation suites).

**Подтверждённая причина:** тест проверял старое поведение `$('weaponBar').hidden=false` и доступность трёх кнопок в игровом HUD. Это прямо противоречило новому требованию убрать три центральные рамки. Кодовый тест не выявил ошибку движка; он сохранил устаревший UI-контракт.

**Исправление:** тест заменён на проверку сохранения переключения через `weaponPrev/weaponNext`, отсутствия снятия `hidden` и принудительного скрытия `#weaponBar`. Никакие assertions не удалены без замены.

**Статус:** VERIFIED. Engine source checks run `46493398225` прошли; устаревшее требование показывать полосу удалено, проверки переключения и боезапаса сохранены.


**Уточнение PERF-001 после разбора последовательности скриншотов:** кадр со значением 8 FPS относится к той же серии, где панель показывала прогресс съёмки `10/30`. Значит, измерение могло быть сделано во время 30 последовательных screenshot render-target captures, а не в обычном игровом цикле. Это пока гипотеза, не доказательство. В отчёт добавлены отдельные массивы `baselineBeforeCapture`, `captureSamples`, `postCaptureSamples` и длительность съёмки; следующий отчёт покажет, возвращается ли FPS после завершения захвата. До сравнения этих трёх фаз оптимизацию геометрии не делать вслепую.


### ERR-006 — UI Acceptance пыталась выбрать камеру через скрытый native select (2026-12-01)

**Симптом:** browser audit завершился `locator.selectOption: Timeout 30000ms exceeded` на `#cameraPlacementSelect` (run `46492657364`, job `142109150452`).

**Подтверждённая причина:** DOM-элемент существует, но его native select скрыт CSS в панели инструментов; Playwright `selectOption()` требует видимый и включённый элемент. Это ограничение тестового взаимодействия, не подтверждённый отказ самой навигации камеры.

**Исправление:** UI Acceptance использует видимую кнопку `#cameraStepLeft`, проверяет выбор сохранённого слота №1, затем нажимает «ПЕРЕЙТИ» и проверяет координаты камеры и закрытие панели.

**Статус:** VERIFIED. UI Acceptance run `46493398273` прошёл; сценарий проверен на desktop и mobile-landscape.

**Уточнение решения ERR-006:** вместо программного изменения скрытого select тест теперь проходит тот же пользовательский путь, что и в игре: нажимает видимую кнопку `#cameraStepLeft`, проверяет выбранный номер `1`, затем нажимает «ПЕРЕЙТИ». Это проверяет реальный интерфейс, а не только DOM-состояние.


### Проверка PR #212 — 2026-12-01

Последний проверенный head: `555f75bdef8cf82ce9e8edc306bdb1f1be5ff73a1`. Все 6/6 проверок прошли: CSSBC Core CI, Validate mobile render patch, SOLO Engine V2 source checks, SOLO Error Intelligence validation, WG 2.0 Map Validation, SOLO UI Acceptance. UI report: `solo-ui-acceptance-97`, результат `passed`, fatal errors 0, console errors 0. Два screenshot warning связаны с таймаутом захвата headless screenshot, а не с ошибками приложения.


### ERR-007 — публикация заблокирована устаревшими cache-key assertions HUD (2026-12-01)

**Симптом:** публикация Publish SOLO Engine V2 run [46577489076](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46577489076), branch main, commit e7b1af70eb093629e483b3760c65de9e1a11a667, остановилась на шаге Run all engine unit tests. Результат: 147 passed / 11 failed. Ошибки повторялись в тестах, проверявших строку engine.js?v=20261201-mobile-reportfix-r1; HTML уже подключал engine.js?v=20261201-hud-repair-r2. Также одна проверка требовала старый CSS-ключ 20261201-score-rail-r1.

**Подтверждённая первопричина:** код HUD и его cache-busting URL были обновлены до r2, но ряд исторических тестов продолжал требовать точные cache-key значения от предыдущего релиза. Это блокирующий устаревший контракт тестов, а не ошибка игрового кода. Из-за него шаги публикации Pages не выполнялись; последний успешный Pages run 46577413145 относился к более раннему commit b301ac5.

**Исправление в ветке fix/hud-r2-cache-assertions-20261201:**
- Исторические тесты проверяют наличие cache-busting query-параметра без привязки к имени конкретного релиза.
- Специализированный тест HUD r2 сохраняет точную проверку текущих ключей hud-v3.css?v=20261201-hud-repair-r2 и engine.js?v=20261201-hud-repair-r2.
- Уточнены assertions для размещения FPS, полноэкранного режима, паузы, переключателей оружия и счётчика патронов.

**Статус:** исправление подготовлено в отдельной ветке; не закрывать инцидент до зелёных source checks, полного UI Acceptance и успешной публикации Pages с проверкой опубликованного cache-busting URL.


### TEST-001 — browser bot movement assertion depended on SwiftShader wall-clock frame cadence (2026-12-01)

**Симптом:** UI Acceptance run [46621894592](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46621894592), job `142553662661`, PR #220 merge commit `6eee970376e69e59f2aa36598e85dea588f4e44c`, failed because the test expected at least three bots to move more than 0.35 m during five wall-clock seconds. The snapshot showed all 11 bots instantiated with roles and goals assigned; enemy bots had moved only about 0.1 m, while allies were in the intended 10-second spawn-protection guard state.

**Подтверждённая причина тестовой ошибки:** the assertion treated five seconds of wall time in headless Chromium/SwiftShader as five seconds of reliable game simulation. The observed snapshots prove the test did not advance enough rendered simulation frames to support its movement threshold. They do not, by themselves, prove that the same movement defect occurs on a real GPU or Redmi 12. The earlier run also logged several 404 resource responses; their URLs were not captured, so they remain a separate unclassified observation.

**Исправление в PR #220:**
- Added an opt-in QA-only deterministic bot simulation step, enabled only by `?qa=1`; production sessions do not expose the hook.
- Added bot navigation diagnostics (path length/index, blocked state, role, goal and position).
- Changed browser acceptance to advance a bounded number of simulation steps directly and then verify actual bot position changes, rather than assuming headless wall-clock time equals simulation time.
- Kept the 11-bot roster and role assertions; did not lower the movement threshold.

**Статус:** awaiting the next full UI Acceptance result on the latest PR head. Do not mark bot movement verified until the deterministic browser test passes and a real-device gameplay check is completed. The 404 resource observations still need URL-level capture if they recur.


**Follow-up to TEST-001:** UI Acceptance run [46622832698](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46622832698), job `142556811147`, reached the deterministic hook and advanced exactly 30 steps (1.5 simulated seconds). The returned snapshots showed all 11 bots moving, with route goals and navigation paths populated. The run failed only because the assertion still expected 120 steps after the scenario had been reduced to 30 for bounded CI cost. The stale count assertion was corrected in commit `b6c69b8932b7ee5110b1f1300b3b2c669da46c56`. Await the next UI Acceptance run before marking this incident verified.


### ERR-008 — UI Acceptance throws when bot audit is out of scope (2026-12-01)

**Symptom:** SOLO UI Acceptance run [46625595064](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46625595064), job [142566382615](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46625595064/job/142566382615), commit `0da586484f8eec1868f82b3f34a41e640646806a`, failed with `ReferenceError: botAudit is not defined` at `tools/ui-smoke.mjs:246:81`.

**Confirmed cause:** `botAudit` was declared with `const` inside the `if(startGame)` block but serialized in the context result outside that block. The audit context that does not start a game therefore referenced an out-of-scope binding. This is a browser-test harness defect, not a game runtime failure.

**Fix:** declare `botAudit=null` alongside the other per-context result fields and assign it inside the game-start branch. The result schema remains stable and accurately reports null when that context does not run a match.

**Status:** fix committed; awaiting the same UI Acceptance workflow to pass on the corrected commit. Do not suppress the context or weaken browser assertions.


### ERR-009 — engine regression tests expected Poison River to be runtime-selectable (2026-12-01)

**Symptom:** runs [46627004266](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46627004266), job [142571308198](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46627004266/job/142571308198), and [46627004238](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46627004238), job [142571291278](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46627004238/job/142571291278), failed at the first engine regression test on commit `9b8480357fee6141490cd2a498c1b3c61ff93bb6`. WG 2.0 Map Validation run [46627004122](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46627004122), job [142571297259](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46627004122/job/142571297259), failed on the same assertion.

**Confirmed cause:** the historical test required `MAP_OPTIONS=['city-v3','stable-wg2','poison-river']`, but the current runtime explicitly exposes only `city-v3` and `stable-wg2`, with `POISON_RIVER_MODE=false` and map authoring disabled. Poison River remains in its separate geometry workbench pending visual acceptance. The runtime configuration and current product mode are intentional; the test expectation was stale.

**Fix:** align both `engine.test.mjs` and `wg2-city-v3.test.mjs` with the actual supported runtime map list, explicitly assert Poison River remains disabled, and assert `MAP_EDIT_MODE=false`. Keep the separate menu/workbench coverage intact; do not enable an unaccepted map merely to satisfy the historical test.

**Status:** expectation corrected; awaiting source, map and UI regression reruns.


### ERR-010 — UI Acceptance expected a workbench-only map in the playable map selector (2026-12-01)

**Symptom:** SOLO UI Acceptance run [46627207726](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46627207726), job [142572090200](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46627207726/job/142572090200), failed at `tools/ui-smoke.mjs:68` on commit `b06fca7fd653a82e5f53d6fedfc8e8bae35ab093`. Actual selector entries were `city-v3` and `stable-wg2`; the test demanded a third `poison-river` entry.

**Confirmed cause:** Poison River is deliberately kept in the separate geometry workbench pending visual acceptance. The playable game runtime and map selector currently expose only City V3 and Stable WG2. Engine and map source tests were already corrected to this runtime contract, but the browser acceptance assertion retained the older three-map expectation.

**Fix:** browser acceptance now requires exactly City V3 and Stable WG2, still verifies City V3 is the only default selection, and leaves the separate workbench checks intact. Do not expose the unaccepted map in the playable selector to satisfy a stale assertion.

**Status:** assertion corrected; awaiting complete UI Acceptance rerun.


**Follow-up to ERR-009/ERR-010 — 2026-12-01:** source checks and WG 2.0 map validation passed on PR #227 (run [46629622570](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46629622570) and [46629622714](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46629622714)). The first browser rerun [46629622561](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46629622561), job [142580400814](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46629622561/job/142580400814), failed at the map selector: the actual DOM still contained a third `data-map-choice="poison-river"` button even though the runtime correctly exposed only City V3 and Stable WG2. Confirmed cause: the playable `index.html` still contained a stale workbench-only map button. Fix: synchronize the playable index with the latest approved main version, removing that button while retaining the standalone Poison River workbench. Rerun required before marking UI acceptance passed.

**ERR-009 status:** VERIFIED by SOLO Engine V2 source checks and WG 2.0 Map Validation on PR #227; both passed after the runtime map assertions were corrected.


### ERR-011 — UI Acceptance did not enable the opt-in deterministic bot simulation hook (2026-12-01)

**Symptom:** SOLO UI Acceptance run [46630009623](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46630009623), job [142581804332](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46630009623/job/142581804332), failed at `tools/ui-smoke.mjs:103` with `deterministic bot simulation hook did not advance the requested match steps: null` on commit `7178c3589787919610e9602ed947d80d693718da`.

**Confirmed cause:** the runtime exposes `window.__SOLO_BOT_TEST_HOOK__` only when the explicit opt-in query parameter `?qa=1` is present. The browser harness opened the normal production URL without that parameter, then incorrectly expected the QA-only hook. Production behavior was correctly gated; the test harness did not opt in.

**Fix:** run the browser acceptance URL with `?qa=1` and add a regression assertion that the harness retains the opt-in. Production URLs and normal game sessions remain unchanged.

**Status:** harness corrected; awaiting full desktop/mobile UI Acceptance rerun.


### ERR-012 — desktop pause click waited indefinitely in headless Chromium (2026-12-01)

**Symptom:** SOLO UI Acceptance run [46630412984](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46630412984), job [142583192164](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46630412984/job/142583192164), failed at `tools/ui-smoke.mjs:184` on commit `2587e2891280e313bfcdfbeb9716a29c42fb284e`. The pause button was visible, enabled, had pointer events enabled, and was the top element returned by `document.elementsFromPoint` at its center, but Playwright `locator.click()` timed out while waiting for the element to become stable.

**Confirmed observations:** pointer lock had been released; the pause button's center hit-test resolved to `#pause`, not the canvas or another overlay. This isolates the failure to Playwright's locator actionability/stability wait in the continuously updating desktop HUD. It does not prove a production click defect.

**Fix:** retain the explicit live hit-target assertion, then use `page.mouse.click()` at the measured button center. This sends a real browser pointer sequence and exercises the actual pause handler without bypassing hit testing or forcing the locator.

**Status:** fix committed; rerun full desktop/mobile UI Acceptance. Do not mark verified until the pause menu opens, resume works, and the complete workflow passes.


### ERR-013 — UI Acceptance opened the Poison River preview where it expected the map editor (2026-12-01)

**Symptom:** SOLO UI Acceptance run [46631182264](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46631182264), job [142585863575](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46631182264/job/142585863575), failed after the desktop, mobile and gameplay checks at the standalone-tool separation assertion. The page title was `POISON RIVER — Geometry Workbench`, the preview canvas existed, but the expected `#editor` element did not.

**Confirmed cause:** the combined UI harness reused `poison-river-workbench.html` in the earlier map-editor check, then correctly checked the Poison River preview again in a separate acceptance context. The first check expected the original `map-workbench.html` (title containing “Map Workbench” and `#editor`), but navigated to the newer Poison River geometry preview instead. The product pages are separate and neither is broken.

**Fix:** point the map-editor separation test to `map-workbench.html`; keep the dedicated Poison River preview validation on `poison-river-workbench.html` unchanged.

**Status:** fix committed; rerun the complete UI Acceptance suite and verify both independent workbenches.


### ERR-014 — standalone Poison River workbench failed to expose its preview in browser acceptance (2026-12-01)

**Symptom:** SOLO UI Acceptance run [46631864590](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46631864590), job [142588207979](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46631864590/job/142588207979), timed out waiting for `window.__POISON_RIVER_PREVIEW__` after the map-editor separation check had been corrected.

**Confirmed code-path issue:** the standalone page imported the Babylon.js CDN UMD build as an ES module namespace (`import * as BABYLON`), while the supported workbench loader and map preview use the browser global `window.BABYLON`. The startup catch hid initialization errors in the page's error panel, but the acceptance harness waited the full 120 seconds without checking that panel or collecting request failures.

**Fix:** load the Babylon.js CDN as a classic script, bind the global explicitly, and make UI Acceptance wait for either the preview or the visible startup error. Capture console and failed-request diagnostics in the isolated workbench context.

**Status:** fix committed; full desktop/mobile/workbench acceptance must pass before closing this incident.


### ERR-015 — Poison River workbench statistics target was missing (2026-12-01)

**Symptom:** UI Acceptance run [46632996142](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46632996142), job [142590485746](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46632996142/job/142590485746), reached the standalone preview but initialization stopped at `stats.textContent` with `TypeError: Cannot set properties of null`.

**Confirmed cause:** the workbench script queried `#stats` and updated it, and the stylesheet defined its presentation, but the page markup did not contain the element.

**Fix:** add the missing `#stats` element beside the workbench title. Keep the existing runtime validation and preview checks unchanged.

**Status:** fix committed to the current-main integration branch; rerun the full browser suite.


### ERR-016 — soldier models and Biped clips requested from a nonexistent local asset directory (2026-12-01)

**Symptom:** browser acceptance recorded repeated HTTP 404 responses for `/engine/v2/assets/military-male-01.glb` through `military-male-04.glb`, `military-female-01.glb`, `military-female-02.glb`, and the idle/walk/run clips. The runtime silently substituted procedural soldier meshes, so the match appeared populated but did not use the authored skinned characters.

**Confirmed cause:** the source files are published by CodeLove under separate `/models/` and `/animations/` roots, but `human-bots.mjs` resolved every file against a local `./assets/` directory that does not contain those files.

**Fix:** point model and animation loading at the exact MIT-licensed CodeLove asset URLs, return explicit model/clip load diagnostics, and retain procedural fallback only as resilience. Browser acceptance now requires all six model variants and idle/walk/run clips to load successfully. The first-person viewmodel also requests the existing local rigged arms asset by default, with `?viewmodel=procedural` as a diagnostic override.

**Attribution:** see `ASSET_CREDITS.md`. No external binary copies were added to the repository.

**Status:** fix committed; verify CORS, successful GLB parsing, rigged-arm load, zero asset 404s and mobile rendering in the next UI Acceptance run.


### ERR-017 — UI acceptance setup assumed a Babylon npm LICENSE filename that the package does not ship (2026-12-01)

**Symptom:** SOLO UI Acceptance stopped before launching Playwright. The setup step failed at `cp node_modules/babylonjs/LICENSE` with `cannot stat`; the installed Babylon.js package exposes its license under a different filename.

**Confirmed cause:** both the UI acceptance and Pages publish workflows hard-coded a package-root `LICENSE` path.

**Fix:** locate the package's actual `license*` file with a bounded `find`, require both Babylon and loader notices to exist, copy them into the vendor directory, and verify the copied files are non-empty.

**Status:** both workflows updated; rerun UI acceptance and deployment packaging.


### ERR-018 — Poison River promotion left stale City-only regression assertions (2026-12-01)

**Symptom:** Poison River integration head `612583bc441c8d9720ffba2d48cfc707c4e23bf9` failed four workflows: WG 2.0 Map Validation run [46665511728](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46665511728), SOLO Engine V2 source checks run [46665511678](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46665511678), mobile render validation run [46665511665](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46665511665), and SOLO UI Acceptance run [46665512389](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46665512389). Core CI run [46665511860](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46665511860) passed.

**Confirmed causes:** the integration intentionally changes player spawn anchors to the authored Poison River T/CT coordinates and walk-height function, changes the site-hold destination from the City-only `BOMB_SITE` constant to the map-aware `ACTIVE_BOMB_SITE`, and updates the cache-busted engine URL. Three engine regression assertions still encoded the old City-only implementation. Separately, the browser smoke still expected exactly two map choices although the integration registers `poison-river` while preserving City V3 as the default. The UI job stopped in the menu audit before the Poison River-specific browser smoke could execute.

**Fix:** align source assertions with the actual map-aware spawn, active site anchor and current cache key; update the City V3 regression to assert City V3 remains the default while Poison River is selectable; update the browser menu audit to require all three choices and retain the City V3-only default-selection assertion. No product behavior was weakened and no test was skipped.

**Status:** corrections committed to the integration branch; all four failed workflows must rerun on the new head. Poison River live browser traversal and same-run full-match acceptance remain separate gates and must not be marked passed from source checks alone.


**Follow-up:** the first corrected rerun [46666393545](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46666393545), job [142709376899](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46666393545/job/142709376899), confirmed all 171 engine regression tests now pass. Its Poison River map suite then exposed two stale assertions expecting nonexistent `ACTIVE_MAP_ID` and `navigationAudit` symbols. The actual runtime contract is `window.__SOLO_MAP_MODE__=MAP_SELECTION` plus the map-specific `navigationGrid` with explicit `jumpLinks`. The test now asserts those real interfaces. Rerun all affected workflows again; browser acceptance must also verify the integrated runtime and retain the standalone workbench check.


**Second follow-up:** source checks on run [46666644545](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46666644545), job [142710320447](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46666644545/job/142710320447), confirmed the engine suite and the rest of the engine regression suite passed, but one remaining Poison River assertion expected an obsolete `href="?map=poison-river"` link. The current menu uses `data-map-choice="poison-river"` and the runtime accepts the map query parameter independently. Updated the regression assertion to the current menu contract. On that same head, WG 2.0 Map Validation, mobile render validation and CSSBC Core CI passed; browser acceptance was still running when the next test-only correction was pushed.


**Third follow-up:** the next source-check run [46666802413](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46666802413), job [142710922878](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46666802413/job/142710922878), confirmed all engine, tactical, audio, map-report, camera and City V3 suites passed. The Poison River test then exposed stale workbench expectations for removed `setView`, `auditPoisonRiverGeometry` and `SceneInstrumentation` symbols. The current standalone workbench uses `top/orbit/fit/wire` controls, `validatePoisonRiverLayout`, and dedicated stats/audit/error panels. Updated assertions to verify those real controls and validation surfaces rather than the obsolete API.


**Fourth follow-up:** the Poison River suite on run [46666961844](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46666961844), job [142711486647](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46666961844/job/142711486647), progressed past the selector and workbench-presence assertions, then found the remaining stale checks for the old cutaway/tunnel camera API and an over-escaped shadow-generator regex. Replaced them with assertions for the actual workbench's Babylon shadow generator, attached orbit camera, top/fit/wire controls and CDN bootstrap. The 171 engine tests, map validation, mobile render validation and Core CI had passed on that head; rerun the Poison River suite and browser acceptance after this final test-contract correction.


**Fifth follow-up:** the latest Poison River test rerun failed only on the wireframe control assertion: the workbench stores the button in a local `wire` reference and assigns `wire.onclick`, rather than calling `document.getElementById('wire').onclick`. Updated the test to match the actual event handler. The other workbench control and map runtime assertions progressed successfully.


### ERR-019 — WorldForge MP5: закрытая сетка получает non-manifold ребро; последующий запуск требует Actions approval (2026-12-02)

**Контекст**
- PR [#238](https://github.com/desdesyo/CSS-Bot-Community/pull/238), ветка `fix/worldforge-mesh-smoothing-watertight-20261202`.
- Head: `496b5955902fc1f9c66e75c4f1b3f10d8a932c0f`.
- WorldForge Pipeline run [46832002367](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46832002367); Validate mobile render patch run [46832002364](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/46832002364).

**Подтверждённые симптомы**
1. Предыдущая попытка построения остановила экспорт: `Photo mesh is not watertight: 0 boundary edges, 1 non-manifold edges`. Ноль boundary edges не означает корректную manifold-сетку: одно ребро используется более чем двумя гранями.
2. В отчёте последнего head зафиксировано 18,011 occupied cells при лимите 10,000, 37,298 вершин, 74,600 треугольников и один mesh. Следовательно, отчёт/геометрия не удовлетворяют лимиту объёма; это нельзя маркировать как успешную сборку.
3. Оба указанных GitHub Actions run завершились `action_required`; API не вернул ни одного job. Это означает, что выполнение не подтверждено и логи шагов недоступны через job endpoint. Нельзя называть это провалом теста геометрии или приписывать конкретную причину approval без данных GitHub UI/check details.

**Изменения, уже присутствующие в PR**
- Добавлен аудит рёбер треугольной сетки.
- Добавлено сглаживание высот рельефа.
- Добавлено разделение локальных диагональных контактов, чтобы не сваривать несвязанные веера граней.
- Добавлены unit-тесты для замкнутой оболочки, отверстия маски, диагональных касаний и локальных диагональных контактов.
- Это наличие кода/тестов, а не доказательство успешного выполнения на исходном MP5.

**Повторяемый алгоритм решения**
1. Сначала проверить состояние конкретного Actions run через REST: `status`, `conclusion`, `run_attempt`, `head_sha`, затем jobs и check-suite. Если `action_required` и jobs отсутствуют, остановить анализ исходников как причины CI: сначала получить/выполнить требуемое GitHub approval или разрешить запуск workflow в настройках репозитория. Не запускать бесконечные rerun без устранения gate.
2. После фактического запуска читать полный job log и artifact именно этого SHA. Не использовать report JSON как замену логу сборки.
3. Для `non-manifold edges`: сохранить индексы граней, построить для каждого неориентированного ребра список инцидентных граней; ребро с count=1 — boundary, count=2 — manifold-кандидат, count>2 — non-manifold. Найти локальные cell fans вокруг вершины/угла и разделять только топологически несвязанные веера; глобальная метка компонента не гарантирует корректность локального vertex fan.
4. Проверять согласованность winding соседних граней и вырожденные треугольники; после исправления повторить аудит на финальных экспортируемых индексах, а не только на промежуточной сетке.
5. Для лимита `maxCells`: считать занятые ячейки до выделения массивов/меша; если > лимита, детерминированно понизить разрешение/адаптивно укрупнить сетку с сохранением внешнего силуэта и отверстий либо завершить экспорт явной ошибкой. Не писать в отчёт, что лимит 10,000 соблюдён, если occupiedCells=18,011.
6. Принимать модель только если unit tests, фактическая MP5 build, topology audit (0 boundary, 0 non-manifold), лимиты, GLB parse и визуальная проверка проходят на одном и том же commit SHA. Не публиковать новый viewer/GLB из старого артефакта.

**Статус**
- PR #238 остаётся открытым, не слитым.
- Run 46832002367 и 46832002364: `action_required`, jobs отсутствуют; запуск/тесты не подтверждены.
- Новая MP5 не принята и не готова к пользовательскому тесту.
- Следующий шаг: разблокировать Actions approval; затем получить свежие логи, исправить первую фактическую ошибку и повторить экспорт. Сохранить исходную удачную форму MP5: разрешены только сглаживание граней и заполнение объёма между сторонами.


### ERR-020 — SOLO GA viewer: чужой объект вместо авторской неоновой вывески (2026-12-03)

**Симптом:** после успешного Pages deployment браузерная проверка страницы `solo-ga-neon-sign-viewer.html` сообщила, что вместо SOLO GA отображается оранжевая мультяшная рыбка. Статус страницы при этом показывал «Сцена готова», а элементы управления вращением оставались активными. Пользователь подтвердил, что такой сбой уже встречался сегодня.

**Что установлено по исходнику:** в HTML из `main` нет загрузки рыбки или другого demo-моделя: вывеска строится непосредственно в Babylon.js из металлической кассеты, трубок букв SOLO GA, подсветки и задней стенки. Но диагностический браузерный отчёт противоречил этому исходнику: он утверждал, что Babylon script отсутствует и загружается посторонний `fs.js`. Поэтому точная причина рыбки пока не доказана — нужно сверить реальный HTTP-ответ Pages и runtime DOM/scene graph, а не приписывать ошибку несуществующему файлу. Подтверждённый процессный пробел — workflow публикации не запускал отдельный строгий acceptance именно этой standalone-страницы; надпись «Сцена готова» подтверждала только первый кадр, а не идентичность модели.

**Обязательное исправление:**  
- перед статусом готовности проверить наличие ровно семи авторских неоновых штрихов и их ореолов;
- разрешить в сцене только меши, принадлежащие корню вывески, и отдельно обозначенную заднюю стенку;
- завершать инициализацию ошибкой при чужих/неожиданных мешах;
- запускать строгий Playwright smoke на desktop и mobile до загрузки Pages artifact;
- проверять видимость геометрии во frustum камеры, отсутствие browser/console/network errors и работу drag/front/angled/spin/glow;
- сохранять два скриншота как release evidence.

**Повторяемость:** пользователь подтвердил, что такой же неверный объект появлялся ранее сегодня; предыдущий run ID пока не связан с этой карточкой.

**Неудачная попытка теста сохранена:** run 47081562869 остановился из-за ошибки самого тестового helper — в `Mesh.isInFrustum` передавался некорректный набор frustum planes. Это не было ошибкой вывески. Проверку исправили на чтение `scene.getActiveMeshes().data` после отрисовки.

**Статус:** VERIFIED. Publish run [47082653843](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47082653843): локальный строгий acceptance и отдельный post-deploy `verify-live` прошли. На desktop и portrait mobile подтверждены 7 неоновых штрихов, 7 ореолов, 27/27 видимых деталей, 0 посторонних мешей и работа drag/front/angled/spin/glow. Тот же набор проверок прошёл на фактическом GitHub Pages URL. Исходный отчёт о рыбке не воспроизвёлся; противоречивые данные предыдущего браузерного осмотра сохранены как расхождение диагностики, а не как доказательство существования рыбьей модели.  


### ERR-021 — SOLO GA: кадрирование широкой вывески обрезается в portrait на телефоне (2026-12-03)

**Симптом:** строгий Playwright gate [run 47081807162](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47081807162) прошёл desktop: все 27 мешей вывески находятся в активном списке камеры, семь неоновых штрихов и семь ореолов присутствуют, drag/front/angled/spin/glow работают. На mobile portrait проверка видимости не прошла.

**Подтверждённая причина:** камера использовала постоянный радиус 11.5 и ограничение zoom-out 18. При узком portrait aspect ratio горизонтальный frustum камеры недостаточен для вывески шириной 9.35 единицы, поэтому часть деталей оказывается вне кадра. Это дефект кадрирования, а не отсутствие геометрии.

**Исправление:** радиус камеры рассчитывается из aspect ratio canvas; верхний предел увеличен; resize и пресеты пересчитывают безопасный радиус. Мобильную проверку видимых мешей не ослаблять.

**Статус:** VERIFIED. Publish run [47082653843](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47082653843) подтвердил кадрирование и 27/27 видимых деталей на desktop и portrait mobile, затем повторил эти проверки на опубликованной Pages-странице.


### ERR-022 — Кнопка отправки скриншотов скрыта в мобильном HUD (2026-12-03)

**Причина:** мобильный CSS скрывал `#cameraReport` вместе с экспортом координат. Обычная отправка изображений `СКРИН` существовала, но находилась внутри меню диагностики за значком глаза.

**Исправление:** постоянная кнопка `СКРИН` добавлена в HUD рядом с мини-картой и подключена к существующему `openManualScreensPanel`; повторная система загрузки не создавалась. На touch-экранах экспорт JSON-координат остаётся скрытым, а `ФОТООТЧЁТ · 30` снова доступен на всю ширину строки.

**Проверка:** publish run [47085261974](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47085261974) — build, deployment и post-deploy verify-live прошли. Live browser run [7b2d441a-d890-4212-8eed-1b7c7e5021a2](https://agent.tinyfish.ai/runs/7b2d441a-d890-4212-8eed-1b7c7e5021a2) подтвердил открытие окна отправки по кнопке `СКРИН`, наличие активной кнопки прикрепления и блокировку `ОТПРАВИТЬ` до выбора файлов. Обновляется UI smoke gate: теперь он должен требовать видимый `cameraReport` на touch, а не его скрытие.


### ERR-022 — Неверная локализация пропавшей кнопки скриншота (2026-12-03)

**Коррекция:** пользователь уточнил, что пропала кнопка в отдельном 3D-модельере WorldForge, а не в игре SOLO:WG. Предыдущая диагностика ошибочно отнесла проблему к игровому HUD. Все изменения игрового интерфейса, сделанные по этой ошибочной гипотезе, отменены. Интерфейс игры восстановлен к состоянию до коммитов `504d9e6`, `7ae53d8`, `41626f7` и `a999e44`.

**Правильная область исправления:** отдельный WorldForge modeler. Существующий внешний вид модельера сохранить; найти и восстановить только его кнопку скриншота. До подтверждения причины игровой HUD больше не менять.


### WF-001 — Отсутствовала кнопка снимка 3D-окна в WorldForge (2026-12-03)

**Причина:** верхняя панель модельера содержала только `ОБЗОР` и `ЭКСПОРТ СЦЕНЫ`; сохранение изображения текущего вида 3D-окна отсутствовало.

**Исправление:** в существующую панель между этими кнопками добавлена `СКРИНШОТ`. Снимок делается через Babylon `CreateScreenshotUsingRenderTarget`, поэтому глобальная настройка `preserveDrawingBuffer:false` сохранена. Файл скачивается как `worldforge-screenshot.png`.

**Проверка:** WorldForge Pipeline run [47088532251](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47088532251) — успешно; isolated preview deployment [47088532320](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47088532320) — успешно; live browser run [3d425ff9-8517-4c13-8a47-837af174991a](https://agent.tinyfish.ai/runs/3d425ff9-8517-4c13-8a47-837af174991a) подтвердил скачивание PNG, сообщение об успехе и отсутствие JavaScript-ошибок.


### WF-002 — Разрозненные пользовательские входы для 3D-моделей (2026-12-03)

**Наблюдение:** ручка была доступна через параметр `soloPen` в картографе, а отдельная страница `solo-ga-pen-viewer.html` перенаправляла туда же. Универсальный Reference Modeler не открывал эту модель и имел старую тёмно-зелёную/teal палитру. Каталог показывал картограф как равноправный пользовательский инструмент. Это нарушало требование единой синей среды.

**Исправление в main:** добавлена загрузка авторской модели шариковой ручки в `worldforge-reference.html`; страница переведена на синюю палитру; добавлены открытие GLB/glTF, экспорт текущей ручки и снимок viewport через Babylon RenderTarget. Каталог оставляет одну пользовательскую точку входа — универсальный модельер. `AUTHORING_TOOLS_SEPARATION.md`, `AGENTS.md` и `docs/AI_OPERATING_BIBLE.md` закрепляют картограф как внутренний инструмент ассистента.

**Статус проверки:** базовое объединение опубликовано и проверено live в run [47108302605](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47108302605). Последующая доработка выбора моделей и мобильной панели внесена в main отдельными коммитами 901abc6, efa6055 и 813d3f5; её CI и live-проверка выполняются отдельно. Не считать текущую доработку закрытой до успешного нового Pages verify-live.


### WF-003 — Слишком высокая нижняя панель и отсутствие выбора модели (2026-12-03)

**Запрос:** уменьшить мобильную нижнюю панель примерно втрое и заменить одиночное открытие ручки выпадающим списком всех собранных ранее моделей.

**Исправление в main:** мобильная компоновка `worldforge-reference.html` изменена с 48/52 на 82.67/17.33 vh; нижняя панель остаётся прокручиваемой. Добавлено меню выбора моделей: шариковая ручка и авторская MP5A3 R4. Переключение очищает предыдущую модель; камера и экспорт GLB работают с выбранным корнем. Добавлены UI regression assertions и syntax check модуля MP5A3 R4.

**Статус:** VERIFIED. WorldForge Pipeline run [47111293207](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47111293207) прошёл. Полный Pages run [47112169020](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47112169020) — build, deployment и live verify прошли. Добавленный Playwright smoke проверил реальный опубликованный URL на viewport 390×844: панель ~17.33vh, viewport ~82.67vh, прокрутка доступна; меню содержит две готовые модели; MP5A3 R4 и ручка переключаются, счётчик геометрии меняется, ошибок браузера не обнаружено. Незавершённая алмазная вилка не отображается как готовая модель. Визуальный артефакт проверки сохранён в Actions run.


### WF-004 — Скриншот модельера скачивался на устройство вместо GitHub (2026-12-03)

**Запрос:** полноэкранная кнопка непосредственно под счётчиком Verts; скриншот модели должен отправляться в GitHub, а не скачиваться в память телефона.

**Исправление в main:** кнопка полноэкранного режима закреплена непосредственно под Verts в правом верхнем блоке 3D-окна и подписана «НА ВЕСЬ ЭКРАН». Действие «СОХРАНИТЬ СКРИНШОТ МОДЕЛИ» заменено на «ОТПРАВИТЬ СКРИНШОТ В GITHUB»: Babylon RenderTarget создаёт PNG текущего ракурса 1280×720; uploadReportFile отправляет содержимое через GitHub Contents API в logs/model-screenshots/worldforge-model-<UTC>.png, branch main. Локальная загрузка файла через anchor/download удалена. Используется общий solo_github_log_token из localStorage; при отсутствии токена модельер запросит Fine-grained token с Contents: Read and write.

**Проверка:** Pages run [47114242614](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47114242614) подтвердил размещение fullscreen-кнопки и сборку старого обработчика. Проверка записи в GitHub была только mock-тестом и НЕ подтверждала реальную отправку; прежнее заявление о фактической работоспособности было ошибочным. См. WF-005.


### WF-005 — Неверно объявлена реальная проверка отправки скриншота (2026-12-03)

**Причина:** прежний Playwright smoke test подменял GitHub API успешным mock-ответом. Он подтверждал только формирование запроса, а не фактическую запись в репозиторий. Дополнительно в том же модельере оставалась отдельная кнопка «СОХРАНИТЬ ПРОЗРАЧНЫЙ PNG», которая действительно скачивала PNG на устройство и могла восприниматься как скриншотная.

**Исправление:** обе PNG-команды теперь отправляют PNG в GitHub через общий uploadReportFile; локальные download-anchor для PNG удалены. Кнопки различены по назначению: «СНИМОК 3D-ОКНА → ОТПРАВИТЬ В GITHUB» и «ОТПРАВИТЬ ВЫРЕЗАННЫЙ PNG В GITHUB». Успех отображается только после ответа GitHub Contents API с content.path. При ошибке интерфейс показывает, что файл НЕ отправлен. Автотест дополнительно проверяет отсутствие локального PNG download handler.

**Ограничение проверки:** mock-тест не является доказательством реального коммита. Фактическая запись возможна только с действительным токеном пользователя; её нельзя объявлять подтверждённой до появления конкретного файла в logs/model-screenshots/ на GitHub.


### WF-006 — Модельер не показывал доступную fullscreen-кнопку и занимал нижнюю часть экрана панелью (2026-12-03)

**Запрос:** полноэкранная кнопка должна быть видна в правом верхнем углу сразу под Verts. Нижняя панель модельера должна быть свёрнута по умолчанию: только название утилиты и стрелка вправо; при нажатии открывается примерно на половину экрана, показывает все инструменты в вертикально прокручиваемой области, стрелка направлена вниз; повторное нажатие сворачивает панель.

**Исправление в main:** 3D viewport растянут на всю доступную площадь. Нижняя панель переведена в выдвижной drawer с состояниями collapsed/open, default collapsed, header/title + arrow only while closed, scrollable content at 50dvh while open. Fullscreen button explicitly remains visible in top-right overlay directly under Verts, outside the drawer. No game HUD files changed.

**Приёмка:** **Статус: VERIFIED.** Pages run [47117200452](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47117200452) завершился success. Build, deploy и live verify прошли. Мобильный Playwright-тест на viewport 390×844 подтвердил свёрнутую панель по умолчанию, скрытые кнопки в закрытом состоянии, раскрытие примерно на 50% экрана, вертикальную прокрутку, повторное сворачивание и видимую fullscreen-кнопку непосредственно под Verts на опубликованной Pages-странице. Проверка не затрагивала игровую HUD.
\n\n### WF-007 — Обучающий критерий: размерность деталей относительно корпуса (2026-12-03)\n\n**Наблюдение пользователя:** шариковая ручка получила оценку 9/10 и принята без переделки; кольцевые рёбра визуально не совпадают с диаметром корпуса.\n\n**Обязательное решение для следующих моделей:** локальные кольца, рёбра, канавки и декоративные детали должны строиться по фактическому профилю несущей поверхности в каждой точке. Не использовать один постоянный радиус на конической/переменной основе; не допускать плавающих торусов и деталей, выступающих за корпус без конструктивной причины. Принятый объект не изменять, если пользователь дал обратную связь как обучение.\n\n**Статус:** критерий перенесён в `worldforge-modeling-standard.md` и Библию инструкций.\n\n\n### WF-008 — Согласование тестового сценария после закрытия панели и изменения crystal shader (2026-12-03)\n\n**Причина:** мобильный smoke после скриншота алмазной вилки корректно закрывал drawer, но следующая команда пыталась нажать скрытую кнопку выбора модели. Дополнительно UI regression test продолжал ожидать edge-rendering после того, как визуальная проверка выявила wireframe-вид и подсветку рёбер убрали в пользу прозрачного материала.\n\n**Исправление:** smoke снова раскрывает drawer перед выбором следующей модели; статический тест проверяет актуальный прозрачный StandardMaterial и specular-настройку вместо удалённого edge-rendering. Это ошибки тестового сценария/устаревшего ожидания, не дефекты игровой HUD или пользовательской панели.\n\n\n### WF-009 — Актуализация теста огранки после изменения оптических параметров (2026-12-03)\n\n**Причина:** визуальная итерация повысила specularPower с 96 до 192 для более чётких граней кристалла, но статическая проверка продолжала ожидать старое значение.\n\n**Исправление:** тест синхронизирован с актуальным оптическим профилем. Это устаревшее ожидание теста, а не ошибка геометрии или runtime.\n

### ERR-023 — WorldForge quality gate не учитывал треугольники с повторяющимися индексами (2026-12-04)

**Симптом:** WorldForge Pipeline run [47298109089](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47298109089), commit `d988484bbfba919288adeb7037bc9bf0b3a06907`, завершился ошибкой на тесте `repeated degenerate faces beyond the 0.1 percent tolerance are blocked`. Проверка ожидала `degenerateTriangles = 2` и `valid = false`, но получила `degenerateTriangles = 0`.

**Подтверждённая первопричина:** `inspectTriangleGeometry()` проверяла расстояния между вершинами и площадь, но не отсеивала треугольник с повторяющимися индексами вершин до геометрических вычислений. Такие лица попадали в ветку `collapsedTriangles` по нулевой длине ребра и не учитывались как повреждённые повторно-индексные грани. В результате контроль порога 0,1% не видел этот тип повреждения. Это дефект классификатора качества и его тестового сценария, а не доказательство поломки runtime-карты.

**Исправление в main:** до вычисления координат/площади добавлена явная проверка `a === b || b === c || c === a`; повторяющиеся индексы учитываются в `degenerateTriangles` и не маскируются под допустимые схлопнутые полюса/крышки. Регрессионный тест заменён на явный набор повреждённых повторно-индексных граней: ожидает 4 degenerate triangles и блокировку качества сверх допуска. Сценарий легитимных совпадающих pole/cap-вершин остаётся отдельным тестом и продолжает проходить.

**Проверка исправления:** commit `6f677e6d289fb9017d61e54e10a53d562c3cad75` содержит исправление; WorldForge Pipeline run [47298293511](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47298293511) завершился **SUCCESS**. CSSBC Core CI на том же SHA также SUCCESS (run [47298293559](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47298293559)).

**Статус:** VERIFIED — регрессионная ошибка исправлена и WorldForge Pipeline прошёл на main. Публикация SOLO Engine V2 и browser/offline проверки на SHA `6f677e6d289fb9017d61e54e10a53d562c3cad75` на момент записи ещё выполнялись; этот инцидент сам по себе не подтверждает завершение Pages deployment.

**Повторяемое решение:** для геометрических валидаторов сначала валидировать структуру индексов (целые числа, диапазон, уникальность трёх индексов), затем координаты/длины/площадь и только после этого топологию. Повторные индексы, коллинеарные грани и схлопнутые pole/cap-грани должны иметь раздельные счётчики и отдельные тесты. Не ослаблять порог качества и не удалять assertion ради зелёного CI.


### ERR-024 — SOLO browser audit: динамический импорт игрового ядра завершался SyntaxError (2026-12-04)

**Симптом:** SOLO browser interface audit run [47298293395](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47298293395), commit `6f677e6d289fb9017d61e54e10a53d562c3cad75`, завершился ошибкой на desktop: `Не удалось загрузить графическое ядро: Invalid or unexpected token`. Artifact `solo-ui-audit-865` подтвердил SyntaxError во время динамического импорта ядра; failed HTTP requests и pageErrors отсутствовали.

**Подтверждённая первопричина:** в `engine/v2/worldforge-runtime-handoff.mjs` находились три буквальные последовательности символов `\\n` внутри исполняемого кода — после объявления runtime-grid и в строках проверки/заполнения сетки. Это были не переводы строки, а два символа backslash+n, из-за чего JavaScript-парсер выдавал `SyntaxError: Invalid or unexpected token` при импорте модуля.

**Исправление в main:** commit [5642317a0bf946f2bd75e8367867ac99775b8e5d](https://github.com/desdesyo/CSS-Bot-Community/commit/5642317a0bf946f2bd75e8367867ac99775b8e5d) заменил все три буквальные последовательности на реальные переводы строк. Логика совместимости navigation grid и пересечения с runtime collision grid не менялась. В commit [91b9a01dd3250751f38434370029312957b3c827](https://github.com/desdesyo/CSS-Bot-Community/commit/91b9a01dd3250751f38434370029312957b3c827) также добавлены вывод полного stack trace bootstrap-ошибки и syntax-check всех прямых runtime-импортов.

**Промежуточная проверка:** WorldForge Pipeline на commit [b6b5ab83b897fc84e967a018911e09ec873d1b00](https://github.com/desdesyo/CSS-Bot-Community/commit/b6b5ab83b897fc84e967a018911e09ec873d1b00) завершился SUCCESS (run [47299554589](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47299554589)). Добавленный шаг syntax-check всех прямых runtime-импортов также завершился SUCCESS в audit run [47299554356](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47299554356). Сам браузерный шаг этого run был отменён последующим обновлением main, поэтому полный browser acceptance ещё не подтверждён.

**Статус:** FIX APPLIED / AWAITING BROWSER VERIFICATION. Причина установлена, исправление внесено и syntax-check прошёл. Закрыть инцидент можно только после успешного desktop + mobile portrait + mobile landscape browser audit на одном актуальном SHA.

**Дополнительная защита workflow:** реализована: шаг Serve repository имеет `id: serve`, а Poison River capture запускается только при `steps.serve.outcome == 'success'`. Это убирает вторичную ошибку `ERR_CONNECTION_REFUSED`, если серверный шаг не был выполнен.


**Запреты:** не удалять динамический импорт, не отключать браузерный аудит, не переводить overlay в `ready` искусственно и не считать успешный Core CI доказательством браузерной загрузки модулей.


### ERR-025 — WorldForge Pipeline: regex в тесте не компилировался из-за лишнего экранирования (2026-12-04)
**Контекст:** run [47306691232](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47306691232), job pipeline-tests 144951405786, commit 3925f134, step Syntax checks.
**Ошибка:** SyntaxError: Invalid regular expression: Range out of order in character class.
**Причина:** лишнее экранирование обратных слешей в regex статического теста; сбой происходил до regression suite, production-геометрия не была причиной.
**Исправление и проверка:** regex исправлен; WorldForge Pipeline #1274 [47306721847](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47306721847), Regression tests SUCCESS на 5ab28c34.
**Статус:** VERIFIED FIXED.


### ERR-026 — WorldForge Pipeline: тест бутылки ожидал старый цвет жидкости (2026-12-04)
**Контекст:** run [47306868833](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47306868833), job pipeline-tests 144952009516, commit 7f8e2710, step Regression tests.
**Ошибка:** expected #238b35, actual #16812d.
**Причина:** авторский optical profile уже был обновлён до #16812d, а тест сохранил прежнее значение.
**Исправление и проверка:** тест синхронизирован с TARRHUN_OPTICAL_PROFILE; Pipeline #1277 [47306906604](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47306906604), Regression tests SUCCESS на fc94cd66.
**Статус:** VERIFIED FIXED; материал не откатывать к устаревшему цвету ради теста.


### ERR-027 — Pages smoke: каталог ожидал 10 моделей вместо 11 (2026-12-04)
**Контекст:** Publish #1752 [47304587083](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47304587083), job build 144944268222, commit ea277936.
**Ошибка:** all ten authored models must remain selectable; actual 11, expected 10.
**Причина:** каталог вырос до 11 моделей, а acceptance test сохранил точный счётчик 10.
**Исправление:** commit 68af9a01 обновил smoke: проверяется 11 моделей и явные model IDs.
**Проверка:** Core CI #4234 прошёл, но это не browser acceptance; Publish #1755 остановился на отдельной ошибке колеса.
**Проверка:** Publish SOLO Engine V2 #1774 [47309333970](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47309333970) — mobile modeler acceptance и live Pages mobile modeler verification SUCCESS на SHA 8c419f8b.
**Статус:** VERIFIED FIXED.


### ERR-028 — Pages smoke: тест колеса отвергал расширенный протектор (2026-12-04)
**Контекст:** Publish #1755 [47305286212](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47305286212), job build 144946751002, commit 68af9a01.
**Ошибка:** проверка ожидала 148 блоков, runtime metadata показала 172; один объединённый tread mesh, 32 467 vertices, без потери обязательных материалов.
**Причина:** тест зафиксировал историческое точное количество вместо инварианта минимальной детализации.
**Исправление:** актуальный smoke требует treadSourceBlocks >= 148 и сохраняет проверки объединения mesh и материалов.
**Проверка:** Core CI #4251 прошёл, полный браузерный smoke на актуальном SHA ещё не завершён.
**Проверка:** Publish SOLO Engine V2 #1774 [47309333970](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47309333970) — mobile modeler acceptance и live Pages verification SUCCESS на SHA 8c419f8b; проверка объединённого mesh и материалов прошла.
**Статус:** VERIFIED FIXED.


### ERR-029 — GLB migration: bot commit не запускал downstream push workflows (2026-12-04)
**Контекст:** Legacy Model Migration #21 [47306906573](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47306906573) успешно создал main commit 3c7f4cab от github-actions[bot].
**Доказательство:** запрос workflow runs для commit 3c7f4cab с event=push вернул пустой список; Pages #1766, browser audit #916 и Offline Cat #226 остались pending на старом SHA fc94cd66.
**Причина:** push, созданный GITHUB_TOKEN, не запускает обычные downstream push workflows.
**Исправление:** добавлены workflow_run follow-ups для Pages publishing и Offline Cat QA; они должны checkout latest main и передавать точный checkout SHA через build/artifact/verify-live.
**Проверка:** workflow_run автоматически запустил Pages #1774 [47309333970](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47309333970) и Offline Cat #237 [47309334203](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47309334203) на новом main SHA 8c419f8b. Pages build, deploy, verify-live и Offline Cat QA — SUCCESS.
**Статус:** VERIFIED FIXED.


### ERR-030 — Error Intelligence validation: новые записи не содержали обязательный sources array (2026-12-04)

**Контекст:** SOLO Error Intelligence validation #98, run [47308891535](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47308891535), job validate (144958843030), commit 17322d865783152b0ecc107a65aa123fa12a0fff, step Validate knowledge and incident databases.

**Точная ошибка:** validator вернул Malformed case для пяти новых записей WF-TEST-REGEX-ESCAPE-001, WF-TARRHUN-TEST-COLOR-001, WF-REFERENCE-CATALOG-COUNT-001, WF-REFERENCE-WHEEL-COUNT-001 и GHA-WORLDFORGE-BOT-COMMIT-TRIGGER-001.

**Подтверждённая причина:** tools/error-intelligence/cli.mjs требует, чтобы каждая запись known-errors.json содержала id, title, непустой signature и массив sources. Новые записи были созданы без sources.

**Исправление:** всем пяти записям добавлен sources: []; добавлена отдельная запись WF-ERROR-REGISTRY-SCHEMA-001, чтобы это требование не потерялось.

**Проверка:** исправление ожидает повторного SOLO Error Intelligence validation workflow. Проверку нельзя считать пройденной до успешного выполнения обоих validate-шагов.

**Статус:** VERIFIED FIXED. SOLO Error Intelligence validation #99 [47309334208](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47309334208) успешно выполнил Validate knowledge and incident databases и Run error intelligence regression tests. Валидатор не ослаблялся.


### ERR-031 — Poison River startup: jump-link graph не импортирован (2026-12-04)

**Симптом:** пользователь сообщил `Poison river Jump link is not definited`; запуск Poison River обрывается при инициализации карты.

**Подтверждённая причина:** `engine/v2/engine.js` передаёт `POISON_RIVER_JUMP_LINKS` в `buildNavigationGrid`, но не импортирует это имя. `engine/v2/poison-river-map.mjs` экспортирует его. Это вызывает `ReferenceError` до входа в раунд.

**Исправление:** ожидает добавления именованного импорта и регрессионной проверки, что все зависимости Poison River navigation импортированы из карты. Сам граф переходов и проверки маршрута сохраняются.

**Проверка:** ожидает engine/Poison River tests и live Pages browser acceptance с `map=poison-river`.

**Регрессионная проверка:** SOLO Engine V2 source checks [47322502132](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47322502132) — Run all engine unit tests SUCCESS; WG 2.0 Map Validation [47322502723](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47322502723) — Poison River geometry prototype tests SUCCESS; CSSBC Core CI [47322502190](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47322502190) SUCCESS на SHA `0fe4c256`.

**Статус:** FIX APPLIED / AWAITING LIVE PAGES VERIFICATION.


### ERR-032 — Poison River startup: не импортирован предикат проходимости (2026-12-04)

**Симптом:** после исправления ERR-031 запуск карты снова обрывался; кнопка «ЗАПУСК» оставалась заблокированной.

**Точная ошибка из browser artifact:** `ReferenceError: isPoisonRiverWalkableAt is not defined`.

**Первопричина:** `engine/v2/poison-river-map.mjs` экспортирует `isPoisonRiverWalkableAt`, а `engine/v2/engine.js` вызывает его внутри `activeMapWalkable()`, но не импортирует. Ошибка возникает при построении `buildNavigationGrid`. Доказательство: [SOLO browser interface audit #926](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47322502222), job `145006589122`, artifact `solo-ui-audit-926`.

**Исправление:** добавлен недостающий именованный импорт; добавлена регрессионная проверка import/export; браузерный smoke теперь обязан явно проверить `engineState=ready` и состояние кнопки запуска, выводя bootstrap error и console diagnostics вместо непрозрачного тайм-аута.

**Статус:** FIX APPLIED / AWAITING ENGINE, MAP AND LIVE BROWSER VERIFICATION.


### ERR-033 — Poison River live gameplay acceptance rejected: map, viewmodel, reports and jump (2026-12-04)

**Источник:** прямой отчёт пользователя после запуска опубликованной игры на телефоне, сборка `5f2437586e721552518b8542abecd8b47ffe00e8`.

**Наблюдения:** небо визуально выглядит движущимся кругами; ландшафт и карта фактически не соответствуют заданию и не выглядят перестроенными; квартал состоит из незавершённых примитивных построек; текстуры требуют полного аудита; реку нельзя пересечь пешком; руки viewmodel находятся слева от левого стика, висят отдельно, проигрывают анимацию, но не держат оружие; оружие прозрачное; отчёты об ошибках фактически не работают; прыжок чрезмерно долгий и нереалистичный.

**Диагноз:** пока не установлен. Это пользовательские runtime-наблюдения, а не вывод из исходников. Зелёные CI/source checks не покрывают эти критерии приёмки.

**Решение:** Poison River считать НЕ ПРИНЯТОЙ. После получения результата проверки V3 определить целевой SHA; карту перестроить с нуля по утверждённому ТЗ, провести аудит рельефа, геометрии, UV/материалов/opacity и реального пересечения реки. Viewmodel собрать как согласованный комплект рук+оружия с корректным grip/rig/анимацией. Исправить отчёты полным циклом UI→создание→сохранение→получение→подтверждение. Перенастроить физику прыжка.

**Проверка:** только live gameplay на мобильном устройстве, фактическое прохождение реки, проверка полного цикла отчёта, непрозрачности оружия и корректного удержания, свежий 30-camera report и визуальное одобрение пользователя.

**Статус:** OPEN / USER REJECTED.


### ERR-034 — Poison River: сухой коллектор был ниже уровня токсичной воды (2026-12-04)

**Источник:** повторная сверка исходника карты с утверждённым пользователем планом Poison River.

**Подтверждённая причина:** высота пола коллектора в `samplePoisonRiverLocalWalkHeight` была `-3.4 м`, а крыша — `-0.8 м`; при поверхности воды около `+0.05 м` проход оказывался под водой, хотя в визуальной геометрии он назывался сухим коллектором. Мостовой настил был задан на `+1.2 м`, то есть две переправы не совпадали по высоте.

**Исправление:** пол коллектора поднят до `+1.2 м`, крыша — до `+3.8 м` при просвете `2.6 м`; подходы и тесты высоты синхронизированы. Все внутренние названия tunnel заменены на collector, чтобы не возвращать ошибочную трактовку подводного тоннеля.

**Регрессионная защита:** unit tests требуют одинаковую высоту моста и коллектора, сухой проход и отсутствие underwater tunnel. Проверка геометрии и фактическая мобильная проходимость остаются обязательными перед приёмкой.

**Статус:** FIX APPLIED / AWAITING TESTS AND LIVE MOBILE VERIFICATION.


### ERR-035 — City V3: мини-карта скрывается сохранённой настройкой и не отображает план улиц (2026-12-04)

**Источник:** повторная проверка UI и сборщика City V3 после сообщения пользователя.

**Причина:** сохранённое значение `minimap:false` могло скрывать canvas после обновления; сам радар рисовал только collisionBoxes и не получал авторизованный слой дорог/тротуаров/контуров зданий из нового сборщика City V3.

**Исправление:** при загрузке City V3 мини-карта принудительно восстанавливается и обновляет устаревшую сохранённую настройку; сборщик передаёт в сцену `minimapFeatures` (дороги, тротуары и здания), которые рисуются вместе с фактическими collision footprints.

**Регрессионная защита:** тест проверяет восстановление видимости и наличие слоёв дорог/зданий. Визуальная проверка на телефоне остаётся обязательной.

**Статус:** FIX APPLIED / AWAITING CI AND LIVE MOBILE VERIFICATION.

### ERR-036 — Poison River: единый мировой координатный контракт (2026-12-04)

**Источник:** аудит поворота map root, мировых координат A/B, спавнов, переправ, воды и мини-карты после сообщения пользователя о зеркальном отображении.

**Причина:** геометрия хранится в локальной системе и поворачивается на +90°, тогда как координаты игровых целей/спавнов уже заданы в мировой системе. Преобразование было размазано по нескольким функциям и не имело общей регрессионной проверки; это позволяло рассинхронизировать визуальную карту и игровые подсистемы.

**Исправление:** введены общие `poisonRiverLocalToWorld` и `poisonRiverWorldToLocal`; преобразование прыжковых платформ и связей, тест высоты и тест токсичного канала используют один контракт. Игровые спавны, B и A на мини-карте читаются непосредственно из мировой спецификации.

**Регрессионная защита:** тест фиксирует A=(35,42), B=(-35,-42), T=(-68,22), CT=(68,-22), а также все четыре куба и пять прыжковых связей.

**Статус:** FIX APPLIED / AWAITING CI AND LIVE MOBILE VERIFICATION.


### ERR-037 — Poison River: release tests проверяли устаревшую inline-формулу спавнов (2026-12-04)

**Источник:** failed job build, [Publish SOLO Engine V2 run 47334371119](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47334371119), job 145045853885; commit `b22aa380e3824c531d22de6c7c03ed228c15df34`.

**Наблюдаемый сбой:** 178/180 тестов прошли. Два теста (#162 и #178) упали на assertions, ожидавших старую inline-формулу `team==='CT'?68:-68,z=team==='CT'?-22:22` в `engine.js`. Текущий runtime получает координаты из `POISON_RIVER_SPEC.spawnAnchors[team]` в `getSelectedMapSpawn()`.

**Подтверждённая причина:** тесты не были обновлены после централизации координат в мировой спецификации карты. Это устаревшие проверки исходного текста, а не доказательство неверных координат или ошибки запуска игры. Значения T=(-68,22) и CT=(68,-22) остаются закреплены в тестах спецификации карты.

**Исправление:** оба устаревших assertions заменены проверкой чтения `POISON_RIVER_SPEC.spawnAnchors[team]` и использования `getSelectedMapSpawn(state.playerTeam)`. Проверки координат остаются на уровне спецификации карты; runtime-тест подтверждает использование этой спецификации движком.

**Запрет обхода:** не добавлять обратно дублирующие координаты в `engine.js`, не ослаблять тесты и не отключать assertions. После commit требуется полный Core CI и Publish workflow, включая браузерную проверку WorldForge АК-74 и live Pages verification.

**Статус:** FIX COMMITTED / AWAITING CI AND PUBLISH VERIFICATION.


### ERR-038 — City V3: тест требовал отключённые маркеры после добавления слоя мини-карты (2026-12-04)

**Источник:** failed job build, [Publish SOLO Engine V2 run 47335514156](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47335514156), job 145049734848; commit `34b957b2b219e8d6d8ec1c5997f703af6e2d9805`.

**Наблюдаемый сбой:** 7/8 тестов City V3 прошли. Первый тест требовал `minimapMarkers:false`, но текущий сборщик экспортирует `minimapMarkers:true` и авторизованный массив `minimapFeatures` с дорогами, тротуарами и контурами зданий.

**Подтверждённая причина:** тест сохранил старое требование «без маркеров» после реализации иного поведения — полноценного слоя карты. Это устаревшее ожидание теста, не отсутствие мини-карты в runtime.

**Исправление:** название теста приведено к фактическому контракту City V3; assertion проверяет включённый слой `minimapMarkers:true` и наличие `minimapFeatures`. Проверка не ослаблена: она теперь требует именно данные, нужные радару.

**Статус:** FIX COMMITTED / AWAITING CI AND PUBLISH VERIFICATION.


### ERR-039 — SOLO Engine: cache-busting assertions отставали от версий runtime-модулей (2026-12-04)

**Источник:** [SOLO Engine V2 source checks run 47335720531](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47335720531), job 145050438327; commit `7bcc0bb00452a0df09e4e46d7e8bd0b0624f8148`.

**Наблюдаемый сбой:** тесты #155 и #166 требовали версии `poison-river-dry-collector-r12` и `engine.js ... runtime-r16`, тогда как актуальные исходники уже публикуют `poison-river-coordinate-contract-r13` и `engine.js ... runtime-r17`.

**Подтверждённая причина:** assertions фиксировали предыдущие cache-busting идентификаторы и не были синхронизированы с последующим изменением runtime-контракта. Это stale-test failure; импорт и HTML ссылаются на текущие версии.

**Исправление:** assertions обновлены на фактические идентификаторы r13/r17; проверка cache-busting сохранена, включая согласование карты и workbench.

**Статус:** FIX COMMITTED / AWAITING CI AND PUBLISH VERIFICATION.


### ERR-040 — WorldForge: мобильный smoke-тест не распознавал метрики модели из-за двойного экранирования regex (2026-12-04)

**Источник:** [Publish SOLO Engine V2 run 47335835673](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47335835673), job 145050843428, commit `e20960720e3004b786809fd0b3c0a634b1c5200f`.

**Наблюдаемый сбой:** мобильная проверка прошла загрузку страницы, выбор АК-74 и ожидание статуса «авторская модель АК-74», но затем завершилась тайм-аутом `page.waitForFunction: Timeout 15000ms exceeded` на проверке строки метрик.

**Подтверждённая причина:** regex в `tools/worldforge-reference-smoke.mjs` содержал двойное экранирование `[\\d\\s]`. В результате он искал буквальные последовательности обратной косой черты, а не цифры и пробелы в локализованной строке Babylon, например `12 212 verts · 24 224 tris · 50 деталей`. Это дефект приёмочного теста; лог не подтверждает сбой генерации АК-74.

**Исправление:** вынесен общий контракт `MODEL_METRICS_PATTERN` в `tools/worldforge-reference-assertions.mjs`; smoke-тест использует его и при тайм-ауте выводит фактические метрики, статус, активную модель и ошибки браузера. Добавлен отдельный regression test для пробельных/запятых-разделённых тысяч и отрицательных случаев.

**Подключение реестра к публикации:** Publish workflow теперь до браузерного smoke запускает `cli.mjs validate`, `capture.mjs validate`, regression tests Error Intelligence и тесты контракта WorldForge. Изменения реестра и тестов также включены в триггеры публикации. Неисправный или неконсистентный реестр блокирует выпуск.

**Статус:** FIX COMMITTED / AWAITING REGRESSION, BROWSER ACCEPTANCE AND LIVE PAGES VERIFICATION.


### ERR-041 — WorldForge: ASCII word boundary отклонял русское окончание метрик (2026-12-04)

**Источник:** [Publish SOLO Engine V2 run 47337935374](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47337935374), job 145058109386, regression test `tools/worldforge-reference-assertions.test.mjs`.

**Наблюдаемый сбой:** после исправления двойного экранирования тест с корректной строкой `1,024 verts · 2,048 tris · 16 деталей` вернул `false`.

**Причина:** стандартная граница слова JavaScript `\\b` ориентирована на ASCII word characters и не распознаёт границу после кириллического окончания `деталей`.

**Исправление:** вместо `\\b` используется явное условие конца строки или пробела после русского суффикса. Проверки обеих систем разделителей тысяч сохранены.

**Статус:** FIX COMMITTED / AWAITING REGRESSION AND BROWSER VERIFICATION.


### ERR-042 — WorldForge: часть моделей показывала только число вершин (2026-12-04)

**Источник:** Publish SOLO Engine V2 run 47339472308, browser smoke на алмазной вилке.

**Наблюдаемый сбой:** модель создавалась и получала QA-статус, но строка метрик содержала только `2 448 verts`, без числа треугольников и деталей. Smoke ожидал полный единый формат и остановил публикацию.

**Причина:** разные ветви `openModel` вручную формировали метрики; несколько моделей не выводили triangles и component count.

**Исправление:** введена общая `setModelMetrics`, которая считает вершины, треугольники по индексам мешей и число конструктивных компонентов для всех встроенных моделей.

**Статус:** FIX APPLIED / AWAITING WORLD FORGE SMOKE AND PAGES PUBLICATION.


### WF-013 — WorldForge reference smoke label mismatch (2026-12-04)

**Контекст:** WorldForge Pipeline run [47381050733](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47381050733), job 145208950365, commit `dce36c3f5ad4883c0df2de6da4ee6ee797cbbdfb`, step Regression tests.

**Точная ошибка:** `missing full-metrics wait for diamond fork`.

**Подтверждённая причина:** браузерный smoke использует точную подпись `Diamond fork`, а статический UI-тест искал `diamond fork` с другим регистром. Smoke действительно содержит вызов `waitForModelMetrics(page,'Diamond fork')`; проблема находится в устаревшем ожидании теста.

**Исправление:** синхронизировать точное строковое ожидание теста с действительной подписью smoke. Не удалять и не ослаблять сам metrics wait.



**Проверка:** WorldForge Pipeline [47381415832](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47381415832) — Syntax checks SUCCESS, Regression tests SUCCESS (183 passed, 0 failed) на SHA `aa75a5bff2fbba4bb0bd2681fa4d199bfdbe495f`. SOLO Error Intelligence validation [47381415641](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47381415641) SUCCESS на том же SHA.

**Статус:** VERIFIED FIXED.


### WF-014 — WorldForge batch QA expected count is stale (2026-12-04)

**Контекст:** WorldForge Offline Cat Smoke [47381003236](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47381003236), job 145208778916, SHA `0934914c5469bbd5ece5c9b573324c26e5f1c489`.

**Точная ошибка:** `Batch QA did not finish all eleven models (12/11)`.

**Подтверждённая причина:** smoke script жёстко ожидает 11 моделей, тогда как актуальный список модельера содержит 12. JSON-артефакт подтверждает `completed=12`, `total=12`, все 12 объектов отрендерены в 14 ракурсах.

**Исправление:** сравнивать фактические `completed`, `models.length` и `total` из отчёта; отдельную проверку полноты каталога оставить.

**Статус:** FIX APPLIED / AWAITING VERIFICATION.

### WF-015 — Learning gate ошибочно блокирует намеренно полупрозрачный пластик (2026-12-04)

**Контекст:** тот же WorldForge Offline Cat Smoke [47381003236](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47381003236), JSON-артефакт `worldforge-batch-model-qa.json`.

**Наблюдение:** learning gate отклонил `Barrel · translucent deep cobalt polymer` (alpha 0.58) и `Refill tube · clear polymer` (alpha 0.42).

**Подтверждённая причина:** новый allowlist не включал слова `translucent` и `clear`, хотя существующий WorldForge quality gate распознаёт их как намеренно прозрачные материалы.

**Исправление:** синхронизировать allowlist нового learning gate с существующим quality gate; добавить регрессионные тесты для обоих случаев и сохранить блокировку действительно случайной прозрачности.

**Статус:** FIX APPLIED / AWAITING VERIFICATION.


### WF-016 — WorldForge batch-count test reads the wrong smoke source (2026-12-04)

**Контекст:** WorldForge Pipeline [47382996354](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47382996354), job 145215786915, SHA `44e258438d9d60dd817b46dfe15ad981f3090fe0`.

**Точная ошибка:** статическая проверка `/batch\.completed!==expectedModelCount/` не найдена в содержимом `smoke`.

**Подтверждённая причина:** переменная `smoke` в этом тесте читает `tools/worldforge-reference-smoke.mjs`, а новая проверка пакетного количества находится в `tools/worldforge-offline-cat-smoke.mjs`.

**Исправление:** читать отдельную переменную `batchSmoke` из правильного файла и проверять динамический контракт именно там.

**Статус:** FIX APPLIED / AWAITING VERIFICATION.

### ERR-043 — Poison River: горизонтальная система русла не соответствовала диагональному авторскому чертежу (2026-12-04)

**Источник:** failed job [Poison River and City V3 Map Tests run 47376880620](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47376880620), job 145194214644; пользовательский чертёж 2026-12-04.

**Причина:** вода, профиль рельефа, переправы, hazard mask и walk-height использовали прежнюю горизонтальную локальную ось. После уточнения чертежа требовалась единая диагональ SW→NE. Площадки высоты T/CT также не совпадали с мировыми spawn anchors.

**Исправление:** добавлен общий диагональный channel basis; он применяется к воде, берегам, terrain height, мосту, сухому коллектору, центральным платформам, лесным полосам и hazard mask. По найденному logs/47.jpeg коллектор заменён на два круглых бетонных ствола с четырьмя порталами; одиночный прямоугольный короб не используется. Площадки T/CT исправлены; аудит сравнивает фактические мировые позиции маркеров спавна с мастер-ТЗ.

**Регрессионная защита:** диагональные unit tests, top-down workbench preview, world-space spawn-anchor audit. Старый City V3 30-camera отчёт не считается доказательством Poison River.

**Статус:** FIX APPLIED / AWAITING CURRENT PR CI AND VISUAL REVIEW.


### ERR-044 — Poison River: навигационная сетка блокировала входы на центральные прыжковые платформы (2026-12-04)

**Источник:** [Poison River and City V3 Map Tests run 47377200693](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47377200693), job 145195347837; diagnostic `POISON_RIVER_DIAGONAL_NAV`.

**Причина:** вход/выход прыжкового маршрута находились на расстоянии 9 м от оси русла. При шаге nav grid 1.5 м ближайшие центры ячеек смещались внутрь токсичной зоны и становились непроходимыми.

**Исправление:** вход/выход перенесены на ±10.5 м в channel coordinates; синхронно обновлены геометрия launch/landing, walk-height и jump links. Маска токсичной воды не ослаблялась.

**Регрессионная защита:** A* должен находить путь через все четыре платформы на реальной сетке 1.5 м; live bot traversal остаётся отдельной проверкой.

**Статус:** FIX APPLIED / AWAITING CURRENT PR CI.


### ERR-045 — Poison River: QA и Workbench использовали устаревший горизонтальный контракт и cache key (2026-12-04)

**Источник:** [SOLO Engine V2 source checks run 47377200595](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47377200595), job 145195345727.

**Причина:** после перехода к диагональной геометрии тесты всё ещё ожидали старый hill-stream, старые координаты и tunnel hook; Workbench продолжал импортировать старый cache-busting URL.

**Исправление:** assertions и runtime hooks синхронизированы с диагональным руслом и сухим коллектором; engine и Workbench используют один новый cache key.

**Статус:** FIX APPLIED / AWAITING CURRENT PR CI.

### ERR-046 — Poison River: строгая проверка равенства отклоняла корректную высоту ramp из-за float precision (2026-12-04)

**Источник:** [Poison River and City V3 Map Tests run 47378138497](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47378138497), job 145198625997.

**Наблюдаемый сбой:** тест ожидал 0.24, а диагональная интерполяция вернула 0.24000000000000044; навигационные узлы уже были проходимы.

**Причина:** строгая проверка равенства применялась к результату вычисления с floating-point координатным преобразованием.

**Исправление:** заменено на сравнение абсолютной погрешности меньше 1e-9. Runtime-значения и hazard mask не менялись.

**Статус:** FIX APPLIED / AWAITING CURRENT PR CI.

### ERR-047 — Poison River: runtime root использовался до инициализации (2026-12-04)

**Источник:** SOLO UI Acceptance run 47379878094, browser-audit, Poison River bootstrap.

**Точная ошибка:** `ReferenceError: Cannot access 'root' before initialization` в `buildPoisonRiverMap`; визуализатор Workbench также зависал, поскольку использовал тот же модуль карты.

**Причина:** круглые стволы коллектора привязывались к `root` до объявления `const root` в конце функции построения карты.

**Исправление:** общий `PR diagonal map root` создаётся в начале `buildPoisonRiverMap`; все меши карты присоединяются к нему после построения. Координатные преобразования и геометрия не менялись.

**Регрессионная защита:** обязательный runtime bootstrap в SOLO UI Acceptance должен дойти до `engineState=ready`; отдельно должен запускаться диагональный Workbench и захватывать виды.

**Статус:** FIX COMMITTED IN PR #280 / AWAITING BROWSER VERIFICATION.


### ERR-048 — Poison River: Playwright locator waits for navigation after successful START click (2026-12-05)

**Источники:** [Publish SOLO Engine V2 run 47471023303](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47471023303), job [145519330155](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47471023303/job/145519330155); повтор [run 47471831212](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47471831212), job [145521991413](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47471831212/job/145521991413).

**Точная причина:** Playwright успешно доставил click: в runtime report `gameplay.started=true`, `pointerLocked=true`, 11 ботов, `pageErrors=[]`, `failedRequests=[]`. Тайм-аут произошёл после `click action done`, на этапе `waiting for scheduled navigations to finish`. Игра уже работала; это не ошибка старта, сервера или Pointer Lock.

**Исправление:** проверить видимость, enabled и верхний hit target кнопки через `elementFromPoint`, затем отправить реальный браузерный ввод через `page.mouse.click` в центр проверенной кнопки. После этого отдельно дождаться `gameplay.started===true`. Не использовать DOM `element.click()`, synthetic events или Pointer Lock shim.

**Статус:** FIX APPLIED / AWAITING RUNTIME AND UI RE-RUN. Record: `PR-RUNTIME-START-POINTERLOCK-001`.

### ERR-049 — Poison River Workbench: зависание page.screenshot на WebGL (2026-12-05)

**Источник:** [Publish SOLO Engine V2 run 47468328836](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47468328836), job [145510540462](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47468328836/job/145510540462).

**Точная ошибка:** `page.screenshot: Timeout 60000ms exceeded` при захвате ракурса WebGL-карты.

**Исправление:** только в отдельном Workbench включён `preserveDrawingBuffer`; кадры сохраняются напрямую через canvas `toDataURL('image/png')` с проверкой PNG signature и размера. Игровой движок это изменение не затрагивает.

**Статус:** FIX APPLIED / AWAITING NINE-VIEW CAPTURE. Record: `PR-WORKBENCH-CANVAS-CAPTURE-001`.

### ERR-050 — SOLO browser audit: устаревший путь Poison River runtime (2026-12-05)

**Источник:** [SOLO browser interface audit run 47468344392](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47468344392), job [145510713130](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47468344392/job/145510713130).

**Точная ошибка:** `test -s engine/v2/poison-river-map.mjs` завершился до `node --check`.

**Причина:** карта уже использовала `poison-river-worldforge.mjs`, а audit manifest ссылался на удалённый файл. Это была ошибка списка файлов, не синтаксиса JavaScript.

**Исправление:** путь заменён; добавлен тест, который извлекает shell-manifest, проверяет все 18 путей и наличие файлов.

**Статус:** FIX APPLIED / AWAITING AUDIT RERUN. Record: `SOLO-AUDIT-RUNTIME-MODULE-MANIFEST-001`.

### ERR-051 — Poison River UI audit: неверный контракт геометрии и абсолютная высота Y (2026-12-05)

**Источник:** [SOLO UI Acceptance run 47468360673](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47468360673), job [145510734944](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47468360673/job/145510734944).

**Наблюдение:** игра была запущена, карта Poison River выбрана, боты выключены, 784 mesh в сцене, page errors отсутствовали. Камера CT находилась на отрицательной мировой высоте, допустимой для низменного рельефа.

**Причина:** audit ожидал несуществующее `geometry.passed` и требовал положительный абсолютный Y вместо проверки высоты над землёй.

**Исправление:** проверяются реальные `geometry.ramps.passed`, `geometry.sky.passed`, terrain/forest metadata и clearance относительно `samplePoisonRiverWalkHeight`.

**Статус:** FIX APPLIED / AWAITING BROWSER ACCEPTANCE. Record: `PR-UI-AUDIT-GEOMETRY-CONTRACT-001`.

### ERR-052 — Poison River Workbench: ошибка регулярного выражения PNG data URL (2026-12-05)

**Источник:** [SOLO UI Acceptance run 47468360673](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47468360673), job [145510734944](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47468360673/job/145510734944).

**Точная ошибка:** `SyntaxError: Invalid regular expression flags`.

**Причина:** слеш в regex literal был экранирован дважды, и `png` интерпретировался как флаги.

**Исправление:** проверка префикса `data:image/png;base64,` через `startsWith`, затем декодирование только проверенного суффикса.

**Статус:** FIX APPLIED / AWAITING NINE-VIEW CAPTURE. Record: `PR-PREVIEW-PNG-DATAURL-REGEX-001`.

### ERR-053 — CSSBC Agent Orchestrator: внешний Pi provider/harness HTTP 502 (2026-12-05)

**Источники:** [run 47441982866](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47441982866), [run 47450221523](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47450221523), [run 47460330821](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47460330821).

**Наблюдение:** три scheduled запуска исчерпали по три попытки; Pi harness возвращал timeout, model_error, aborted или unanswered. Ошибка возникала до tool calls и не связана с игрой или Pages.

**Действие:** зарегистрировано как внешняя зависимость. Точная причина не доказана; задачи сохраняются в очереди/review, без ложного статуса «исправлено».

**Статус:** EXTERNAL DEPENDENCY / UNRESOLVED. Record: `CSSBC-AGENT-PI-PROVIDER-502-001`.

### ERR-054 — SOLO browser audit: тест manifest неверно разбирал последнюю shell-строку (2026-12-05)

**Источник:** [SOLO UI Acceptance run 47469549249](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47469549249), job [145514536854](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47469549249/job/145514536854).

**Точная ошибка:** регрессионный тест видел 17 путей вместо 18 и сохранял пробелы после удаления обратного слеша.

**Причина:** парсер не включал строку с `; do` и не обрезал пробелы повторно.

**Исправление:** включается завершающая строка, удаляются `; do` и символ продолжения, затем снова выполняется trim.

**Статус:** FIX APPLIED / AWAITING AUDIT RERUN. Record: `SOLO-AUDIT-MANIFEST-PARSER-001`.

### ERR-055 — WorldForge: устаревшее ожидание 12 моделей вместо 19 (2026-12-05)

**Источник:** [Publish SOLO Engine V2 run 47468344336](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47468344336), jobs [145511493329](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47468344336/job/145511493329) и [145513720573](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47468344336/job/145513720573).

**Наблюдение:** в опубликованном меню было 19 доступных моделей, включая шесть вариантов коттеджа. Smoke test требовал ровно 12.

**Исправление:** проверяется набор обязательных ID, отсутствие дублей и реальная загрузка каждого из шести вариантов с проверкой variant metadata и геометрии.

**Статус:** FIX APPLIED / AWAITING LOCAL AND LIVE MODEL QA. Record: `WORLDFORGE-REFERENCE-CATALOG-COUNT-001`.

### ERR-056 — SOLO GA smoke: Poison River запускался без утверждённого чертежа (2026-12-05)

**Источник:** [Publish SOLO Engine V2 run 47468344336](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47468344336), job [145511493329](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47468344336/job/145511493329).

**Причина:** общий smoke отправлял Poison River brief без пользовательского утверждённого blueprint. Картограф корректно остановил публикацию; тест ждал только успех и скрывал сообщение об отказе 30 секунд.

**Исправление:** общий smoke использует generic Training map, ждёт либо успешный nav audit, либо явный текст отказа. Строгий blueprint gate Poison River не ослабляется.

**Статус:** FIX APPLIED / AWAITING EXACT CARTOGRAPHER SMOKE. Record: `SOLO-GA-SMOKE-BLUEPRINT-PRECONDITION-001`.

### ERR-057 — Pages deploy не блокировался ошибками обязательной modeler acceptance (2026-12-05)

**Источник:** [Publish SOLO Engine V2 run 47468344336](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47468344336), job [145511493329](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47468344336/job/145511493329).

**Причина:** два pre-deploy acceptance шага и live SOLO GA verification имели `continue-on-error: true`. Ошибки не останавливали build, артефакт и deploy; затем `verify-live` падал уже после публикации.

**Исправление:** обязательные modeler acceptance теперь блокируют build; второй независимый smoke запускается через `if: always()`, но сохраняет failed job. Artifact и deploy зависят от успешного build.

**Статус:** FIX APPLIED / AWAITING FULL BUILD → DEPLOY → LIVE VERIFY. Record: `PUBLISH-MODELER-ACCEPTANCE-NONBLOCKING-001`.

### ERR-058 — WorldForge: duplicate `routes` key hides a connected T–CT path (2026-12-05)

**Источник:** [Publish SOLO Engine V2 run 47471831212](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47471831212), job [145521991413](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47471831212/job/145521991413).

**Точная ошибка:** desktop smoke reported `T-to-CT navigation must connect`, while the immediately preceding `navConnected` assertion passed.

**Причина:** объект `window.__WORLDFORGE_AUTOCARTOGRAPHY__` объявлял `routes` дважды. Второе поле с path arrays перезаписывало первое поле с `found` и `length`. Локальный план и `__WORLDFORGE_NAV_AUDIT__` подтверждали связный маршрут; ошибочной была публичная диагностическая форма.

**Исправление:** единое поле `routes` хранит `found`, `length` и `path`; `routeAudit` строится непосредственно из локального плана. Добавлен регрессионный тест против повторного ключа.

**Статус:** FIX APPLIED / AWAITING DESKTOP AND MOBILE CARTOGRAPHER SMOKE. Record: `WORLDFORGE-CARTOGRAPHY-ROUTE-SNAPSHOT-DUPLICATE-001`.

### ERR-059 — Poison River: water, sky and forest visuals diverge from the authored brief (2026-12-05)

**Источник:** [Publish SOLO Engine V2 run 47471831212](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47471831212), visual artifact `poison-river-preview/02-overview.png` and `poison-river-runtime/poison-river-runtime-failure.png`.

**Наблюдение:** preview showed a dark green/near-black river, a flat blue-grey/blue sky and spherical low-detail canopy clusters. The authored brief requires toxic-yellow water, an overcast cloud sky and a natural layered conifer forest.

**Причина:** source explicitly used green water texture/material, a flat blue-grey sky without a cloud texture, and sphere-based needle clusters. Existing geometry checks only counted meshes and sky presence, so the visual mismatch passed.

**Исправление:** map version 25 changes the water to toxic yellow, adds a procedural overcast cloud texture and replaces sphere crowns with layered conifer bough tiers. The geometry audit now validates these visual properties; the runtime UI audit checks water, sky and forest style.

**Статус:** FIX APPLIED / AWAITING 9-VIEW VISUAL AND RUNTIME VERIFICATION. Record: `PR-VISUAL-TOXIC-WATER-OVERCAST-FOREST-001`.


### ERR-060 — 2026-12-05 — Poison River: лес не достигает заданного количества, блокируя выпуск

**Статус:** первопричина подтверждена по live Chromium smoke run 47476578331, job 145538566229; исправление внесено, ожидает полного повторного CI и live Pages verification.

**Наблюдение**
- Workflow: `Publish SOLO Engine V2`, run 47476578331, commit `1825baa565f4a398ca91675c55c7e641f9fec338`.
- Все статические проверки карты прошли, но запуск игрового движка остановился на `WorldForge layered conifer forest is not active`.
- Runtime diagnostic показал: `treeCount: 350`, `treeStyle: layered-conifer-boughs`; вода и облачное небо прошли аудит.

**Подтверждённая первопричина**
- В `engine/v2/poison-river-worldforge.mjs` генератор пытался разместить 360 деревьев максимум за 560 итераций.
- Деревья намеренно отбрасываются в канале реки, около мостов, коллектора, спавнов и объектов A/B. Фиксированный бюджет попыток недостаточен, поэтому генератор завершался с 350 деревьями.
- Аудит требовал ровно 360, что правильно блокировало запуск; ослаблять аудит или пропускать smoke test нельзя.

**Исправление**
- Увеличен ограниченный детерминированный бюджет размещения до 10 000 попыток; целевое количество берётся из `POISON_RIVER_SPEC.forestTreeCount`.
- Добавлена явная ошибка с фактическим/ожидаемым количеством, если даже расширенный бюджет не дал нужный лес.
- Аудит и runtime smoke проверяют фактическое прохождение леса, а регрессионный тест фиксирует достаточный бюджет попыток.
- Deploy остаётся зависимым от успешного build: при любой ошибке тестов Pages не публикует непроверенный артефакт.

**Дополнительная совместимость CI**
- Обновлены GitHub Actions до Node 24-compatible актуальных major: checkout v7, setup-node v7, upload-artifact v7, configure-pages v6, upload-pages-artifact v5 и deploy-pages v5.
- Проверять не только зелёный build: обязательны успешные deploy и verify-live на точном SHA.

**Критерии закрытия**
1. Runtime smoke стартует Poison River и подтверждает ровно 360 деревьев.
2. Проверены прыжки через четыре контейнера и проход сухого коллектора.
3. Все шесть вариантов коттеджей проходят acceptance.
4. Pages artifact собирается и deploy job завершается success.
5. verify-live подтверждает опубликованные WorldForge-моделер и SOLO runtime на точном SHA.


**Дополнение ERR-060 — кэш-бастинг и регрессионные проверки**
- После исправления леса обновлены версии модулей: загрузчик `engine.js` в `index.html` получил новый query token, а сам `poison-river-worldforge.mjs` — новый token в игровом движке и отдельном workbench. Это предотвращает использование браузером старого модуля после публикации.
- Первый повторный CI поймал два устаревших ожидания в `engine/v2/engine.test.mjs`: тесты продолжали требовать старые cache tokens r35/r36. Исправлены сами ожидаемые значения на актуальные r36/r37; проверка не отключалась и не ослаблялась.
- Runtime/geometry tests на коммите `966b71bcadb1c6505e97fbc97253eece3217c1bd` прошли; оставшийся блокер того CI — несовпадение cache-token assertions, выявленное после целенаправленного обновления URL модулей.


**Дополнение ERR-060 — повторный прогон выявил второе устаревшее ожидание**
- После обновления cache tokens тест `Poison River runtime and geometry imports bust stale browser caches` уже проходит.
- Повторный прогон выявил ещё одну независимую старую проверку `r35` в тесте HUD repair r2 (`engine/v2/engine.test.mjs`). Обновлено ожидаемое значение на фактический loader token `r36`; сами проверки HUD и загрузки не ослаблены.
- Следующий выпуск должен пройти все три параллельные проверки: Core CI, Poison River/City map tests, Publish SOLO Engine V2, затем deploy и verify-live.


### ERR-061 — 2026-12-05 — отменённый Pages build удерживает concurrency и блокирует следующий релиз

**Статус:** первопричина подтверждена по Actions runs 47478543666 (Publish run 2092) и 47478800275 (Publish run 2097); исправление внесено, ожидает проверки нового release run.

**Наблюдаемое состояние**
- Run 2092 был отменён после нового push, но его job продолжил выполнять браузерный acceptance step.
- В job остался шаг `Accept the universal WorldForge reference modeler on mobile` со статусом `in_progress`; следующие release steps ожидали.
- Новый run 2097 находился в `pending` и не имел созданных jobs.
- В publish workflow были `if: always()` на тяжёлых браузерных проверках и общий concurrency group `solo-engine-pages`.

**Подтверждённая первопричина**
- Условие `always()` продолжало запускать тяжёлые acceptance/artifact steps даже после отмены workflow.
- Отменённый run удерживал общий concurrency group и блокировал следующий Pages build до завершения оставшихся шагов.

**Исправление**
- Переименована concurrency group в `solo-engine-pages-v2`, чтобы новый релиз не стоял за старым orphaned run.
- Все post-smoke acceptance и artifact steps переведены на `!cancelled()`: сбор доказательств при обычной ошибке сохраняется, но при отмене тяжёлые задачи не продолжаются.
- Добавлены 8-минутные таймауты двум отдельным browser acceptance шагам.
- Добавлен регрессионный contract test, который запрещает возвращение `if: always()` в release workflow.
- Вспомогательные source-check и WG2 map-validation workflows переведены на Node 24-compatible checkout/setup-node v7.

**Критерии закрытия**
1. Новый Publish SOLO Engine V2 run создаёт build job, не ожидая старого concurrency lock.
2. Build проходит forest/runtime smoke, все шесть cottage acceptance и проверку WorldForge.
3. Pages artifact загружен, deploy завершён success.
4. verify-live проверяет точный SHA на опубликованном Pages URL.


**Дополнение ERR-061 — синхронизация acceptance-контракта**
- Первый прогон после смены concurrency group выявил ещё один тестовый контракт, который жёстко ожидал прежнее имя `solo-engine-pages`.
- Обновлено ожидание на `solo-engine-pages-v2`. Проверка сохранения `cancel-in-progress: true` оставлена; регрессионный тест отменённых шагов продолжает проверять `!cancelled()` и таймауты.


**Дополнение ERR-061 — обновлён контракт modeler acceptance**
- Первый запуск после смены concurrency group выявил тест, который требовал два условия `if: always()` для независимых modeler smoke checks.
- Контракт обновлён: оба независимых smoke checks должны продолжаться после обычной ошибки предыдущего шага, но обязаны останавливаться при отмене workflow через `!cancelled()`. Это сохраняет сбор диагностики и устраняет удержание очереди отменёнными сборками.


### ERR-062 — 2026-12-06 — WorldForge shared sculpting flatten regression test overstates brush falloff

**Статус:** исправлено в тесте; повторная проверка пройдена.

- Run: [47548980134](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47548980134), job pipeline-tests (145764039473), commit b9d4081c241b42273991f5241b4faec4b98d98fa.
- Тест требовал, чтобы все вершины внутри радиуса мгновенно оказались точно на плоскости. Реальная кисть корректно использует smoothstep falloff.
- Исправлено ожидание: вершины должны приближаться к плоскости в соответствии с весом кисти. Полный WorldForge Pipeline прошёл 206/206 тестов.

### ERR-063 — 2026-12-06 — Канонический Pages workflow не содержит контракт SOLO Engine publisher

**Статус:** блокер подтверждён повторно; требует восстановления правильного release workflow.

- Runs: [47548980125](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47548980125) и [47550100945](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47550100945).
- Тест tools/worldforge-modeler-acceptance-contract.test.mjs:58 не находит pre-deploy acceptance в .github/workflows/publish-solo-engine-v2.yml.
- Фактический workflow — Publish Poison River map visualizer. Не отключать контракт и не добавлять фиктивные шаги: восстановить издателя SOLO Engine и держать визуализатор Poison River отдельным workflow.


### ERR-064 — 2026-12-06 — Cartographer material studio referenced an undefined viewport variable

**Статус:** причина подтверждена; исправление внесено, ожидает повторного браузерного прогона.

- Run: [47550100986](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47550100986), job offline-cat (145767615277), commit bf7d96057b481b9e7bba211304ec38e939b6558d.
- Browser log: `cartographer: canvas is not defined`; cottage smoke timed out after browser initialization failed.
- В worldforge.html viewport доступен через $('view'), глобальной переменной canvas нет. Новый material studio использовал canvas в обработчике pointer events.
- Исправление: использовать $('view') во всех новых обработчиках и координатных вычислениях; не скрывать ошибку и не увеличивать timeout.
- Закрытие: повторный WorldForge Offline Assets Smoke с пустым browserErrors, затем полный WorldForge Pipeline.


**Дополнение ERR-063 — уточнение причины по истории workflow**
- История Git подтверждает, что commit `db8535e26f2a851a225268e0a70d47439be0a438` намеренно ограничил `publish-solo-engine-v2.yml` визуализатором Poison River. Это не повод возвращать в него чужие шаги. Устаревшим оказался сам контрактный тест: он продолжал требовать modeler acceptance в map-only publisher.
- Исправление: перенести требование mobile modeler acceptance в `worldforge-offline-cat-smoke.yml`, где запускается отдельный browser smoke модельера; Poison River publisher оставить отдельным.


### ERR-065 — 2026-12-06 — Mobile material smoke не раскрыл вложенную панель материалов

**Статус:** причина подтверждена; исправление сценария внесено, ожидает повторного браузерного прогона.

- Run: [47550685035](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47550685035), job offline-cat (145769433829), commit baccae9d617dbab49954be9ccd5e5a7d60eca17b.
- Playwright нашёл `#modelMaterialPreset`, но элемент оставался невидимым: основной drawer был открыт, вложенный `details#modelMaterialPanel` — нет.
- Исправление: открыть summary панели материалов и дождаться видимости контролов перед выбором preset. Не использовать force-click и не раскрывать все инструменты по умолчанию.
- Закрытие: повторный mobile smoke должен создать gravel PBR, выполнить UV paint и завершиться без browser errors.


### ERR-066 — 2026-12-06 — UI tests ожидают старую версию модуля материалов

**Статус:** причина подтверждена; тестовые ожидания обновляются.

- Run: [47551900972](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47551900972), job pipeline-tests (145773277106), commit 74079893c9dd251064c436806fe729b26e2accee.
- 215 тестов прошли; два UI-теста ожидали `worldforge-material-authoring.mjs?v=1-procedural-materials`, тогда как обе мастерские уже используют `?v=2-material-library`.
- Исправление: обновить версии в обоих UI-тестах и проверять наличие общих кнопок сохранения/загрузки материалов.
- Закрытие: повторный полный WorldForge Pipeline и браузерный тест IndexedDB save/load.


### ERR-067 — 2026-12-06 — UI-контракты не обновлены после перехода на слои материалов

**Статус:** исправлено в тестах; WorldForge Pipeline прошёл на commit `b8309e68ef7431f799c9e9aa4d27ea537cfdcd37`.

- Повторные неуспешные прогоны: [47553228297](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47553228297), [47553422529](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47553422529), [47553491074](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47553491074), [47553522162](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47553522162), [47553563644](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47553563644).
- После перехода на неразрушающие слои UI-тесты всё ещё ожидали прямую покраску `currentModelTexture`/`authoredTexture`; фактический код рисует в активный слой и композитит слои.
- Исправлены тесты обоих инструментов: проверяют layer stack, paintTarget, snapshots и сохранение слоёв. Pipeline на commit `b8309e68ef7431f799c9e9aa4d27ea537cfdcd37` прошёл.
- Ожидается браузерный smoke, который проверит добавление слоя, покраску, сохранение в IndexedDB и восстановление слоёв.

### ERR-068 — 2026-12-06 — Poison River forest-relief revision left stale mountain assertions

**Статус:** исправления внесены; ожидается повтор точного workflow.

- Run: [47692324340](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47692324340), job [146217389752](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47692324340/job/146217389752), commit `ca4d7f0c05d990d8677d90893527e46adc2c0b41`.
- Шаг `Poison River geometry, runtime handoff and regression tests`: 23 из 27 тестов прошли.
- Причина: после замены старого горного профиля тесты продолжали требовать высоту карты 600 м и metadata горного массива. Один тест проверял пешую проходимость в точке внутри токсичной реки; runtime smoke измерял высоту непосредственно на срезе тоннеля, а не рядом с локальным холмом.
- Исправление: обновлены ожидания высот и профиля, проверка проходимости перенесена на сухой участок холма, высота малого холма измеряется рядом с тоннелем. Линейные сетки забора и колючей проволоки растягиваются вместе с поверхностью карты; опоры и сюжетные объекты сохраняют собственный размер.
- Второй прогон: [47692679026](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47692679026), job 146218515201. Геометрические проверки прошли; остался один статический matcher, ожидавший фразу `small earth berm` вместо `small local earth berm`. Исправлен только текстовый matcher.
- Live runtime run [47693427276](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47693427276), job 146221337382: browser execution context was destroyed during the initial audit snapshot. Fence audit was returning Babylon mesh instances; it now returns JSON-safe booleans and counts, and smoke logs browser console/crash diagnostics.
- Закрытие: повторить тот же workflow на новом SHA, проверить визуальный artifact и реальный runtime. Не восстанавливать горы и не отключать проверки.

### ERR-069 — 2026-12-06 — Poison River bot A* bridge crossing stalls at the river center

**Статус:** исправление внесено; ожидается live runtime rerun.

- Run: [47693798927](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47693798927), job 146222457520, commit `c26dc91`.
- Переправа по кубам прошла; мост — нет. Бот дошёл до `x=-58, z=-4.10`, после чего A* маршрут опустел, зафиксирована одна ошибка пути, физический collision-block не отмечен.
- Исправление: после построения базовой navigation grid и после применения опционального cartography manifest runtime сохраняет узкие проходимые коридоры по центру авторского моста и сухого тоннеля. Открываются только клетки, которые проходят `isPoisonRiverWalkableAt`. Bridge smoke теперь заранее вычисляет A* маршрут и сообщает число его узлов и открытых клеток.
- Закрытие: бот должен дойти до `x=-58, z=+32` без path failures и blocked-флага. Игрок должен по-прежнему получать урон в токсичной воде.


### ERR-070 — 2026-12-07 — WorldForge Production Agent route contract test is stale

**Статус:** исправлено и проверено — native modeler workflow #47793154341, 62/62 теста.

- Run: [47792459308](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47792459308), job [146537829382](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47792459308/job/146537829382), commit `e3a618a1ee47a8afc9d2ee671497891095901743`.
- Шаг: `Verify native WorldForge geometry and six houses`; падение в `tools/worldforge-modeler-acceptance-contract.test.mjs:133`.
- Точный отказ: ожидался маршрут `authored-specialist`, фактический маршрут — `create-authored-specialist`.
- **Подтверждённая причина:** планировщик разделяет открытие существующей модели и создание новой; тест сохранил старое имя маршрута. Это устаревшее ожидание теста, а не отказ геометрического генератора. В том же job остальные 61/62 теста прошли; отдельный WorldForge Pipeline #1882 [47792459446](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47792459446) завершился SUCCESS.
- **Исправление:** обновить только assertion на `create-authored-specialist`, сохранив проверки выбранного специалиста, метода и обязательных MFG gates. Не возвращать старое имя маршрута и не ослаблять тест.
- **Закрытие:** повторить точный native WorldForge geometry workflow и проверить WorldForge Pipeline на исправленном SHA. До этого инцидент остаётся открытым.
- Record: `WORLDFORGE-PRODUCTION-AGENT-ROUTE-TEST-CONTRACT-001`; incident: `INC-WORLDFORGE-PRODUCTION-AGENT-ROUTE-47792459308`.


### ERR-071 — 2026-12-07 — Generic Production Agent plan skips final MFG audit

**Статус:** исправлено и проверено — native modeler workflow #47793154341, 62/62 теста.

- Run: [47792733852](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47792733852), job [146538762911](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47792733852/job/146538762911), commit `84a06d6b3d8e7e400fc895fbc59fef10ab917533`.
- После исправления ERR-070 старое имя маршрута больше не падает. Следующая проверка выявила реальную ошибку: план TEC-9 содержит `audit_mfg_pipeline → publish_current_model → accept_artifact`, но пропускает `audit_mfg_final`.
- **Подтверждённая причина:** P90-план уже содержит финальный audit, общий план создания специалистов — нет. При этом `accept_artifact` требует `state.mfgFinalPipeline.complete` для P90/TEC-9/AK-74/MP5A3.
- **Исправление:** добавить `audit_mfg_final` после GLB round-trip для всех планов, доходящих до MFG-приёмки; сохранить порядок и обязательность гейта.
- **Проверка:** native WorldForge modeler tests и WorldForge Pipeline должны пройти на одном SHA.
- Record: `WORLDFORGE-GENERIC-PLAN-MFG-FINAL-GATE-001`; incident: `INC-WORLDFORGE-MFG-FINAL-PLAN-47792733852`.


### ERR-072 — 2026-12-07 — Устаревшая формулировка запрета примитивов в acceptance test

**Статус:** исправлено и проверено — native modeler workflow #47793154341, 62/62 теста.

- Run: [47792992356](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47792992356), job [146539645795](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47792992356/job/146539645795), commit `c143ad5fe8439182e0333f8f1991fa4b4926e6ec`.
- Тест `tools/worldforge-modeler-acceptance-contract.test.mjs:151` ожидал старую фразу про «кубы», а планировщик вернул более точное: «не будет подменять его примитивами или случайной процедурной геометрией».
- **Причина:** устаревший текстовый assertion; блокировка неизвестного объекта и пустой план работают.
- **Исправление:** обновить regex под актуальный запрет примитивной/случайной подмены. Сохранить проверки `status === blocked` и `plan === []`.
- **Проверка:** повторить native WorldForge modeler tests и WorldForge Pipeline на одном SHA.
- Record: `WORLDFORGE-UNSUPPORTED-REASON-ASSERTION-STALE-001`; incident: `INC-WORLDFORGE-UNSUPPORTED-REASON-47792992356`.


### ERR-073 — 2026-12-07 — MFG simplifier failure-path assertion is case-sensitive

**Статус:** исправлено и проверено — WorldForge Pipeline #47794371546, 47/47 тестов.

- Run: [47793228465](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47793228465), job [146540440520](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47793228465/job/146540440520), commit `85c6a91a20e23a1d4e418f1a71354f7b0ff96074`.
- Положительный тест реального quadratic-decimation прошёл. Упал только негативный тест отсутствующего simplifier.
- **Причина:** regex ожидал `Quadratic simplification is unavailable` с заглавной буквы; реальное корректное сообщение: `Babylon quadratic simplification is unavailable; low-poly creation is blocked, not simulated.`.
- **Исправление:** сделать regex регистронезависимым и сохранить проверку явной блокировки.
- **Проверка:** повторить MFG workflow test и WorldForge Pipeline на одном SHA.
- Record: `WORLDFORGE-MFG-SIMPLIFIER-ERROR-ASSERTION-CASE-001`; incident: `INC-WORLDFORGE-MFG-SIMPLIFIER-47793228465`.


### ERR-074 — 2026-12-07 — WorldForge test selector skips MFG regression tests

**Статус:** исправлено и проверено — изменение MFG source выбирает 12 regression tests в #47794371546; selector safety tests прошли в #47794220166.

- Run: [47793685151](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47793685151), job [146541993834](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47793685151/job/146541993834), SHA `a913aec30b027d55990845bf50ffa0184d116b4a`.
- Изменён файл `engine/v2/worldforge-mfg-workflow.mjs`; selector сообщил: `Selected syntax checks: 1`, `Selected regression tests: 0`, `Full suite: no`. Workflow при этом завершился SUCCESS.
- **Причина:** тест `worldforge-mfg-workflow.test.mjs` добавлен в FULL_TESTS и группу models, но source regex в RULES не распознаёт `worldforge-mfg-workflow.mjs`.
- **Исправление:** добавить точное сопоставление и страховку: любой изменённый WorldForge source без выбранного regression test запускает полный набор, а не пустую проверку.
- **Проверка:** pipeline обязан показать и реально выполнить MFG workflow tests; нулевой набор для изменённого source запрещён.
- Record: `WORLDFORGE-MFG-SELECTIVE-TEST-MAPPING-GAP-001`; incident: `INC-WORLDFORGE-MFG-SELECTOR-47793685151`.


### ERR-075 — 2026-12-07 — Low Poly test fixture omitted Babylon transform objects

**Статус:** исправлено и проверено — WorldForge Pipeline #47794590824, 7/7 MFG-тестов.

- Runs: [47794045433](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47794045433) and [47794054947](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47794054947); jobs [146543208435](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47794045433/job/146543208435) and [146543238290](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47794054947/job/146543238290).
- Оба full-suite прогона упали в одном MFG-тесте: `Cannot read properties of undefined (reading 'x')` в `copyFrom` при переносе transform на LOD mesh.
- **Причина:** тестовый clone не имел Babylon-полей `position/rotation/scaling`. Реальный Babylon Mesh их предоставляет. Код дополнительно защитим от отсутствующих полей.
- **Исправление:** guard для необязательных transform-объектов и полноценный fake clone в тесте. Сохранить проверку фактического QEM и сокращения треугольников.
- **Проверка:** повторить полный WorldForge Pipeline и подтвердить MFG decimation test.
- Record: `WORLDFORGE-MFG-LOWPOLY-CLONE-TRANSFORM-TEST-FIXTURE-001`; incident: `INC-WORLDFORGE-MFG-LOWPOLY-TRANSFORM-47794045433`.


### ERR-076 — 2026-12-07 — P90 MFG browser smoke used an unsupported direct-launch query

**Статус:** причина подтверждена; исправление smoke-сценария ожидает повторной проверки.

- Run: [47794379987](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47794379987), job [146544504547](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47794379987/job/146544504547), SHA `ed167cf0ea1f9b2dca15c217ef263a6c7a5b0b52`.
- P90 MFG smoke не дождался метрик: `activeModelRoot=null`, статус оставался loading.
- **Причина:** тест открыл `?model=p90`, но приложение открывает P90 через видимый picker: `#openPen` → `#modelMenu [data-model='p90']`.
- **Исправление:** открыть обычную страницу, выбрать P90 через интерфейс, затем выполнять MFG операции. Не добавлять неподтверждённый direct-launch маршрут.
- **Проверка:** повторить browser smoke и получить фактическое сокращение Low Poly, UV audit и PBR audit.
- Record: `WORLDFORGE-P90-BROWSER-SMOKE-DIRECT-QUERY-001`; incident: `INC-WORLDFORGE-P90-SMOKE-DIRECT-QUERY-47794379987`.


### ERR-077 — 2026-12-07 — Active-model review test omits method-selection step

**Статус:** исправлено и проверено — Production Agent regression suite #47797018235, 10/10 тестов.

- Runs: [47795241430](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47795241430) and [47795235074](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47795235074).
- Падал только тест `active-model review includes preflight and final MFG gates`: фактический план правильно содержит `select_mfg_method`, ожидаемый массив пропустил этот шаг.
- **Причина:** предыдущая замена обновила другой массив, но не review-массив.
- **Исправление:** добавить `select_mfg_method` после `audit_current_model` в ожидаемую последовательность. Сам планировщик не менять.
- **Проверка:** focused production-agent tests и полный WorldForge Pipeline.
- Record: `WORLDFORGE-REVIEW-PLAN-METHOD-TEST-OMISSION-001`; incident: `INC-WORLDFORGE-REVIEW-PLAN-METHOD-47795241430`.


### ERR-078 — 2026-12-07 — Editor UI contract ran before NURBS/MFG controls were integrated

**Статус:** MFG UI controls проверяются корректно; исправлено последнее NURBS-ожидание: тест проверяет `createSweepMesh` и параметры degree/weights вместо несуществующего в HTML имени `resampleNurbs`; focused rerun ожидается.

- Run: [47796992212](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47796992212), job [146553124347](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47796992212/job/146553124347), SHA `d8ca92f101e8319c8868f563a704758c719c0d21`.
- Упали два новых UI-контракта: NURBS controls и Mirror/Loop/Array controls отсутствовали на промежуточном SHA. Остальные 32/34 теста прошли.
- **Причина:** тест должен читать `worldforge-reference.html`; MFG controls теперь проверяются там. Оставшийся сбой был в том, что тест требовал буквальное имя `resampleNurbs`, хотя страница вызывает `createSweepMesh` с `curveMethod`, `degree` и `weights`.
- **Исправление:** NURBS/MFG assertions используют `referencePage`; NURBS assertion проверяет реальный вызов `createSweepMesh`, а не внутреннее имя helper-функции.
- **Проверка:** повторить `worldforge-editor-ui.test.mjs` на текущем MAIN и затем browser smoke.
- **Запрещено:** ослаблять проверки или объявлять runtime готовым до браузерного теста.
- Record: `WORLDFORGE-EDITOR-UI-MFG-NURBS-CONTROLS-ORDER-001`; incident: `INC-WORLDFORGE-EDITOR-UI-MFG-NURBS-47796992212`.


### ERR-079 — 2026-12-07 — NURBS method test asserted the wrong capability category

**Статус:** исправлено и проверено — MFG workflow suite #47797642937, 11/11 тестов.

- Run: [47797499159](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47797499159), job [146554827323](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47797499159/job/146554827323), SHA `c01f42a09a7ae96b10fcbe0327afe60dfc36d34a`.
- Упал один тест из 11: он искал `rational-nurbs-sweep` в `primaryForms`, хотя метод корректно объявляет его в `supportedOperations`.
- **Исправление:** поправить категорию в тесте, не менять правильную структуру метода.
- **Проверка:** focused MFG workflow tests.
- Record: `WORLDFORGE-MFG-NURBS-METHOD-CATEGORY-ASSERTION-001`; incident: `INC-WORLDFORGE-MFG-NURBS-METHOD-CATEGORY-47797499159`.


### ERR-080 — 2026-12-07 — P90 browser smoke waited for a default model that is not loaded

**Статус:** причина подтверждена; исправление сценария ожидает повторного browser smoke.

- Run: [47797499223](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47797499223), job [146555305482](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47797499223/job/146555305482), SHA `c01f42a09a7ae96b10fcbe0327afe60dfc36d34a`.
- Страница открылась, но стартует без выбранной модели: `metrics=Загрузка…`, `model=null`. Smoke ожидал метрики до выбора P90.
- **Исправление:** сначала открыть drawer и выбрать P90 через `#openPen` → `#modelMenu [data-model='p90']`; метрики ждать после выбора.
- **Проверка:** полный P90 MFG browser smoke, включая Mirror, Loop, Array, snapshots, Low Poly, topology, UV и PBR.
- Record: `WORLDFORGE-P90-SMOKE-EMPTY-STARTUP-STATE-001`; incident: `INC-WORLDFORGE-P90-SMOKE-EMPTY-STATE-47797499223`.


### ERR-081 — 2026-12-08 — WorldForge Direct Control run cancelled before modeler execution

**Статус:** исправление внесено в отдельную ветку; требуется профильная проверка и повторное выполнение задачи.

- Run: [47877608745](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47877608745), job [146833420371](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/47877608745/job/146833420371), SHA `492916ade6c9670095db82662688542effb394c0`.
- Шаг `Install browser runtime` завершился как `cancelled`; разрешение task file и запуск реального модельера были пропущены. Это не ошибка геометрической операции.
- **Подтверждённая причина:** `.github/workflows/worldforge-control.yml` использовал `cancel-in-progress: true` для общей concurrency group, разрешая новому запуску отменять активный.
- **Граница диагноза:** вероятный триггер — более новый запуск в той же группе; конкретный отменивший run по имеющимся данным не установлен.
- **Исправление:** `cancel-in-progress: false`, регрессионный тест настройки workflow и постоянное правило: один task JSON на commit, ожидание терминального run перед зависимой задачей.
- **Дополнительная проверка перед повтором:** сохранённая задача R4 pass3 содержит 30 команд при лимите контракта 24; её необходимо разделить на два последовательных checkpoint-task, не ослабляя валидатор.
- **Проверка:** ожидаются WorldForge Pipeline и Error Intelligence validation на PR, затем реальный Direct Control run для TEC-9 R4. До успешного result JSON, GLB и project metadata операция не считается выполненной.
- Record: `WORLDFORGE-CONTROL-CANCELLED-BY-CONCURRENCY-001`; incident: `INC-WORLDFORGE-CONTROL-CANCELLED-47877608745`.

## 2026-12-29 — Poison River: smoke старой карты падает на рабочей ветке новой основы
- Run: https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52389357077 (ветка claude/poison-river-build), шаг «Run live Poison River gameplay, noclip and traversal smoke».
- Обстоятельство: в триггер workflow старой карты добавили рабочую ветку и стали чинить старый runtime (растянутый корень) ради прохождения теста.
- Решение: изменения старого runtime/engine/тестов откатаны к main; новая основа проверяется своим workflow «Poison River stage 1 preview». Сам smoke старой карты НЕ исправлен (статус: open); не считать verified-fixed.


### ERR-082 — 2026-12-30 — World Intelligence traversal recovery rejected a changed-approach retry

**Статус:** исправлено и проверено — World Intelligence core 19/19 и SOLO Engine V2 source checks успешно на SHA `17a57e438ba2b150addac94b129c0cf704189094`.

- Run: [52755072865](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52755072865), job [163281472992](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52755072865/job/163281472992), SHA \`2a17c923abbc91f490575e82aecc8e53aede114a\`.
- Шаг: Run World Intelligence core tests; 17/18 тестов прошли.
- Тест ожидал повторный прыжок с изменённым подходом, но recovery selector вернул alternate-traversal.
- **Подтверждённая причина:** единый фильтр запрещал повторять то же действие. Это правильно для альтернативного способа преодоления и обхода, но неправильно для retry с изменённой траекторией/подходом.
- **Исправление:** разрешать повтор того же действия только при явном изменении подхода или траектории и пока не исчерпан лимит retry. Неизменённая попытка по-прежнему запрещена.
- **Исправление:** тот же action разрешён только при изменённом approach или trajectory; одинаковая попытка остаётся запрещена.
- **Проверка:** [World Intelligence Core](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52755260634) — 19/19; [SOLO Engine V2 source checks](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52755260601) — success.
- Record: SOLO-WI-TRAVERSAL-RETRY-001; incident: INC-SOLO-WI-TRAVERSAL-52755072865.


### ERR-083 — 2026-12-30 — Stage 1 player jump smoke timed out before the observed jump apex

**Статус:** NEW / NEEDS RESEARCH. Не исправлять jump physics или smoke threshold в рамках World Intelligence PR.

- Run: [52755379825](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52755379825), job [163282494640](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52755379825/job/163282494640), tested head \`dff7aa81c6b026d8c838b260c088807b03e07891\`.
- Упал только live Stage 1 player Space jump wait. Roster/layout и предшествующие проверки прошли.
- Audit в момент timeout: camera Y 11.856 при start Y 11.72; playerMotor grounded=false, vy=2.481; gameplay started=true, paused=false, simTime=0.15, FPS=19.
- Следовательно, audit показывает игрока в воздухе с положительной вертикальной скоростью и подъёмом на 0.136 м, но тест не дождался ожидаемого apex +0.35 м за 10 секунд wall-clock.
- **Причина пока не подтверждена:** возможна проблема продвижения simulation clock/headless frames, различие synthetic document Space event и реального ввода либо ошибка ожидания теста. Это не доказательство поломки физики прыжка.
- **Следующий шаг:** сравнить с baseline без World Intelligence PR; проверить simulation time/requestAnimationFrame и тот же прыжок реальным вводом.
- **Запрещено:** ослаблять ожидаемую высоту ради зелёного CI, менять jump handler в рамках этого PR или объявлять smoke успешным.
- Record: SOLO-PLAYER-JUMP-SMOKE-SIMTIME-001; incident: INC-SOLO-PLAYER-JUMP-SMOKE-52755379825.

### ERR-084 — 2026-12-30 — проверка истока ждала высоты прежней горы

- Runs: [52847195232](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52847195232) (Publish, runtime-qa), 52847195040 (Map Tests), commit 56397479.
- Причина: по заданию #331 гора 48 м заменена массивом 40 м; smoke требовал source.y>35 и кромку на 20 м выше реки. Факт: 27,96 м, водопад 12,24 м, все три меша воды видимы.
- Исправление: пороги 22 / +9 / drop>9; проверки мешей, видимости и спуска не менялись. Статус: ожидает повторного прогона.
- Record: SOLO-PR-SPRING-SMOKE-GEOMETRY-001.

### ERR-085 — 2026-12-31 — Tactical Sandbox: таймеры ядра в миллисекундах при часах в секундах (#335)

- Симптомы: нелогичные цели, нет заметного взаимодействия и обучения на ошибках.
- Подтверждённые причины: `commitmentMs=3000` при времени в секундах держал цель 3000 с; намерения и сбои прошлого раунда переносились в новый; убеждения не истекали и не опровергались; позиции и цели всех союзников передавались напрямую; кроме контактов агенты ничего не сообщали; ранение и смерть не влияли на опыт.
- Исправление: настройки в секундах, `beginEpisode`, срок и опровержение контактов, радиодонесения о статусе и помощи, опыт из подтверждённых последствий. Проверки: `world-intelligence-behavior.test.mjs`, behavior batch.
- Не делать: передавать значения `*Ms` по умолчанию симуляции с секундными часами. Игровой адаптер всё ещё использует значения по умолчанию (вне области #335).
- Record: SOLO-WI-SECONDS-UNITS-001.

### ERR-086 — 2026-12-31 — Tactical Sandbox repeated deep snapshots and per-frame DOM rebuilds

- **Симптом:** пользователь сообщает о сильных фризах при запуске Tactical Sandbox.
- **Подтверждённая причина по исходному коду:** `requestAnimationFrame` вызывает полный `render()` каждый кадр; `render()` создаёт snapshot и перестраивает roster/inspector; `draw()` дополнительно строит snapshots раунда, агентов и ordnance; `advance()` отбрасывает snapshots каждого `step()` и затем строит ещё один.
- **Граница диагноза:** источник подтверждает лишнюю работу и аллокации в горячем цикле, но FPS/время кадра на Redmi 12 пока не измерены.
- **План исправления:** один переиспользуемый snapshot на обновление интерфейса; отдельные частоты симуляции, canvas и DOM; возможность выполнять шаг без snapshot; регрессии на число snapshot и сохранение решений/обучения ИИ.
- **Запрещено:** отключать мозг, восприятие, радиообмен или обучение ради FPS; заявлять проверку Redmi 12 без реального замера.
- **Проверка исходного исправления:** PR #337, commit `7c2d54da3e215531197a03f9f26bbcff65ba0c52`; World Intelligence tests, deterministic behavior/round batches и Chromium sandbox acceptance прошли в run [52902666749](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52902666749).
- **Ограничение:** реальный FPS на Redmi 12 не измерен; live Pages публикация ожидает merge PR #337.
- **Статус:** source fix verified; merge/publish and physical-device performance measurement pending. Record: `SOLO-WI-SANDBOX-SNAPSHOT-FANOUT-001`; incident: `INC-SOLO-WI-SANDBOX-SNAPSHOT-FANOUT-20261231`.


### ERR-087 — 2027-01-01 — Stage 1 runtime visual capture times out in Chromium WebGL compositor

- Run [53154114647](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/53154114647), job [164599743362](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/53154114647/job/164599743362), PR #401, head `8388679e7f07524521fcc0d9d7b1b44b8ab66601`.
- Exact failure: `page.screenshot: Timeout 30000ms exceeded` at `tools/mountain-capture.mjs:30`, after Playwright reported fonts loaded.
- Runtime report: `errors=[]`; Babylon.js v7.54.3 WebGL2 started; two `INVALID_OPERATION: texParameter: no texture bound to target` warnings appeared. No page exception or failed request was reported.
- **Diagnosis boundary:** screenshot compositor timeout in the test harness; not proof that the published game runtime failed. Related to ERR-049, but this is the playable Stage 1 runtime visual audit, not the standalone workbench.
- **Planned fix:** expose a QA-only capture hook using Babylon `Tools.CreateScreenshotUsingRenderTargetAsync(engine,camera,...)`; save and validate the returned JPEG. Keep all 15 views and all runtime assertions.
- **Do not:** remove views, merely increase timeout, enable `preserveDrawingBuffer` in the published game, disable WebGL or degrade map visuals.
- **Status:** NEW / FIX PENDING EXACT 15-VIEW VERIFICATION. Record: `PR-STAGE1-VISUAL-CAPTURE-RENDERTARGET-001`; incident: `INC-PR-STAGE1-VISUAL-CAPTURE-53154114647`.


### ERR-088 — 2027-01-01 — Tactical Sandbox move tool does not persist custom-agent position in exported scenario

- Повтор: run [53151619375](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/53151619375), job [164591870131](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/53151619375/job/164591870131); run [53154885433](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/53154885433), job [164602160079](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/53154885433/job/164602160079).
- Exact failure at `tools/world-intelligence-sandbox-smoke.mjs:90`: after adding a CT agent, using move tool at `x=24,z=50`, then exporting, `custom-agent-1` remains at `x=0.8698225955933339,z=63.60767272347398`.
- Both runs report identical exported coordinates. Browser loaded the sandbox with 17 agent elements and no page errors or failed requests.
- **Root cause not confirmed:** likely candidates include map canvas coordinate transform, pointer-to-world conversion, hit testing or editor state persistence. Do not infer which without instrumentation.
- **Scope isolation:** Tactical Sandbox only. Do not touch Poison River game runtime, forest optimization, or the user's active performance task.
- **Status:** NEW / REPEATED / NEEDS SEPARATE INVESTIGATION. Record: `WI-SANDBOX-EDITOR-MOVE-EXPORT-001`; incidents: `INC-WI-SANDBOX-EDITOR-MOVE-EXPORT-53151619375`, `INC-WI-SANDBOX-EDITOR-MOVE-EXPORT-53154885433`.

- Follow-up 2027-01-01: the same QA-only RenderTarget helper now replaces `page.screenshot` in `tools/poison-river-main-runtime-smoke.mjs` as well; PNG/JPEG signatures are validated. Published runtime still keeps `preserveDrawingBuffer` disabled. Verification pending the exact map and UI acceptance runs.


### ERR-089 — 2027-01-01 — Camera export smoke uses viewport flag instead of actual pointer capability

- Run [53155672536](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/53155672536), job [164605391142](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/53155672536/job/164605391142), PR #401.
- Exact failure at `tools/ui-smoke.mjs:243`: `locator.click: Timeout 30000ms exceeded` waiting for `#cameraExport`.
- The responsive HUD hides export/report on a coarse primary pointer. The smoke script selected the export branch using `isMobile`, which can disagree with `matchMedia('(pointer:coarse)')`; it attempted to click a deliberately hidden control.
- **Diagnosis:** browser-test pointer classification mismatch, not a broken JSON Blob export. Related known record: `WEB-HUD-CAMERA-EXPORT-HIDDEN-001`; this is its second occurrence.
- **Fix:** branch visibility assertions and export/download actions on measured `cameraPanel.primaryPointer`; keep viewport/mobile navigation separate.
- **Status:** FIX PENDING DESKTOP + COARSE-POINTER VERIFICATION. Do not force-click hidden controls.

- Follow-up 2027-01-01: simplified the QA helper to the same four-argument Babylon RenderTarget API already used by the in-game issue screenshot path, capped QA captures at 960×540/960×600, and added a 30-second timeout. Published runtime still keeps `preserveDrawingBuffer` disabled. Verification pending.
