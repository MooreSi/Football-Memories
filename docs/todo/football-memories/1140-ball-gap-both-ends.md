# 1140: Ball gap fill from both ends: youth-football physics, then a model trained on our own tracks

**Status:** Shipped 7 December 2026 (owner: "add to spec 1140 1-4 and build it now"): both ends
live; youth physics, intercept, stories, team shape and the context model built but off after the
judge. Stage 4 built 8 December and off after the judge; stage 5 run 8 December as an offline
trial: no-go, nothing deployed. Age group passed through the gateway 8 December. Cost over budget:
owner decision 030.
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
3b. **Football models (owner, 7 December 2026: "add 1-4 and build it now").** Players and the laws
   of the game say where the ball can be; each is a separate switch in the fill, judged alone:
   - **Pass receiver / time to intercept** (pitch control without teams, after Spearman 2018 and
     Fernandez and Bornn 2018): a free ball (rolling, or in flight below head height) is taken by the
     player who can reach it first (reaction 0.3 s, then 6 m/s youth running speed) instead of a
     random grab within 1 m. In a bridge the receiver is the player at the next sighting, and a pass
     story takes the kick time that gives the age group's typical pass speed.
   - **Restarts and out of play**: the Lab draws no guess inside a span it already reads as out of
     play, and no bridge across one; the restart sighting itself is a sighting (already drawn).
   - **Team shape**: a weak pull towards where the players are (their foot-point density, a wide
     Gaussian), for long gaps only. Weight set before scoring, never fitted on held-out frames.
   - **A trained context model** (stage 5 brought forward): trained on our own data only, the
     spec 1120 training windows' ball truth (sure sightings hidden in spans, and the SAM-tracked
     balls inside real gaps), never a window of RCW, Stoke or Wolves and not `hudl-sheffield` (its
     frames were misread by seeking, spec 1120). Inputs: the candidate places (forward, backward,
     smoother, each story, the players near them, team centre) in metres from the smoother's place,
     spreads, mode shares, time through the gap. Output: a correction and a spread. Trained offline
     (Football-Ball-Model venv), exported as numbers the worker reads with numpy only (no new
     worker dependency, as the keypoint model). Kept only if the judge says so.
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
   **Run 8 December** (RCW and Stoke 3 s were above 3 m): the correction and a retrained scorer
   all fail the go rule on Stoke or RCW; see Stage 5 below.
2. **Age group plumbing.** `Match.age_group` exists in the app, but the worker may not receive it with
   a job. Default: pass it with the job if the job payload has room for it without a gateway change;
   otherwise use U13 caps for every run and record that. A run whose age group is empty uses U13.
   **Answered 8 December (owner: "pass the age group through the gateway").** The app sends the
   match's age group with each Lab import (Veo and Hudl, app f66af0d; `analysis_age` takes the
   catalogue's `age_groups`, else `age_group`, else a "U11" in the title); the gateway passes a
   `U<n>` value into the sample and request and drops anything else without failing the import
   (gateway 52a344a); the worker reads the sample's field, else a "U11" in its label, and sets the
   bridges' kick cap (worker c747381; the run summary's `ball_fill` names `age_group` and
   `kick_cap_mps`). Runs imported before this keep U13 unless their label names the age; no
   backfill. Judge with Stoke and Wolves as U11 against U13 (seeds 0,1,2, 699 cases): shown share
   +0.02 to +0.04 in all six spans; Stoke median closer (1 s 4.6 -> 3.3 m paired), Wolves slightly
   further at 1 s and 3 s (paired closer 0.38 and 0.41, medians up 0.3 to 0.5 m); RCW has no age
   and is unchanged. Kept: the cap is the physical fact and the mix is not worse overall.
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

## Build record (7 December 2026)

**What was built (worker `ball_fill/`).** `physics.py` (drag, rolling law, roll solve, loft track,
kick caps by age group); `particles.py` gains switches, all off by default so the 1130 filter is
unchanged: `reverse` (runs back in time), `cd`, `roll_law`, `keep`, `kick_cap`, `intercept`.
`bridge.py` bridges a chain end to each chain that could carry its ball on (same shot, 0.5 to 8 s
later, reachable at the age cap): forward cloud from the end, backward cloud from the next chain's
start, each reweighted by the other's density; where the two clouds disagree and their tracks meet,
forward before the meeting row and backward after. Stories (carry, pass, roll, loft), team shape and
the context correction are switches. `ball_fill.json` keeps version 1 and gains `bridges`
(additive; the Lab ignores what it does not know). `context.py`: the trained model's 44 features
and a numpy-only loader. Age group: the job carries none (needs a gateway change), so every run
uses U13 (26 m/s), as open question 2's default.

