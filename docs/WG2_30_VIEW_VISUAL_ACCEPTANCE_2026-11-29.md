# WG 2.0 — WG2_30_VIEW_VISUAL_ACCEPTANCE 2026-11-29

**Target Review:** Ground-view 30-frame capture bundle (approved poses).  
**Review Type:** Visual scene content; camera layout and 960x540 resolution are not in scope.

This document defines visual gaps from the WG2_*_VIEW_REVIEW_SUPPLEMENT and maps them to concrete remediation candidates. Visual acceptance is **pending** until a fresh 30-frame capture from the unchanged poses is individually reviewed and all gaps closer to acceptable.

## 1. Evidence source and status

| Evidence | Path | Status |
|----------|------|--------|
| WG2 screenshot review (phase 1) | `docs/WG2_SCREENSHOT_REVIEW_2026-11-29.md` | Used to ground scene gaps; not on-device verification |
| WG2 master requirements | `docs/WG2_MASTER_REQUIREMENTS_AND_IMPLEMENTATION_2026-11-29.md` | Consoliated non-negotiable visual targets |
| WG2_30_VIEW_REVIEW_SUPPLEMENT | `docs/WG2_30_VIEW_REVIEW_SUPPLEMENT_2026-11-29.md` | Points of continuity between screenshot and 30-view evidence |
| 30-view capture (logs/30 JSON) | `logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q.json` | Approved camera layout pointer; embargoed for local access |

Note: The WG2_30_VIEW_REVIEW_SUPPLEMENT and WG2_30_VIEW_VISUAL_ACCEPTANCE documents named in the original task refer to this bundle. Logs/30 and the map-ground-report are not hosted on GitHub in the current configuration; local test bundle is the authoritative evidence base.

## 2. Open visual acceptance gaps (from WG2_SCREENSHOT_REVIEW + WG2_MASTER_REQUIREMENTS)

These gaps correspond to the enumerated findings in the 30-view bundle when it is re-uploaded and indexed.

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

Acceptance Subject to: fresh 30-frame capture using unchanged approved camera poses, 960x540 resolution.

## 3. Grounded remediation candidates (derived from WG2_30_VIEW_REVIEW_SUPPLEMENT)

From `WG2_30_VIEW_REVIEW_SUPPLEMENT_2026-11-29.md`, the remaining steps are:

1) Obtain and verify a fresh 30-view capture from approved poses, indexed to the numbered findings list (none present so far).
2) Using the five candidates above, apply the targeted material/aesthetic/script toggles:
   - C1: Light emission bump
   - C2: Fog/transition refinement
   - C3: Road glare attenuation
   - C4: Vegetation density/aesthetic lift
   - C5: Debug-overlay suppression
3) Run any new regression tests (if any) and confirm CI passes.
4) Publish through the existing GitHub Pages pipeline under this exact commit SHA.
5) Verify deployment at the canonical Chat link [SOLO.Chat](https://cssbc-github-chat.descapan.workers.dev/).

## 4. Retainer notes

- Do not call WG2_30_VIEW_VISUAL_ACCEPTANCE complete until the fresh 30-view documentation is attached and inspected.
- Keep this document current with a new “Accepted: YYYY-MM-DD” entry only after each fresh capture is individually reviewed.

Date: 2026-11-30  
Repository: `desdesyo/CSS-Bot-Community` branch: `main`