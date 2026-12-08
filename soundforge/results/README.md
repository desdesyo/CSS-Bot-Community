# SoundForge results

Each task receives an immutable folder named by task ID containing:
- `report.json` — validation, render status, parameters/template versions, file hashes and technical analysis;
- generated WAV output under `soundforge/library/generated/<task_id>/`.

A task is not perceptually accepted merely because technical checks pass. Listening review status must be recorded separately as `pending_listening`, `accepted`, or `rejected`.
