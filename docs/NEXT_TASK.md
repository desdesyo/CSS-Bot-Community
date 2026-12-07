# Следующая задача

Статус: **IN_PROGRESS — повторная проверка исправления TEC-9 direct-launch smoke**.

## Цель

Подтвердить, что smoke измеряет реальную геометрию TEC-9 и затем проходит следующие независимые этапы: синий модельер, природный GLB handoff, cottage QA и offline asset QA.

## Уже сделано

1. Проверен актуальный HEAD `main`: commit `5f29f446cb53974bfbd40b693ce8940011b01937`.
2. Изучены job steps и полный лог Offline Assets Smoke #641 (`47738103620`).
3. Контрольный landscape smoke прошёл; failure локализован в direct-launch assertion TEC-9.
4. Установлено расхождение: прямой запуск читает неинициализированное metadata triangleCount, тогда как меню-аудит уже измеряет индексы реальных дочерних мешей.
5. В commit `532e3ca662918c14bd5878cff513fbe9a5049f38` direct-launch audit приведён к измерению реальной геометрии; критерии meshCount > 0, triangles > 0 и drawerOpen сохранены.

## Обязательные действия

1. Проверить Offline Assets Smoke #642 (run `47746560384`) и WorldForge Pipeline #1818 (run `47746560323`).
2. Если #642 снова падает — изучить точный step/log/artifact и исправить первопричину, не ослабляя acceptance.
3. Если direct launch проходит, подтвердить отдельный Blue Modeler material/UV QA, natural grass GLB handoff category/geometry/provenance, cottage 14-view QA и cat regression.
4. Обновить `PROJECT_STATE.md`, `TEST_STATUS.md` и `WORLDFORGE_REMASTER_PROGRESS.md` только завершёнными фактами.
5. Этап 2 не объявлять завершённым до полного end-to-end GLB round-trip и остальных критериев.

## Критерий завершения этой задачи

Повторный smoke полностью завершён, точные jobs/steps и evidence изучены, статус каждого acceptance gate записан.