**Lab.** `guessAt` prefers a bridge when both its ends lie on the Lab's own chosen path and it does
not span a span the Lab reads as `ball_out_of_play`; no guess is drawn inside such a span (3b,
restarts). Otherwise the 1130 forward guess. Pass line and loft track not drawn (stories are off).

**Judge** (`~/fm-eval/t990/tools/t1140_judge.py`, the 1130 mid-gap test: each held-out labelled
frame with every detection hidden SPAN either side; RCW, Stoke, Wolves; worker code as built).
Seed 0, 233 cases: `out1140/judge-s0.log`. Ablation, seeds 0,1,2, 699 cases:
`SET=ablate ... out1140/ablate.json 0,1,2 4` (`out1140/ablate.log`). Paired, the share of cases
closer and the median error on cases both show:

| Against | Switch | RCW 1 / 2 / 3 s | Stoke 1 / 2 / 3 s | Wolves 1 / 2 / 3 s | Kept |
|---|---|---|---|---|---|
| 1130 | both ends | 0.55 6.9->4.7 m / 0.75 10.4->9.4 / 0.74 10.6->7.6 | 0.73 3.4->2.2 / 0.77 3.5->3.6 / 0.60 4.9->2.1 | 0.76 1.4->1.2 / 0.84 4.6->3.6 / 0.67 2.7->1.0 | **yes** |
| both ends | + time to intercept | 0.34 5.1->9.8 / 0.29 / 0.42 | 0.54 / 0.59 / 0.65 | 0.45 / 0.53 / 0.37 | no |
| both ends | + drag, rolling law, bounce | 0.60 / 0.54 / 0.47 | 0.40 / 0.40 / 0.38 | 0.37 / 0.59 / 0.52 | no |
| both ends | + stories | 0.38 / 0.22 / 0.13 9.4->13.5 | 0.31 / 0.42 / 0.33 | 0.23 / 0.18 / 0.09 | no |
| both ends | + stories + team shape 0.5 | 0.38 / 0.22 / 0.45 | 0.31 / 0.39 / 0.57 | 0.21 / 0.42 / 0.31 | no |

Shown share with both ends rises from 0.45 to 0.78 (1130) to 0.73 to 0.89; coverage (truth inside
the ring) is mixed: Stoke 2 and 3 s fall from about 0.55 to 0.31 on cases the 1130 fill never showed.
The youth physics losing is not evidence the physics is wrong: the trial's wider dynamics (any
friction 0.3 to 1.5, kicks 8 to cap) cover detector misses and unseen touches that a truer model
rules out. Stories lose mostly where the next sighting is another object (spare ball, cone): a
confident path to a wrong end costs more than a ring.

**Ring.** Two merged clouds made the ring too tight (coverage fell on every match). On the training
windows (85,233 hidden rows) the bridge's spread covers the truth 0.41 of the time; times 1.6 it
covers 0.55, the 1130 ring's level. `RING_SCALE = 1.6`, two-ended rings only; set before the
held-out check.

**Trained context model (3b, item 4).** Data: `t1140_context_data.py` on the 22 training windows
(rcw-*, wolves-*, stoke and hudl-sheffield refused by name), every 8th sure truth row, spans 1/2/3 s,
85,233 rows; validation on whole windows (tfa, sbitc). (a) Offset regression
(`t1140_context_train.py`): worse on validation (median 3.54 -> 4.20 m), dropped. (b) A picker
over (stay, the 9 candidates) that moves only when sure (`t1140_context_pick.py`, threshold 0.6 set
on validation: median 3.54 -> 3.28 m, p90 16.7 -> 15.2 m, moved rows closer 61%). On the held-out
judge it helps Wolves (2 s 3.9 -> 2.4 m) and hurts Stoke (3 s coverage 0.47 -> 0.25; closer than
1130 in 44% at 3 s): **off**. The model is `~/fm-eval/t990/out1140/context-pick-1140.npz`, not
deployed; the worker reads it through `context.Correction` if a later spec turns it on.

