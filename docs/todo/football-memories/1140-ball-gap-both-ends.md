# 1140: Ball gap fill from both ends: youth-football physics, then a model trained on our own tracks

**Status:** Draft (7 December 2026). Builds on spec 1130; starts once 1130's `ball_fill.json` and gap
finder are in the worker.
**Sensitive:** no. Worker analysis, offline training and the Lab's display; no Hudl request, no
library file.
**Research:** [reports/Ball physics gap fill.md](../../../reports/Ball%20physics%20gap%20fill.md)
(notes in `research_notes/Ball physics gap fill/`), building on
[reports/Amateur ball tracking models and logic.md](../../../reports/Amateur%20ball%20tracking%20models%20and%20logic.md).

## What is wrong or missing today

Owner, 7 December 2026: the app should know where the ball is on the frame where it can see it and on
the next frame where it can see it again, and fill in how the ball travelled between them, using the
physics of a football on a pitch.

Spec 1130 fills gaps with the spec 1120 particle filter, but that filter is **causal**: it only runs
forward from the last sighting and never uses the next one. That is the main reason it guesses badly
on long gaps (Stoke, 3 s into a 6 s gap: 9.7 m). Its physics is also off for youth football:

| Filter today (spec 1120) | What the research says (report, "A youth football obeys measurable physics") |
|---|---|
| "Drag small" | Drag at kick speed is about 8 m/s², close to gravity; without it a 20 to 40 m lofted ball lands 13 to 38% short. Cd about 0.15 to 0.22 above 20 m/s, drag crisis at 12 to 20 m/s, so a fixed Cd 0.25 to 0.35 fits youth kicks best |
| Rolling friction constant 0.3 to 1.5 m/s² | Turf roll tests give 0.5 to 1.3 m/s² at walking pace; air adds 1.3 to 2.4 m/s² at 10 m/s. A 10 m/s ground pass first slows at 2 to 3.5 m/s². A constant brake runs fast passes too far |
| Kick 8 to 30 m/s for everyone | Maximal youth kicks (Vieira 2018): mean U9 13.5, U11 16.1, U13 18.5, U15 21.4 m/s. Mean + 2 SD: 18 / 22 / 26 / 30 m/s. Match passes are slower |
| Restitution 0.4 to 0.7 | FIFA steel drop 0.79 to 0.88; real turf lower and variable (modelled about 0.65). Horizontal speed kept 60 to 90% |

How others solve it, in one line each (sources in the report):
- **Best single-camera results anchor both ends at contacts and fit the simplest motion between them.**
  Volley3D (volleyball, Oct 2026) 0.27 m against 1.56 m for fitting the image alone; MonoTrack
  (badminton) halves its error when the hitter and receiver positions pin the ends.
- **Waiting for the next sighting is what closes the gap.** The Yandex football tracker (arXiv
  2506.07981) trails an offline 8-camera optimiser when causal and matches it with 25 to 50 frames of
  look-ahead. Our analysis is offline: look-ahead is free.
- **Possession snapping is industry practice** (US 11,861,907, US 10,241,205; ballradar post-processing).
- **Elite systems stopped guessing**: sensor balls and many cameras (adidas/Kinexon, Hawk-Eye). No
  football vendor publishes a gap model. Veo and Pixellot both process after the fact.
- **Learned gap models are trained on masked spans of good tracks**; none is built for amateur
  single-camera football or tested at 8 Hz. Sim-plus-augmentation transfers (table tennis: 74% to 92%
  from failure-mode augmentations). Usable code: PyPOTS (BSD-3), UniTraj (Apache 2.0), TrackNetV3
  InpaintNet (MIT).
- **Not worth it for us**: depth from ball size (1.8 to 2.3 m error even at basketball range), a full
  spin model (curve 1 to 2 m on typical kicks, not fittable from two sightings), KalmanNet.

## What changes

Five stages. Each is scored on the spec 1130 mid-gap test before the next starts, and only kept if it
does not make any match worse (paired, same frames). The fill stays a guess drawn as a guess.

**The judge (all stages).** The spec 1130 gate harness, extended: every sighting hidden from SPAN
before to SPAN after a labelled held-out frame (1 / 2 / 3 s into gaps of 2 / 4 / 6 s), RCW, Stoke and
Wolves reported separately. Columns: share shown, median error px and m, and a new **coverage**
column: the share of labelled balls inside the drawn ring. Each row paired against the 1130 causal
fill. Ten seeds for anything with particles; report the spread.

