# WorldForge Authoring Pipeline

This is the first integrated authoring layer for the Babylon.js workbench. It is a real-asset workflow, not a box/tree primitive generator.

## Available authoring tools

- Generate an original rose model from scratch using dense custom mesh surfaces: layered cupped petals, folded center, sculpted leaves, sepals, curved tapered stem and thorns. No downloaded rose asset or cube/cylinder placeholders are used.
- Generate the rose at high or ultra mesh detail and export the selected rose meshes as GLB.
- Run standalone Node regression tests for the rose geometry generators.
- Import authored glTF/GLB assets into the scene, preserving meshes, skeletons and animation groups.
- Require provenance metadata (author, source URL and license) for registered imported assets.
- Build a heightfield from a grayscale heightmap with configurable dimensions, resolution and elevation range.
- Apply PBR materials with albedo, normal, ambient-occlusion and metallic/roughness settings.
- Scatter imported assets as GPU-friendly instances using reproducible seeded placement and optional terrain-height sampling.
- Attach LOD meshes and set camera distance/culling behavior.
- Export a versioned scene document with asset provenance and placements.
- Record scene mesh/vertex/instance metrics. The draw-call figure is an estimate, not a GPU measurement.

## Use

Open `worldforge.html` through a local static server. Select rose detail and press **СОЗДАТЬ РОЗУ**. The model appears in the viewport. Press **ЭКСПОРТИРОВАТЬ РОЗУ В GLB** to download it, then open the GLB in a compatible viewer such as Babylon.js Sandbox.

## Important boundaries

- The rose is a custom procedural mesh prototype. It still requires browser visual review; no photorealistic or professional sculpting-quality claim is made.
- The pipeline does not synthesize arbitrary production-quality models from text and is not a completed Blender replacement.
- No remote asset is downloaded automatically. The operator chooses imported assets and records their provenance.
- The browser scene export is a WorldForge JSON recipe, not a compiled Source BSP.
- Browser rendering and source tests do not prove visual acceptance or real-device FPS. Capture the actual scene and profile on the target device.

## Tests

Run `node --test engine/v2/worldforge-pipeline.test.mjs engine/v2/worldforge-rose.test.mjs`.
