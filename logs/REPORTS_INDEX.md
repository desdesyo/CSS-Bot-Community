# SOLO game reports — master index

**Report sink branch:** `feature/solo-engine-v2`  
**Repository:** `desdesyo/CSS-Bot-Community`  
**Timestamp standard:** report `createdAt` in UTC (ISO 8601); filename timestamps are UTC too.

**Full file-by-file catalog:** [REPORTS_CATALOG.json](REPORTS_CATALOG.json) — 231 tracked files with date/category/path and UTC filename timestamps, plus verbatim wording records.

## Canonical storage from the report-system update

New reports use one date-first tree:

`logs/by-date/YYYY-MM-DD/{30,logs,bugs,points,screenshots}/`

- `30/` — 30-camera map/visual audits: JSON manifest, 30 individual zone images, contact sheet and first-person viewmodel image.
- `logs/` — gameplay diagnostic JSON recordings.
- `bugs/` — one JSON report per user-submitted bug, preserving the exact description.
- `points/` — append-only point creation/closure events; active point state remains in `logs/map-problem-points/<map>.json` for compatibility.
- `screenshots/` — user-selected screenshots and bug-report screenshots, with a manifest where applicable.

Legacy files are not moved or deleted. Their original paths remain valid and are catalogued below. The game currently publishes from `main`, while the report uploader writes to `feature/solo-engine-v2`; do not search only the default branch.

## Per-date indexes

- [2026-11-26](by-date/2026-11-26/INDEX.md)
- [2026-11-27](by-date/2026-11-27/INDEX.md)
- [2026-11-28](by-date/2026-11-28/INDEX.md)
- [2026-11-29](by-date/2026-11-29/INDEX.md)
- [2026-11-30](by-date/2026-11-30/INDEX.md)
- [2026-12-01](by-date/2026-12-01/INDEX.md)
- [2026-12-02](by-date/2026-12-02/INDEX.md)

## Inventory by UTC date

| Date | 30-camera audits | Gameplay logs | Bug reports | Map points | User screenshots |
|---|---:|---:|---:|---:|---:|
| 2026-11-26 | — | 10 JSON | — | — | — |
| 2026-11-27 | — | 13 JSON | 28 JSON / 27 images | — | — |
| 2026-11-28 | 4 JSON / 6 images | 3 JSON | 17 JSON / 21 images | — | — |
| 2026-11-29 | 1 JSON / 2 images | — | 2 JSON / 2 images | — | — |
| 2026-11-30 | 1 JSON / 2 images | 1 JSON | 1 JSON / 1 image | — | 1 manifest / 1 image |
| 2026-12-01 | 2 JSON / 64 images | — | 1 JSON / 1 image | — | 1 manifest / 1 image |
| 2026-12-02 | — | — | 8 JSON / 7 images | 1 active point snapshot | — |

Totals in the legacy folders: **8** 30-camera JSON reports, **27** gameplay-log JSON files, **57** bug JSON reports, **2** manual screenshot manifests and **1** active map-point snapshot. The 30-camera image count includes all individual zone images, contact sheets and viewmodel images.

## Verbatim archive completeness

All **57 bug JSON reports** have been read and their exact `description` values, exact `createdAt` UTC times and source paths are preserved in `REPORTS_CATALOG.json` and the matching daily indexes. Four reports contain an empty `description`; those are explicitly marked as empty rather than guessed or rewritten.

Two expected bug PNG files are absent from the report branch:
- 2026-11-27T21:34:46.400Z — «стекло у машины кайф но машина в стене» — JSON exists, PNG missing.
- 2026-12-02T15:43:26.144Z — «В голову боты не получают урон» — JSON exists, PNG missing.

These are recorded as partial historical uploads. The new uploader now commits bug JSON and its screenshot in a single Git commit, so a half-upload cannot be reported as success.

## 2026-12-02 — exact incoming user reports

All timestamps below are the exact `createdAt` values from each JSON file. Descriptions are preserved verbatim.

