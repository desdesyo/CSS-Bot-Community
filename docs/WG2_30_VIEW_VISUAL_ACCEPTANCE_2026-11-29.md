# WG 2.0 — visual acceptance of all 30 approved ground-level views

**Review date:** 2026-11-29  
**Source capture:** `map-ground-report-mx1ss19q`  
**Source commit:** `1f40a1769d4d75cce114b0e86862a96ea7345837`  
**Images reviewed:** 30/30 individual JPEGs (960×540), plus the 5×6 contact sheet  
**Camera-layout decision:** ACCEPTED — all 30 user-selected positions and directions are preserved and are not defects.

## Overall decision

**Scene visual acceptance: NOT PASSED — remediation required.**

The images establish a coherent night-time urban district with a readable dark/warm lighting palette. There are recognizable building types and useful environmental elements: brick and dark-panel facades, taller apartment blocks, garage/workshop forms, street lamps, utility poles and wires, trees, cars, curbs, drains, benches/fences, and wet-looking reflective road patches. Some views have effective depth and warm light contrast.

However, the district is not yet visually convincing or sufficiently finished for acceptance. The dominant issues are:
- many large, uninterrupted blank wall planes on both low-rise and high-rise buildings;
- repetitive/simple window treatment and limited facade articulation, with some openings appearing as dark or flat rectangles rather than convincing recessed windows;
- low-rise buildings often read as plain boxes despite differing surface materials;
- street-level surfaces and sidewalk/curb pieces are visibly repetitive and sometimes appear as isolated pale rectangular slabs rather than integrated paving;
- sparse street dressing and limited variation in environmental detail;
- green semicircular marks appear in multiple captures, and a thin bright diagonal line appears in some views. These look like possible editor/debug/placement overlays, not confirmed city assets; they must be identified and excluded from final presentation captures if they are not intentional in-world objects;
- a few small street props appear awkwardly placed or visually fragmented and need inspection in the live scene.

The night palette and reflective lighting are strengths and should be preserved while improving detail. Do not solve the issues by changing the camera layout or simply increasing brightness.

## Per-view findings

| View | Visual assessment |
|---|---|
| 01 | Strong height layering and a useful tree silhouette. The near low-rise building presents a very large blank side wall; the high-rise windows are repetitive. Ground plane is a broad dark grid with little local detail. |
| 02 | Tall-building grouping creates scale, but the central foreground building is almost entirely blank on the visible elevation. Window spacing and facade articulation need more variation. |
| 03 | Brick material and alley depth are readable. Large brick and dark-panel elevations remain mostly featureless; fence and pale ground patches look basic and need more integrated detailing. |
| 04 | Alley framing and material contrast work. The central arch/gateway has a visibly chunky, faceted silhouette and needs a model-quality review; paving and adjacent walls are very plain. |
| 05 | Warm reflected light gives the scene depth. Large brick wall and dark building surfaces dominate with little facade detail; pale pavement pieces look like separate flat plates. |
| 06 | Tree adds scale and organic contrast. Adjacent building elevations are blank and the tree canopy/trunk could use more natural shape and shading variation. |
| 07 | Strong layered skyline, but the large foreground wall and nearby low-rise elevations are blank. Repeated window modules on the towers create a generic pattern. |
| 08 | One of the stronger architectural views: framed windows, entrance glazing, canopy and warm interior light provide useful detail. The foreground garage-like block obstructs part of the facade; threshold/paving transitions need refinement. |
| 09 | Brick texture is legible, but the close wall is almost empty apart from one narrow opening. The green semicircular overlay is clearly visible and should be identified as UI/debug or actual world geometry. |
| 10 | Good alley depth and warm ground lighting. Large blank wall planes and repetitive paving remain the main weaknesses; fence/board detail is rudimentary. |
| 11 | Fence and doorway create useful street-level objects. The long brick elevation is still nearly featureless; fence infill/board looks unfinished and should be checked for proper integration. |
| 12 | Strong warm street-light pool, lamps, car and road detail. The road highlight is very intense and dominates the image; lane/road markings and the circular road feature need material/scale review. A green semicircular overlay is visible. |
| 13 | Car and building give the street a useful lived-in scale. The blue facade has uneven/unclear window and opening treatment; the small bench-like object near the curb appears visually collapsed or fragmented and needs inspection. |
| 14 | Wet-road reflection and lamp provide a strong atmosphere. The low-rise brick/dark-panel facades remain sparse; curb segments and drainage details need a more continuous, integrated finish. |
| 15 | Garage door and overhead utility elements add useful variation. The garage mass is still a simple box with limited secondary details; large adjacent walls and paving need refinement. |
| 16 | Tree silhouette works against the tower. The close building wall is blank; the visible tower facade repeats small windows without enough architectural hierarchy. |
| 17 | Narrow gap creates depth and a believable urban canyon. Both close elevations are mostly blank, making the passage read as a gap between primitive blocks rather than detailed buildings. |
| 18 | Arch/gateway repeats as a recognizable landmark and the view has layered depth. The arch still reads as coarse/faceted; multiple green semicircular marks are visible and require overlay classification. |
| 19 | Utility pole/wire and alley framing add character. A bright diagonal line and green arc are visible; determine whether these are capture/editor overlays or intended in-world cables/markers. Large wall planes remain sparse. |
| 20 | Tower scale is clear, but the broad visible elevations are mostly blank with repetitive windows. The composition needs facade depth and variation, not camera changes. |
| 21 | Tree and layered residential blocks create a readable streetscape. Several low-rise side walls are blank; ground and sidewalk areas are very empty. |
| 22 | Warm-lit gap between towers is an effective focal point. Foreground low-rise wall is almost entirely blank and visually blocks the richer background; add architectural articulation to the model. |
| 23 | Good street-level composition with lamp, curb, drain and building entrance. The blue building facade has broad dark surfaces and openings with limited depth; improve door/window frames and wall detail. |
| 24 | Parked car and wet reflection add scale and atmosphere. Large road area is visually empty; curb/sidewalk and nearby small props need more deliberate integration. |
| 25 | Clear frontal view of a low-rise facade. Window rhythm is orderly but repetitive, with large uninterrupted brick areas and a very plain entrance; needs facade-specific detail. |
| 26 | One of the stronger district overview ground views: street lamps, cars, multiple buildings and reflections establish a coherent neighborhood. Green semicircular overlays are visible; the road highlight is strong and the low-rise silhouettes remain boxy. |
| 27 | Close alley composition and contrasting wall materials work. Both walls are large, nearly blank surfaces; green semicircular overlay is visible. |
| 28 | Good depth through the alley toward the lit background. Foreground brick and panel walls lack secondary facade details; paving slabs/sidewalk edges look disconnected. |
| 29 | Broad street and vehicle provide scale, and the district reads as a connected environment. Foreground car occludes a substantial part of the view; green overlays and bright road reflections are visible. This is a framing/scene-content observation, not a camera-placement defect. |
| 30 | Useful view of towers, utility lines, trees and garage. Large central wall is blank and the low-rise garage is boxy; green arc and a bright diagonal line are visible and need classification. |

