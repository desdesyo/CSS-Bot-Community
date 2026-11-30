# Repository working instructions

These rules govern every automated or assistant-driven change in this repository.

## 1. Start from verified repository state
- Before editing, inspect the current `main` head, relevant branches, open and recently merged PRs, review comments, CI results, issue reports, and uploaded screenshots.
- Search the whole repository for existing implementations and assets before creating replacements. Do not ask the user to repeat paths, branches, or project decisions already present in GitHub.
- Treat user screenshots and bug reports as primary acceptance evidence. Do not claim a visual issue is fixed merely because code compiles.

## 2. Map-authoring mode is the active project mode
- The published SOLO Engine V2 build is currently a map-authoring preview, not a playable bot match.
- Keep `MAP_EDIT_MODE=true` in `engine/v2/engine.js` until the user explicitly asks to return to gameplay.
- In map-authoring mode, bots must not be downloaded, instantiated, rendered, simulated, or ticked by AI. Do not use hidden/invisible bots as a substitute for disabling them.
- Do not turn bot spawning or bot AI back on to test map rendering, FPS, camera, or weapons.
- Keep the existing bot systems and assets in the repository; disabling them for map work must not delete or rewrite gameplay implementation.
- Do not add gameplay rounds, combat logic, bot behavior, or spectator automation while the active task is map quality unless the user explicitly requests it.

## 3. Visual acceptance priorities
- Fix the visible defect the user reported, not a nearby cosmetic detail. For the sunset: the solar disc must be modest, centered in the playable street-facing view, and must not create a giant rainbow/ring/arc at the edge of the map.
- Prioritize coherent street geometry, believable road/sidewalk junctions, curb height, building silhouettes, facade depth, props, lighting, reflections, and readable scale. A texture-only pass is not a geometry/detail rebuild.
- First-person weapons must use a real detailed model asset where available, with PBR materials and correct first-person scale/orientation. Keep a local/procedural fallback so model hosting failure does not prevent the scene from loading.
- Record third-party asset source and license in `engine/v2/ASSET_CREDITS.md`.

## 4. GitHub execution protocol
1. Create a focused feature branch from the latest verified `main`.
2. Make the smallest coherent set of changes and add regression tests for each reported defect.
3. Run the repository's relevant tests and inspect the diff for accidental gameplay changes.
4. Open a PR to `main`; report its exact URL and changed files.
5. Do not merge or publish until required CI checks pass. If a check fails, inspect logs, fix the cause, and rerun.
6. After merge, verify the GitHub Pages deployment run and the deployed cache-busting version.
7. Distinguish automated checks from real-device visual/FPS validation. Never claim the user-facing screenshot, mobile GPU performance, or runtime asset download was verified unless it was actually observed.

## 5. User interaction
- Work in the order the user specified. Do not silently expand scope or switch the active project mode.
- Keep status messages short and factual. State what changed, what passed, what remains unverified, and provide the current test/deploy link.
- Never say a build is ready before its Pages deployment succeeds.


## 6. Mandatory SOLO Error Intelligence protocol
- For every failed CI/build/test/deploy step, retrieve the complete job log and identify the first actionable error; never diagnose from a generic exit code alone.
- Before proposing a fix, search `tools/error-intelligence/known-errors.json` and `tools/error-intelligence/incidents.jsonl` by exact signature and fingerprint. Reuse known fixes and inspect prior failed attempts.
- If the error is unknown, add a new ordered knowledge record, search GitHub Issues and Stack Exchange, consult version-matched official documentation, and save source URLs and timestamps under `tools/error-intelligence/research/`.
- Treat search results as hypotheses, not fixes. Never run copied forum scripts or change unrelated code to silence a failure.
- Reproduce the failure, apply one targeted change, run the exact failing test and regression suite, and retain failed attempts in the incident history.
- Mark a fix `verified-fixed` only when a successful GitHub Actions run contains a successful test/regression/verify step. Record the run URL, commit SHA and test-step names.
- Every new failure and every regression must be added to the database. If the same fingerprint reappears after a verified fix, change the record to `regression` and investigate instead of repeating the old fix blindly.
- Use `node tools/error-intelligence/capture.mjs validate` and `node --test tools/error-intelligence/test/*.test.mjs` before accepting database changes.
