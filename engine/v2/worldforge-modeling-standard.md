# WorldForge Modeling Standard

This is the mandatory modeling playbook for the WorldForge reference modeler and any agent that generates or edits 3D assets. It is an engineering specification, not a claim that the current implementation already supports every method below.

## 1. Choose the reconstruction method honestly

| Available evidence | Required method | What may be claimed |
|---|---|---|
| One photograph | Segmentation + silhouette contour + shallow relief/extrusion; use explicit geometric priors only where justified | Photo-derived 2.5D shell. Hidden surfaces are inferred, not recovered. |
| 3+ overlapping views from different camera positions | Feature matching / Structure-from-Motion, then Multi-View Stereo and surface reconstruction | Multi-view reconstruction, with coverage and confidence limits. |
| Multiple orthographic/reference views with known scale | Cross-view landmark alignment, constrained profile/section reconstruction and symmetry | Constraint-based reconstruction; not photogrammetry unless camera poses and correspondences are solved. |
| Drawn contours / dimensions | Parametric or procedural construction with explicit dimensions | Authored geometry from stated constraints. |

Never fabricate unseen details and label them as photographically recovered. If evidence is insufficient, mark the area as inferred and preserve a confidence/coverage report.

## 2. Image preparation and segmentation

1. Preserve the untouched source image and record URL, author, license, dimensions and content hash.
2. Detect/crop the object and estimate background from border samples; remove only connected background regions.
3. Keep holes and disconnected components. Do not silently fill a real hole or discard small parts.
4. Preserve the original RGB texture. Decontaminate edge pixels to remove background colour fringes; do not replace all part colours with one average material.
5. Keep the original silhouette as the source of truth. Any contour cleanup must be conservative and measurable (area change, bounds change, component count and hole count before/after).
6. Provide manual correction when automatic segmentation confidence is low. A simple colour flood-fill is not semantic segmentation.

## 3. Geometry construction

- Build indexed, shared-vertex geometry. Avoid duplicate coincident vertices and internal voxel walls where they do not represent a real surface.
- Construct front surface, rear surface and side walls as one coherent shell where the source supports a solid object.
- Use mirrored rear UVs only when mirroring is the intended assumption; otherwise keep a separate inferred rear material/geometry.
- Fill the space between sides with real side-wall faces. A second flat sheet is not a volumetric model.
- Preserve apertures, slots, trigger guards, handles and negative spaces as through-holes when visible in the reference.
- Split disconnected local vertex fans where diagonal-only contacts would create non-manifold edges.
- Enforce vertex, cell and triangle budgets before allocating large arrays. Coarsen deterministically and preserve silhouette/holes, or fail with an explicit reason.

## 4. Smoothing, bevels and normals are different operations

1. **Contour smoothing:** removes pixel stair-steps from a segmentation mask. It must not materially shrink the silhouette, erase small features or close holes.
2. **Surface smoothing:** smooths actual vertex positions/relief only on surfaces that should be curved. Use edge-aware or feature-preserving filters; keep boundaries and hard-surface transitions fixed.
3. **Beveling:** adds actual geometry to selected hard edges. Apply only to edges that should be rounded, with a width bounded by local feature thickness and overlap prevention.
4. **Normal smoothing:** changes shading normals, not geometry. Use it only after topology and bevel decisions; keep sharp edges split/marked sharp.
5. **Remeshing:** is a topology-rebuild tool, not a universal polish button. Voxel remesh can remove intersections and create uniform topology but can destroy fine hard-surface features. Quad remesh is a retopology aid, not a guarantee of animation-ready topology.

Do not globally smooth a weapon, mechanical part or architectural edge. Do not claim a mesh is geometrically rounded merely because its shading looks smooth.

## 5. Materials and colour fidelity

- Keep distinct source-image colours and material regions. A unified mesh is acceptable only if UVs/material assignments preserve the original visual regions.
- Keep front/rear/side materials explicit. Sample side colour from the interior cut edge, not from anti-aliased background pixels.
- Validate UV bounds, orientation, texture alpha, material assignment and GLB round-trip.
- Do not simplify a multi-material object into a single flat colour to reduce mesh count.
- Record material/texture count and verify the rendered result under neutral lighting.

## 6. Topology and export gate

Audit the final triangle index buffer, not an intermediate mesh:
- Every undirected edge of a closed shell must have incidence exactly 2.
- Incidence 1 is a boundary edge; incidence greater than 2 is non-manifold.
- Reject degenerate triangles, invalid indices, NaN/Infinity coordinates and zero-area faces.
- Check connected components, intended holes, consistent face orientation and self-intersections where a suitable test exists.
- Verify the exported GLB parses and contains the expected mesh nodes, materials, textures, UVs and transforms.
- A successful export or a watertight shell does not prove visual resemblance.

## 7. Reference comparison and acceptance

For each model, produce:
- source image and attribution;
- front, rear, left, right, top and oblique renders;
- silhouette overlay against the source view;
- component/hole/colour-region counts;
- vertices, triangles, materials, textures and topology audit;
- explicit list of inferred or unobserved surfaces;
- GLB validation result and browser errors.

Compare silhouette, proportions, key landmarks, negative spaces, colour regions and edge character. If the source view is distorted by perspective, do not compare raw pixel widths without camera/scale correction. Visual inspection must use the actual exported asset in the target viewer, not a temporary source canvas.

## 8. Multi-view reconstruction path

When there are enough photographs:
1. Require overlap and different camera positions; target at least three views covering each important surface.
2. Extract and match local features; geometrically verify correspondences.
3. Solve camera intrinsics/extrinsics and sparse structure (SfM).
4. Estimate dense depth/normal maps and fuse them (MVS).
5. Reconstruct a surface (e.g. Poisson or Delaunay), clean it, then retopologize/decimate according to use.
6. Preserve source photos and camera metadata; report weakly observed and occluded regions.

COLMAP is the preferred free/open-source reference implementation for this route. Do not try to run a full dense reconstruction on a low-memory mobile browser; use a desktop/headless worker or treat it as an optional offline job. The current browser-only single-photo path remains useful for low-cost props, but it is not a substitute.

## 9. Performance policy

- Use a deterministic working resolution and a documented triangle budget.
- Keep high-detail source geometry separate from runtime LODs.
- Use instancing for repeated scene assets; do not merge unrelated objects if doing so destroys materials, selection or culling.
- Measure actual frame time on the target device. Polygon count alone is not a performance measurement.
- Never lower quality arbitrarily. Profile first, then choose a controlled LOD/texture strategy.

## 10. Free technical references

- Blender Remeshing / Retopology: https://docs.blender.org/manual/en/4.5/modeling/meshes/retopology.html
- Blender Bevel Modifier: https://docs.blender.org/manual/en/5.4/modeling/modifiers/generate/bevel.html
- Blender Mesh Normals: https://docs.blender.org/manual/ru/latest/modeling/meshes/editing/mesh/normals.html
- COLMAP (SfM + MVS): https://colmap.github.io/
- COLMAP reconstruction tutorial and capture guidance: https://colmap.readthedocs.io/en/latest/tutorial.html

These references explain tool behavior and capture requirements. The modeler must implement and test the relevant operations rather than merely repeat the terminology.
