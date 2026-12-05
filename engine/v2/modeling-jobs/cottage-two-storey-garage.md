# WorldForge modeling job: two-storey cottage with attached garage

Status: native browser modeler implementation is the source of truth.

## Brief
Create a full-colour, realistic architectural cottage model: two floors, attached single-car garage, detached-house scale. The universal blue WorldForge modeler generates original parametric architectural meshes locally. The six selectable variants are modern, Nordic, Mediterranean, Alpine, contemporary and brick.

## Deliverables and acceptance
- Editable native WorldForge geometry and GLB export from the universal modeler.
- Six selectable, separately authored style variants.
- Actual front/rear/side/oblique inspection in the same blue modeler.
- Closed-shell topology checks, geometry budget checks, material checks and GLB round-trip.
- Human visual review remains separate from technical acceptance.

## Constraints
- Use the in-project WorldForge modeler only. No Blender build pipeline, external generation service or downloaded ready-made 3D models.
- Keep every generated candidate separate from protected accepted references.
- Preserve true openings, negative spaces, material regions and attached architectural details.
- A green automated gate is not artistic acceptance. Inspect the actual exported GLB from multiple views before promotion.
