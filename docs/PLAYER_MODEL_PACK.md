# CSSBC Player & Support Model Pack

## Accepted roster contract: 27 distinct models

**User-approved design (recovered from the 2026-11-26 discussion): 27 distinct character models.** This contract supersedes the earlier 24-folder procedural generator inventory below. Do not treat generated folder counts as the agreed roster.

| Group | Required models | Breakdown |
|---|---:|---|
| Terrorists (regular players) | 6 | Six distinct T player models |
| CT (regular players) | 6 | Six distinct CT player models |
| Support A | 4 | Per team: 2 shooters (2 T + 2 CT) |
| Support B | 6 | Per team: 2 shooters + 1 sniper (4 shooters + 2 snipers total) |
| Support C | 4 | Per team: 2 experienced fighters (2 T + 2 CT) |
| Juggernaut | 1 | One distinct special model |
| **Total** | **27** | **12 regular player models + 14 support models + 1 Juggernaut** |

The 12 regular player models correspond to the 12 active match slots (6 T + 6 CT). Support A/B/C and Juggernaut are additional models and must not be counted as part of those 12 slots. Support groups are duplicated per team exactly as shown; do not collapse them into generic Medic/Sniper/Heavy roles.

## Current generated inventory — incomplete and non-authoritative

The existing procedural generator currently creates only 24 folders (10 T + 10 CT + 3 generic Support + 1 Juggernaut). This does **not** satisfy the accepted 27-model contract. The generator and generated assets must be expanded/reworked to the exact roster above before this pack can be accepted as complete.

The models need distinct visual silhouettes, clothing/equipment variation and faction identity. Low-poly blockout source sets are not final-quality game character assets.

## Generate and validate

```sh
python tools/model_pack/generate_pack.py
python -m unittest discover -s tools/model_pack -p "test_*.py" -v
```

The generator produces 24 original low-poly character source sets: rigged reference SMD, idle SMD, cyclic walk SMD and QC compile script. It also produces 16x16 TGA swatch texture sources and matching VMT templates.

## Runtime conversion requirements

The generated source is not a compiled runtime pack. Use a CS:S-compatible Source `vtex` to convert the TGA files to VTF and matching `studiomdl` to compile the QC files to MDL/VVD/VTX. Inspect all outputs in HLMV before use.

Current animation coverage is idle and walk only. Crouch, run, jump, weapon-specific poses, reload, death, hitboxes, attachment points and the complete CS:S player animation contract remain to be implemented and verified against v34. The present procedural meshes are low-poly blockout assets, not final-quality human character sculpts. This source pack does not modify the user's installation.

## Licensing

All generated geometry and swatch textures are original CSSBC procedural assets. No Valve or third-party game assets are included.
