# WG 2.0 — authoritative map baseline and map-creation playbook

**Status:** binding specification for every WG 2.0 map generation, rendering, review, implementation and release task.

## 0. Newest upload supersedes earlier visual-report ordering

The newest user upload is commit `4e45afea5792a0c7066c3725a9516e5bd1684dda`, containing exactly five screenshots from 08:41–08:42 on 2026-11-29. Its written instructions cover realistic cars, animated first-person weapon, a convincing city backdrop, readable water/puddles with restrained road glare, a distant orange sunset, team comparison on the road, a separate map-edit mode and complete bot shutdown. Review it in [WG2_LATEST_UPLOAD_REVIEW_2026-11-29.md](WG2_LATEST_UPLOAD_REVIEW_2026-11-29.md).

This batch is newer than the previously reviewed 13- and 10-image batches below. Do not treat those earlier findings as a substitute for the five newest frames, and do not repeat old fixes without checking the latest source and screenshots first.

The runtime must remain bot-free while the map is being reviewed: no bot asset downloads, entities, AI ticks, combat, spectator takeover or minimap bot markers. The menu must not advertise 6×6 while this hard-off state is active. A dedicated map-edit entry must be available without relying on manually typing a URL. The editor must place wall, door, lamp, bench and puddle props on the visible ground, save placements locally, support undo and export a JSON placement manifest. Browser module URLs must be cache-busted whenever the runtime or map module changes.

## 1. Authority and preservation of the working build

Map changes must preserve the user's approved overall layout, tactical readability and Counter-Strike scale. The following sources are jointly authoritative:

1. The established primary WG 2.0 visual reference.
2. The previous 13-screenshot report (2026-11-28), which records the approved street composition and prior defects.
3. The latest GitHub report (2026-11-29): ten screenshots under `logs/Screenshot_2026-11-29-01-*` and its written task description in commit `08f79d9358abfea0505bd45b382b6a9384e30b17`.

The latest written direction explicitly says the build is working and must be preserved before further changes. A known-good snapshot is preserved in branch `wg2/working-build-2026-11-29` (based on the last verified successful deployment commit `c57217364910ec2916372b0079bf9ba9092d260`). Do not rewrite or delete that recovery point.

Do not silently substitute a generic city aesthetic, invent a new layout, or treat a procedural approximation as a real imported asset. Keep the liked map layout and improve the actual in-game scene.

## 2. Latest report — required work

The 2026-11-29 report asks to:

- Preserve the working playable build as a recoverable baseline.
- Make parked cars materially and geometrically more convincing.
- Replace the huge visible perimeter wall with a city-background panorama that visually continues the environment beyond the playable district.
- Build believable puddles with real water appearance and surface texture, not flat dark ovals.
- Replace flat-looking doors and windows with dimensional, properly modeled architectural assets.
- Repair the defective street lamp model and lighting.
- Prevent the player from leaving the playable district at the corners or passing beyond the sky-dome boundary.
- Replace box-like Minecraft buildings with believable, varied building models and silhouettes.
- Improve the first-person weapon until it reads as a grounded, realistic rifle rather than a toy-like prop.
- Provide a dedicated map-edit mode; bots must not continue playing in the background during map work.
- Replace primitive tree clusters with convincing tree silhouettes and foliage.
- Raise and strengthen the sunset glow so the orange sunset is unmistakable.

These are implementation requirements, not permission to change the approved street plan or combat routes.

## 3. Visual target

The target is a believable, grounded urban Counter-Strike environment at rainy dusk / blue hour:

