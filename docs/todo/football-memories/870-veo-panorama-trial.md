# 870: Veo panorama and camera path trial (RCW vs Leamington)

**Status:** Shipped as a trial (app 222b675; worker branch `codex/veo-panorama-trial` 5130371,
not deployed; run 28 November 2026). The Video Lab feature is
[spec 880](880-whole-pitch-veo-runs.md) (draft).
**Sensitive:** YES: Veo media reads (read-only, owner-approved 2026-11-28: "Write the spec,
implement it and then do a run"). No credential, session or library-file change. `/safe-change`
applies to the Veo client part.

## What is wrong or missing today
Video Lab analyses only Veo's follow-cam and rebuilds where the camera points, frame by frame
(specs 600-860); it is the most fragile stage and still leaves gaps. Each Veo match also offers
(found 2026-11-28, connectors README "Render types"):
- a `panorama` render: both lenses, fixed, 2048x2048 (left lens on top, right below, each the top
  3840x1536 of a lens scaled to 2048x1024), the whole pitch in every frame. CORRECTED in spec
  880 (29 Nov 2026): each half holds the whole 3840x2160 lens image, rows below sensor row 912
  squeezed to a third (connectors README); the reading here is right only above that fold;
- `render_settings`: a JSON calibration (per-lens intrinsics, 14-term rational distortion,
  lens-to-camera rotations, camera-to-world pose, camera-to-logic frame, pitch 68 x 46.74 m and
  four chosen corners). It reproduces Veo's own corners to <= 1.5 px in the packed frame;
- `camera_directions` (`detections_constrained.det`): one row per follow-cam frame (108,834 =
  both renders' frame count). Feature-matching two follow-cam frames to the panorama (0.35 px
  median) shows the columns are the virtual camera's yaw, pitch (logic frame, radians, negative =
  down) and vertical field of view, roll 0, within 0.005 rad.

So Veo hands us a calibrated, static whole-pitch view and the exact pose of every follow-cam
frame. Nothing reads them yet, and nobody has measured whether they make better analysis.

## What changes
1. **App, Veo client (read-only):** `veo/_sources.py` saves one match's analysis sources into a
   folder the caller names (the Video Lab runtime, never the library): both MP4 renders
   (`media_download`, `.part`, ffprobe-verified, published without overwriting), the calibration
   and camera path (`_client.media_text`: Veo's CDN only, signed allowed, no redirects, size-capped,
   suffix-locked), and Veo's periods; a `sources.json` manifest with sizes, SHA-256, frame counts,
   periods; no address anywhere. Operator entry `python -m app.connectors.veo._sources`.
2. **Worker, geometry (`veo_camera.py`):** strict calibration and camera-path parsing; packed
   pixel <-> ray <-> pitch metres for both lenses; the follow-cam pose for any frame; pitch
   lines drawn into either view.
3. **Worker, trial (`panorama_trial.py`, `football-video veo-panorama-trial`):** one window of at
   most 10 minutes, both renders decoded frame-locked at 3 fps, the production detector on each
   lens half and on the follow-cam, feet mapped to pitch metres (seam duplicates merged), static
   per-lens tracking plus the existing follow-cam tracker, and a whole-match camera-path check
   (feature matches every 2 minutes). Writes metrics, positions, overlays and a report to a new
   folder under `runtime/panorama-trial-870/`.

## What must NOT change
- Video Lab jobs, the queue, the gateway and the deployed worker: the trial is an operator run
  in a worktree, outside the queue; it waits while a job is queued or running. Nothing deployed.
- Veo: reads only (JSON GETs, CDN GETs); no match page opened, no view recorded, no restore.
- The library, its download index, "already downloaded" and file naming: untouched.
- Video addresses, signed links and tokens: memory only, never in a file, log or message.
- Existing tests unmodified; existing runs and sources never overwritten.

## Non-goals
- No Video Lab UI, gateway import or job type for panoramas (follow-up spec after the numbers).
- No retraining or tiling of detectors; production detector as deployed.
- No claim of accuracy for player identity, teams or events.
- Veo's pitch size is used as given; checking it against the painted lines is part of the report.

