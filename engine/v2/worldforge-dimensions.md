# WorldForge Engineering Dimensions and Reference Alignment

This subsystem stores measured and published dimensions separately from generated geometry. All stored physical lengths are canonical millimetres. A record retains exact object variant, evidence class, confidence, publisher, source URL, page and access/publication metadata.

## Evidence policy
- `manufacturer`, `technical-drawing`, `official-manual`, `standard`: documentary evidence. A record is marked verified only when its confidence is at least 0.9 and it has a source URL.
- `measured`: direct physical measurement. Store the instrument/method and date in source notes.
- `secondary-source`: secondary publication; never silently upgrade it to manufacturer-verified.
- `image-estimate`, `inferred`: approximate only. Excluded from normal dimension selection unless explicitly allowed.
- Variant is part of the dimension identity. Conflicting dimensions from different variants are never averaged together.

## Capabilities
- Exact conversions: mm, cm, m, inch, foot.
- Versioned JSON database, validation, import/export, provenance and confidence.
- Conflict report with absolute and relative tolerances.
- Scale calibration from a known physical span and corresponding pixel endpoints; the active front-view calibration can be applied to photo-derived geometry only when the searched object name and exact variant match.
- Browser image overlay: the candidate projection is transformed and composited over the reference at adjustable opacity after landmark alignment.
- 2D similarity alignment (uniform scale, rotation, translation) from paired landmarks.
- Silhouette comparison using IoU, Dice and relative area error.
- Search-query generation for manufacturer data, dimensioned drawings, official manuals and standards.

## Limits and safe use
Search-query generation opens targeted search routes; it does not claim that a result was found or that a drawing is authentic. A source must be reviewed and entered with its exact variant and citation. The current alignment solver is a 2D similarity transform: it does not correct perspective, lens distortion, non-planar views or reflections. Use orthographic/rectified views for metric overlays. Use at least two landmark pairs; more well-distributed points improve the fit. A single known span establishes scale only along the measured projection and does not recover hidden depth.

The reference modeler uses the known-length/pixel-span inputs or a matching saved front-view calibration instead of its default arbitrary scene scale. Other projections do not inherit the front-view calibration.

This module does not fabricate manufacturer dimensions. When no trustworthy source exists, mark the value measured, estimated or inferred and preserve uncertainty. The existing one-photo relief generator remains a 2.5D method; this subsystem does not relabel it as SfM/MVS.
