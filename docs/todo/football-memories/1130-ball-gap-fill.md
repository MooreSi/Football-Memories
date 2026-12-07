# 1130: Ball gap fill: a guessed ball place while the detector cannot see it

**Status:** Shipped 7 December 2026 (display-only, Lab switch off by default; cost over the 15% default, owner decision open). Gate run 7 December 2026: failed as written, passed on the fill-only measure; owner chose to go ahead on the fill-only measure ("Go ahead", 7 Dec).
**Sensitive:** no. Worker analysis and the Lab's display; no Hudl request, no library file.

## What is wrong or missing today

The detector often cannot see the ball: at a player's feet among other players, under a body in low
sun, in the air against the crowd. The ball path has gaps there. Today the Lab fills them three ways:

- `ballAt` (`frontend/src/components/videoLab/ball.ts`) draws a straight line between two sightings
  up to 1.5 s apart (or longer when the ball is in the same spot after, a set piece); otherwise no ball.
- `carryBall` (`ballCarrier.ts`, spec 1080) keeps the ball at a player's feet when that player was
  beside it at one or both ends of a gap of 0.4 to 8 s.
- Otherwise the ball is missing, and the pitch analytics (possession, out of play, tags) read nothing
  for that time.

Spec 1120 built a particle filter that keeps tracking the ball through a gap using flight physics,
which player looks to have it (posture from pose keypoints) and where players are facing (rays from
their heads crossing). On the held-out frames it lands 2 to 3 s into a gap at 99 to 282 px from the
ball, against 234 to 692 px for "the place it was last seen". **But "last seen" is not what the Lab
does.** The Lab's straight line and carrier rule were not scored, so it is not yet known whether the
filter beats what owners already see.

## What changes

1. **Gate (offline, no code in the app).** Score the Lab's own gap handling (`ballAt` + `carryBall`
   on the same chains and people) on the spec 1120 hidden-gap test: for each held-out frame with a
   labelled ball, hide every sighting in the 0.5 / 1 / 2 / 3 s before it and measure the distance
   from the shown place to the ball, and how often a place is shown at all. Score the filter (spec
   1120 weights, unchanged) beside it. **Go** only if the filter is closer at 2 s and 3 s on all three
   matches and shows a place at least as often; otherwise mark this spec Abandoned with the table.
   Also measure which pose size is enough: keypoints from YOLO26-n at 256 px against L at 384 px (the
   1120 setting), ms per person on both Macs.