1. **Both ends (forward-backward smoother).** In the worker's fill stage, run the 1120 filter forward
   from the last sighting and backward in time from the next, with reversed dynamics (a rolling ball
   speeds up backwards, a reception becomes a kick, held stays held). Combine the clouds at each gap
   row by reweighting forward particles with the backward density (two-filter smoother). Write each
   row's forward/backward mode disagreement into `ball_fill.json` (version 2). Keep 1130's lost
   cutoff. *Go:* error at 2 s and 3 s lower than the causal fill on all three matches, shown share and
   coverage not lower.
2. **Physics for youth football.** In the filter's motion model: quadratic drag with Cd sampled 0.25
   to 0.35 per particle; rolling law `dv/dt = -(a0 + b*v + c*v^2)` with a0 0.4 to 0.8 m/s², b 0.1 to
   0.2 /s and c from drag; bounce keeps 60 to 90% of horizontal speed, restitution 0.5 to 0.8;
   kick-speed cap by the match's age group (mean + 2 SD above). Age group comes from
   `Match.age_group` (already recorded per match, from Hudl titles and the owner's teams; see open
   question 2). Each change scored alone, then together.
3. **Choose the story knowing both ends.** For each gap, score a small set of explanations instead of
   one cloud: held by A (follow A's feet), held by B, pass A to B (ground line between their feet at
   the touch times), free roll (solve the start speed that covers the distance in the gap time under
   the rolling law; no non-negative solution means it was not a free roll), lofted flight (solve the
   velocity joining two ground-anchored ends under gravity and drag; in-flight places drawn on the
   straight ground track, since one camera fixes only a ray). Score each by the age speed cap, sign of
   deceleration, players near the path mid-gap and weak in-gap detections. Draw the winner when it
   clearly wins, the smoother's ring otherwise. `ball_fill.json` gains the chosen story per gap.
   *Extra measure:* the chosen story against a hand label on 40 gaps (the owner is not asked; an agent
   labels from the video and says so).
4. **A trained "is this fill close" scorer.** Build a training set by masking spans of the Lab's
   accepted ball chains on every analysed run except the three held-out matches, span lengths drawn
   from the real gap-length spread. Features the worker already has: gap length, story, mode shares,
   spread, forward/backward agreement, player density, camera motion. A small gradient-boosted
   classifier (scikit-learn, already a worker dependency: check before use) predicts "within 3 m".
   Fills it rejects are not drawn. *Go:* coverage of drawn fills rises and shown share stays at or
   above 1130's.
5. **A trained correction on top of the physics (trial, offline).** Only after 1 to 4, so it is judged
   against the improved fill. (a) PyPOTS imputers (SAITS, BRITS) on `(x, y, mask)` sequences from the
   masked spans, to see whether any learned imputer beats physics at all. (b) A small residual model
   (inputs: the physics fill, players near the ball, gap length; output: a correction and a spread)
   pretrained on simulated youth play (the stage 2 physics with randomised drag, friction, bounce,
   frame rate 6 to 25 Hz, player-carried and passed balls) and fine-tuned on our spans, with
   augmentations that copy our failures: cones and spare balls, panning jitter, a track ending under a
   body, detector noise. Optional pretraining on IDSSE Bundesliga tracking (CC BY 4.0). Trained on the
   MacBook (one heavy job at a time); never on the mini. Goes into the worker only through its own
   follow-up spec, if it wins.

**Lab display (unchanged from 1130, two additions).** Still behind the Advanced switch, hollow ring
sized by spread, precedence sighting > carrier > fill. Added: a pass drawn as a faint line from A's
feet to B's; a lofted segment drawn as a dashed ground track. Never the solid ball marker.

## What must NOT change

- `ball_chains.json`, the chosen ball path (`chainBall`, `trackBall`), the Viterbi 28 m/s jump limit
  and every existing test. The age speed cap applies inside the fill only; tightening the path's jump
  limit by age changes which ball is chosen and needs its own spec.
- The fill never moves, adds or removes a sighting and never picks between balls.
- Analytics tags, possession and match moments for any run, byte for byte, switch on or off. Guesses
  stay display only until the owner decides otherwise (1130 open question 2).
