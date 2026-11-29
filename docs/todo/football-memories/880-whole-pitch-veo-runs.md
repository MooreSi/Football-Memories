# 880: Whole-pitch Veo runs in Video Lab (panorama, calibration, camera path)

**Status:** Draft (29 November 2026, owner: "Yes, write the follow-up spec"). Building needs the
owner's go-ahead.
**Sensitive:** YES: Veo media reads (range reads of a second render, two small signed files),
read-only. `/safe-change` governs the helper part. No credential, session or library-file change.
The real-account acceptance needs its own yes from the owner; a yes to this spec is not that.

## What is wrong or missing today
Spec 870 showed that every Veo match carries a fixed whole-pitch panorama, Veo's calibration and
the follow-cam's camera path for every frame, and that with them both views map to pitch metres
with nothing fitted (path ~1 px over a whole match; the two views agree to 0.19 m). Video Lab
still:
- rebuilds the camera from the follow-cam picture (bundle, atlas, outline: specs 600-860). It is
  the most fragile stage: short outlines, a missed far touchline, an approximate far half, and
  exact metres only after pitch marks or confirmed corners;
- sees about 16 people on the pitch per sample, because the follow-cam shows half the pitch, and
  tracks break as players leave the view (44% of detections in tracks of 30 s or more);
- so the live 2D pitch, distance, top speed and heat maps cover only who the camera showed, and
  are approximate unless reviewed.

## What changes
A Veo analysis window can be prepared as a **whole-pitch run**: today's follow-cam window, plus
the same frames of the panorama and Veo's geometry. The follow-cam stays the video you review and
label, so every existing tool keeps working. The panorama adds everyone on the pitch, and Veo's
geometry replaces the camera rebuild.

### 1. App helper: prepare a whole-pitch window (`veo/_analysis.py`)
- `export_sample` takes `panorama: true`. It reads the match's `/videos/` entry (as `_sources.py`
  does), checks the calibration and path (`check_calibration`, `check_camera_path`), reads both
  renders' frame counts from their MP4 index, and requires follow-cam frames = panorama frames =
  path rows before any video is cut.
