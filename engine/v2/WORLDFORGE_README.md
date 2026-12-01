# WorldForge Authoring Pipeline

This is the first integrated professional authoring layer for the Babylon.js map workbench. It is intentionally a real-asset workflow, not a box/tree primitive generator.

## Available authoring tools\n\n- Generate an original rose model from scratch using dense custom mesh surfaces: layered cupped petals, folded center, sculpted leaves, sepals, curved tapered stem and thorns. This is explicit organic-model generation, not a general-purpose primitive scatter tool. The result can be exported as GLB through the Babylon glTF serializer.\n- Rose mesh generators have standalone Node regression tests.

- Import authored glTF/GLB assets into the scene, preserving their meshes, skeletons and animation groups.
- Require provenance metadata (author, source URL and license) for every registered asset.
- Build a heightfield from an imported grayscale heightmap with configurable dimensions, resolution and elevation range.
- Apply PBR materials with albedo, normal, ambient-occlusion and metallic maps plus tiling.
- Scatter imported assets as GPU-friendly instances using reproducible seeded placement and optional terrain-height sampling.
- Attach LOD meshes and set camera distance/culling behavior.
- Export a versioned scene document with asset provenance and placements.
- Record scene mesh/vertex/instance metrics. The draw-call figure is explicitly an estimate, not a GPU measurement.

## Use

Open `worldforge.html` from the repository's GitHub Pages deployment or local static server. Load a heightmap PNG/JPG, import one or more GLB assets, enter provenance, and place instances over the terrain. Uploading an asset is local to the current browser session; the tool does not upload it to GitHub.

## Important boundaries

- The pipeline does not claim to synthesize arbitrary production-quality 3D models from text. It provides the asset import, authoring, terrain, material, instancing and LOD foundation on which a specialist generation worker can operate.
- No remote asset is downloaded automatically. The operator chooses assets and records their license.
- A browser scene export is a WorldForge JSON recipe, not a compiled Source BSP or a standalone GLB. Source export still requires a separate validated conversion/compiler pipeline.
- Browser rendering and source tests do not prove visual acceptance or real-device FPS. Capture the actual scene and profile on the target device.

## Tests

Run `node --test engine/v2/worldforge-pipeline.test.mjs engine/v2/worldforge-rose.test.mjs`.
