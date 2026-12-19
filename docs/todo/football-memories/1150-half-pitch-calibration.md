# 1150: Hudl pitch right first time: youth games across half a full pitch

**Status:** Stage 0 shipped 8 December 2026 (atlas no longer refused over a few broken poses; the
Lab says when a run has no atlas). Stages 1 to 3 built 8 December 2026 as "the pitch from the
painted lines" (owner chose "try both" routes; our own fit won, see "Both routes tried").
**Sensitive:** no. Worker analysis and the Lab's display; no Hudl request, no library file, no
download (PnLCalib was already on the mini, benchmark only per D-700).

## What is wrong

Owner, 8 December 2026, after analysing 261206 U11 v Manchester City (Hudl, run 94865476):

- No pitch line editor, no bird's-eye, no 2D pitch, no app analytics, where a Veo run has them all.
- "Completely messed up the homography, which it usually gets right. Even when the camera is hardly
  moving the pitch boundary moves on screen."
- "The U11 mostly play 9v9, sometimes 7v7 ... they are using half of the 11v11 pitch and playing
  sideways, so build this into your logic and map out the homography correctly. Think of the best way
  to build this video intelligence into the analysis to get the homography correct first time or
  nearly correct."

## What was found (8 December 2026)

1. **Why every pitch tool vanished.** The worker built the stitched panorama but refused the pitch
   atlas: "Camera orientation is ambiguous". 11 of 789 refined views (237.8 to 238.2 s and 247.0 to
   248.4 s) came out turned on their side, each picture wrapping about 350 degrees round the
   cylinder. The atlas test (span over 1.95 pi) then read the whole clip as a full spin. Without the
   atlas the Lab has no level ground, so `lineGround` is null (no editor), there is no proposal (no 2D
   pitch, no bird's-eye) and `labAnalytics` has no pitch source (0 tags).
2. **Why the line moved on screen.** With no pitch model the only line drawn is the per-second
   turf-colour proposal from `camera_motion.json` (spec 650). Each second replaces the last, so it
   jumps even when the camera is still. It is not a pitch and was never meant to be the homography.
3. **Where the game is.** The camera stands high near one 11v11 goal line, looking up the pitch at
   about 45 degrees: the 11v11 goal area and penalty box with its arc are in the near field, the
   centre circle in the distance. The 9v9 runs across the half between that goal line and the
   halfway line, its goals on the 11v11 touchlines. So **all four 9v9 sides lie on painted 11v11
   lines**: its touchlines are the 11v11 goal line and halfway line, its goal lines the 11v11
   touchlines.
4. **Why the automatic outline is wrong even with the atlas back.** The worker's painted-line fit
   (`pitch_outline.fit_pitch`) prefers a pitch whose halfway line the camera faces (a Veo camera
   stands by the halfway line). From this camera the plan-view line segments are a tangle of radial
   streaks and mis-stitched copies, and the fit chose a thin strip along the far fence.
5. **The camera's level ground is too distorted on Hudl to fit anything in plan view.** Player feet
   over the clip, placed on `levelGround`, stretch the far field many times over (the far touchline
   crowd becomes a streak longer than the pitch). A rectangle fitted to where players play, or any
   pitch built through `levelGround`, comes out skewed. Spec 950 already found painted lines that are
   square on the grass are not square on it.

What does work on Hudl: a map from the **picture** to the pitch through painted lines (the line
editor's `planMap`, perspective through four lines), carried between moments by the measured camera
motion (`motionPoses`, `locked_steps`). That is the route to make automatic.

## Stage 0 (shipped 8 December 2026)

- Worker 17ce65f (both Macs): views whose picture covers more than a half turn are dropped (no pose,
  paint nothing; the app bridges them) and counted in `registration.dropped_views`. On the Man City
  window the atlas builds again: 778 views posed, 11 dropped, both goal candidates kept.
- The Man City window rebuilt as run d312f4d0 (a "Rebuild stitched pitch" child, same as the
  button). The Lab's own code over its files: atlas yes, line editor yes (`lineGround`), proposal
  yes, registration unsteady (so the pitch is carried by the measured motion, the steady route), 16
  pitch analytics tags (0 before). The automatic outline is still the wrong strip (finding 4); the
  page's unsteady note sends the owner to "Edit pitch on video".
- App: a run with a panorama but no atlas says so, names the tools that are off and offers the
  rebuild (`PanoramaPanel` `atlasUnavailable`). Rule `docs/system/rules/80-veo-hudl-parity.md`.

## Stage 1: the format decides which pitch to look for

- The match title's age group gives the format (`formatFromTitle`: U11 is 9v9). For 5v5, 7v7 and
  9v9 the lab expects a pitch **inside** a bigger painted pitch: across half a full pitch (9v9, owner),
  across a third or between the penalty boxes (7v7, Stoke-style), or a marked small pitch.
- For "across half": the game pitch is the rectangle between the full pitch's goal line and halfway
  line, its length the full pitch's width. Its size follows the full pitch (about 64 to 68 m by 50
  to 52 m on a 100 to 105 m by 64 to 68 m pitch), not the FA 9v9 size (73 x 46). Ask the owner
  whether to keep a fixed size or measure it (open question 1).
- Which half: the half with the play (feet inside the picture-space rectangle), judged per shot in
  the picture, never on the level ground.

## Stage 2: find the painted 11v11 lines in the picture (proposed, needs the owner for a model)

The near field of almost every Hudl frame shows a goal area, a penalty box and its arc in full
detail: a calibration target of known size (5.5 x 18.32 m, 16.5 x 40.32 m, arc radius 9.15 m centred
11 m out). Two ways to find it, best first:

1. **A pitch keypoint model** (for example the SoccerNet camera calibration line and keypoint
   models such as PnLCalib or the "No Bells, Just Whistles" HRNet keypoints). Trained on 11v11
   markings, which is exactly what is painted here. Gives the homography of a frame directly. Needs
   a download and a licence check: owner decision.
2. **Our own model fit** without a new model: the worker's `line_mask`, line segments in the picture
   (not plan view), matched to the penalty-area template by RANSAC over its corners and the arc.
   Slower to make robust; no download.

Either way one good homography per shot, carried by `locked_steps`, places the whole shot. A frame
far from any painted box (camera panned to the far touchline) takes the shot's carried pose.

## Stage 3: one pitch per clip, checked against the picture

- The 9v9 rectangle from stage 1 in 11v11 metres, mapped into every frame through stage 2's
  homography and the carried motion; saved as an ordinary line mark (spec 1020 shape) so the line
  editor reopens it and the owner can correct it, and `labCamera` uses it unchanged.
- Score before showing: each drawn side must sit on painted paint in the frames where it is in view
  (judged by eye on full frames, as specs 990 and 1010 say; distance to the nearest paint misjudges
  single lines).
- Judge on every U11 Hudl run with a hand-placed pitch (Stoke 5097091d, Sheffield Wednesday
  5e5ebc6e, Man City d312f4d0 once marked) and on Veo runs (must not change them).

## Both routes tried (8 December 2026)

Owner, answering decision 031: "try both". Judged by eye on sheets of full frames with the fitted
11v11 drawn over them, on three U11 Hudl clips.

| Clip | PnLCalib (keypoint and line model) alone | Our own fit (clip camera + per-frame polish) |
|---|---|---|
| Man City d312f4d0 (camera near a goal line) | fails: 2 to 4 keypoints a frame | about 25 of 30 right; camera within 1 m of a hand estimate |
| Stoke (camera at the halfway line) | about 7 of 12 | about 11 of 12 |
| Sheffield Wednesday | about 5 of 12 | about half |

- **PnLCalib** (already on the mini, `models/PnLCalib`; code GPL-2.0-or-later, weights CC BY 4.0;
  D-700 keeps it benchmark only) is trained on broadcast footage. From a high mast near the goal
  line it finds too few keypoints. It also crashes on some frames (a NaN reaches
  `json.dump(allow_nan=False)` in `pnl_inference`; patched only in a scratch copy). Its fits did help
  seed the Sheffield Wednesday camera position, but are not wired in.
- **Our own fit** (`line_calibration.py`, worker): a camera model (focal length, pan, tilt, roll,
  position) scored against the 105 x 68 template over the worker's paint mask kept to the grass
  (soft precision and recall over a distance transform, times the share of grass the pitch covers).
  One camera position per clip (Hudl's camera does not move, only turns), found from free fits on
  sample frames, then every frame refits with the position fixed and a free 8-parameter polish
  (Hudl pictures are crops, so the centre is off). A frame is trusted at precision 0.45 and score
  0.35. Ruled out: lens distortion (best k1 was 0) and pitch size (scores flat across sizes).
- Worker module on the real clips (no PnLCalib): Man City 60 of 60 frames trusted, Stoke 44 of 48,
  Sheffield Wednesday 19 of 48. About 15 minutes a clip with three at once on the mini.

## What was built (stages 1 to 3)

- **Worker** (`line_calibration.calibrate`, run by `track_camera(pitch_lines=True)`, asked for on
  every `hudl-` run): fits a frame every 5 s, picks the game area as the smallest of near half, far
  half, between the boxes or the full pitch holding 80% of the on-pitch feet (people off the lines
  do not count), and writes `pitch_calibration` into `camera_motion.json` (a new file would need the
  gateway's file allowlist). Each trusted frame becomes a pitch keyframe in the line mark shape:
  the game's corners in unit game coordinates and a 3 x 3 grid of picture landmarks, so a frame
  turned away from the game still places it. A failed fit records `{"error": ...}` and keeps the
  camera tracking. Veo runs do not run it (they have their own calibration).
- **App**: when a run has no owner pitch mark and no accepted panorama pitch, the Lab uses those
  keyframes as its marks (source sha must match), carried between them by the camera motion; the
  pitch size comes from the game area. The page says the pitch was placed automatically from the
  painted lines, how many moments fitted, and offers "Edit pitch on video" (or "Mark pitch here");
  an owner mark replaces all the automatic ones.

## Follow-ups

- **Indoor venues are fitted wrongly and still trusted.** Sheffield Wednesday's 261129 run
  (8f522924, indoor dome, small pitch with its own yellow and white lines) rebuilt as 99c33044: 89 of
  120 moments passed the trust gate, but the camera stayed on a search start (-3.9, 0, 5) and the
  outline climbs the back wall in most frames. The owner's marks win there, so nothing wrong is
  shown; a run with no marks would show it. Needs a gate (camera position that never left a grid
  start, lines off the grass) before the Lab uses the keyframes.
- Sheffield Wednesday trusts only 19 of 48 frames: its paint is faint at the far side.
- PnLCalib seeds as an extra start for the camera position search (needs D-700 revisited).
- An owner mark replaces every automatic keyframe; merging them (keep the automatic ones elsewhere)
  is possible later.
- Runtime: 5 to 15 minutes a clip on top of camera tracking (175 s on d312f4d0).
- **Offline re-fit (spec 1380, 19 December 2026):** worker `line_calibration_refit` and
  `football-video refit-pitch <result> [--apply]` fix 261115 Cardiff (trusted close-ups of the
  near touchline; now 67 frames on the paint) and keep 261108 Stoke right (105 x 68, mast found
  by a coarse search). Live analysis keeps the old fit. Details: video-analytics domain README.
- **Make the re-fit fast enough for the live path.** It takes 4 to 5 hours a 10-minute window
  on the busy mini (two masts, each fitted at two sizes over 120 frames, plus a second pass).
  Ideas: fit every other frame for the route choice, drop the losing route early, cache the
  distance transforms per frame.
- The re-fit has not been tried on Sheffield Wednesday's dome; the indoor gate above is still not
  built.

## Open questions (owner)

1. Half-pitch size: fixed (68 x 52 m) or measured from the painted lines? Provisional: the game
   area of the 105 x 68 template (near half: 68 x 52.5 m); the 2D pitch size you pick overrides it.
2. Stage 2 route: answered "try both" (8 December 2026); our own fit is built in, PnLCalib stays a
   benchmark.
