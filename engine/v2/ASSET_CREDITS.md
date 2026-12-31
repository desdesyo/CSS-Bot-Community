# 3D character asset credits

SOLO Engine V2 loads the following third-party assets at runtime from CodeLove's public model host:

- Male Soldier 01, 02, 03 and 04
- Female Soldier 01 and 02
- Shared Biped animation clips: idle, walk and run

Source: [CodeLove — Rigged Professions](https://models.codelove.in/models/collection/rigged-professions/) and [CodeLove — Character Animations](https://models.codelove.in/animations/).

License: MIT. The source pages state that each GLB includes its license metadata and that the complete packs include the license file. The game downloads the GLBs directly from the source host at runtime; they are not bundled into the GitHub Pages artifact or replaced by hand-built primitive meshes when the downloads succeed.

Character models are rigged humanoid GLB assets with 80-bone Biped skeletons, PBR materials and embedded textures. The six selected soldiers are approximately 1.78–1.85 m tall and range from about 12,957 to 15,517 triangles each.

The models and animation clips remain third-party assets. The game code does not claim authorship of them.

- WRAD ARMS — first-person skinned viewmodel arms, adapted with SOLO tactical sleeves, cuffs and glove reinforcement. Source: [wwwriks/wrad-arms](https://github.com/wwwriks/wrad-arms), pinned source revision: `f3987244176c33d2c20d4f9e139980af12684d87`. Format: GLB; approximately 1,196 triangles; 50-bone armature. License: CC0 1.0 Universal. The model is downloaded into the Pages artifact from the pinned upstream revision; SOLO's adapter, materials, sleeve overlays and animation poses are project code.