## Prioritized remediation

### P0 — remove non-world capture artifacts
1. Identify the green semicircular marks visible in views 09, 12, 18, 19, 26, 27, 29 and 30 (and elsewhere if present). If they are editor gizmos, camera-placement indicators or debug overlays, disable them in gameplay and final evidence capture. If they are intended world objects, document their purpose and model them as actual scene assets.
2. Identify the bright diagonal line visible in views 19 and 30. Confirm whether it is a utility cable, debug line or placement helper; correct only if it is an unintended artifact.
3. Re-capture the same 30 approved poses after cleanup to verify the final in-world presentation.

### P1 — building/model quality
1. Audit the large blank elevations called out above, especially views 01, 02, 06, 07, 16, 17, 20, 21, 22, 25, 27, 28 and 30.
2. Add facade-specific structure where appropriate: recessed window bays, frames/sills, lintels, trim, corner details, service entrances, vents, downpipes, fire escapes, varied brick bonds/panel seams and roof-edge details.
3. Improve low-rise building silhouettes and secondary geometry so buildings do not read as plain cuboids.
4. Review the arch/gateway model visible in views 04 and 18 for silhouette, polygonal steps and believable construction.
5. Preserve intentional material variety (brick, dark siding/panels, concrete, glazing) rather than applying one generic facade treatment.

### P1 — street/environment finish
1. Make road, sidewalk, curb, drain and paving transitions continuous and physically integrated; reduce the appearance of isolated pale slabs.
2. Tune wet-road reflections and bright light pools so they retain detail and do not overwhelm nearby road markings.
3. Inspect the fragmented/awkward bench-like prop in view 13 and other small street props for correct scale, orientation and ground contact.
4. Add restrained environmental variation (street furniture, utility details, storefront/entrance detail, surface wear) without cluttering every view.
5. Improve tree silhouette and canopy variation where it looks sparse or overly uniform.

## Strengths to preserve
- Dark blue/charcoal night atmosphere with warm amber practical lights.
- Wet-road reflections and localized pools of light.
- Contrasting brick, dark panel/siding, concrete and glazing materials.
- Layered low-rise/high-rise skyline and the existing user-approved 30 camera layout.
- Street lamps, utility infrastructure, vehicles and trees that establish scale.

## Acceptance status

- [x] All 30 source JPEGs opened and visually inspected.
- [x] Combined 5×6 contact sheet reviewed.
- [x] Camera positions/directions accepted unchanged.
- [x] Findings tied to numbered views.
- [ ] Green/diagonal overlay sources identified and removed or confirmed intentional.
- [ ] Building facade and model-quality remediation completed.
- [ ] Road/sidewalk/prop integration remediation completed.
- [ ] Fresh build re-captured from the exact same 30 camera poses and compared.
- [ ] Final visual release acceptance.

**Final verdict:** the 30-view audit is complete; the city visual build is **not yet accepted**. The current evidence is sufficient to define concrete work. This is a scene-content and presentation verdict, not a rejection of the user's camera layout.