2. **Worker: poses in gaps only.** The worker runs no pose model today. After `ball_chains.json` is
   written, find the gaps (no chain sighting for 0.5 s or more, inside the match), and run YOLO26 pose
   top-down on the people already detected at the searched frames inside each gap and 5 s before it
   (the filter's run-in). Pose size from task 1. Model pinned and synced like the detectors
   (`model_sync`), both Macs.
3. **Worker: `ball_fill.json`.** A new result file beside `ball_chains.json`, never mixed into it:
   for each gap, points `[time_s, cx, cy, spread]` (fractions of the picture; spread is the particle
   cloud's size, so a wide cloud says "unsure"). A gap is ended, not filled, where the cloud spreads
   past a set size (the 1120 "lost" cutoff, value from task 1). Version field; the run's manifest
   lists it. Old runs without it read as today.
4. **Lab: show it as a guess.** Behind an Advanced switch like the carrier (off by default until the
   owner turns it on): inside a gap with no carried ball, the guessed place is drawn as a hollow ring
   sized by its spread, never the solid ball marker. Precedence: a sighting, then the carrier, then
   the fill. Display only: the pitch analytics keep reading the seen and carried ball as today.
   Whether guesses may feed possession or tags is an owner decision (open question 2).

## What must NOT change

- `ball_chains.json`, the chosen ball path (`chainBall`, `trackBall`) and every existing test: the
  fill never moves or adds a sighting, and never picks between balls (1120 showed the filter is worse
  than today at that).
- Analytics tags and match moments for an existing run, byte for byte, with the switch off and with
  it on (display only).
- ball-v2 stays the ball model; the detector pass and its speed are unchanged.
- A run without `ball_fill.json` (every run before this ships) looks exactly as today.

## Non-goals

- No new ball detector, and no change to which ball the path chooses.
- No fill before the first or after the last sighting of a shot, or across a camera cut.
- No posture image model (1120: no gain over keypoints); keypoints and the small MLP only.
- Hudl runs and Veo runs both get it, but no new tuning per source in this spec.

## Open questions (and the provisional default in use)

1. Is the worker cost acceptable? Default: only if pose in gaps adds at most 15% to a run's analysis
   time on the MacBook (measured in task 1 and on one full run in task 2); otherwise stop and record.
2. Should guessed places feed possession and out-of-play? Default: no. Display only until the owner
   decides (goes to `docs/owner-decisions/`).
3. Shortest gap filled. Default 0.5 s (below it the Lab's straight line is already near; on Stoke
   "last seen" beat the filter under 1 s).

## Gate result (task 1, 7 December 2026)

Tools: `~/Football-Ball-Model/tools/t1130_gate_export.py` (cases), the app's own `ballAt` and
`carryBall` run over them by a scratch vitest config, `t1130_gate_score.py`. Filter: spec 1120 "+ both"
(A_HELD 10, A_FACE 3, fitted on TFA only), 6 m lost cutoff, causal (sees only the past).

**The fair test is a gap with the scored frame in the middle**: every detection hidden from SPAN before
to SPAN after a labelled held-out frame. Hiding only the time before it (the 1120 test) is not a gap
for the Lab: `ballAt` shows the next sighting when it is within 0.2 s, one row later.

Mid-gap, the Lab's rules against the filter used only where the Lab shows nothing (the design in
"What changes" 4):

| Match | Into a gap of | n | Lab shows a place | Lab error (median) | Filter adds | Added places' error | Shown together |
|---|---|---|---|---|---|---|---|
| RCW | 1 s of 2 | 42 | 0.48 | 200 px / 9.4 m | +0.33 | 146 px / 2.0 m | 0.81 |
| RCW | 2 s of 4 | 42 | 0.33 | 855 px / 24.5 m | +0.43 | 175 px / 3.1 m | 0.76 |
| RCW | 3 s of 6 | 41 | 0.32 | 674 px / 29.1 m | +0.39 | 188 px / 3.9 m | 0.71 |
| Stoke | 1 s of 2 | 18 | 0.50 | 59 px / 1.2 m | +0.39 | 247 px / 4.7 m | 0.89 |
| Stoke | 2 s of 4 | 18 | 0.28 | 281 px / 5.0 m | +0.56 | 72 px / 1.7 m | 0.83 |
| Stoke | 3 s of 6 | 18 | 0.39 | 518 px / 9.2 m | +0.44 | 417 px / 9.7 m | 0.83 |
| Wolves | 1 s of 2 | 18 | 0.28 | 24 px / 0.7 m | +0.61 | 84 px / 2.2 m | 0.89 |
| Wolves | 2 s of 4 | 19 | 0.42 | 73 px / 1.8 m | +0.26 | 99 px / 2.7 m | 0.68 |
| Wolves | 3 s of 6 | 17 | 0.59 | 116 px / 3.1 m | +0.24 | 132 px / 3.7 m | 0.82 |

Gaps of 1 s total: the Lab's straight line already shows 0.83 to 0.98 and the filter adds almost
nothing. Over 2 s and longer the Lab shows a place a third to a half of the time (the carrier only;
the straight line stops at 1.5 s), and the filter adds a place in a quarter to over half of the rest,
typically 2 to 4 m off (Stoke 3 s: 9.7 m).

**The rule as written fails.** Paired on frames where both show a place (n 4 to 8 at 2 and 3 s), the
filter is closer at both on RCW (0.71, 0.88 of frames) but not at 2 s on Stoke (0.25; median 386 px
against the Lab's 261) or Wolves (0.40; 16 against 24 px, closer on the median but not on most
frames). It shows a place at least as often everywhere. The rule compared the two head to head, but
the design never replaces a carried ball; it fills where the Lab shows nothing. That measure passes.
Changing the rule after seeing the numbers is the owner's call, not an agent's.

Limits: 130 held-out frames, 17 to 42 cases a cell; the Lab's path here is each row's best still-damped
detection, not its chain choice; carrier tracks from a greedy IoU tracker over every posed person (the
Lab uses the worker's tracks and leaves sideline people out); the filter is causal (a worker version
can also run backwards from the next sighting). Pose size not measured: only needed on a go.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| gate script on held-out (task 1) | table: Lab vs filter, distance and shown share at 0.5 / 1 / 2 / 3 s | filter with posture and facing weights at 0 must lose its edge (it is the physics-only row) |
| `test_ball_fill.py`: gap finding | gaps found only between chain sightings 0.5 s apart, none across a cut or outside the first/last sighting | a chain with a cut in the gap yields two ends, not one gap |
| `test_ball_fill.py`: filter on a synthetic flight | a ball thrown in free flight with two sightings 2 s apart is tracked within 1 m through the gap | with physics off the error at mid-gap is larger |
| `test_ball_fill.py`: lost cutoff | a gap with no people and no detections ends where spread passes the cutoff | cutoff set to infinity keeps filling (proves the cutoff is what ends it) |
| `test_ball_fill.py`: no sighting changed | `ball_chains.json` bytes identical before and after the fill stage | |
| `ballAt` / Lab display tests (vitest) | precedence sighting > carrier > fill; hollow ring; switch off draws nothing new | a run without `ball_fill.json` renders as before (snapshot of the existing test data) |
| analytics unchanged | `labAnalytics` output identical with the switch on and off | |

Each test seen red before the code.

## Real-account check

None needed.

## Build record (7 December 2026)

**Pose size and window (task 1, cost probe).** YOLO26-n at 256 px (Core ML, same boxes as the L-384
file): 6.0 to 7.9 ms a person on the mini; keypoints agree with PyTorch to 0.0007 heights. Fill-only
gate, added places' median error at 1 / 2 / 3 s into a gap (n 17 to 42 a cell, about 8 added places):

| Pose | Posed rows | RCW | Stoke | Wolves |
|---|---|---|---|---|
| L 384, whole 5 s run-in (gate) | 1169 | 2.0 / 3.1 / 3.9 m | 4.7 / 1.7 / 9.7 m | 2.2 / 2.7 / 3.7 m |
| n 256, whole run-in | 1169 | 2.2 / 2.7 / 2.7 m | 5.7 / 3.8 / 8.7 m | 1.5 / 6.1 / 4.6 m |
| **n 256, gap + 1 s before (shipped)** | **722** | 4.6 / 5.8 / 2.6 m | 6.4 / 3.3 / 10.1 m | 2.9 / 3.0 / 2.4 m |
| n 256, gap only | | 5.1 / 7.4 / 3.9 m | 6.4 / 5.3 / 10.1 m | 3.2 / 6.4 / 3.1 m |

Shown together (Lab plus filter) is the same or higher with the 1 s window (0.71 to 0.90). The
medians move a few metres between settings on about eight places a cell: the windows are not told
apart by this test; the 1 s window was taken for cost. Posed rows: Wolves e2e count.

**Cost (open question 1: over budget, display-only, shipped; owner decision).** The 3-minute Wolves
clip (1280x720, 60 fps, 1350 searched rows) on the mini, worker venv, nice 20: ball chains 212 s;
fill 89 s (66 gaps, 285 filled rows, 722 rows posed) with the 1 s window, 135 s with the whole run-in.
Against that run's ~430 s (detection 130, camera 48, review 34, chains 218) the fill adds about 21%,
over the 15% default. Shipped anyway because the result is display-only and off in the Lab by default;
the cost is paid by every new run. Ways down, not built: pose only people near the last place, batch
the pose crops, or skip rows after the guess is lost. Recorded in docs/owner-decisions/.

**Lab check on a real run (read-only harness, Wolves 1e923280, the worker's own `ball_fill.json`
from the timed run above, switch on).** Of the 285 guessed points the Lab already shows its own ball
at 239 (straight line or carrier). The ring is drawn at 10, of which 9 lie off the picture (the ball
rolled out to the right at 90.5 to 92 s; 19 of the 285 points are outside the frame, clipped by the
overlay). Nothing at all is shown at 36. So on this clip the ring shows in the picture **once**.
The main loss is the "starts on the Lab's own ball" check: in the 3.7 s gap at 27.1 to 30.8 s the
Lab shows no ball throughout, but the worker's gap starts on a detection the Lab's path did not use,
so the guess is refused. The gate could not see this: its stand-in path was each row's best
detection, the same set the worker calls seen (listed under Limits above). Worth a follow-up:
start the worker's gaps from the Lab's own chain choice (the worker has `ball_chains.json` at that
point), or let the Lab accept a guess whose track meets its last shown place. Spec 1140 (draft) fills
from both ends and may cover it.

**Second build, same day: guesses from where each ball chain ends** (owner: "Yes, fix it").
The Lab's own path on Wolves has three gaps of 0.4 s or more (26.4 to 30.5, 90.7 to 92.5, 171.2 to
179.9 s), each starting exactly at a chain's last sighting (chains 15, 59, 106); chains 16 and 17
inside the first are ones the Lab rejected. Everywhere else the straight line and the carrier
already show a ball. So the worker now guesses from every chain's end (`ball_fill/chains.py`):
run in on that chain's sightings only, carried on with no detections, until lost, 4 s, the shot's
end, or another chain sees a ball where the guess is; no guess where another chain carries on at
once (a ball could have got there at 12 m/s). People are posed only while a guess runs, in one
pass. `ball_fill.json` stays version 1 plus `chain` per gap; gaps overlap and the Lab takes the
latest that starts on its own ball (`guessAt`).
- Wolves: fill 103 s (97 guesses, 1049 rows posed; first build 89 s), about 24% of the run;
  chains unchanged.
