# SOLO first-person arms asset

Runtime file: `wrad-arms.glb`

Source: [wwwriks/wrad-arms](https://github.com/wwwriks/wrad-arms), pinned to source revision `f3987244176c33d2c20d4f9e139980af12684d87`.

License: CC0 1.0 Universal. The source repository explicitly dedicates the asset to CC0; it may be modified and used commercially without attribution.

Asset facts:
- GLB 2.0
- 1 skinned mesh, approximately 1,196 triangles
- 50-bone armature with separate shoulder, bicep, forearm, wrist and finger bones
- Source package also provides FBX and OBJ variants

The Pages build downloads the pinned GLB into this directory in the deployment artifact. It is not fetched from a third-party host during gameplay. SOLO adds its own PBR materials, graphite combat sleeves, glove reinforcement and bone-driven weapon poses. The original mesh is retained as the rigged base and is not represented as a newly authored high-detail model.

Do not change the upstream revision without checking the CC0 license, bone names, mesh bounds and skeleton compatibility.
