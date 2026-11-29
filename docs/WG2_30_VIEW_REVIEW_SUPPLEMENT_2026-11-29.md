# WG 2.0 — supplement: correct review of the 30 ground-level views

**Date:** 2026-11-29  
**Source report:** `map-ground-report-mx1ss19q`  
**Source capture commit:** `1f40a1769d4d75cce114b0e86862a96ea7345837`

## Binding clarification

The 30 numbered camera positions and directions are intentionally arranged by the user and are correct. They are fixed inspection references, not defects to repair.

Do not:
- move, rotate, re-space, replace, or automatically validate/reject the 30 camera poses;
- call a camera's position, direction, or intentional coverage pattern a map/layout defect;
- substitute a top-down overview for the 30 ground-level views.

## What the 30 views are for

Inspect the rendered content visible from each user-approved view:

1. **Buildings and 3D models:** silhouette, proportions, geometry, intersections, believable construction, architectural variety and model completeness.
2. **Architecture details:** facades, masonry, trim, windows, glazing, frames, doors, entrances, roofs, balconies, stairs, vents and rooftop equipment.
3. **Materials and rendering:** texture resolution, UV/material consistency, roughness, reflections, wetness, surface detail, lighting, shadows, exposure and color.
4. **Street environment:** road and sidewalk surfaces, curbs, drains, markings, puddles, parked cars, benches, bins, poles, wires, lamps and other props.
5. **Natural environment:** tree structure, foliage variety, ground cover and placement.
6. **District composition:** continuity between blocks, believable surrounding buildings, depth, skyline, transitions, visual density and the overall Detroit neighborhood identity.

## Review method

- Inspect all 30 numbered images individually; do not infer the whole scene from the contact sheet alone.
- Then assess the contact sheet and all views together for district-wide consistency and missing visual coverage.
- For each finding, identify the affected image number and the actual visible object/surface.
- Classify findings as: model/geometry, material/texture, lighting/rendering, object placement within the scene, environment/composition, or capture/technical issue.
- Distinguish a genuine scene problem from an intentional camera pose or framing choice.
- Do not report a camera-position defect unless the user explicitly asks to revise the camera layout.
- Keep visual-quality findings separate from gameplay collision and performance measurements.
- Do not claim a model or visual issue is fixed until a fresh build is captured from the same approved 30 views and the result is compared.

## Capture integrity already recorded

The source JSON reports:
- 30 configured and user-selected camera positions;
- 30 captured and uploaded individual JPEGs;
- 0 skipped positions;
- every pose marked `manual: true` and `manualApproved: true`;
- top-down capture requested, captured and uploaded: false.

This confirms the report's capture completeness and the user's manual camera-layout intent. It does **not** by itself mean the buildings, models, materials or environment have passed visual acceptance.

## Acceptance

The supplement is satisfied when all 30 approved views have been reviewed for scene content, findings are tied to concrete image numbers and objects, and the resulting implementation is re-captured using the unchanged camera layout. The 30 positions remain the user's approved baseline.
