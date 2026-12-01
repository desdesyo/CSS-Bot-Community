# Poison River — same-run gameplay acceptance

This gate is separate from geometry CI and from historical 11-bot/navigation runs.

A report is accepted only if one match proves all of the following:
- loaded map ID is exactly `poison-river`, with tested build commit and match timestamps;
- exactly 11 uniquely identified bots spawned, and each bot has its own successful navigation result and recorded route;
- left-bridge, mid-container-jump and right-underwater-tunnel crossings passed;
- routes to objectives A and B passed;
- raw game log, first-person screenshot, overview screenshot and measured FPS/p95 frame time are referenced.

Every crossing and objective-route record must carry the exact top-level `runId`. Evidence from separate runs is rejected.

Validate a captured report:

```sh
node tools/validate-poison-river-gameplay.mjs path/to/poison-river-gameplay.json
```

Exit codes: 0 = evidence contract passed; 1 = failed/incomplete evidence; 2 = unreadable report.

## Evidence JSON contract

Top-level fields: `schemaVersion: 1`, `mapId: "poison-river"`, `runId`, `buildCommit`, `startedAt`, `endedAt`, `botRoster` (11 entries with `id`, `spawned: true`, and `navigation: { checked: true, reachable: true, routePoints: number >= 2 }`), `crossings` (bridge/container-jump/underwater-tunnel entries with `passed: true` and matching `runId`), `objectiveRoutes` (A/B entries with `passed: true` and matching `runId`), `gameLog`, `screenshots.firstPerson`, `screenshots.overview`, and `performance.fps` / `performance.frameTimeP95Ms` as measured positive numbers.

## Current limitation

The Poison River branch still contains an isolated geometry workbench and does not load this map in the playable runtime. This validator is an implemented acceptance gate, not proof that a runtime match has already happened. It remains pending until runtime integration exists and a real match produces the evidence bundle. Geometry preview CI and historical bot/navigation runs cannot satisfy this gate.
