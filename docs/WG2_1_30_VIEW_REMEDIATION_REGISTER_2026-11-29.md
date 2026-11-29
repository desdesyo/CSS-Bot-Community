# WG 2.1 — remediation register for all 30 approved photo views

Source: `logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q.json` and the 30 matching `zone-01.jpg`…`zone-30.jpg` files (960×540). Camera positions and directions are user-authored and immutable.

## Execution contract

- Each numbered photograph is a separate visual acceptance reference for the exact place it depicts.
- Do not move, rotate, re-space, replace, auto-correct or reject any of the 30 camera poses.
- Inspect the photographed scene content: buildings/models, architecture, material/rendering, street surfaces/props, vegetation and district composition.
- The runtime remediation pass casts one horizontal ray from each exact approved camera origin/direction into the live scene. Where it hits a plain masonry wall surface, it adds a small open stone relief frame to that actual wall before spatial batching. It does not place a generic prop at the camera or change the view.
- Repeated views of the same wall are recorded as shared-surface reviews rather than stacking duplicate geometry. Misses/non-wall hits remain explicit unresolved entries in `scene.metadata.wg2.viewRemediation`; they are not counted as successful visual fixes.
- The 30-view runtime audit is diagnostic evidence, not a substitute for fresh screenshots from the deployed build.

## Per-view work register

| View | Fixed camera world position (x,z) | Specific finding and remediation target |
|---:|---:|---|
| 01 | (40.52, 36.21) | Сильная высотная композиция и дерево; большая глухая боковая стена и повторяющиеся окна башни. Добавить фасадную артикуляцию, карниз/пилястры и локальную фактуру грунта. |
| 02 | (41.24, 7.92) | Высотная группа читается; центральный передний корпус почти без деталей. Разбить плоскость фасада на архитектурные пролёты, углубить окна и добавить вариативные простенки. |
| 03 | (43.47, 24.95) | Читаются кирпич и глубина переулка; большие кирпичные/панельные плоскости пустые. Проработать кладку, оконные откосы, ограждение и стык мощения. |
| 04 | (42.00, 3.56) | Арка выглядит грубо и фасеточно; стены и покрытие простые. Доработать каменные клинья/интрадос, опоры и сопряжение покрытия с проходом. |
| 05 | (40.76, -24.47) | Тёплый отражённый свет удачен; крупные стены пустые, светлые плиты выглядят отдельными. Добавить детали фасада и непрерывную геометрию тротуара. |
| 06 | (44.40, -30.53) | Дерево задаёт масштаб; стены рядом пустые, крона и ствол однообразны. Улучшить силуэт/вариацию листвы и архитектурную глубину рядом. |
| 07 | (31.40, -33.01) | Сильный силуэт квартала; большая ближняя стена и малоэтажные фасады пустые. Добавить оконные группы, угловые элементы и разнообразие кровель. |
| 08 | (29.02, -24.17) | Один из лучших фасадов: окна, вход, витрина и свет. Проверить перекрывающий гаражный объём и довести порог/мощение до цельного перехода. |
| 09 | (14.58, -1.10) | Кирпичная стена почти без деталей; зелёная полудуга похожа на редакторский/отладочный оверлей. Обогатить стену и определить источник оверлея, не меняя ракурс. |
| 10 | (33.67, 22.16) | Хорошая глубина переулка; пустые стены и повторяющаяся брусчатка. Разнообразить кладку, ограждение и рисунок мощения. |
| 11 | (32.17, 35.80) | Дверь и забор дают масштаб; длинная кирпичная стена пустая, заполнение забора грубое. Добавить фасадный ритм и закончить узлы ограждения. |
| 12 | (1.05, 7.21) | Хороший свет, фонарь, машина и дорога; блик слишком сильный, зелёная дуга и круг на дороге требуют классификации. Усилить локальность луж, вернуть читаемость разметки. |
| 13 | (0.88, 21.68) | Синий фасад с неясными окнами; скамья у бордюра выглядит сломанной/сплющенной. Исправить оконные откосы и собрать скамью с правильным контактом с землёй. |
| 14 | (-0.33, 32.95) | Отражение и фонарь удачны; фасады редкие, бордюры/дренаж не интегрированы. Связать бордюр, ливнёвку и тротуар непрерывной геометрией. |
| 15 | (-25.41, 40.75) | Гараж и провода дают характер; гараж всё ещё простой короб. Детализировать секционные ворота, кирпичные простенки, крышу и сервисную фурнитуру. |
| 16 | (-43.14, 30.05) | Дерево хорошо читается на фоне башни; ближняя стена пуста, окна башни однообразны. Добавить оконную и вертикальную фасадную иерархию. |
| 17 | (-46.49, 18.02) | Переулок даёт глубину; обе стены выглядят примитивными плоскостями. Добавить оконные ниши, трубы, карнизы и детали сервисного прохода. |
| 18 | (-49.85, 5.75) | Арка — полезный ориентир, но силуэт грубый; зелёные дуги похожи на оверлей. Уточнить каменную геометрию и убрать не-мировую графику из финального вида. |
| 19 | (-38.67, -4.36) | Столб/провода создают характер; яркая диагональ и зелёная дуга требуют классификации. Сохранить только реальные провода, улучшить пустую стену и стыки материалов. |
| 20 | (-43.03, -12.60) | Башни дают масштаб, но видимые плоскости пустые и окна повторяются. Добавить вертикальные членения, карнизы, пожарные лестницы и вариативное остекление. |
| 21 | (-40.79, -36.85) | Дерево и жилые блоки формируют улицу; боковые стены и земля пустые. Улучшить боковые фасады, посадочные места деревьев и переход тротуара к двору. |
| 22 | (-5.97, -37.73) | Тёплый просвет между башнями работает; передняя малоэтажная стена блокирует фон и почти пуста. Добавить характерные детали кирпичного корпуса и ритм окон. |
| 23 | (1.53, -42.00) | Хорошая уличная композиция с фонарём, бордюром и входом; синий фасад плоский. Углубить двери/окна и добавить фурнитуру и материал стен. |
| 24 | (3.59, -23.75) | Машина и мокрое отражение дают масштаб; дорога пуста, бордюр и мелкие объекты плохо интегрированы. Доработать дорожные детали и края луж. |
| 25 | (-1.04, -14.55) | Фронтальный фасад читается, но окно и вход однообразны, большие кирпичные поля пусты. Добавить отдельный характер фасада, наличники, цоколь и дверные панели. |
| 26 | (1.88, -4.87) | Сильный общий вид квартала; зелёные оверлеи и сильный блик отвлекают, силуэты малоэтажек коробчатые. Классифицировать оверлей, смягчить дорожный glare, усилить кровли/углы. |
| 27 | (-23.23, 2.56) | Тесная композиция переулка; обе стены пустые, зелёная дуга похожа на оверлей. Добавить детали стен и исключить редакторскую графику из финального рендера. |
| 28 | (-25.21, 17.16) | Хорошая глубина к светлому фону; кирпич и панели лишены вторичных деталей, плиты тротуара разрознены. Проработать фасады и непрерывную укладку мощения. |
| 29 | (13.44, 26.28) | Автомобиль перекрывает значительную часть вида; зелёные оверлеи и яркие отражения. Сохранить пользовательский ракурс, улучшить читаемость машины/дороги и убрать только подтверждённые debug-слои. |
| 30 | (-23.91, -19.38) | Башни, провода и деревья задают город; центральная стена пуста, гараж коробчатый, зелёная дуга/диагональ требуют проверки. Детализировать стену и гараж, классифицировать линии. |