- Narrow old-city streets, dark blue-grey and slate facades, wet stone paving and asphalt.
- A clear warm orange sunset above a cool blue-grey skyline; never a black or empty sky.
- Natural, restrained warm lanterns and occupied-window light, not blown-out emissive blocks.
- Painted plaster, aged brick, cut stone, timber, dark iron and rain-darkened glazing with visible depth, material variation and weathering.
- Realistic proportions and non-repeating silhouettes. Avoid Minecraft-like box masses, flat slabs, repeated identical props and toy-like materials.
- Wetness must read through material response, micro-roughness, normal detail, reflections and surface transitions — not through a handful of flat decals.
- Keep road, curb, sidewalk and plaza elevations distinct, continuous and walkable. Curbs must be narrow, correctly scaled and not excessively bright.
- Props must be deliberately positioned, correctly oriented and outside essential combat lanes unless they are intentional cover.

## 4. Asset and geometry standards

### Buildings, doors and windows

- Build complete architectural silhouettes: wall depth, corners, recesses, lintels, sills, jambs, roof profiles, cornices, gutters, downpipes, dormers, chimneys and facade variation.
- Doors must have real thickness, inset/raised panels, frame depth, hinges, threshold and handle. A flat rectangle with a texture is not a finished door.
- Windows must have recessed glazing, frame depth, mullions, sill/head details and plausible reflections. Do not place glass as a flat decal over a wall.
- Vary building widths, heights, rooflines, facade materials and window placement while preserving the existing street layout.
- Keep actual openings open in collision/navigation data. Decorative frames and trim must not close a doorway.

### Cars, trees, lamps and weapons

- Cars need a coherent body silhouette, bonnet/boot, cabin and sloped glass, wheel arches, tires, hubs, lights, bumpers, grille, mirrors and panel seams. Avoid capsule-only or toy-like bodies.
- Trees need trunks with taper, visible branching and layered foliage with natural asymmetry; do not use a few identical low-poly spheres as the complete tree.
- Lamps need aligned poles/brackets, housings, glass panes, caps, stable emissive materials and correctly positioned light sources. Verify that they do not float, clip or produce detached geometry.
- The first-person rifle must have plausible proportions, receiver, handguard, barrel, muzzle device, sights/optic, magazine, stock, controls and restrained PBR materials. Check the silhouette and hand placement from the actual first-person camera.
- Imported models are preferred where a suitable asset exists. Before adding one, record its source, license, local repository path, scale, orientation, material dependencies and fallback. Do not hotlink an unpinned third-party asset at runtime.
- Procedural geometry is an acceptable interim fallback, but must be reported honestly as procedural; never describe it as a real imported model or claim the asset replacement is complete when only primitives were rearranged.

### City panorama and playable boundary

- Remove visible perimeter walls from the player's view. The distant city must read as a continuous environment/background, not a row of detached box meshes.
- The panorama is visual only. Keep a separate, continuous, invisible collision boundary around the playable district.
- Boundary collision volumes must overlap at all four corners, cover the full player capsule height and be included in the same collision/navigation audit as building walls.
- Never rely on the sky dome itself to stop movement. A sky dome is a visual background, not a physical barrier.
- The player and bots must not pass through corners, cross the boundary or enter unbuilt voids. Test all four corners and the full perimeter.

### Water, rain and wet materials

- Use a dielectric water material with low roughness, a water albedo texture, normal/bump detail, restrained clear coat and reflection response.
- Puddle boundaries must be irregular and integrated into road geometry. Avoid identical ellipses, coplanar flicker, floating edges and black decal-like patches.
- Wet asphalt, cobblestone and puddles must have distinguishable roughness and reflection response.
- Keep rain particles and ripples light enough for mobile devices. Mobile may reduce reflection refresh rate and texture resolution, but must preserve the visible material quality.

## 5. Gameplay and map-edit modes

### Gameplay mode (default)

- The published game opens in playable mode by default.
- Preserve the current 6v6 simulation, bot navigation, combat, rounds, ally takeover/spectator camera and gameplay logic.
- Hidden bot meshes are a separate rendering/performance choice; do not confuse hidden bots with disabled simulation.

### Map-edit mode (explicit opt-in)

