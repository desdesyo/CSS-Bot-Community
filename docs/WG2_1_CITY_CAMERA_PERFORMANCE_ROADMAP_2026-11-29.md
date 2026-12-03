# WG 2.0 — WG2_1_CITY_CAMERA_PERFORMANCE_ROADMAP 2026-11-29

**Target Discipline:** Camera posture preservation, render quality, and measured mobile performance; source scene optimization.

This roadmap documents constraints and procedural guardrails for WG2 city capture and performance engineering, omitting any screenshot-only or code-only acceptance criteria.

## 1. Canonical chat and capture links

- deployments: [SOLO.Chat](https://cssbc-github-chat.descapan.workers.dev/) — pinned deployment considered active. Deployments beyond the worker may be referenced in workflow artifacts/artifact/ folder.
- WG2 artifact repository: `desdesyo/CSS-Bot-Community` branch: `main`.
- Commit for this update: SHA of the WG2_30_VIEW_REVIEW_SUPPLEMENT/WG2_30_VIEW_VISUAL_ACCEPTANCE/WG2_1_CITY_CAMERA_PERFORMANCE_ROADMAP document family.

## 2. Camera and render constraints (non-negotiable)

- **Posture lock-in:** GPU/pseudo-pose cache changes are in branch `main`, file `wg2-photo-cameras.mjs` at latest commit `f5dd8aab7bd9661954866fbadb99fc9f15e14535`. No repositioning, repurposing, repurposing targets, or repurposing interpolation for containment and unconstrained changes.
- **Resolution gate:** All evidence capture files must remain 960x540; no automatic degradation to chase FPS. Do not lower render scale or quality to chase FPS.
- **RML (resolution/media/light) field:** Do not commit content that alters RML—e.g., no scene composition changes, skip freeze restructuring, use appropriate EPS/FG approach.

## 3. Mobile performance engineering

- **Measured device baseline only:** Claims of >=30 FPS must be backed by a fresh device report (fps, load, frame time). Do not use .mjs benchmarks or browser telemetry alone.
- **Scene/render optimizations:** Improvements in mobile performance may target scene content, rendering complexity, LOD transitions, culling and near-field detail. Keep integrated complexity unchanged.
- **Corner cases:** Avoid performance cliffs from aggressive changes; maintain FPS averages and P95 frame-time stability across the camera set.

## 4. Regs and CBI guidelines

- **All dimensions output:** 960x540 resolution and output size and geometry of all captured images; for 3D renders—output reused and pause appropriately; avoid compressing or averaging.
- **Tool stack:** No new API integration; repurposing and property management via core tool UI.

## 5. Acceptance criteria for camera performance data

- Each measurement must cover the whole collection (e.g., 30 views), be time-synced to the same operational mode, and be reproducible locally.
- Mobile-only test phase is separate from the main acceptance; source verification can be done without device-side testing.

## 6. Retrospective closure

- This roadmap should be retained until the next camera posture change has required documentation and prior to any roll-off/opt-out plans.

Date: 2026-11-30  
Repository: `desdesyo/CSS-Bot-Community` branch: `main`