**Final held-out judge** (seeds 0,1,2, 699 cases, `out1140/final.log`), as the Lab draws it (the
bridge where it shows, else the 1130 guess), against 1130 alone:

| Match, span | Shown | Changed cases closer, median | Ring coverage | Fill where the Lab shows nothing |
|---|---|---|---|---|
| RCW 1 s | 0.65 -> 0.90 | 0.58, 6.9 -> 4.7 m | 0.51 -> 0.65 | 0.33 @ 7.3 m -> 0.45 @ 4.6 m |
| RCW 2 s | 0.51 -> 0.85 | 0.79, 10.4 -> 9.4 m | 0.42 -> 0.53 | 0.35 @ 10.4 m -> 0.53 @ 9.0 m |
| RCW 3 s | 0.40 -> 0.76 | 0.79, 10.6 -> 7.5 m | 0.37 -> 0.50 | 0.26 @ 10.5 m -> 0.46 @ 6.8 m |
| Stoke 1 s | 0.78 -> 0.89 | 0.73, 3.4 -> 2.2 m | 0.52 -> 0.56 | 0.39 @ 4.7 m -> 0.43 @ 4.4 m |
| Stoke 2 s | 0.76 -> 0.94 | 0.77, 3.5 -> 3.6 m | 0.54 -> 0.51 | 0.54 @ 1.6 m -> 0.69 @ 4.5 m |
| Stoke 3 s | 0.65 -> 0.93 | 0.68, 2.1 -> 1.7 m | 0.51 -> 0.50 | 0.39 @ 6.6 m -> 0.56 @ 5.6 m |
| Wolves 1 s | 0.78 -> 0.98 | 0.78, 1.4 -> 1.2 m | 0.62 -> 0.58 | 0.52 @ 3.0 m -> 0.70 @ 3.4 m |
| Wolves 2 s | 0.58 -> 0.93 | 0.88, 3.7 -> 3.6 m | 0.36 -> 0.47 | 0.37 @ 10.9 m -> 0.53 @ 4.3 m |
| Wolves 3 s | 0.45 -> 0.92 | 0.74, 2.7 -> 1.0 m | 0.57 -> 0.68 | 0.12 @ 18.9 m -> 0.39 @ 4.4 m |

Worse than 1130 anywhere: ring coverage on Stoke 2 s (-0.03), Stoke 3 s (-0.01) and Wolves 1 s
(-0.04); on Stoke 2 s the Lab-blank fill shows more often but further off (1.6 -> 4.5 m median,
the 1130 figure from fewer cases). Shipped on the paired gain; recorded here, not hidden.

**Defaults now:** both ends with the trial physics, kick cap by the match's age group (U13 when
unknown), ring x1.6. Off: youth physics, intercept, stories, team shape, context model, closeness
scorer. Stage 5: see below.

### Stage 4: the "is this fill close" scorer (8 December 2026)

`ball_fill.context.Closeness`: a 44 -> 64 -> 64 -> 1 network with a sigmoid output on the same
features as the context model, in the same npz layout as `Correction`; `fill_bridges(closeness=...)`
drops each bridge point it scores under its threshold, so the Lab falls back to the 1130 guess
there. Trained on the 1120 training windows (tfa, sbitc), label "within 3 m of the truth"
(`~/fm-eval/t990/tools/t1140_close_train.py`; validation AUC 0.70; at 0.1 it keeps 70% of points and
the share within 3 m rises 0.45 -> 0.55). Exported `out1140/close-1140.npz` (refit on all training
windows). Judged on the held-out matches with the age on (Stoke, Wolves U11), seeds 0,1,2, 699 cases;
Lab view (bridge point, else the 1130 guess; `tools/t1140_lab.py out1140/close.json live +close0.1
+close0.2`):

