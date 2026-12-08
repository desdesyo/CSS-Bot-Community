# SoundForge — autonomous sound production environment

Status: foundation / phase 0.1. This is an isolated project directory; it does not modify SOLO:WG or WorldForge runtime code.

## Operating model

The user describes a sound in natural language. The assistant translates it into a registered SoundForge task using only the versioned command schema and approved template catalog. GitHub Actions validates and processes the task, writes generated audio and a machine-readable report, and commits the result. The assistant then inspects the report and audio before accepting or revising it.

The assistant must not improvise DSP settings for a registered operation. Defaults, synthesis recipes, routing, envelope curves, spatial profiles, file formats, and validation rules belong in versioned templates and registries in this directory.

## Repository layout

- `protocol/command.schema.json` — exact task contract.
- `templates/catalog.json` — approved templates and capability states.
- `OPERATOR_POLICY.md` — binding assistant operating rules.
- `inbox/` — user-approved tasks as JSON files.
- `worker/render.py` — deterministic worker and validation.
- `results/` — render reports and task status.
- `library/incoming/` — future user-supplied source libraries.
- `library/approved/` — validated, indexed source assets.
- `library/generated/` — generated WAV files.

## Current capability boundary

The first worker supports a controlled procedural footstep template and grouped running sequences. Other sound families are registered as asset-hybrid or blocked until their required source databases and dedicated synthesis recipes are added and verified. The worker must reject unsupported templates rather than substitute a generic tone/noise sound.

This foundation is not yet a full visual modeler-style interface, nor a claim that arbitrary described sounds are already realistic. The next stages are the audio asset browser, preview/player, richer template families, source-library ingestion, and listening-based acceptance workflow.

## Submit a task

Add a JSON task under `soundforge/inbox/` following `protocol/command.schema.json`. A push to that folder starts the serialized worker. Results are written to `soundforge/results/<task_id>/`; generated WAV files go to `soundforge/library/generated/<task_id>/`.

Never place credentials or private keys in task files.