- Lab (harness, switch on): the ring now shows in the picture at 26.47 to 26.87 s (4 frames; it
  stops where rejected chain 17 sees a ball on its line) and 171.13 to 171.53 s (4 frames; it
  jumps a fifth of the width left of where the ball was heading, doubtful); 90.6 to 92.5 s is off
  the picture. 8 frames in the picture, against 1. This clip has little the Lab does not already
  cover; a clip with more long gaps would show more.
- Worker 26c17be live on both Macs (MacBook backup `src.8685442`, code digest f7f5ef4b...); app
  25ba74e released, admin library moved.
- Tests: six worker tests for the chain ends (each rule broken in turn fails its test), one wiring
  test, one Lab test for overlapping guesses; one of my own new worker tests changed before it
  shipped (document version 2 to 1, to keep the Lab's existing format test as it was).

**Shipped.**
- Worker main cb31015 (gap fill) + 8685442 (1 s pose window), live on both Macs (MacBook backup
  `src.098ae1a`; code digest 3e5794cf...). Models: `models/yolo26n-pose-256.mlpackage` (tree digest
  0a020ae7...) and `models/kp-mlp-1130.npz` (0aa7e9fa...), entry `ball_fill` in `detector.json`
  (rollback `detector.json.before-1130`); synced to the MacBook by the keeper (store has both).
  Chains output identical with and without the fill (116 chains, 1130 sightings on Wolves).
- Gateway main dc623d7: `GET/PUT /_admin/api/video-analytics/ball-guess` ({show}, default false),
  `ball_fill.json` on the result allowlist; live image `ball-guess-dc623d7`.
- App main 6ad338d: Advanced switch "Guessed ball in gaps", dashed ring "Guessed ball" in
  `LabVideo` only where the Lab shows no ball and the gap starts on the Lab's own path
  (`ballFill.ts`); admin library moved to 6ad338d.

## Verification (filled in when shipped)
- [x] task 1 gate table recorded here (go on the fill-only measure, owner 7 Dec)
- [x] worker suite green (all passed, ruff and check_project clean); gateway 669 passed, 2 skipped;
  app 277 files, 1846 tests passed, typecheck and build OK
- [x] one full Wolves run with the fill: chains 212 s, fill 89 s (about 21% of the run; see Cost)
- [x] agent looked at gaps in the Lab with the switch on (harness, Wolves): drawn as designed, but in the picture only once on that clip (see Lab check)
- [ ] owner looked at gaps in the Lab with the switch on
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file deleted or overwritten
- [x] real-account check: not needed
