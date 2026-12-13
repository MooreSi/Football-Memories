# 1250: One ball from both Veo views (follow-cam and whole pitch)

**Status:** Built (13 December 2026). Owner's go: "make the ball use the whole pitch view too".
Built app-side from files every whole-pitch run already has; no worker change (see "As built").
**Sensitive:** no. Worker analysis and the Lab's display on runs already imported; no Hudl or Veo
request, no credential, no library file.

## What is wrong or missing today

On a whole-pitch Veo run (the default since D-063) the two views share Veo's geometry, so any
sighting in either maps to pitch metres with nothing fitted (spec 870: same player 0.19 m apart).
People already use both views (spec 880/930/1220). The ball does not:

- **The Lab's ball is the follow-cam alone.** `labBall` / `ballChains.ts` choose the match ball from
  `ball_chains.json` (follow-cam, about 8 searches a second, fractions of the picture). The
  panorama's ball sightings are never consulted.
- **The panorama ball is found and then dropped.** `veo_pitch.whole_pitch` runs the detector on both
  lenses at the follow-cam's sample times, tracks balls on the pitch (`PitchTracker`, 8 m gate) and
  writes them to `pitch_tracks.json` as `kind: "ball"`. Nothing in the app reads them
  (`veoPitch.ts` keeps `kind === "person"` only).
- **The whole-pitch view has no ball** ("no ball halo": the Lab's ball is a follow-cam point and the
  client has no pitch-to-view map), and the live 2D pitch shows no ball on these runs.
- **A fusion already exists, but only as model features.** `match_moments.ball_path` takes follow-cam
  balls (through `veo_geometry.json`) and panorama balls near Veo's aim, masks spares, and finds one
  best path in metres (Viterbi, 28 m/s). Its output feeds the moments model and nothing else, and it
  does not use the spec 940 chain rules or the 1130/1140 gap fill.