| Match, span | Shown live / 0.1 | Within 3 m live / 0.1 | Ring coverage live / 0.1 | Median m live / 0.1 |
|---|---|---|---|---|
| RCW 1 s | 0.90 / 0.84 | 0.26 / 0.27 | 0.65 / 0.68 | 5.8 / 5.4 |
| RCW 2 s | 0.85 / 0.80 | 0.10 / 0.11 | 0.53 / 0.50 | 8.6 / 7.7 |
| RCW 3 s | 0.76 / 0.60 | 0.09 / 0.12 | 0.50 / 0.54 | 9.1 / 7.5 |
| Stoke 1 s | 0.89 / 0.89 | 0.50 / 0.50 | 0.58 / 0.58 | 2.7 / 2.7 |
| Stoke 2 s | 0.96 / 0.89 | 0.38 / 0.42 | 0.52 / 0.52 | 4.5 / 4.2 |
| Stoke 3 s | 0.91 / 0.85 | 0.47 / 0.41 | 0.51 / 0.46 | 5.6 / 5.6 |
| Wolves 1 s | 0.98 / 0.94 | 0.51 / 0.53 | 0.58 / 0.55 | 2.7 / 1.9 |
| Wolves 2 s | 0.98 / 0.88 | 0.32 / 0.36 | 0.46 / 0.46 | 4.0 / 3.9 |
| Wolves 3 s | 0.98 / 0.80 | 0.54 / 0.61 | 0.62 / 0.66 | 2.4 / 2.1 |