- Enter using `?mode=edit`.
- Do not download, load, decode or retain bot model/animation assets.
- Do not instantiate bot entities, rigs, weapons or hitboxes.
- Do not build a bot roster or run bot movement, navigation, combat, perception or AI ticks.
- Do not spend CPU, RAM, VRAM, draw calls or network bandwidth on bots.
- Keep map geometry, environment collision, navigation audit, map report and diagnostics available.
- The UI must clearly identify map-edit mode and state that bot resources and AI are disabled.
- Add a regression test that verifies the mode has zero bot entities, zero bot model loads and zero AI updates.
- Normal gameplay must remain 6v6; do not globally disable bots to solve the editor requirement.

## 6. Collision, navigation and tactical layout

- Decorative geometry must not accidentally change collision.
- Every real wall, closed door, barrier and vehicle collision hull must be intentional and represented in collision metadata.
- Doorways, arches, alleys and approach lanes must remain navigable and aligned with their visual openings.
- Keep cover useful but not route-blocking. Preserve clear combat lanes and sensible CT/T approaches.
- Validate player movement and bot pathfinding separately. Report blocked paths and unreachable route cells; do not treat a render-only screenshot as proof of navigation correctness.

## 7. Performance and deferred optimization

The earlier report recorded approximately 33–54 FPS and P95 frame time around 32–58 ms. This is a historical diagnostic baseline, not a current measurement or a target ceiling.

- Batch static decorative meshes by material where safe.
- Keep mobile reflection updates and texture resolution bounded.
- Avoid unbounded point lights, high-poly foliage and per-frame allocations.
- Record FPS, P95 frame time, mesh/material/texture counts and memory estimates before and after major visual changes.
- The previously discussed block/chunk streaming optimization is deferred. Do not implement block streaming or change scene residency, collision/navigation residency or bot simulation to prepare for it unless the user explicitly reopens that task.

## 8. Required GitHub workflow for every map change

1. Inspect the latest report description, all available screenshots, the primary reference and the current implementation before editing.
2. Confirm the working baseline and create/preserve a recovery point before large changes.
3. Translate every report item into a code change and a regression/acceptance check. Keep a checklist so no item disappears between commits.
4. Change the actual map source and assets; do not stop at a proposal, static mockup or screenshot-only effect.
5. Add/update tests for geometry presence, material setup, collision boundaries, openings, navigation and map-edit zero-bot behavior as applicable.
6. Run syntax checks, all engine tests, map-report pipeline tests and map-specific validation.
7. Inspect failed CI logs and fix the underlying regressions. Do not disable tests merely to force a green build.
8. Deploy from the verified main commit. Confirm the build and deploy jobs both succeeded and verify the deployed commit before sharing a test link.
9. Report exact commit, test/deploy status, playable and map-edit URLs, implemented items and any remaining approximation/asset gaps.

## 9. Screenshot review record (2026-11-29)

The complete visual review of all 28 decoded files in `logs/`, including both new map-report batches (13 screenshots from upload `07edc86` and 10 from upload `08f79d9`), is recorded in [WG2_SCREENSHOT_REVIEW_2026-11-29.md](WG2_SCREENSHOT_REVIEW_2026-11-29.md). The latest 10-frame batch still visibly fails several requested visual requirements: the perimeter wall, box-like buildings, flat doors/windows, primitive trees and weak sunset remain. Cars and the rifle are partial improvements. Boundary containment and map-edit bot shutdown remain unverified by still images. Do not mark those requirements complete until the acceptance checks in the review are performed.

## 10. Reporting standard

Every map review must distinguish:

- **Implemented:** source code/assets changed.
- **Tested:** automated checks passed.
- **Deployed:** GitHub Pages deployment succeeded for the exact commit.
- **Visually verified:** the actual published build was inspected in the requested camera views.
- **Gameplay verified:** movement, collisions, navigation and 6v6 simulation were tested.

Never mark a task complete based only on a source-code string check or a successful deployment.

## 11. Non-negotiable interaction rule

