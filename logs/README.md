# SOLO: Wet Ground — test uploads

Upload gameplay screenshots and diagnostic captures to this folder. Include a short note with the device, browser, and action shown.


## Review process

1. Group new screenshots by the upload commit and read the full commit description before judging the images.
2. Run the `Decode GitHub JPG report images` workflow; inspect every decoded JPG, not just the contact sheet or file metadata.
3. Record each screenshot by filename, visible evidence and any HUD metrics. Distinguish a visual finding from a behavior that a still image cannot prove (collision, bot AI shutdown, navigation or control input).
4. Compare new batches against the previous report and the preserved working build. Do not assume the upload commit is the game/source build SHA; identify the deployed commit separately.
5. Keep the review in `docs/` and update the baseline playbook link. Never mark a requirement complete solely because code contains a related object or the build deployed.