| UTC timestamp | Exact user wording | JSON report | Screenshot |
|---|---|---|---|
| 15:37:29.340Z | «Здесь должно быть углубление в ландшафте для корректного входа в тоннель» | `logs/bugs/2026-12-02T15-37-29-339Z-issue-mx6ahrln.json` | `logs/bugs/2026-12-02T15-37-29-339Z-issue-mx6ahrln.png` |
| 15:38:14.257Z | «Тоннель заполнен текстурой земли» | `logs/bugs/2026-12-02T15-38-14-257Z-issue-mx6aiq9d.json` | `logs/bugs/2026-12-02T15-38-14-257Z-issue-mx6aiq9d.png` |
| 15:39:35.606Z | «В тоннель так же нельзя зайти потому что его блокирует текстура» | `logs/bugs/2026-12-02T15-39-35-606Z-issue-mx6akh12.json` | `logs/bugs/2026-12-02T15-39-35-606Z-issue-mx6akh12.png` |
| 15:40:26.591Z | «В воде невозможно передвигаться» | `logs/bugs/2026-12-02T15-40-26-591Z-issue-mx6alkdb.json` | `logs/bugs/2026-12-02T15-40-26-591Z-issue-mx6alkdb.png` |
| 15:41:22.823Z | «Очень медленный прижок и очень медленное приземление это не естественно» | `logs/bugs/2026-12-02T15-41-22-823Z-issue-mx6amrrb.json` | `logs/bugs/2026-12-02T15-41-22-823Z-issue-mx6amrrb.png` |
| 15:42:00.486Z | «Вода не наносит урон» | `logs/bugs/2026-12-02T15-42-00-486Z-issue-mx6ankti.json` | `logs/bugs/2026-12-02T15-42-00-486Z-issue-mx6ankti.png` |
| 15:43:14.245Z | «Пропало авто прицеливание» | `logs/bugs/2026-12-02T15-43-14-245Z-issue-mx6ap5qd.json` | `logs/bugs/2026-12-02T15-43-14-245Z-issue-mx6ap5qd.png` |
| 15:43:26.144Z | «В голову боты не получают урон» | `logs/bugs/2026-12-02T15-43-26-144Z-issue-mx6apeww.json` | **PNG отсутствует** — путь в JSON указан, но файла в Git tree нет |

The first six reports include a current-page gameplay recording attachment; the last two explicitly record `no-active-recording-in-current-page`. All eight JSON reports exist. The first seven PNG files exist; the eighth JSON points to a PNG that is missing from the Git tree, so that report was only partially uploaded. The new uploader commits JSON and screenshot together to prevent this split state.

## 2026-12-02 — map problem point

- **Created:** `2026-12-02T15:38:47.782Z`
- **Exact wording:** «Выход из тоннеля блокируется текстурой»
- **Point:** 1, map `poison-river`
- **Position:** X 44.208, Y 1.074, Z -8.364; yaw 3.1906; pitch 0.9865
- **Active-state snapshot:** `logs/map-problem-points/poison-river.json`

## User-selected screenshot notes

- `2026-11-30T13:32:10.433Z` — «Ориентация не исправлена» — `logs/manual-screenshots/2026-11-30T13-32-10-261Z-manual-mx3b4wid/manifest.json`
- `2026-12-01T15:03:50.064Z` — «Не работает счетчик раундов» — `logs/manual-screenshots/2026-12-01T15-03-49-888Z-manual-mx4tumps/manifest.json`

## 30-camera audits

- 2026-11-28: 4 JSON reports — `map-overview-mx01tds8`, `map-overview-mx0595fr`, `map-overview-mx07m3lo`, `map-overview-mx0glkkj`.
- 2026-11-29: 1 JSON report — `map-overview-mx2913jd`.
- 2026-11-30: 1 JSON report — `map-overview-mx2yq8h2`.
- 2026-12-01: 2 JSON reports — `map-ground-report-mx43cb1u` at 02:41:44.946Z and `map-ground-report-mx4udv6t` at 15:18:47.333Z. Each has 30 zone images, a ground-view contact sheet and a first-person viewmodel image.

## Operational rules

1. Never delete or overwrite a user report. Active point state may be updated, but every point creation/closure must also get its own immutable dated event.
2. Use the exact report `createdAt` as the event time; do not substitute commit time or filename time.
3. Preserve every user description byte-for-byte in the JSON and index.
4. Bug JSON and its screenshot must be committed atomically. A failed upload must leave the local report available for retry.
5. Confirm the returned commit SHA and verify all referenced paths exist before reporting success.
6. When reviewing a new upload, inspect the report JSON and every associated image; do not infer collision or movement from a still screenshot alone.
