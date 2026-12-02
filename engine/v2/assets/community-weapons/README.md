# Community weapon pack runtime

This runtime is deliberately non-destructive. It imports original GLB assets and applies only a parent-node transform from the manifest. It does **not** decimate meshes, merge unrelated parts, rebake materials, resize textures, or rewrite animation data.

## Manifest

Place a reviewed pack under `engine/v2/assets/community-weapons/` and add `manifest.json`:

```json
{
  "version": 1,
  "source": {
    "archive": "original archive filename",
    "sha256": "sha256 of the untouched archive",
    "author": "creator or community",
    "license": "license stated by the pack author"
  },
  "weapons": [
    {
      "id": "mp5a3",
      "file": "mp5a3.glb",
      "transform": {
        "position": [0, 0, 0],
        "rotation": [0, 0, 0],
        "scale": 1
      }
    }
  ]
}
```

The `source` block is provenance metadata; retain the original archive and extracted masters separately from runtime derivatives. Only add assets after the pack's actual license/attribution has been checked.

## Runtime policy

- Fetch the manifest once and import a weapon only when selected.
- Cache loaded weapons and deduplicate concurrent imports.
- Hide/show the selected root without re-importing.
- Keep source meshes, material assignments, UVs, textures and animation groups intact.
- Runtime transforms affect only a parent node.
- No automatic LOD or texture downscaling is enabled. Any later optimization must be a separately generated derivative, visually compared against the immutable master and measured on the target phone.
- On import failure, the caller keeps its existing procedural weapon visible.

This is an integration layer, not a claim that the ModsFire archive has been downloaded or converted. Do not populate the manifest until its contents and permissions are verified.
