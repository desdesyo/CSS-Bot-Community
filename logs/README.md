# SOLO: Wet Ground — report storage pointer

**Do not search only `main` for game uploads.** The game is published from `main`, but its in-game uploader writes report data to branch `feature/solo-engine-v2`.

- **Master report index:** [logs/REPORTS_INDEX.md on the report branch](https://github.com/desdesyo/CSS-Bot-Community/blob/feature/solo-engine-v2/logs/REPORTS_INDEX.md)
- **Complete file-by-file catalog:** [logs/REPORTS_CATALOG.json on the report branch](https://github.com/desdesyo/CSS-Bot-Community/blob/feature/solo-engine-v2/logs/REPORTS_CATALOG.json)

New reports use `logs/by-date/YYYY-MM-DD/{30,logs,bugs,points,screenshots}/` on the report branch. The categories are separate: 30-camera audits, gameplay logs, exact bug reports, immutable point events and screenshots. Historical records remain in their legacy folders on that same report branch; do not move or overwrite them.

# SOLO: Wet Ground — test uploads

Upload gameplay screenshots and diagnostic captures to this folder. Include a short note with the device, browser, and action shown. The user uploads files directly to GitHub; reviewers must retrieve them from this repository and must not request duplicate chat attachments.

## Binary image recovery

Large JPEG files may be listed by GitHub while their content is unavailable through the ordinary Contents API or UTF-8 fetch tools. This is a transport limitation, not a missing or corrupt image.

Use the existing **Decode GitHub JPG report images** workflow:
- Workflow: `.github/workflows/decode-github-jpg.yml`
- Decoder: `tools/github-image-decoder.mjs`
- Input: every `.jpg` / `.jpeg` blob under `logs/` at the selected ref.
- Method: Git Trees API → Git Blobs JSON with Base64 → whitespace removal → binary decode (no UTF-8 conversion) → JPEG marker validation → SHA-256 manifest.
- Output: `cssbc-decoded-jpg-<run_number>` workflow artifact ZIP, containing decoded images and `manifest.json`.

After each upload:
1. Identify the upload commit and its exact head SHA.
2. Find the decoder workflow run for that SHA and verify that the decoder, tests, and recovered-file/manifest validation all succeeded.
3. Download the workflow artifact ZIP and extract it in the analysis runtime. Do not use an ordinary GitHub text fetch as a substitute for the binary artifact.
4. Match decoded files to repository paths and hashes using `manifest.json`; inspect the original decoded image(s), not only metadata or a contact sheet.
5. Keep the artifact's 30-day retention in mind and download it promptly. If no successful run exists, inspect the job logs and rerun/fix the workflow; never ask the user to upload the same image to chat.

## Review process

1. Group new screenshots by the upload commit and read the full commit description before judging the images.
2. Inspect every relevant decoded JPG, not just the contact sheet or file metadata. Rotate a copy for viewing if necessary; keep the original unchanged.
3. Record each screenshot by filename, visible evidence and any HUD metrics. Distinguish a visual finding from a behavior that a still image cannot prove (collision, bot AI shutdown, navigation or control input).
4. Compare new batches against the previous report and the preserved working build. Do not assume the upload commit is the game/source build SHA; identify the deployed commit separately.
5. Keep the review in `docs/` and update the baseline playbook link. Never mark a requirement complete solely because code contains a related object or the build deployed.