Do not ask the user to repeat a report, screenshot, branch, path or project decision that can be recovered from the repository or existing conversation context. Continue from the last confirmed state, make only grounded changes, and distinguish clearly between implemented, tested, deployed and still pending work.

## 12. Mandatory visible checks panel in the ChatGPT conversation

The user requires a dedicated, clearly visible **Checks / Проверки** panel directly in the ChatGPT conversation. This panel is a chat-side progress and acceptance display. It is **not** an in-game window, GitHub Actions substitute, repository page, or instruction to add a game UI.

### When to show it

- For every non-trivial implementation, debugging, testing, repository or publication task, show the Checks panel in the chat before or as soon as work begins.
- Keep the panel updated as actual work progresses. Do not replace it with prose-only status updates.
- Show individual checks, their real current states, and concise results. Preserve the latest final result in the conversation.
- For a simple question or discussion that requires no execution or verification, do not show an unnecessary panel.

### Panel contents

- Task name and target repository/branch/commit when applicable.
- Overall progress: completed / total checks.
- Separate rows for each check, with one of these states: **Ожидает**, **Выполняется**, **Успешно**, **Ошибка**, **Заблокировано**, **Не запускалось**.
- Short result for each check. On failure, include the actual error/assertion and a useful log or GitHub Actions link when available.
- Explicitly distinguish source inspection, automated tests, live browser checks, on-device checks, visual acceptance and deployment.
- Never invent progress, elapsed time, results, screenshots, logs or test execution. If a check cannot be run, mark it **Заблокировано** or **Не запускалось** and state why.
- A green overall result is allowed only when all required checks for that task have actually passed. Otherwise show **НЕ ПРИНЯТО** and list what remains.

### Acceptance and communication rules

- Update the panel during work, not only at the end. When a test starts or finishes, reflect its actual state.
- Keep the panel visible in the chat response; do not tell the user to open the game or navigate to GitHub to see the progress panel. External links may supplement the panel for full logs.
- Report implementation, automated testing, live testing, deployment and visual/gameplay acceptance as distinct statuses.
- The user must not need to ask where the checks panel is. It is the default for substantial project work.
- For map/camera review, preserve the three equal reporting directions: (1) visual control, (2) gameplay/collision/navigation diagnostics, and (3) performance.

## 11. Non-negotiable interaction rule

Do not ask the user to repeat a report, screenshot, branch, path or project decision that can be recovered from the repository or existing conversation context. Continue from the last confirmed state, make only grounded changes, and distinguish clearly between implemented, tested, deployed and still pending work.


### 12.1. Mandatory panel rendering and live-update protocol (clarification)

This subsection resolves any ambiguity about when and how the panel is shown. It is binding for the assistant's behavior in the ChatGPT conversation.

1. **Render first, execute second.** Before the first repository, browser, test, build, deployment or other execution tool call for a substantial task, render the Checks panel in the chat. Do not wait for the user to request it, and do not send a progress explanation in place of the panel.
2. **Keep it live in the conversation.** After each meaningful batch of tool actions returns, send an updated visible panel in the chat before continuing with another substantial batch whenever a user-visible update is possible. Do not leave the initial panel stale until the final answer.
3. **Use task-specific checks.** Define the checks that actually apply to the requested task. Do not pad the denominator with irrelevant checks, and do not omit a required check merely to make progress look higher. For a code change, consider source/diff review, syntax/build, automated tests, browser/runtime smoke, device validation, visual/gameplay acceptance and deployment as separate checks when applicable.
4. **Progress is evidence-based.** Count a check as completed only after its result is returned and inspected. A tool call being issued is not a pass. A queued workflow is not a completed test. A successful build is not proof of browser, device, visual, gameplay or deployment acceptance.
5. **State transitions must be truthful.** Mark a check `Выполняется` only while it is actually running; `Ожидает` when it has not started but can run; `Заблокировано` when a dependency or missing capability prevents it; `Не запускалось` when it was deliberately not run or is outside the current task; `Ошибка` only for an observed failure; and `Успешно` only for a confirmed pass. Explain blockers briefly.
6. **Show evidence and exact scope.** Include the tested commit SHA, branch and environment where relevant. Link the exact workflow run, log, report or deployed URL when available. If no evidence/link exists, say so rather than inventing one.
7. **Never simulate a live dashboard.** Do not use fabricated percentages, elapsed time, completed counts, animated progress or guessed statuses. The panel is a clear chat-rendered status table/card, not an assertion that a background process is running.
8. **Final state remains visible.** At the end of the task, leave the updated panel in the conversation and state the acceptance result. If any required check is not confirmed successful, the overall result remains **НЕ ПРИНЯТО**. Do not imply that the panel is stored in the game or that the user must navigate elsewhere to view it.
9. **No unnecessary panel for discussion-only turns.** If the user asks a simple question, gives a preference, or discusses design without requesting execution, do not create a fake task or panel. Once substantial work is requested, the first rule applies.



