# Poison River — clean rebuild R1

## Acceptance reset
The previous Poison River geometry is rejected by the user (3/100). This rebuild is isolated from the published game and does not replace the accepted bridge or any production map asset until visual acceptance.

## Spatial contract (world coordinates)
- The river crosses the map west–east along Z ≈ 0, separating a north bank from a south bank.
- CT spawn: upper-right / north-east.
- B objective: upper-left / north-west, server room in a low basin.
- T base: south bank, lower half of the map.
- A objective: south-east, on a clearly raised natural terrace above T.
- AWP firing lanes are between T and A on the south side, and between CT and B on the north side.
- The accepted bridge is retained as a separate crossing.
- The second crossing is a dry concrete collector with a walkable floor, visible portal mouths and continuous interior clearance. It is not an underwater tunnel.
- The central route is four low fixed cargo platforms in a diagonal zig-zag.

## Terrain-first construction
A single continuous heightfield defines hills, river valley, shoulders, lowlands, pits and objective terraces. The river water mesh follows the sampled channel centreline; gravel banks follow the same profile. No floating rectangular water plane, no broad flat plateau disguised as terrain, and no isolated slabs hiding height errors.

## Visual dressing
- Toxic yellow-green water, rough natural slopes, exposed gravel and forest belts on both banks.
- A laboratory and chemical installation at A.
- Server equipment and a technology van at B.
- CT/SWAT van, police equipment, crates, shields and a tactical board.
- T-side abandoned supplies, broken weapons/evidence and an explosive worktable.
- Ruined and intact industrial structures, low ridges and shallow pits.

## Toxic water
Damage per consecutive second in water: 12, 16, 20, 24, 28 HP. Armor does not absorb this damage.

## Release gates
1. Inspect the standalone rotatable workbench from top, oblique and ground-level views.
2. Compare every landmark to the spatial contract; geometry tests alone cannot grant visual acceptance.
3. Verify bridge and collector approach/exit, floor clearance and collisions.
4. Check the player crossing the four cargo platforms.
5. Measure FPS on Redmi 12 after geometry and draw-call optimization.
6. Only after visual acceptance, integrate the candidate into the playable runtime.
