# 1130: Ball gap fill: a guessed ball place while the detector cannot see it

**Status:** Draft (7 December 2026). Task 1 is a gate: if it fails, the spec is Abandoned.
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

## Verification (filled in when shipped)
- [ ] task 1 gate table recorded here (go / abandoned)
- [ ] worker suite green: <numbers>; app suite green: <numbers>
- [ ] one full Wolves run with the fill: analysis time before / after
- [ ] owner looked at gaps in the Lab with the switch on
- [ ] no credential, cookie or token written to the repo, a log or a fixture
- [ ] nothing on Hudl modified; no existing library file deleted or overwritten
- [ ] real-account check: not needed
