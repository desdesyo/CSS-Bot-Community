# Game version registry — single source of truth

This file defines which build may be presented as the current playable game.

## Authoritative release rule

A build is **CURRENT / PLAYABLE** only when all conditions are true:

1. Its source is the repository default branch `main`.
2. The `Publish SOLO Engine V2` workflow completed with conclusion `success`.
3. The GitHub Pages deployment job completed successfully for the exact same source commit.
4. The deployed manifest at `/version.json` reports that exact commit SHA and `source_branch: main`.

A successful source test, a pushed commit, an uploaded artifact, or a running deployment is **not** a published game.

## Canonical links

- Game: https://desdesyo.github.io/CSS-Bot-Community/engine/v2/
- Live version manifest: https://desdesyo.github.io/CSS-Bot-Community/version.json
- Publisher workflow: https://github.com/desdesyo/CSS-Bot-Community/actions/workflows/publish-solo-engine-v2.yml
- Default branch: `main`

## Branch policy

- `main` is the only release source.
- `deploy/*`, `working-build/*`, `feature/*`, and experimental branches are development history, not playable release links.
- Never link a branch preview or old commit as the current game.
- Never reuse a previously observed SHA as current without checking the live manifest and latest successful deployment.

## Version manifest

The Pages publisher writes identical machine-readable manifests to:

- `/version.json`
- `/engine/v2/version.json`

Fields include product, engine, channel, source branch, full source commit, workflow, Actions run ID/number, build timestamp, and game path. The manifest is generated from the actual GitHub Actions environment, not manually typed.

## Assistant operating rule

Whenever the user asks for the game, latest version, or whether an update is available:

1. Read the live `/version.json` manifest.
2. Check the matching Actions run and confirm successful deployment of the same SHA.
3. Return only the canonical game URL with a cache-busting query derived from that verified SHA.
4. If verification fails or is pending, say so and do not provide an older build as a substitute.
5. Keep historical SHAs and branch previews out of the primary answer unless the user explicitly asks for history.

## Current verification snapshot

This section is intentionally not a manually maintained version pointer. The live manifest and deployment workflow are authoritative; update status only after checking them.