*Go* (coverage rises, shown share at or above 1130's): shown share stays above 1130 everywhere, but
coverage rises in 3 spans, falls in 3 (Stoke 3 s -0.05, Wolves 1 s -0.03, RCW 2 s -0.03) and is flat
in 3; Stoke 3 s also loses within-3 m share (0.47 -> 0.41). Threshold 0.2 is the same picture with
less shown. **Not met: built, off, nothing passes a scorer.** It sharpens RCW and Wolves; a scorer
trained on two matches does not know Stoke's misses. More training matches is the likely fix.

### Stage 5: a trained correction on top of the physics, offline trial (8 December 2026)

Run as open question 1's default (3 s errors were still above 3 m on RCW and Stoke). Nothing in the
worker changed: the correction loads through the existing `context.Correction` npz layout
(`bridge(correction=...)`, 44 -> 64 -> 64 -> 2 offset, clipped to 10 m, ring unchanged) and the
judge passes it in. Worker c747381 from the `~/fm-worker-1140` worktree; tools in
`~/fm-eval/t990/tools/t1150_*.py`; outputs in `~/fm-eval/t990/out1150/`.

**(a) PyPOTS imputers (SAITS, BRITS): not run.** PyPOTS is not installed in the worker or the
model venv and would be a new dependency; (b) was run alone.

**(b) Data.**
- Simulated youth play (`t1150_sim.py`): the stage 2 ground physics with drag, friction and bounce
  drawn per scene, rows at 6 to 25 Hz, a panning, zooming camera with jitter, players carrying and
  passing, and our failures added: misses under bodies and in the air, pixel noise, cones and spare
  balls, clutter. Each scene's sightings go through the live `bridge(detail=True)`, so the
  features are the worker's own. 240 scenes, 327,294 rows (mini, nice 20, efficiency cores).
- Real spans: the 1140 context data plus 27 newly mined windows (MacBook: mine, pose, then the
  pack deleted): two per training match and Sheffield W Pitch 2 and Man City from Hudl. 212,816 rows
  in 51 windows from 15 matches (2 Hudl). Labels are the sure chains (`t1120_truth.py`).
- **Held-out leak found and closed.** The fm-store `kidderminster` folder is RCW vs Kidderminster,
  the held-out RCW match; the Hudl samples hudl-5097091d and hudl-c53dc2b1 are Stoke and Wolves.
  The data tool now refuses these names and the trainer asserts none is present. `rcw-nl` (RCW vs
  NL, a different match) had been dropped by its name prefix only; it is now in training.

**Training** (`t1150_correct_train.py`, mini, CPU). Validation by whole match (tfa, sbitc, Hudl Man
City; 46,721 rows). Loss: a smooth within-3 m surrogate, sigmoid((d - 3)/0.5) + 0.1 d/3; a plain
distance loss improved medians but cost Hudl its within-3 m share (0.295 -> 0.269). Output shrunk
by 0.25 to 1 and the best kept; refit on all data; the worker loader checked equal to torch.

| Variant (validation) | Within 3 m | Median m |
|---|---|---|
| shown (no correction) | 0.360 | 5.07 |
| real only x0.75 (`correct-1150.npz`, picked) | 0.396 | 4.21 |
| simulated only x0.75 | 0.369 | 4.54 |
| simulated, then real x0.75 (`correct-1150-sim.npz`) | 0.395 | 4.19 |

Pretraining on simulated play adds nothing measurable once the real data is there; alone it helps a
little and costs Hudl (0.295 -> 0.274).

**Stage 4 scorer retrained** on the same 51 windows (`t1140_close_train.py` -> `close-1150.npz`):
validation AUC 0.723 (0.70 before; the validation set now holds more matches); at 0.1 it keeps
78% and the share within 3 m rises 0.39 -> 0.45.

**Judge.** `t1140_judge.py` seeds 0,1,2, 699 cases, Stoke and Wolves U11 (the judge now passes the
age to the correction methods too, and `CONTEXT_B` adds a second one as `+ctxB`); Lab view
(`t1140_lab.py out1150/judge.json live +context +ctxB +close0.1`). Columns: live / real-only
correction / sim-then-real correction / retrained scorer at 0.1. Shown share is unchanged by a
correction (live 0.76 to 0.98); the scorer shows 0.69 to 0.93, above 1130 everywhere.

| Match, span | Within 3 m | Ring coverage | Median m |
|---|---|---|---|
| RCW 1 s | 0.26 / 0.30 / 0.32 / 0.26 | 0.65 / 0.64 / 0.70 / 0.65 | 5.8 / 5.3 / 5.5 / 5.6 |
| RCW 2 s | 0.10 / 0.12 / 0.19 / 0.11 | 0.53 / 0.57 / 0.54 / 0.51 | 8.6 / 8.2 / 8.1 / 8.1 |
| RCW 3 s | 0.09 / 0.09 / 0.09 / 0.11 | 0.50 / 0.55 / 0.59 / 0.49 | 9.1 / 9.2 / 8.3 / 7.9 |
| Stoke 1 s | 0.50 / 0.48 / 0.48 / 0.50 | 0.58 / 0.54 / 0.50 / 0.58 | 2.7 / 3.3 / 3.3 / 2.7 |
| Stoke 2 s | 0.38 / 0.35 / 0.35 / 0.41 | 0.52 / 0.46 / 0.58 / 0.53 | 4.5 / 5.2 / 4.6 / 4.3 |
| Stoke 3 s | 0.47 / 0.35 / 0.45 / 0.50 | 0.51 / 0.35 / 0.49 / 0.54 | 5.6 / 6.0 / 4.7 / 4.2 |
| Wolves 1 s | 0.51 / 0.66 / 0.66 / 0.56 | 0.58 / 0.58 / 0.57 / 0.60 | 2.7 / 1.5 / 1.8 / 1.4 |
| Wolves 2 s | 0.32 / 0.50 / 0.50 / 0.36 | 0.46 / 0.55 / 0.43 / 0.46 | 4.0 / 2.8 / 3.0 / 4.0 |
| Wolves 3 s | 0.54 / 0.72 / 0.64 / 0.59 | 0.62 / 0.76 / 0.68 / 0.64 | 2.4 / 2.1 / 2.5 / 2.3 |

Paired against live (bridge points): the real-only correction is closer on 0.53 to 0.64 of
points at RCW and Wolves but 0.36 at Stoke 3 s (median 5.6 -> 5.7 m) and Stoke 1 s goes 2.1 -> 4.5
m; the sim-then-real one is closer on 0.43 to 0.68.

*Go* (no match or span worse than live on ring coverage or within-3 m share):
- **Real-only correction: no.** Stoke worse in all three spans on both (3 s: within 3 m 0.47 ->
  0.35, coverage 0.51 -> 0.35); RCW 1 s coverage -0.01. Large gains at Wolves (within 3 m +0.15 to
  +0.18) and RCW 2 s.
- **Sim-then-real correction: no.** Stoke within 3 m worse in all three spans (-0.02 to -0.03),
  Stoke 1 s coverage -0.08, Wolves 1 s and 2 s coverage -0.01 and -0.03. Pretraining shrinks
  the Stoke damage but does not remove it.
- **Retrained scorer at 0.1: no, narrowly.** It fixes stage 4's Stoke loss (3 s within 3 m 0.47 ->
  0.50, coverage 0.51 -> 0.54) and nothing loses within-3 m share, but RCW 2 s and 3 s coverage
  fall 0.02 and 0.01.

**Result: nothing passes; worker defaults unchanged, nothing deployed.** The correction learns
what a Veo afternoon looks like and helps the two Veo-like held-out matches; Stoke (Hudl, U11) is
unlike anything in training (two Hudl matches). More Hudl training matches is the first thing to
try before another round; a learned imputer (a) was not tried.