## Open questions (provisional default)
- Which 10 minutes: from Veo's first period start + 5 min (default); else 10:00-20:00.
- Ground height of a person: bottom-centre of the box on the pitch plane (y = 0).
- Seam merge distance 1.0 m; on-pitch margin 1.0 m (provisional, reported).

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| calibration parse | synthetic alignment round-trips world -> packed -> world within 1 cm | missing key, wrong matrix size, non-finite value each refused |
| corner reproduction | synthetic camera's corners land on its stated corners | a perturbed rotation misses by > 5 px |
| camera path | 4 numeric columns, rows == frames | wrong column count, NaN, short file refused |
| follow pose | a world point projected with a known yaw/pitch/vfov lands at the expected pixel | sign flip of yaw lands on the other side |
| seam merge | two lens detections 0.4 m apart -> one; 3 m apart -> two | merge distance 0 keeps both |
| trial run (synthetic videos, fake detector) | outputs written, frame-locked, counts per source | frame-count mismatch refused; existing output folder refused |
| sources fetch (fakes) | both MP4s, calibration, path saved; manifest has no address | non-CDN URL, oversize, redirect, probe failure each leave nothing published |

## Real-account check
Owner-approved 2026-11-28: download RCW vs Leamington's two renders (about 5.9 GB), calibration,
camera path and periods into `~/Football Video Analytics/runtime/panorama-trial-870/`. Read-only.

## Result (RCW vs Leamington, 17:31-27:31 of the recording, 1799 samples at 3 fps)
Run folder `~/Football Video Analytics/runtime/panorama-trial-870/run-1/` (not in Git):
`trial.json`, `positions.csv`, `report.md`, images. 21 min on the mini (detection 1161 s).

| | Panorama | Follow-cam |
|---|---|---|
| People on the pitch per sample, p10/median/p90 | 19 / 21 / 23 | 10 / 16 / 20 |
| Pitch in view | 99% | median 46% |
| Moving ball found (share of samples) | 0.27 | 0.26 |
| Person box height px, far / near third (median) | 66 / 134 | 64 / 123 |
| Detections in tracks >= 30 s (left lens / right lens / follow) | 0.70 / 0.80 | 0.44 |

- **Geometry:** Veo's corners reproduce within 1.48 px. Camera path vs pictures (SIFT):
  window median 0.71 px (10 checks), whole match median 0.90 px, all 31 checks under 2.5 px;
  row k within 0.1 px of the best of k-1..k+1 in 26 of 31.
- **Two views agree:** each follow-cam player lies a median 0.19 m from the nearest panorama
  player (p75 0.32 m, 95% within 1 m, 27,881 pairs). When both see a moving ball they put it
  0.09 m apart (median). Both views use Veo's camera pose, so this proves the two mappings
  agree, not that Veo's pitch is exactly the painted one.
- **Pitch fit:** both goals sit mid goal line (left goal frame at x -3.5..-1.8, y 23-28; right
  goal 68.8, 23.3). Veo's outline lies on white paint 26% vs 4% for the same outline moved
  2 m inside. On the left half a painted line runs up to 2.5 m inside Veo's near touchline:
  another marking on the 3G or a small error; not settled. SETTLED in spec 880 (29 Nov 2026):
  it is the near touchline; this trial's panorama layout was wrong below the fold, and with
  the fold Veo's near touchline lies on the paint. Near-field panorama positions in this run
  are off by up to 2.6 m; the far field, corners and camera-path checks stand.
- **Limits:** 21 on the pitch includes people standing within 1 m outside a line (17% of
  rows); the static tracker does not link identities across the lens seam; "moving ball"
  is a heuristic (cones and a ball in the air can fool it); person heights are in packed
  pixels (the panorama stores lenses squeezed 0.53 across, 0.67 down).
- Smoke run (30 s, earlier code) in `smoke-1/` is kept beside it.

## Verification
- [x] app: backend 915 passed (SQLite) and 915 (Postgres), ruff/format/mypy clean, alembic no
  drift; frontend 1267 passed, typecheck and build OK. Worker: 446 passed, ruff, format,
  project checks 0 errors. Tests red first (collection error, then the moving-ball tests);
  two new-test setup bugs fixed before they ever passed (corner labels, a texture SIFT could
  not match), noted here.
- [x] no credential, cookie, token or signed link written to the repo, a log or a fixture
  (download log and every saved file scanned for `veocdn`/`Signature`: none). Earlier the
  same day one signed calibration link was printed to the session transcript only.
- [x] nothing on Veo modified; no library file touched (trial folder only)
- [x] real-account download: done by the assistant on 2026-11-28 (owner-approved)
