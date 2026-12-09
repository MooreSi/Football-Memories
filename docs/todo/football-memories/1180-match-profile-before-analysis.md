# 1180: a match profile measured before analysis, and the settings it picks

**Status:** Shipped 9 December 2026 (worker e7ffe21, live on both Macs)
**Sensitive:** no. Worker analysis settings and one Video Lab panel only; nothing touches Hudl, the
session or library files.

Owner, 9 December 2026: when an analysis starts, the app should measure the match (resolution,
camera distance and other factors) and tune itself to it before the full analysis, automatically.
Then, on the advice given (spec 1140 "Why Stoke"): "deploy the recommendations including the auto
tuning".

## What is wrong or missing today

- The worker adapts a few things already: frame steps from the frame rate, some pixel gates from
  the picture width, pixels per metre per shot from player boxes. Nothing looks at a match before
  the run, nothing is recorded about what kind of footage it is, and nothing is chosen from it.
- Fixed values that depend on the match: every person is taken as 1.5 m tall (youth matches
  included); the stage 5 correction (spec 1140) is all on or all off, though it clearly helps
  moving-camera matches (RCW, Wolves) and the one fixed-camera held-out match (Stoke) is unclear.

## What changes

1. **Probe (worker `match_profile.py`), before stage A.** Reads the clip itself, no detector:
   resolution, frame rate, frame count, and the camera's movement between frames at the ball
   search's step, measured with the worker's own `ball_chains.camera_step` at 40 evenly spaced
   points. A step under 0.5 px (in 1920-wide pixels) is still; with still steps at 60% or more
   the camera style is `fixed`, otherwise `moving` (follows play). A probe that cannot read the
   clip records `unknown` and never stops the analysis. A whole-pitch Veo
   run is `veo_panorama` from its request. With the sample's age group this is the profile.
2. **Settings chosen from the profile**, each only where a judge supports it (see the judge
   section):
   - the stage 5 correction (`correct-1150h.npz`) on for `moving` cameras, off for `fixed`;
   - person height: 1.5 m for every age group (the judge below did not support heights by age).
   Every choice is written with its reason.
3. **Recorded:** `match_profile.json` in the result and `summary.match_profile` (measures, style,
   choices, reasons). Deterministic: no timings in the file.
4. **Video Lab:** "What these results mean" shows the profile: picture, frame rate, camera style,
   age group, and which settings it chose and why.

## What must NOT change

- Runs without a correction model in the detector config behave exactly as before; the probe
  then only records.
- `camera_motion.json` stays byte-identical between runs (test_parallel_stages).
- Ball chains, people, camera tracking and pitch fitting: unchanged.
- No new dependency (OpenCV and numpy are already in the worker).

## Non-goals

- Tuning detector thresholds, ball zoom or overlay masks: measured facts can be added to the
  profile later, but no setting changes without a judge for it.
- Tuning against the match's own results (there are no labels at analysis time).
- Re-running old analyses.

## Open questions (and the provisional default in use)

1. The camera-style gate rests on judge numbers chosen after seeing the held-out matches
   (RCW and Wolves move, Stoke is fixed), and Hudl Man City, also near fixed, gained from the
   correction in validation (within 3 m 0.295 -> 0.321). Default: correction on for moving
   cameras only, the side the evidence clearly supports; fixed cameras stay as live until more
   fixed-camera frames are labelled (at least 100 a span).
2. Person heights by age group: judged and rejected (below). 1.5 m for all.

## Judge

Spec 1140 judge (`t1140_judge.py`, seeds 0, 1, 2; 699 cases), 9 December 2026.

**Camera style probe on real clips** (share of still steps): Stoke 0.70, Hudl Man City 0.65,
m-derby-p2 0.97, m-liverpool-9v9 1.0, m-peterborough 0.75 are `fixed`; m-derby-indoor-u10 0.5,
Wolves 0.15, veo-racing-ten 0.175 and the other match clips (0.17 or less) are `moving`. About
6 s a clip.

**Correction gate** (round 2 model `correct-1150h`, within 3 m / ring coverage vs live):

| Match (style) | 1 s | 2 s | 3 s |
|---|---|---|---|
| RCW (moving, correction on) | 0.26 -> 0.35 / 0.65 -> 0.70 | 0.10 -> 0.11 / 0.53 -> 0.57 | 0.09 -> 0.07 / 0.50 -> 0.60 |
| Wolves (moving, on) | 0.51 -> 0.68 / 0.58 -> 0.60 | 0.32 -> 0.50 / 0.46 -> 0.46 | 0.54 -> 0.66 / 0.62 -> 0.72 |
| Stoke (fixed, off: unchanged) | 0.50 -> 0.48 / 0.58 -> 0.50 | 0.38 -> 0.37 / 0.52 -> 0.52 | 0.47 -> 0.37 / 0.51 -> 0.41 |

With the gate, moving cameras gain everywhere except RCW 3 s within 3 m (0.09 -> 0.07; bootstrap
-0.01 [-0.04, +0.02], noise, with coverage +0.10 [+0.05, +0.17]). That misses the strict
"never worse" rule by 0.02 and is shipped because the owner asked to deploy; recorded here. The
gate was chosen after seeing Stoke, so it is not a clean held-out result (open question 1).

**Person height by age** (`+h1.4`, `+h1.3` for the U11 matches, vs 1.5 m): RCW unchanged (no
age set); Wolves within 3 m mostly up (1 s 0.52 -> 0.55/0.56, 3 s 0.57 -> 0.61/0.59, but 2 s
1.3 m 0.38 -> 0.31); Stoke down at every span (1 s 0.51 -> 0.43/0.41, 3 s 0.48 -> 0.42/0.39).
Not better everywhere: rejected, 1.5 m kept.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| probe on a synthetic still clip | style `fixed`, size and fps read | a panning synthetic clip reads `moving` |
| probe on a synthetic panning clip | median step in 1920-wide pixels near the pan speed | still clip reads near 0 |
| unreadable clip | style `unknown` with a reason, no exception | a readable clip is not `unknown` |
| probe failure in a Lab run | the run still finishes its ball stages | a working probe writes the profile |
| choose | moving + correction model -> correction on; fixed -> off with reason; no model -> off | each flipped input flips the choice |
| ball_fill gets the correction only when chosen | bridge called with correction for moving, None for fixed | same rows, both styles |
| summary and file | match_profile in summary and match_profile.json written, no timing keys | file equal across two runs |
| Lab panel | shows camera style and the correction choice from summary.match_profile | absent profile: panel absent |

## Real-account check

None needed.

## Verification (filled in when shipped)
- [x] worker tests for the profile, ball fill and Lab pipeline green; ruff clean apart from the
      long line at `ball_fill/bridge.py:300`, already on main
- [x] app frontend tests (1904), typecheck and build green
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file deleted or overwritten
- [x] real-account check: not needed
- [x] deploy: `models/correct-1150h.npz` (sha256 0da8d236...) in detector.json `ball_fill.correction`
      (rollback `models/detector.json.before-1180`); worker e7ffe21 on both Macs, code digest
      50f3a793..., MacBook backup `src.83d72b2`
- [x] real Lab run, 9 December: Hudl "261206 U11 v Manchester City (A)" (5 min) through
      `process_one` with the live coordinator code (e7ffe21) and models, local execution, in a
      scratch runtime (removed after). match_profile.json: 1920x1080, 24.7 fps, still share 0.65
      (`fixed`, as the judge's probe), age U11 from the title, correction off with its reason,
      person 1.5 m; summary carries the profile; ball fill U11 / 22 m/s, correction none, 1365
      bridges; job complete.