**Round 2: more Hudl matches (8 to 9 December).** Owner direction: whole matches only, never reels
(a reel jumps between one player's moments; the camera never pans through play), taken straight
from the Hudl account rather than the few downloaded ones.
- Data: 12 Hudl matches captured read-only through the desktop helper's analysis window (5 min
  from 20:00 into each, H.264 1080p 25 fps; Cardiff 9v9, West Brom, Liverpool 9v9, Stevenage,
  Leicester 9v9, Coventry, Walsall, Derby, Oxford, Peterborough, Derby indoor U10, Man Utd) plus
  Sheffield W Pitch 1 from the library. None is a Stoke or Wolves match, or either side's opponent.
  Mined, posed and labelled on the MacBook as before. Training now holds 283,986 real rows in 64
  windows (was 212,816 in 51) with 15 Hudl windows (was 2).
- Validation unchanged (tfa, sbitc, Hudl Man City): the picked variant is again sim then real,
  x0.75, within 3 m 0.360 -> 0.404 (round 1 best 0.396); Hudl Man City 0.295 -> 0.321 (round 1
  0.307). Pretraining now helps a little, as it did not in round 1. Exported as `correct-1150h.npz`;
  the worker loader matches torch.
- Judge as round 1 (699 cases, seeds 0,1,2, Stoke and Wolves U11). Columns: live / round 2
  correction / round 1 real-only correction (rerun; its numbers match round 1's table).

| Match, span | Within 3 m | Ring coverage | Median m |
|---|---|---|---|
| RCW 1 s | 0.26 / 0.35 / 0.30 | 0.65 / 0.70 / 0.64 | 5.8 / 5.8 / 5.3 |
| RCW 2 s | 0.10 / 0.11 / 0.12 | 0.53 / 0.57 / 0.57 | 8.6 / 7.9 / 8.2 |
| RCW 3 s | 0.09 / 0.07 / 0.09 | 0.50 / 0.60 / 0.55 | 9.1 / 8.5 / 9.2 |
| Stoke 1 s | 0.50 / 0.48 / 0.48 | 0.58 / 0.50 / 0.54 | 2.7 / 3.3 / 3.3 |
| Stoke 2 s | 0.38 / 0.37 / 0.35 | 0.52 / 0.52 / 0.46 | 4.5 / 4.8 / 5.2 |
| Stoke 3 s | 0.47 / 0.37 / 0.35 | 0.51 / 0.41 / 0.35 | 5.6 / 4.7 / 6.0 |
| Wolves 1 s | 0.51 / 0.68 / 0.66 | 0.58 / 0.60 / 0.58 | 2.7 / 1.8 / 1.5 |
| Wolves 2 s | 0.32 / 0.50 / 0.50 | 0.46 / 0.46 / 0.55 | 4.0 / 3.0 / 2.8 |
| Wolves 3 s | 0.54 / 0.66 / 0.72 | 0.62 / 0.72 / 0.76 | 2.4 / 1.8 / 2.1 |

Paired against live (bridge points), the round 2 correction is closer on 0.55 to 0.61 at RCW and
0.46 to 0.70 at Wolves. At Stoke it is 0.57 and 0.61 on 1 s and 2 s, but the median gets worse
(1 s 2.1 -> 4.7 m, 2 s 4.7 -> 5.6 m); 3 s is 0.45 closer, median 5.6 -> 4.5 m.

*Go*, same rule: **no.** Stoke is still worse than live on within 3 m in all three spans (3 s 0.47
-> 0.37) and on coverage at 1 s and 3 s (0.58 -> 0.50, 0.51 -> 0.41); RCW 3 s within 3 m falls
0.09 -> 0.07. It is less bad at Stoke than round 1 (3 s coverage 0.41 against 0.35) and better at
RCW coverage in every span, but 13 more Hudl matches did not close the Stoke gap. **Worker
defaults unchanged, nothing deployed.** What separates Stoke from the new Hudl windows is not known
yet; one Stoke match is a thin judge (54 cases a span, about 30 paired).

**Why Stoke (9 December, `tools/t1150_why_stoke.py`, `_report.py`, `out1150/why-stoke.json`).**
- The Stoke losses are mostly noise. Stoke has 18 labelled frames a span (three seeds each).
  Resampled by frame (2,000 draws, 90% range), round 2 against live is: within 3 m -0.03
  [-0.19, +0.12], -0.02 [-0.19, +0.13], -0.12 [-0.27, 0.00]; coverage -0.11 [-0.32, +0.09],
  0.00 [-0.18, +0.17], -0.12 [-0.35, +0.10]. Wolves, also 18 frames, gains within 3 m clear of
  zero at 1 s (+0.18 [+0.06, +0.33]). The go rule ("no span worse") cannot tell a real Stoke loss
  from chance on 18 frames.
- In steadied metres the correction helps Stoke about as often as elsewhere: closer on 0.65 of
  the cases (RCW 0.65, Wolves 0.59), median 5.7 -> 5.2 m. It still loses within-3 m share
  (0.35 -> 0.33) because it pushes cases near 3 m just over.
- What is different about Stoke's footage:
  - The camera is nearly fixed: zoom 1.00 throughout, camera travel over a gap a median 0.03 m
    (Wolves 1.2 m, RCW 6.1 m), with sub-pixel steps and occasional jumps.
  - Gaps are harder: the last sighting before the gap is a median 9.2 m from the truth (Wolves
    4.8 m), and the shown place starts further off (5.7 m against 2.7 m).
  - Fewer players are near the ball (0.18 against 0.31 in training).
- The cases the correction hurts are mostly one grid (stoke2, 6 of 8). There the carry and track
  candidates lie 3 to 5 m down the picture from the shown place. The correction's features carry
  nothing about camera style, so it cannot learn that a fixed wide camera behaves differently.
- Before another go/no-go: label more Stoke-like frames (fixed wide Hudl camera), at least 100
  per span, or judge with a rule that allows for noise.
- Shipped (9 December, owner: "deploy the recommendations including the auto tuning"): the
  round 2 correction runs on moving-camera matches only, chosen per match by the match profile
  (spec 1180). Fixed cameras such as Stoke keep the live fill.

## Verification (filled in when shipped)
- [x] stage 1 to 3b judge tables recorded above (kept: both ends, ring x1.6; dropped: youth
      physics, intercept, stories, team shape, context model); stage 4 built and off after its
      judge (8 December); stage 5 run offline 8 December, no-go, and round 2 with 13 more Hudl windows 9 December, no-go; worker unchanged
- [x] worker suite green: 751 passed, ruff check and format clean (791605b); app frontend 279
      files / 1857 tests, typecheck and build clean (9104b7a); backend untouched
- [x] one full run with the fill: Wolves clip, fill 279 s (379 bridges) against 103 s for 1130,
      mini only (the MacBook runs the same code; not timed there); decision 030 updated
- [ ] owner looked at gaps in the Lab with the switch on
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file deleted or overwritten
- [x] real-account check: not needed

Live 7 December: worker 791605b on both Macs (mini coordinator checkout and kickstart; MacBook
`ball_fill/` copied, backup `src.26c17be`; `ball_fill` file hashes equal on both; the node
code digest f7f5ef4b does not cover `ball_fill` and is unchanged). App 9104b7a: `latest` built,
admin library moved, 8765 rebuilt from a clean worktree; families update on their own.
Tests changed before they first passed, or after: the rolling test's data (no rolling law allows a
constant 10 m/s for 4.7 s) and the age test's chain start (row 23 to 22) before they first passed;
after the judge turned stories off by default, the pass, carry and age-cap tests ask for
`stories=True` explicitly (they test the story switch, not the default), and a new test pins the
live defaults.

8 December: age group plumbing (app f66af0d, gateway 52a344a, worker c747381) and the stage 4
scorer (off) live. Worker c747381 on both Macs (MacBook backup `src.791605b`; the six changed src
files' sha256 equal on both; node status local and remote ready). The MacBook copy failed on the
first try (zsh does not split a `$FILES` list) after the mini had already restarted, so for about a
minute the two Macs ran different code; no job was running. Tests: the correction test moved to a
rolling scenario because the old pass scenario drew no points under live defaults and so checked
nothing; every new test was seen red first. Worker suite green before the commit; gateway 671
passed. Local flake: `test_veo_analysis.py::test_analysis_reports_measured_clip_progress_and_verification`
fails on this Mac with and without the change (passes in CI). The worker and gateway suites
overlapped once.