- A run with a version 1 `ball_fill.json`, or none, renders exactly as today.
- ball-v2 stays the ball model; detector pass and its speed unchanged.
- Worker cost: the fill stage within the 1130 budget (pose in gaps plus fill at most 15% of a run's
  analysis time on the MacBook). The backward pass roughly doubles filter time; measure it.

## Non-goals

- No new ball detector, no change to which ball the path follows.
- No 3D camera calibration and no depth from ball size or shadows.
- No spin/Magnus model; curve is covered by the spread.
- No fill before the first or after the last sighting of a shot, or across a camera cut.
- No crop-aware multi-agent model (Peral et al. style): no public weights, data-hungry; revisit only
  if stage 5 shows learned models gain.
- No ball sensor or extra camera hardware.

## Open questions (and the provisional default in use)

1. **Does stage 5 run at all?** Default: yes as an offline trial if stages 1 to 4 leave 3 s errors
   above 3 m on any match; otherwise recorded as not needed.
2. **Age group plumbing.** `Match.age_group` exists in the app, but the worker may not receive it with
   a job. Default: pass it with the job if the job payload has room for it without a gateway change;
   otherwise use U13 caps for every run and record that. A run whose age group is empty uses U13.
3. **Which accepted chains are good enough to train on?** Default: chains the Lab accepts as the ball
   (sure, spec 990 SURE 0.4) and at least 3 s long, excluding the three held-out matches entirely.
4. **Shortest gap the smoother handles.** Default 0.5 s, as 1130.
5. **8 Hz.** No published method is tested at 5 to 10 Hz; physics steps by each sighting's timestamp,
   not a fixed frame time, so irregular sampling is handled. No owner input needed; recorded here.

## Test plan

Worker tests in `tests/test_ball_fill.py` (spec 1130's file), each seen red before the code.

| Test | Asserts | Negative control |
|---|---|---|
| backward pass, synthetic roll | a ball rolling at a known speed, seen before and after a 2 s gap, is placed within 0.5 m at mid-gap | forward pass alone is further off at mid-gap than forward + backward |
| reversed dynamics | a decelerating roll run backwards speeds up; a held ball stays held | flipping the sign of friction in reverse makes the roll test fail |
| two-ends receiver | ball last seen at A's feet, next at B's 15 m away 1.2 s later: fill lies on the A-B line | with the backward pass off, mid-gap is near A, not on the line |
| drag | a 15 m/s 30 degree kick lands 10 to 40% short of the vacuum parabola | Cd 0 lands on the parabola |
| rolling law | a 10 m/s ground pass stops in a shorter distance than a constant 0.5 m/s² brake gives, and a 3.2 m/s ramp roll stops within 4 to 10 m (turf test) | c = 0 and b = 0 reproduce the constant brake |
| age cap | U9 run: no kick particle above 18 m/s; empty age group uses U13 (26 m/s) | U17 run allows 30 m/s |
| free-roll solve | an impossible gap (30 m in 0.5 s at U11) rejects the free-roll story | a feasible gap accepts it |
| story choice | a synthetic pass, carry and loft are each chosen correctly | shuffled player tracks drop the pass story below the ring threshold |
| lost cutoff kept | a gap with no players and no detections ends where spread passes the cutoff | cutoff infinite keeps filling |
| chains untouched | `ball_chains.json` bytes identical before and after the fill stage | |
| version | v1 file reads as before in the Lab; v2 adds stories | |
| scorer leakage | no masked span comes from RCW, Stoke or Wolves runs | a deliberately leaked span fails the check |
| Lab (vitest) | pass line and loft track drawn only behind the switch; analytics identical on and off | a run without `ball_fill.json` renders as the existing snapshot |

The judge table for each stage is recorded in this spec with its commands, seeds and limits.

## Real-account check

None needed.

## Verification (filled in when shipped)
- [ ] stage 1 to 5 judge tables recorded here (kept / dropped each)
- [ ] worker suite green: <numbers>; app suite green: <numbers>
- [ ] one full run with the fill: analysis time before / after, both Macs
- [ ] owner looked at gaps in the Lab with the switch on
- [ ] no credential, cookie or token written to the repo, a log or a fixture
- [ ] nothing on Hudl modified; no existing library file deleted or overwritten
- [ ] real-account check: not needed