- It cuts the same frames from both renders: first frame = round(start_s x fps), frame count =
  round(duration_s x fps), a frame-exact trim, H.264 CRF 20 (as today's analysis clip). The
  follow-cam comes from the saved match when there is one (its frame count must match, or the
  preparation stops); the panorama always comes through the private range relay. Neither render
  is downloaded in full.
- It writes `veo_camera.json`: version 1, Veo's calibration as validated, first frame, frame
  count, fps and the path rows for those frames. No address.
- `info.json` gains `veo_calibration` (below). Two routes, `/analysis/{ticket}/panorama` and
  `/analysis/{ticket}/camera`, use today's ticket and symlink checks.
- No panorama on Veo (missing or archived): it stops before reading any video with "This match
  has no whole-pitch video on Veo. Analyse it without Whole pitch." It never asks Veo to restore.
- Progress: each encode reports its measured seconds ("Preparing follow-cam", "Preparing whole
  pitch"), with MB read from Veo counted across both.

### 2. Gateway: import it (`video_analytics_veo.py`, `video_analytics.py`)
- `/veo-jobs` takes the same ticket. When `info.json` declares `veo_calibration`, it also
  streams the panorama (at most 2 GB) and the camera file (at most 8 MB) into the same staging
  folder, each size- and SHA-256-checked like the sample. Any failure keeps the partial as
  `.failed-veo-import-*` and queues nothing.
- Sample files: `samples/<sid>.mp4` (follow-cam), `samples/<sid>.panorama.mp4`,
  `samples/<sid>.veo-camera.json`. The `samples.json` entry and the request record
  `veo_calibration`. Admission, ownership, Veo permission, lab entitlement and CSRF unchanged.
- `ARTIFACTS` gains the five new result files below, still served only when the manifest
  declares them and the job is complete.
- Remote and Split: the node transfer carries the two extra sample files with their hashes
  (`remote_node`, `node_task`).

### 3. Worker: the whole-pitch job (`veo_camera.py`, new `veo_pitch.py`)
For a request with `veo_calibration`:
1. Check both clips' frame counts, the camera file and the request hashes; refuse a mismatch.
2. Follow-cam detection and tracking as today (production detector, 3 fps).
3. **Camera from Veo, not rebuilt:** skip `camera_tracking` (bundle, atlas, outline). Write
   `veo_geometry.json`: pitch size, a ground homography per follow-cam frame (pitch metres to
   frame fraction), and the whole-pitch view's size and pitch lines.
4. **Panorama detection** at the same samples: the production detector on each lens half, and
   torso colour (`colour_lab`) for each person with the follow-cam code.
5. **Pitch tracking:** feet to metres (870 code), seam duplicates merged at 1.0 m, and one tracker
   on the pitch for both lenses, so a player keeps one id across the seam (`pitch_tracks.json`).
6. **Links:** at each sample, follow-cam people are matched one-to-one to pitch tracks within
   1 m; `track_links.json` gives each follow-cam tracklet's pitch tracks with shared samples and
   agreement share.
7. **Camera check:** `calibration_check.json`: corner reproduction and the path against the
   pictures (SIFT, every 60 s of the window), as in 870.
8. **Whole-pitch view:** `panorama_view.mp4`, both lenses unwrapped onto one cylindrical view
   joined at the seam, H.264, at most 4096 x 2160, the same frames as `sample.mp4`.
9. Review preparation (look-alike views) as today, on follow-cam tracklets.

Split: the MacBook detects the panorama's right lens while the mini does the follow-cam and the
left lens. Remote runs the whole job there. `veo_camera.py` and the decode and merge parts of
`panorama_trial.py` come from branch `codex/veo-panorama-trial`; the trial command stays.

### 4. Video Lab: review it (frontend `videoLab/`)
- **Picker:** a "Whole pitch (Veo panorama)" tick for Veo matches, used by both "Analyse selected
  match" and "Pre-analysis", with one line on its cost: about 0.6 GB more read from Veo and about
  three times the detection per window. Unticked by default (owner decision 020). Not shown for
  Hudl.
- **Pitch from Veo:** `pitchSource` (`livePitch.ts`) gains a Veo source: exact, the frame's
  homography from `veo_geometry.json`, ahead of the rebuilt camera. Your pitch marks still
  override it. On these runs "on the pitch", metres, distance and top speed are exact with no
  marking.
- **Live 2D pitch:** draws every pitch track, not only who the follow-cam shows. Team, role and
  shirt number come from the linked follow-cam person's decision at that moment. Off the
  follow-cam they come from the panorama kit colour against the kits you taught, otherwise from
  the track's last linked decision, drawn fainter. The sideline filter applies as today.
- **Video:** a "Follow-cam | Whole pitch" switch on the video; switching keeps the moment. Whole
  pitch plays `panorama_view.mp4` with Veo's pitch lines and a marker per pitch track (the pitch
  map's shapes). Clicking a marker selects that person and their linked follow-cam tracklet.
- **Labels:** made on the follow-cam as today; the review format does not change. A label reaches
  the whole-pitch track through `track_links.json` in the page.
- **Pre-analysis check:** on these runs, registration and outline become "Pitch: Veo calibration"
  with the camera check (median px), and people on the pitch counts the whole pitch.
- The panorama, outline, bird's-eye and calibration editors are hidden on these runs, with one
  line: "This run uses Veo's own pitch calibration." The video area follows reference 02 (big
  video) in docs/design/DESIGN.md, checked side by side at desktop and 375 px.

### 5. Deploy
Worker to both Macs by the worker deploy route (mini coordinator worktree, MacBook source copy,
code digests and heartbeat). Gateway by its live compose files. App helper and Video Lab by the
admin preview route (commit-tagged build, `_move` admin only). Video Lab stays admin and
lab-entitled only.

**Build order:** worker, gateway, helper, lab, then deploy and acceptance. Each part can be its
own session against the contract below, and each ships without disturbing today's flow: a
request without `veo_calibration` takes exactly today's path.

## Contract

| File or field | Made by | Holds |
|---|---|---|
| helper `info.json` `veo_calibration` | helper | `first_frame`, `frames`, `fps`, `panorama {sha256, size_bytes}`, `camera {sha256, size_bytes}` |
| `samples/<sid>.panorama.mp4` | helper, via gateway | panorama frames `first_frame` .. +`frames`, H.264 2048 x 2048 |
| `samples/<sid>.veo-camera.json` | helper, via gateway | `version`, `calibration` (Veo's, validated), `first_frame`, `frames`, `fps`, `path` [[yaw, pitch, vfov] per frame] |
| request and sample `veo_calibration` | gateway | `first_frame`, `frames`, `fps`, `panorama_sha256`, `camera_sha256` |
| `veo_geometry.json` | worker | `pitch {length_m, width_m}`, `fps`, `frames`, `follow_ground` [9 numbers per frame], `view {width, height, pitch_lines}` |
| `pitch_tracks.json` | worker | `version`, `sample_fps`, `tracks` [{`id`, `kind` person or ball, `samples` [[t, x_m, y_m, view_x, view_y, confidence, lens, L, a, b]]}] |
| `track_links.json` | worker | `links` [{`track_id`, `pitch_track`, `shared`, `agree`}] |
| `calibration_check.json` | worker | `corners_px`, `path_checks` [{`t`, `median_px`, `matches`}] |
| `panorama_view.mp4` | worker | whole-pitch view, same frames as `sample.mp4` |

## What must NOT change
- Unticked runs (Veo and Hudl) take exactly today's path in the helper, gateway, worker and lab.
  Existing tests pass unmodified.
- Existing samples, runs, results, reviews and kept labels are never rewritten. A whole-pitch run
  is a new run; old Veo runs are not upgraded.
- The 600.1 s window cap, one job or import at a time, ticket-only import (no URL, host path or
  owner), full admin, lab entitlement, CSRF and Veo permission.
- Veo: reads only (JSON GETs, range reads of the two renders, two small signed files). No restore
  of an archived panorama, no match page opened, no view recorded. Signed links stay in memory,
  never in a file, log, status line or message.
- Library: nothing is saved there. A saved follow-cam match is read only; the download index and
  "already downloaded" are untouched.
- Worker: production detector and ball model as deployed, no new model or download, one queue
  consumer, hash checks before publishing, no silent fallback (a Split or Remote failure fails the
  job).
- Review format (labels, kits, shirt numbers, marks) unchanged. Runs without Veo geometry keep the
  atlas, outline, bird's-eye and marks tools exactly as they are.

## Non-goals
- No match events or new stats (passes, possession, shape). This builds the positions they need.
- No new ball logic: the pitch map's ball stays today's follow-cam ball path, placed with Veo's
  geometry. Panorama ball detections are kept in `pitch_tracks.json` for later work. No detector
  or ball-model training, tiling or zoom.
- No editing of Veo's pitch. The left-half near-touchline question from 870 is shown on the
  whole-pitch view for the owner to judge, not fixed.
- No identity across windows or matches; no faces; shirt numbers only as read or labelled.
- No full-match runs (windows stay at most 10 min), and no Hudl or non-Veo panorama.

## Open questions (provisional default in use)
1. Tick default: unticked (owner decision 020).
2. Pitch tracker: constant velocity on the pitch, a detection joins a track within 2 m of its
   predicted spot one sample (1/3 s) on, and a track ends after 2 s unseen. Provisional, reported
   with a seam audit.
3. Seam merge 1.0 m and on-pitch margin 1.0 m (870 values).
4. Whole-pitch view at full frame rate; if rendering takes over 3 min per window on the mini,
   15 fps instead, and the report says so.
5. Split: the MacBook takes the right lens. Measured and reported; no speed promise.
6. A saved follow-cam whose frame count differs from Veo's path: stop with a message, never
   switch to Veo reads instead.
7. Teams off the follow-cam: panorama kit colour with the follow-cam thresholds. Precision and
   coverage of panorama-only decisions are reported separately.

## Test plan

| Part | Test | Asserts | Negative control |
|---|---|---|---|
| Helper | whole-pitch prepare (fake Veo, frame-numbered ffmpeg clips) | both clips start at the same frame with the same count; path rows sliced to match; `info.json` hashes match the files; no address in any file | frame-count mismatch, no panorama, bad calibration each stop before any cut; a saved match with another count stops; a planted signed link never reaches a file, status or error |
| Helper | ticket routes | panorama and camera served for a valid ticket | bad ticket or symlink is 404 |
| Gateway | import with extra files | three files stored, hashes recorded, request carries `veo_calibration` | wrong hash, oversize, missing route each queue nothing and keep the failed partial; `info.json` without `veo_calibration` imports exactly as today |
| Gateway | artifacts | new names served when declared and complete | undeclared name 404 |
| Worker | geometry | `follow_ground` maps a synthetic world point to the follow-view pixel within 0.5 px | a one-frame offset on a moving path misses by more than the tolerance |
| Worker | pitch tracker | a synthetic player crossing the seam keeps one id; two crossing players keep theirs | with seam merge off, the seam crosser splits in two |
| Worker | links | synthetic follow-cam and pitch tracks link one-to-one within 1 m | a follow-cam person 3 m from every track links to none |
| Worker | job (synthetic videos, fake detector) | all files written, frame-locked, declared in the manifest | hash or frame mismatch and an existing result each refused; a request without `veo_calibration` runs today's path |
| Worker | Remote and Split | extra sample files transferred and checked | a tampered panorama on the node fails the job; nothing published |
| Lab | pitch source | Veo source projects with that frame's homography; marks override it | a run without `veo_geometry.json` uses today's sources unchanged |
| Lab | pitch map and links | a follow-cam label colours its pitch track; an off-camera track shows the panorama team, fainter | an unlinked track never takes a label |
| Lab | view switch | switching keeps the moment; markers at view pixels | no switch on runs without `panorama_view.mp4` |
| Lab | picker | the tick sends `panorama: true` | unticked request identical to today; no tick for Hudl |

## How we know it worked (real footage, after deploy)
Two windows: RCW vs Leamington 17:31-27:31 (against 870 run-1) and one window of a second Veo
match on another pitch.
- Camera check median at most 1 px, every check at most 2.5 px; corners at most 1.5 px.
- People on the pitch per sample within 1 of 870's median (21); the two views agree to a median
  of at most 0.25 m.
- At least 75% of person detections in pitch tracks of 30 s or more across both lenses; 20 seam
  crossings audited, identity kept reported as a count.
- At least 90% of on-pitch follow-cam detections linked to a pitch track.
- Teams on whole-pitch frames: precision and coverage, panorama-only decisions separate, labelled
  as an assistant audit, not owner ground truth.
- Wall time per window for Local and Split, reported.
- Browser at desktop and 375 px against reference 02; the whole-pitch view shows the same frame as
  the follow-cam at a switch.
- The owner looks at Veo's outline on the whole-pitch view for the left-half near touchline.

## Real-account check
Owner-approved at build time, read-only: prepare the two windows above through Video Lab's Veo
picker with Whole pitch ticked. Reads: the match's `/videos/` JSON, the calibration and camera
path files, and range reads of both renders (about 1 GB per window). Nothing on Veo changes.

## Verification (filled in when shipped)
- [ ] suites green: app backend (SQLite and Postgres), frontend, gateway, worker: numbers
- [ ] no credential, cookie, token or signed link written to the repo, a log or a fixture
- [ ] nothing on Veo modified; no existing library file deleted or overwritten
- [ ] real-account check: done by <who> on <date> | not done
