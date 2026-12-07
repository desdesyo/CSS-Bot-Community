# Следующая задача

Статус: **IN_PROGRESS — Production Agent подключён; ожидается browser acceptance и расширение набора профильных генераторов**.

Проверенный code HEAD `main`: `7e448456`.

## Что подтверждено аудитом

- Полный аудит и сравнение с Blender, Substance 3D Painter, Houdini и Meshy: `docs/WORLDFORGE_GTA6_QUALITY_AUDIT.md`.
- WorldForge — Babylon.js browser authoring toolkit с отдельными авторами, контурной реконструкцией, скульптингом, процедурными материалами, UV paint и GLB export; это не универсальная AI 3D generation system.
- Learning system — детерминированная база правил, не нейросетевое обучение.
- 14 ракурсов раньше проверяли видимость/материалы, но не сравнивали соответствующие ракурсы с референсом.
- Структурный score ошибочно выглядел как общая оценка качества. Теперь scope явно обозначен как structural-only, художественное сходство не подменяется этим числом.

## Реализовано в текущей итерации

1. Подключён `worldforge-reference-critic.mjs` к синему `worldforge-reference.html`: для объекта, построенного из изолированного изображения, сравнивается фронтальный силуэт с реальным рендером. IoU ниже 72% блокирует передачу; диапазон 72–88% требует проверки. Это только одноракурсный силуэт, не semantic/artistic approval.
2. Reference source привязан к конкретному построенному объекту и очищается при переключении модели, чтобы не сравнивать новую модель со старым изображением.
3. Добавлен регулируемый порог обнаружения тёмных силуэтов и unit test.
4. Добавлен обратимый UV atlas bake в синем модельере: Base Color + ORM, 1024/2048, исходные меши можно восстановить. Защищённые/несовместимые меши пропускаются.
5. QA и GLB export теперь используют только активные видимые меши, чтобы скрытые оригиналы после bake не дублировались в экспорте.
6. Интерфейс разделяет structural QA и проверку видимости/материалов; метаданные содержат `scope: structural-only` и `artisticSimilarity: not-evaluated`.
7. Добавлены acceptance tests на подключение reference critic и UV bake.
8. Добавлен Production Agent: `worldforge-production-agent.mjs` анализирует запрос и выбирает только allowlisted авторские генераторы. UI встроен в синий модельер; поддерживаемые маршруты включают P90 (MFG candidate), TEC-9, АК-74, MP5A3, кота, коттедж, бутылку, монитор, колесо, вилку и ручку.
9. Подключён bounded tool-chain: inspect → authored specialist → structural/14-view material QA → GLB export + re-import → shared bridge → technical acceptance. Публикация требует свежих QA-доказательств для той же активной модели.
10. Добавлена честная маршрутизация: 2+ фото → Multi-view visual hull; 1 фото → reference workbench; неизвестный объект или неоднозначный выбор → блокировка без procedural fallback.
11. Создана `docs/WORLDFORGE_PRODUCTION_AGENT.md` с картой поддерживаемых навыков и границами приёмки.
12. Исправлен UV atlas source reader: теперь он предпочитает реальный `DynamicTexture.getContext().canvas`, а не внутренний Babylon source wrapper. Добавлен cache-bust и acceptance assertion. WorldForge Pipeline #1843–#1845 и Native Modeler tests #60 — success; Offline Assets Smoke #660/#661 ожидают runtime-результата.

## Проверки

- WorldForge Pipeline #1818 — success.
- WorldForge Pipeline #1825, #1828, #1829, #1830, #1831 — success.
- Native Modeler tests #50 — success.
- Native Modeler tests #51 — failure из-за устаревшего regex-теста после добавления threshold-параметра; исправление теста записано в `d6f702a7`, повтор #55 завершился success.
- Offline Assets Smoke #642 — failure: Blue Modeler smoke прошёл, но natural GLB handoff завис на ожидании подтверждения 90 секунд. Нужно снять точный статус UI после клика и исправить первопричину; нельзя объявлять handoff успешным.
- Offline Assets Smoke #651 — ожидает запуска/результата на коммите до последней правки теста.
- Последний полный end-to-end modeler → cartographer handoff для Production Agent пока не подтверждён браузерным smoke.

## Обязательные следующие действия