## Shared system work required across the 30 photographed places

1. **Facade/model quality:** eliminate large uninterrupted planes through facade-specific masonry, window/door recesses, sills, lintels, cornices, downpipes, service vents, corner pilasters and varied roof edges. Preserve distinct brick, clapboard, stone, concrete and dark-panel identities.
2. **Archways:** improve the silhouette and construction of both service arches, including voussoirs, intrados, stone courses and clean pavement approaches; retain clear passages.
3. **Street surfaces:** make asphalt, individual puddles, granite paving, curb stones and drains read as distinct continuous surfaces. Reduce broad asphalt glare; puddles must carry the stronger localized water reflection.
4. **Props:** inspect the fragmented bench in view 13, garage details in view 15/30, cars in views 12/13/24/29, lamps and utility poles. Keep correct scale and ground contact.
5. **Vegetation:** improve tree canopy/trunk variation without adding excessive draw calls or obscuring the user-approved composition.
6. **Capture artifacts:** identify the green semicircular marks and the bright diagonal line in the named views. Remove only if proven to be editor/debug overlays; preserve real in-world cables and objects.
7. **Performance:** compare same-device/same-scene rolling FPS, P50/P95/P99 frame time and 1% low. Keep 960×540 report images and do not use dynamic resolution reduction as a shortcut.

## Current implementation status

