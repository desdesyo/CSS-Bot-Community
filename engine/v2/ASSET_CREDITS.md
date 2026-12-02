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


## First-person MP5A3 R4 reference

- Visual source: [four-view MP5 reference sheet by Evgeniy Ilnitskiy on ArtStation](https://cdnb.artstation.com/p/assets/images/images/017/583/053/large/evgeniy-ilnitskiy-11.jpg?1556574136), supplied directly by the user.
- The four projections are interpreted as left, underside, top and right; the pictured fixed-stock variant is retained rather than silently changed to a telescoping stock.
- The in-game R4 mesh is an independently authored reconstruction. It does not bundle or redistribute the reference image.
- The reference image's redistribution/license terms have not been verified. Attribution is recorded here; do not treat this as permission to redistribute the original image.
- The former CC0 assault-rifle GLB remains available only through the explicit ?rifle=legacy-m4-preview diagnostic override and is not the default rifle.
