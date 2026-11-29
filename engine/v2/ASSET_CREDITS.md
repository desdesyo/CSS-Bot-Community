# 3D character asset credits

SOLO Engine V2 uses the following third-party assets, bundled into the GitHub Pages build:

- Male Soldier 01, 02, 03 and 04
- Female Soldier 01 and 02
- Shared Biped animation clips: idle, walk and run

Source: [CodeLove — Rigged Professions](https://models.codelove.in/models/collection/rigged-professions/) and [CodeLove — Character Animations](https://models.codelove.in/animations/).

License: MIT. The source pages state that each GLB includes its license metadata and that the complete packs include the license file. The assets are downloaded by the Pages workflow into the deployment artifact; they are not hand-built primitive meshes.

Character models are rigged humanoid GLB assets with 80-bone Biped skeletons, PBR materials and embedded textures. The six selected soldiers are approximately 1.78–1.85 m tall and range from about 12,957 to 15,517 triangles each.

The models and animation clips remain third-party assets. The game code does not claim authorship of them.

## First-person carbine

- Assault Rifle (LOD1 GLB, 12,614 triangles), pinned v1 asset: [tevy.dev/models/assault-rifle](https://tevy.dev/models/assault-rifle).
- Direct runtime asset: `https://tevy.dev/models/assault-rifle/v1/lod1.glb`.
- License: CC0 1.0 Universal. Imported through Babylon.js glTF loader. A procedural local fallback remains available if the external model cannot be fetched.


# WG 2.0 imported model credits

The WG 2.0 environment now downloads pinned-resolution, locally bundled GLTF models during the GitHub Pages build. Runtime rendering does not request these models from a third-party CDN.

## Poly Haven — CC0 1.0

The build pipeline fetches the 1K GLTF variants and their declared dependencies through the official Poly Haven API:

- Street Lamp 01 — Josh Dean: https://polyhaven.com/a/street_lamp_01
- Street Lamp 02 — Josh Dean: https://polyhaven.com/a/street_lamp_02
- Modular Street Seating — Stuart Attenborrow: https://polyhaven.com/a/modular_street_seating
- Modular Urban Apartments Facade — James Ray Cock: https://polyhaven.com/a/modular_urban_apartments_facade
- Modular Factory Facade — James Ray Cock: https://polyhaven.com/a/modular_factory_facade
- Rollershutter Window 03 — MP: https://polyhaven.com/a/rollershutter_window_03

All listed Poly Haven models are CC0 1.0. Poly Haven requires clear source credit when its live API is used; this file and the in-game credits identify the source. Model assets are fetched at 1K where available to limit mobile download and memory costs. The build verifies API metadata, file MD5 checksums, dependency files and a total bundle size budget.

## First-person carbine

- Assault Rifle (LOD1 GLB, 12,614 triangles), pinned v1 asset: https://tevy.dev/models/assault-rifle
- Direct file: https://tevy.dev/models/assault-rifle/v1/lod1.glb
- License: CC0 1.0 Universal
- The build pipeline will bundle this model locally; the first-person arm/hand rig remains a separate implementation task and is not claimed complete by this asset pass.

## tevy — CC0 1.0

Pinned LOD1 GLB models bundled locally at build time:

- Family Sedan (60,300 triangles): https://tevy.dev/models/family-sedan
- Family Estate Car (10,330 triangles): https://tevy.dev/models/estate-car
- European Beech (17,674 triangles): https://tevy.dev/models/european-beech
- Aspen (6,126 triangles): https://tevy.dev/models/aspen
- Wooden Utility Pole with Transformer (22,584 triangles): https://tevy.dev/models/transformer-utility-pole
- Apartment Block (20,050 triangles, v2): https://tevy.dev/models/apartment-block
- Factory Hall (30,082 triangles): https://tevy.dev/models/factory-hall
- Public Waste Bin (1,058 triangles): https://tevy.dev/models/waste-bin

All listed Tevy assets are CC0 1.0. The build pins exact versioned LOD1 URLs and computes MD5 checksums for the bundled files.