## 12.2. Release integrity: never confuse a green branch CI with a playable published build

This rule is mandatory for every game update and test-link decision. The user has repeatedly received stale game versions because successful checks on a feature branch were mistaken for a deployed release. This must not happen again.

1. **Identify the real release target first.** Before reporting a build as ready, determine the repository's actual Pages/deployment source branch and workflow, the target commit, and the URL served to the user. Do not assume that the current working branch is the release branch.
2. **A feature-branch pass is not a release.** Green CI, successful unit tests, successful browser acceptance against a PR checkout, and a successful build on a feature branch prove only that branch/checkout passed those checks. They do not prove that the public game changed.
3. **Verify promotion into the release source.** Confirm that the exact intended code changes (not merely similarly named commits) are present in the deployment source branch/commit. Check the relevant changed files and compare the release commit with the tested commit. If a PR must be merged, verify the PR is actually merged and that the merge commit contains the changes. An open PR, mergeable PR, or branch that is ahead of main is not published.
4. **Verify the deployment itself.** Confirm the Pages/deploy workflow completed successfully for the exact release-source commit. A build job alone is insufficient. Record the deployment run and deployed commit internally in the checks panel.
5. **Verify the public game, not just GitHub.** Open the actual public game URL after deployment and confirm the served version corresponds to the intended release. Use a cache-busting reload or equivalent verification when needed; inspect the actual runtime/UI. For UI changes, explicitly verify the changed loading screen and fullscreen control/behavior in the public build. Do not infer visual correctness from source text or PR screenshots alone.
6. **Keep acceptance layers separate.** Report these as distinct checks: feature-branch source/build/tests; PR/browser acceptance; promotion/merge into release branch; deployment of the exact release commit; public URL/runtime verification; visual/device acceptance. A pass at one layer must never be presented as a pass at another.
7. **No premature test link.** The user wants only the game link, and only when the updated public build is genuinely ready for their testing. Do not send GitHub Actions, workflow, log, PR or branch links as substitutes. If publication or public verification is incomplete, say plainly: "Игра ещё не обновлена / к тесту не готова" and do not present the old game URL as the new build.
8. **Final ready-to-test gate.** Provide the game URL only after (a) required checks pass, (b) the exact changes are on the release source, (c) deployment succeeds for that exact commit, and (d) the public URL is verified to serve the updated game. If any condition is missing, overall status is **НЕ ПРИНЯТО**.
9. **No silent branch assumptions.** Every substantial task must state in the chat-side Checks panel the working branch, release branch, tested commit and deployed commit. If they differ, explain the difference before claiming readiness. Never say "сборка успешно" without specifying whether this means source CI only or a deployed, playable release.
10. **Prevent recurrence.** Before closing any future game-update task, perform a release-source/deployment/public-URL audit even when CI is entirely green. Treat the user's report that the public UI did not change as a release failure until the live URL is checked and corrected.

