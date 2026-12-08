# SoundForge source library

User-supplied databases will be ingested here later.

- `incoming/` — original uploaded archives/files, preserved unchanged.
- `approved/` — decoded, validated, licensed and indexed source assets.
- `generated/` — rendered WAV outputs, grouped by task ID.

Do not treat an unreviewed upload as an approved source. Each approved asset needs a stable ID, format/duration metadata, checksum, provenance/license metadata, and a validated decode result. Large binary databases should be handled as GitHub Actions artifacts or Git LFS if repository policy and quota permit; do not commit huge binary libraries directly.