What the two views can give each other:
- **Corroboration.** A ball seen in both views at the same spot and time is very unlikely to be a
  head or a cone (each view's false balls are different pixels of different sizes).
- **Spares and cones.** The panorama sees the whole pitch for the whole window, so a ball or cone
  that rests at one spot can be known as a spare even while the follow-cam is looking elsewhere.
- **Off-frame ball.** The follow-cam lags play (long kicks, switches of play). The panorama may see
  the ball where the follow-cam cannot.
- **Gaps.** Panorama sightings inside a follow-cam gap anchor the 1140 bridge instead of physics alone.

What it cannot give: **height.** The follow-cam is a virtual crop of the same rig (spec 870: one
camera pose, lenses yawed +/-45 deg, centimetres apart), so a ball in the air projects to the same
wrong ground point in both views. There is no stereo here; a ball in the air stays "beyond where it
is" (veo_pitch LIMITATIONS).

## What changes

### Step 0: measure before building (worker, offline, scratch only)
On every whole-pitch run on the share that has `ball_chains.json` (Leamington 7be8e377, Wolves
5bd200ff and the other spec 1230 windows), and on whichever held-out labelled frames
(`~/Football-Ball-Model/eval/rcw`) come from a match with a panorama:
1. Map every follow-cam chain sighting to metres through that frame's `veo_geometry.json`
   homography; take the panorama ball sightings from `pitch_tracks.json`.
2. Report: panorama ball recall (share of labelled match-ball frames with a panorama ball within
   1.5 m), panorama false balls per sample on the pitch, the distance between the two views when
   both see the ball (ground and lofted), and how often the panorama sees a ball while the
   follow-cam's path is in a gap.
3. Rerun the panorama ball detector at the chain search times (about 8/s) on one window and report
   the cost (s of detect per s of video) and the recall gain over the 3/s samples.

**Go / no-go:** go only if the panorama finds the match ball in at least 25% of the follow-cam's gap
moments, or the corroboration test below separates the match ball from false balls (precision up
by 0.05 at equal recall on the labelled frames). Otherwise stop and record why in the domain file.

### Step 1: worker `ball_pitch.json` (whole-pitch runs only)
A new artifact written after `ball_chains.json` and before `ball_fill.json`, version 1:
- every follow-cam chain point with `x_m, y_m` added (homography of its own frame), and a
  `seen_in_panorama` flag where a panorama ball lies within 1.5 m (provisional) at the same time;
- panorama ball sightings in metres and whole-view pixels, each with `in_follow_frame` (whether that
  spot falls inside the follow-cam picture at that frame) and `static` (the panorama-wide resting
  map, the `static_mask` rule over the whole window);
- `summary.ball_pitch`: counts, both rates from step 0, detector times used.
If step 0 says the 3/s samples are enough, no extra detection runs. If not, the panorama ball
detector runs at the chain search times (cost in the summary).

### Step 2: the Lab chooses one ball from both
- `ballChains.ts` gains two readings on whole-pitch runs: a chain whose sightings are corroborated
  by the panorama counts as moving play more readily, and a chain resting on a panorama `static`
  spot is a spare. The existing rules (moves, players beside it, on the pitch, not on a body, one ball
  at a time) are unchanged and still apply.
- Where the follow-cam has no ball and the panorama has a non-static ball outside the follow-cam's
  frame, the path takes it as a **whole-pitch sighting** (its own `source` value, never mixed with
  a follow-cam point).
- `ball_fill.json` bridges (spec 1140) take panorama sightings inside a gap as anchors.
- `scripts/lab-ball-path.mjs` prints each chain's new readings, so a change can be looked at.

### Step 3: show it
- Whole-pitch view: the ball halo, drawn from metres through `veo_view` (the pitch-to-view map
  this needs is Veo's calibration, already in `veo_geometry.json`).
- Live 2D pitch: the ball on whole-pitch runs.
- Follow-cam view: a whole-pitch sighting that is outside the picture shows as an edge marker
  pointing towards it, labelled "seen on whole pitch". A guessed point keeps its guessed style.

## As built (13 December 2026)

**Design change: no worker `ball_pitch.json`.** Everything step 1 planned is computed in the app from
`veo_geometry.json` and `pitch_tracks.json`, which every whole-pitch run already has. So it works on
every existing whole-pitch run at once, with no rebuild, no worker deploy and no new artifact
version. Step 0 said the 3/s panorama samples are enough, so no extra detection was needed.
Module: `frontend/src/components/videoLab/ballWhole.ts`.

**Step 0 (24 whole-pitch windows: Cropredy runs + four train-moments runtimes; the Lab's ball as
pseudo-truth; the labelled rcw/stoke/wolves sets have no whole-pitch run, open question 4 stays):**
- Both views see a ball: median 1.33 m apart (p25 0.76, p75 2.54).
- A non-spare panorama ball within 1.5 m of the Lab ball 44.8% of the time (63% within 3 m);
  0.59 false panorama balls a step.
- In follow-cam gaps, a non-spare on-pitch panorama ball 25.3% of the time: **go**.
- Held-out anchors (hide 1-4 s of a seen path, fill from the panorama): 0.915 within 3 m at
  20 m/s reach, against 0.67 for a straight line.
- Chosen chains 59% seen in both views, unchosen 11%. By eye, unchosen chains with both-view
  support and no chosen overlap were about 22/24 the real match ball; chosen chains with none were
  still mostly real (balls in the air), so **absence never rejects**.

**What it does (parameters):**
- `readWhole`: panorama balls by step. A spot holding a ball in over 45% of steps within ±30 s
  (1.5 m cells) is a spare (the worker's `static_mask`). A spot visited 3+ times more than 5 s apart
  within 0.3 m is a **painted mark** (centre spot, penalty spots: Cropredy's centre mark recurred
  10 times), ignored entirely. A ball is `moving` if its track spans 3 m within ±1 s.
- Chain choice (`ballChains.ts`, whole-pitch runs only): a point is "both" when a non-spare panorama
  ball is within 3 m (AGREE_M) at that step. A chain with at least half its checked points "both"
  (`seenBoth`) skips the sideline-only, body and played-elsewhere rules and gains on its both-view
  points. A still chain resting on a spare spot more than on a both-view one is a spare. The lone
  rule (ball lying still with no one near) still applies to both-view chains: a spare seen by both
  views is still a spare.
- Gaps (`wholeSightings`): between two follow-cam sightings more than 1 s apart, at each panorama
  step 0.5 s inside the gap, the moving, non-spare, on-pitch ball reachable at 20 m/s (+3 m) from
  the sighting before (the gap's start or the last one taken) and from the gap's end, nearest the
  straight way. A ball the Lab only carries at a player's feet or holds over (spec 1080) is a guess,
  so its stretch is a gap too, and the sighting beats it.
- **Steady disagreement between Veo's two calibrations:** the follow-cam ground homography and the
  whole-pitch camera model are 0.9-1.0 m apart across the pitch, none along it, on Cropredy
  a7e69fa6 / 42d55088 / 012b0233, best at zero time shift. `viewBias` takes the run's median
  (follow-cam minus whole pitch, from 8+ both-view moments) and removes it both ways: the
  follow-cam ball drawn on the whole view, and whole-pitch sightings drawn on the follow-cam.
- Display: follow-cam view draws a sighting as a dashed ring "Ball seen on the whole pitch", or off
  the picture an edge marker "Ball off the picture: seen on the whole pitch" (beats the guess);
  the whole-pitch view draws the ball (solid where the follow-cam saw it, dashed where only the
  whole pitch did); the 2D pitch merges the sightings in.
- **Open question 3 default kept:** the analytics reader (passes, possession) still reads the
  follow-cam ball only. Sightings are display and gap fills.

**Results (24 windows, `scripts/lab-ball-path.mjs`, before vs after):**
- Seen ball points 48,753 to 49,881 (+2.3%); most windows +0.4% to +5.6%; 196 whole-pitch gap fills.
- c87fee89 -8.4%: chain 201, a ball resting 40 s on a whole-pitch spare spot with players about
  while other balls are played. Its clip is gone, so **unconfirmed**.
- By eye: gained chains about 22/24 the ball (one leaf or grass, one offset); 24 random gap fills on
  the whole-pitch video 23 the ball, one possibly in a player's hands.
- Follow-cam-only output byte-identical before and after (two Cropredy runs with their whole-pitch
  files taken away).
- On the whole view the drawn follow-cam ball is within about 1 m of the panorama's own ball
  (15-40 px when moving fast): the views' spread, not a bias.
- `lab-ball-path.mjs` now mirrors the page on whole-pitch runs (`ballCamera` undefined there); it
  passed the follow-cam camera before, so its older whole-pitch numbers differ slightly from the page.

## What must NOT change

- Follow-cam-only runs and every Hudl run: ball path identical, byte for byte on
  `lab-ball-path.mjs` output for the eval runs.
- `ball_chains.json` and `ball_fill.json` keep their versions and shapes; older whole-pitch runs
  without `ball_pitch.json` read exactly as today.
- `match_moments.ball_path` and the live moments model (v9) are untouched. Any reuse of the fused ball
  as model features is a separate parity round (spec 1200 rules), not this spec.
- `sample.mp4` and `summary.source_sha256` are never rewritten (spec 1230).
- The spec 1080 carry rule (ball stays with its player) still applies on top.
- Existing tests in `test_ball_chains.py`, `test_ball_fill.py`, `test_veo_view.py`, and the app's
  `ballChains` / `decisions` tests pass unmodified.

## Non-goals

- Ball height or 3D: one optical centre, so no triangulation. Not attempted.
- A new ball model or retraining (ball-v2 stays; specs 1000/1080 rules for judging models).
- Asking Veo for anything (its `ball_detections` / `ball_corrections` fields were null on the
  owner's matches in any case).
- Hudl runs: they have no second view.
- Backfilling older runs automatically; a rebuild of a run's ball stage may be offered later.

## Open questions (and the provisional default in use)

1. Agreement distance for "same ball in both views": **1.5 m** until step 0 measures the spread
   (far touchline errors are larger; it may need to grow with distance from the camera).
2. Panorama detection rate: **existing 3/s samples** unless step 0 shows the 8/s run pays for itself.
3. Should a whole-pitch-only sighting feed the analytics reader (passes, possessions), or only the
   display? **Display and gap anchors only** until judged on the labelled frames and the reader's
   tags side by side (spec 960 gotcha: tag agreement can fall when the ball gets more correct).
4. Do the rcw held-out frames have a matching panorama on the share? If not, step 0 needs a small
   new labelled set from a whole-pitch run (owner labelling, spec 970 flow).

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| worker: chain point to metres | a synthetic ball at a known pitch spot, drawn through a known `follow_ground` homography, maps back within 0.05 m | swap two homography rows: fails |
| worker: corroboration | a follow-cam and a panorama ball 1.0 m apart at the same time are flagged; 3.0 m apart or 0.5 s apart are not | set the distance to 0: no flags, test fails |
| worker: in-frame flag | a panorama ball inside / outside the follow-cam frame (from the path row) gets true / false | use the previous frame's path row on a fast pan: flag flips, test fails |
| worker: static map | a ball resting 60 s by a goal is static; a ball resting 8 s for a free kick with players beside it is not | shorten the window to 5 s: free kick ball marked static, fails |
| worker: no panorama | a follow-cam-only run writes no `ball_pitch.json` and its other files are unchanged | |
| app: spare from panorama | a chain resting on a static spot is not chosen when a moving chain exists | ignore `static`: the spare is chosen, fails |
| app: whole-pitch sighting | a gap with a panorama ball outside the frame yields a point with the whole-pitch source; with no `ball_pitch.json` the same gap stays empty | |
| app: unchanged runs | the eval runs without `ball_pitch.json` give byte-identical `lab-ball-path.mjs` output before and after | |
| app: whole view halo | a ball at a known pitch spot draws at the `veo_view` pixel within 2 px | |
| scored on real runs | held-out labelled frames: found / false, against ball-v2 chains alone; reader tag counts beside it | |

Every test is written first and seen red.

## Real-account check

None needed. Everything runs on runs already imported; no Veo or Hudl request.

## Verification (filled in when shipped)
- [x] Unit and page tests first, seen red: `ballWhole.test.ts` (39), `ballChains.test.ts` (whole-pitch
  block), `BallBothViews.test.tsx` (8), `BallBothViewsPage.test.tsx` (1)
- [ ] suite green: <numbers>
- [ ] no credential, cookie or token written to the repo, a log or a fixture
- [ ] nothing on Hudl or Veo modified; no existing library file deleted or overwritten
- [ ] real-account check: not needed