1. Native Modeler tests #55 и WorldForge Pipeline #1832 завершились success. Следующая обязательная проверка — Offline Assets Smoke #651 и исправление natural GLB handoff.
2. Дождаться Offline Assets Smoke #660/#661; проверить, что UV Bake проходит в браузере и восстановление исходных мешей работает.
3. Исправить расхождение TEC-9: UI сообщал 2,076 tris, direct rendered-index audit измерил 1,740 tris.
4. Проверить UV bake в браузере на совместимом статичном ассете: видимость до/после, обратимое восстановление, экспорт GLB и повторный импорт с картами. Для этого расширен `worldforge-reference-smoke.mjs`; Offline Assets Smoke #653 ожидает запуска/результата.
5. Multi-view visual hull теперь передаёт GLB в общую библиотеку через bridge с provenance и ограничениями; интерфейс приведён к синей схеме. Контракт проверен в Pipeline #1834/#1835, browser handoff ещё требует отдельного smoke.
6. Дождаться Offline Assets Smoke #657/#658; исправить конкретные runtime failures, не ослабляя production gates.
7. Проверить запуск Production Agent в браузере на телефоне и фактическую передачу GLB в общую библиотеку.
8. Расширить профильные authoring specialists; пока неизвестные объекты корректно блокируются. Для произвольного Image-to-3D нужен отдельный генеративный backend, не имитировать его локальной процедурной геометрией.

## Критерий завершения

Синий модельер должен реально вызывать нужные инструменты, выдавать проверяемый отчёт о методе и ограничениях, проходить reference/geometry/material/UV/GLB checks и не объявлять художественное качество по структурному score. AAA/GTA VI — визуальный ориентир, не обещание без экспертной приёмки.

## NEXT PRIORITY — P90 MFG pipeline completion

1. Verify and curate a coherent, legally usable exterior reference set for the P90 visual prop; record provenance, variant identity and reference views.
2. Add a separately saved/approved blockout and high-poly master with recoverable version IDs; do not treat the current first-pass mesh as approved.
3. Author a separate optimized low-poly candidate from the preserved source and compare silhouette/shape against high-poly.
4. Validate UV seams, islands, padding, texel density and overlaps from actual UV data/checker evidence.
5. Extend/verify baking for the maps required by the game asset (including normal/AO where supported); inspect seams and projection errors.
6. Finalize PBR material sets and markings; render multi-view previews.
7. Export GLB, re-import it in the blue modeler, verify geometry/material/texture integrity and only then allow MFG gate acceptance.
8. Run WorldForge Pipeline, browser modeler smoke, and live Pages verification on the exact latest main SHA. Do not mark the P90 complete before all checks pass.


## NEXT PRIORITY — complete the real MFG operations, not the checklist

1. Verify the new WorldForge native modeler CI run on the exact latest main SHA; fix actual syntax/test failures without weakening assertions.
2. Browser-test the blue modeler on mobile and desktop: open P90, save Blockout, make a real geometry change, save a distinct High Poly Master, create/toggle Low Poly, and verify triangle reduction plus silhouette/shading.
3. Persist and associate reference provenance per model rather than relying only on the shared local image library.
4. Complete UV inspection: island overlap, seams, padding, texel density and checker distortion.
5. Implement true high-to-low tangent-space Normal and geometric AO baking; inspect cage/projection errors and seams. Current Base Color+ORM atlas is explicitly partial.
6. Add actual hard-surface authoring operations where missing (Subdivision workflow and editable Boolean cuts) or keep those methods marked unavailable.
7. Validate PBR textures and multi-view appearance, export GLB, re-import, and run the separate final MFG gate.
8. Verify Pages deployment and live modeler URL on the exact accepted main SHA. Do not mark P90 complete before visual/runtime acceptance.


## Production Agent is now an executor, not only a router

Weapon specialist plans now invoke the registered MFG operations in sequence: verify reference approval, verify saved Blockout, verify distinct High Poly, create Low Poly, validate UV0, bake Base Color+ORM, inspect PBR, preflight, export/round-trip, final audit, accept. User approvals are explicit; the agent stops at the first missing prerequisite. The current Normal/AO bake gap is still the main technical blocker.

## NEXT PRIORITY — New TEC-9 R3 visual refinement

The separate authored project is `tec9-new-master`, version 3. Do not reopen or clone the built-in `tec9` preset, and do not edit the smoke fixture.

1. Open the saved R3 project and use the user's review to target specific semantic parts.
2. Refine the external silhouette and component joins; inspect front/rear sight mounts and the rail alignment in multiple views.
3. Improve exterior grip and magazine surface detailing without adding functional internals or placeholder primitives.
4. Run topology, UV0 and PBR inspection on the saved meshes; report UV overlap/seams/texel-density limitations honestly.
5. Export and re-import the project GLB, verify the saved version and semantic component index, then capture a visible preview.
6. Verify GitHub Pages deployment for the exact accepted MAIN SHA. Do not call R3 final until the user accepts the appearance.
