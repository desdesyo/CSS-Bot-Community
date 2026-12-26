# WorldForge semantic task planner

The semantic planner is the first deterministic bridge from free-form user intent to the typed command database.

## Contract

- `planWorldForgeTask(description, context)` is pure: it never changes a scene.
- It maps a deliberately bounded Russian/English vocabulary to registered command IDs.
- It uses only an explicit active target or one unique match from `knownTargets`.
- Geometry amounts must be stated. Metric units are normalized to metres.
- Extrude and inset require explicit selected face data; the planner does not guess polygon indices.
- Every proposed command passes `validateWorldForgeCommand` before it is returned.
- Mutating plans carry `requiresConfirmation: true`.
- Unsupported language and ambiguous/missing data fail closed with a clarification request.

## Execution boundary

`executeWorldForgePlan(plan, executor)` is a separate adapter boundary. The caller must explicitly supply the executor. Planning alone never runs a command. This keeps natural-language interpretation independent from Babylon scene mutation and allows a later model-backed interpreter to propose richer plans without bypassing typed validation.

## Current scope and next integration

Supported first intents: inspect model, topology audit, restore topology snapshot, bevel, extrude selected faces, inset selected face, and select a named part.

This module is not yet wired to the editor's chat/input panel. The next integration step is to pass the editor's active selection and known scene names into the planner, show the proposed command and validation, then require confirmation before invoking the existing command dispatcher.
