# Poison River — Stage 2 crossings (ChatGPT handoff)

**Status:** PREVIEW IMPLEMENTED · UNIT TESTS PASS · BROWSER CAPTURE PASS · VISUAL REVIEWED  
**Not claimed:** game-runtime integration, player collision/gameplay acceptance, publication, or user acceptance.

## Task passport

1. **User-visible result:** the separate Poison River preview now shows the left timber bridge, exactly four centre chemical containers, and the right dry tunnel instead of crossing markers.
2. **Where:** `engine/v2/poison-river-stage1.html` on branch `claude/poison-river-build`.
3. **Changed scope:** `engine/v2/poison-river-crossings.mjs` (new); `engine/v2/poison-river-layout.mjs`; `engine/v2/poison-river-layout.test.mjs`; `engine/v2/poison-river-stage1.mjs`; `engine/v2/poison-river-stage1.html`; `tools/poison-river-stage1-capture.mjs`; `.github/workflows/poison-river-stage1.yml`; stage-2 screenshot evidence below. No MAIN files, game runtime modules, or publication targets were changed.
4. **Verification:** Node layout tests and the Playwright browser capture workflow; all generated screenshots were opened and visually inspected.
5. **Failure boundary:** if the real game runtime, player movement, collision, jump landings, hazard exclusion, or mobile performance are assumed from this preview, the task is not complete.

## Implemented

- **Bridge:** 24 separate deck planks; three longitudinal bearers; transverse bearers and six submerged piles; side rails, posts and bolts; bank approach wedges blended to terrain height. The authored deck remains exactly Y=0 over the crossing bounds.
- **Four MID containers:** exactly four low plastic chemical platforms, each with a top at Y=0, reinforcing ribs, lid, filler cap and inspection label. Zig-zag positions are read from the existing layout.
- **Tunnel:** dry floor slab at Y=0, concrete side walls, inner arch, two portal frames and an earth crown. The render-only subgrade is lowered to -0.26 beneath the slab to prevent z-fighting; gameplay `terrainHeight` / `walkHeight` remains Y=0 in the tunnel.
- **Continuity tests:** bridge deck and approach heights; tunnel floor height and separate render subgrade; all four cube tops and their `walkHeight`.

## Verification evidence

- Code commit: `b9a88cfcdd6c956010ec23c67b8e0efa7296c051`
- Screenshot commit: `d2ab5ed1b33fa05063921906f5a8eac0818287c6`
- Workflow: [Poison River stage 1 preview — run #21](https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52385189186) — SUCCESS. The Node test step and browser screenshot step both completed successfully.
- Branch: `claude/poison-river-build`; compared with MAIN at `335566cb447c115502b01ed095fe37776cbdf86f`: 28 commits ahead, 0 behind. Nothing was merged or published.

Screenshots (ground-level views from both sides of each crossing):
- Bridge: [south](evidence/stage1/bridgeSouth.jpg) · [north](evidence/stage1/bridgeNorth.jpg) · [side/supports](evidence/stage1/bridgeSide.jpg)
- Cubes: [south](evidence/stage1/cubesSouth.jpg) · [north](evidence/stage1/cubesNorth.jpg)
- Tunnel: [south](evidence/stage1/tunnelSouth.jpg) · [north](evidence/stage1/tunnelNorth.jpg)
- Overall: [isometric](evidence/stage1/iso.jpg) · [top-down](evidence/stage1/top.jpg)

## Remaining gates and source caution

1. This is a **separate preview**, not the game's runtime. The handoff specifically asked to connect the new module in this preview; no claim is made that the player can yet walk/jump through it or that runtime colliders/hazard masks are correct. Production Stage 2's player/gameplay gate remains pending.
2. The Stage 0 register says the current inferred positions came from the provisional 06.12 grid, with approximately ±20 plan-unit uncertainty, while the 05.12 drawing is authoritative. Topology was cross-checked, but do not treat every inferred coordinate as final. Before locking Stage 3 routes/spawns/zones, explicitly reconcile those positions with the 05.12 primary drawing and record the confidence.
3. No MAIN change, merge, Pages deployment, 30-camera final QA, bot test, or Redmi 12 performance test was performed.

**Next safe action:** resolve the Stage 0 drawing/coordinate confidence noted above, then continue Stage 3 in order. Keep the current crossing positions unchanged unless the 05.12 comparison provides a documented reason to move them.

## Проверка Claude 29.12 (снимки `evidence/stage1/`)
- Исправлено: свод тоннеля не был виден, земля заходила внутрь тоннеля.
- Изменения старого растянутого runtime (engine.js, poison-river-worldforge.mjs, его тесты и workflow) откатаны к main.
- Мост, кубы и тоннель видны в превью. В игру не подключено; проход игроком и прыжки не проверялись; пользователь не принимал.
- Следующее: этап 3 (спавны, зоны, укрытия) на новой основе, затем подключение к игре вместо старой карты.
