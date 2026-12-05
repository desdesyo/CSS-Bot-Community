# Poison River — same-run gameplay acceptance

This gate is separate from geometry CI and from historical 11-bot/navigation runs.

A report is accepted only if one match proves all of the following:
- loaded map ID is exactly `poison-river`, with tested build commit and match timestamps;
- exactly 11 uniquely identified bots spawned, and each bot has its own successful navigation result and recorded route;
- left-bridge, mid-container-jump and right-mountain-tunnel crossings passed with all three passage floors at height 0;
- routes to objectives A and B passed;
- raw game log, first-person screenshot, overview screenshot and measured FPS/p95 frame time are referenced.

Every crossing and objective-route record must carry the exact top-level `runId`. Evidence from separate runs is rejected.

Validate a captured report:

```sh
node tools/validate-poison-river-gameplay.mjs path/to/poison-river-gameplay.json
```

Exit codes: 0 = evidence contract passed; 1 = failed/incomplete evidence; 2 = unreadable report.

## Evidence JSON contract

Top-level fields: `schemaVersion: 1`, `mapId: "poison-river"`, `runId`, `buildCommit`, `startedAt`, `endedAt`, `botRoster` (11 entries with `id`, `spawned: true`, and `navigation: { checked: true, reachable: true, routePoints: number >= 2 }`), `crossings` (`left-bridge`, `mid-container-jump`, and `right-mountain-tunnel` entries with `passed: true` and matching `runId`), `objectiveRoutes` (A/B entries with `passed: true` and matching `runId`), `gameLog`, `screenshots.firstPerson`, `screenshots.overview`, and `performance.fps` / `performance.frameTimeP95Ms` as measured positive numbers.

## Runtime integration status

Poison River is now selectable from the game menu and loads in the playable SOLO runtime with its own terrain-aware player spawn, six-slot team formations, eleven AI bots, map-sized navigation grid, terrain-following movement, minimap and collision handling. The CI runtime smoke test launches the actual game page, checks all eleven bots' objective routes and verifies bridge/tunnel routes. The container-jump crossing now has player jump physics, bot jump arcs, four fixed zig-zag cargo cubes and explicit A* jump links. A live Playwright bot traversal checks landings on all four cubes and the east-bank exit; same-run full-match evidence remains pending.

This evidence validator remains a stricter full-match acceptance gate, not a substitute for gameplay. It remains pending until one real Poison River match produces the complete evidence bundle. Geometry preview CI and historical bot/navigation runs cannot satisfy this gate.
