# 870: Veo panorama and camera path trial (RCW vs Leamington)

**Status:** Building
**Sensitive:** YES: Veo media reads (read-only, owner-approved 2026-11-28: "Write the spec,
implement it and then do a run"). No credential, session or library-file change. `/safe-change`
applies to the Veo client part.

## What is wrong or missing today
Video Lab analyses only Veo's follow-cam and rebuilds where the camera points, frame by frame
(specs 600-860); it is the most fragile stage and still leaves gaps. Each Veo match also offers
(found 2026-11-28, connectors README "Render types"):
- a `panorama` render: both lenses, fixed, 2048x2048 (left lens on top, right below, each the top
  3840x1536 of a lens scaled to 2048x1024), the whole pitch in every frame;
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
   periods; no address anywhere. Operator entry `python -m app.connectors.veo.sources`.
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

## Verification (filled in when shipped)
- [ ] app suite green: <numbers>; worker suite green: <numbers>
- [ ] no credential, cookie, token or signed link written to the repo, a log or a fixture
- [ ] nothing on Veo modified; no library file touched
- [ ] real-account download: done by the assistant on <date>
