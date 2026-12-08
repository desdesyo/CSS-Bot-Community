# SoundForge task inbox

One JSON task per file. Filename must be `<task_id>.json`; the embedded `task_id` must match. Follow `../protocol/command.schema.json`.

A push to this directory starts the serialized worker. The worker validates the task against the schema and the approved template catalog. Unsupported or library-dependent templates are rejected with an explicit reason; there is no generic fallback.

Do not upload credentials, private keys, or unrelated personal data here.
