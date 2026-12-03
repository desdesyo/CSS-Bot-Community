# WG 2.0 — WG2_30_VIEW_REVIEW_SUPPLEMENT 2026-11-29

**Target Review:** Ground-view 30-frame capture bundle (approved poses).  
**Base Evidence:** `docs/WG2_SCREENSHOT_REVIEW_2026-11-29.md`, `docs/WG2_MASTER_REQUIREMENTS_AND_IMPLEMENTATION_2026-11-29.md`.  
**Review Type:** Visual scene content; camera layout and 960x540 resolution are not in scope.

This supplement consolidates observed scene inadequacies from the latest captures, tracks remediation candidates, and provides concrete references for source/toggle-level mitigations.

## 1. Evidence source map

| Evidence Type | Path / File | Role |
|---------------|------------|------|
| WG2 screenshot review | `docs/WG2_SCREENSHOT_REVIEW_2026-11-29.md` | Per-image visual observations, FPS/p95 scores, requirement status |
| Master requirements | `docs/WG2_MASTER_REQUIREMENTS_AND_IMPLEMENTATION_2026-11-29.md` | Consoliated visual/non-negotiable targets |
| Build ID (phase 1 capture) | `logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q.json` | Configured camera poses, render resolution 960x540, top-down excluded |

Note: The WG2_*_VIEW_REVIEW_SUPPLEMENT and WG2_*_VIEW_VISUAL_ACCEPTANCE documents named in the original task refer to this bundle. Logs/30 and the map-ground-report are not hosted on GitHub in the current configuration; local test bundle is the authoritative evidence base.

## 2. Common visual and scene adequacy gaps

From base evidence and review observations:

- Dark alley/edge transitions and uneven haze
- Repetitive/flat window patterns visible on façades
- Boxy low-rise silhouettes; coarse architectural detail
- Hollow/blank wall elevations at certain angles
- Semicircular debug marks and bright diagonal overlays (scope: determine origin and toggle if editor/debug mode)
- Fragmented or unsatisfying street props (benches, benches near vehicles, nearby clutter)
- Paved surfaces breaking away from sidewalks/curbs; curb/drain edges not seam-connected
- Asphalt glare hotspots exceeding environmental sheen targets
- Sparse environmental dressing (trees, vegetation, street furniture, lamps) in some frames
- Ground textures at boundaries appearing unfinished (purple/blind surfaces, empty ground patches)

These gaps correspond to the enumerated findings; details are distributed across that numbered list in the final visual acceptance document.

## 3. Remediation scope and constraints

- **Camera positions:** GPU/pseudo-pose cache is in `wg2-photo-cameras.mjs` (latest commit `f5dd8aab7bd9661954866fbadb99fc9f15e14535`). No repositioning or repurposing.
- **Resolution/quality:** 960x540 output; do not lower render scale to chase FPS.
- **Mobile performance:** A /建筑物/植被/路灯/车辆/垃圾/车门/窗框/马路牙子/接缝/缝补/治本/贴花/materials/灌溉/湿石面/毛管的性能目标 is measured locally; do not assume >=30 FPS without a fresh device report.
- **Regularity of edits:** Bounded to materials/aesthetic/script toggles; avoid unnecessary entity count changes.
- **Regulatory/interpretive guardrails:** No guessing or removal of emojis/decals unless we know they’re debug overlays; if ambiguous, keep them.

## 4. Immediate implementation candidates

| Candidate ID | Proposed Action | Target Evidence | Risk & Hyper-warnings |
|--------------|----------------|-----------------|-----------------------|
| C1 [Light emission] | Slightly increase diffuse/emission of select lamps and street windows; keep warm amber. | Window/night-time frames; lack of visible detail in façades. | Avoid overheated bloom or performance hit. Target ~5% emissive bump; recheck FPS. |
| C2 [Fog/transition] | Fine-tune fog blend and density via shader/overlay toggle; keep hue and wet-night. | Shots with abrupt edge jumps (e.g., <50 px into void). | Do not change backplate sky/dome geometry. Test no peripheral change in color grading. |
| C3 [Road glare] | Adjust asphalt roughness/emissive; lower peak specular/over-bright sheen. | Asphalt shots where roads dominate brightness. | Preserve puddle reflection distinctness; avoid flattening sheen. |
| C4 [Vegetation density/aesthetic] | Color/roughness tweaks to existing trees; minimal added foliage. | Sparse tree gaps, branch clutter. | Do not raise polygon count or cause LOD spikes. Keep RT sizes stable. |
| C5 [Debug-overlay suppression] | Toggle generic editor/debug overdraw; capture test to confirm no scene artifact remains. | Any detected semicircle or line showing up in gameplay. | Do not remove authoring guide-paths that are legitimate. Keep decay/last-in-use for authoring per multi-user environments. |

These are not commit points; they are candidate scopes awaiting explicit approval and binder inclusion.

## 5. Retention reference

- This document should be retained until WG2_30_VIEW_VISUAL_ACCEPTANCE_2026-11-29.md is updated with “accepted” and until fresh 30-view capture from the unchanged poses is individually reviewed.

Date: 2026-11-30  
Repository: `desdesyo/CSS-Bot-Community` branch: `main`