- [x] Exact 30 approved camera anchors copied from the source report into `wg2-view-remediation.mjs`.
- [x] Per-view ray-based wall targeting and non-colliding architectural relief added before spatial batching.
- [x] Runtime diagnostics expose expected, processed, successful, shared and unresolved views.
- [x] Regression test covers all 30 anchors and verifies 30 local wall-relief kits are generated for 30 simulated wall hits.
- [ ] Run browser/runtime test against the actual Babylon scene and confirm real hit coverage for all 30 views.
- [ ] Inspect new 30×960×540 captures individually; no camera pose changes.
- [ ] Finish surface, arch, prop, vegetation and overlay work above.
- [ ] Measure mobile FPS/P95/P99/1% low and confirm no visual-resolution regression.
- [ ] Fresh deployed visual acceptance.

A passing source test does not close any of the runtime/visual/mobile acceptance items.


## Fresh gameplay/bug-report findings (29 Nov, 19:32–19:37 +07)

Source files:
- `logs/logs/2026-11-29T12-37-10-428Z-v2-mx1tqboc-game-diagnostics.json`
- `logs/bugs/2026-11-29T12-32-13-773Z-issue-mx1tjyrx.json`
- `logs/bugs/2026-11-29T12-33-12-640Z-issue-mx1tl874.json`
- `logs/bugs/2026-11-29T12-34-07-516Z-issue-mx1tmejh.json`
- `logs/bugs/2026-11-29T12-35-52-080Z-issue-mx1ton81.json`

### Performance diagnosis

The recording contains 532 frame samples over 39.8 s: average frame time 99.81 ms, average render time 72.15 ms, 244 frames over 50 ms and 132 over 100 ms. The best stable direction had roughly 187–203 active meshes and 15–26 ms render time. After the camera turned from yaw 4.23 to 2.47, render time rose to 207.9 ms; the following samples showed 330–468 active meshes and 116–155 ms render time, with 5–8 FPS. Update time remained mostly below 10 ms. The trigger is therefore view-dependent scene/render load, not a general AI/update-loop stall.

Mobile-specific LOD changes in this branch preserve the distant city silhouettes while reducing sub-pixel skyline windows to one-third, reducing distant fire-escape detail, retaining four high-detail hero trees and using low-mesh procedural trees for the other four, and omitting four far imported skyline GLBs on mobile. This is a targeted render-load reduction, not a resolution downgrade.

### Specific bug fixes

- **Overlapping buildings / park-side block:** detached garages at x=±36, z=±17 intersected the cross-shop side-wall footprints at z=±10.7. The overlap was approximately 5.1 m wide in X and 1.65 m deep in Z. Garage anchors are moved to z=[-34,-22,22,34], leaving at least 3.35 m clearance from the nearest cross-shop footprint. A regression test checks the footprints.
- **Park bench (view 13):** imported modular seating asset is bypassed on mobile; a local slatted bench with separate seat/back boards, legs, side brackets, armrests and foot plates is used and merged into static geometry.
- **Glossy pavement:** the wet granite sidewalk material had roughness 0.24 and mobile clearcoat intensity 0.34. Roughness is raised to 0.36 and mobile clearcoat lowered to 0.12; puddles retain the strongest reflective response.
- **Stale diagnostics identity:** the gameplay log hard-coded `2026-11-28-mapoverview11`. New build identity is `2026-11-29-wg2-30-view-remediation-r2`, so subsequent reports can be tied to the actual deployed source.

The four bug reports contain no runtime JavaScript errors. Their exact camera positions and the user's manually chosen views are retained.

## CI evidence

PR #180 — https://github.com/desdesyo/CSS-Bot-Community/pull/180

Commit `8b35f0f9c0ebbe972790562ac66dec7d24d09705` completed four GitHub checks successfully:
- map-source-tests — success
- build-test — success
- SOLO Engine V2 source checks — success
- WG2 map validation — success

Passing CI confirms source syntax/tests only. It does not prove actual 30-view ray-hit coverage, visual acceptance, or mobile FPS. Those remain open until a fresh deployed 30-photo report and gameplay performance log are captured.

- Park-bench correction added after the view-13 register review: mobile now uses the procedural slatted bench, with the static boards batched; audit exposes `proceduralBenches` and `mobileBenchMode`.

- Runtime anchor manifest now links each of the 30 numbered views to its exact uploaded `zone-NN.jpg` path and exposes that path in each per-view audit result.

- All generated report types (30-view photo report, gameplay diagnostics and player-marked bug reports) now stamp the same build ID: `2026-11-29-wg2-30-view-remediation-r8`.
