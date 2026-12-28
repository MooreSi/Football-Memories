# 1300: The ball, five steps: measure properly, hidden ball, retrain, restarts, sound

**Status:** Built and measured as far as the owner's labels allow (15 December 2026). Two Lab trials
built, off; the judge, the truth sets and the retrain wait for the owner's labels; sound: no-go. Owner's go: "do all 5", after the review of
`reports/Amateur ball tracking models and logic.md` (copy:
`docs/system/domains/video-analytics/ball-tracking-research-2.md`) against what specs 1080-1280 tried.
**Sensitive:** no. Offline scoring, the Lab's ball choice, offline training on the MacBook, a label
set for the owner. No Hudl or Veo request, no credential, no library file touched.

## What is wrong or missing today

- **The judge is too small to decide anything.** Spec 1140's "why Stoke": 18 labelled frames a span,
  so a real loss and chance look the same. The RCW and Stoke labelled sets (`~/Football-Ball-Model/
  eval/{rcw,stoke}`) lost their clips on 28 November; only Wolves still has one. Those labels mark
  machine candidates (M/N/S), not where the ball is, so a ball no detector proposed is never truth.
- **Nothing counts wrong-object jumps,** and no score covers a whole match.
- **The path has no hidden ball.** `ballChains.ts` `choose` must pass through a sighting or pay a
  break. While the real ball is hidden among players, a still object near them (a cone, a spare by a
  goal) earns rest gain and wins. Its spare rule ("never moves while another ball is played") needs a
  *seen* played ball, so it never fires while the ball is hidden.
- **Restarts know where the ball is and the path ignores it.** Veo tags kick-offs, corners, goal kicks
  and throw-ins; the reader works out a restart from the ball, never the other way.
- **Spec 970's missed-ball labels do nothing:** no retrain reads `label-sets/*/labels.json`, and hard
  negatives (cones, wheels, spares, heads) were named as the fix in spec 1080 and never mined.
- **The soundtrack is unused.** Whistles mark stoppages; nothing listens.

## What changes

### Step 1: measure (offline tools, then a label set for the owner)
1. **A truth set by situation.** `tools/t1300_truth_pick.py` picks searched-frame times from the
   whole-pitch Veo parts of Cropredy, Easington and Leamington (share and runtime, read only), sorted
   into strata: *seen* (path has a sighting), *gap 0.5-1 s*, *gap 1-2 s*, *gap 2 s+* (the path has no
   sighting), *stoppage* (inside a Veo out-of-play span), *restart* (within 1 s of a Veo kick-off,
   corner, goal kick or throw-in). Up to 20 a stratum a match. It builds label sets with the worker's
   own `missed_ball_frames.build_frame_set` (reasons say "truth"), owner the existing sets' owner, in
   `runtime/label-sets/`, where the Label frames page lists them. The owner draws the match ball or
   confirms "no ball in sight". Frames are never committed.
2. **A scorer on positions, not candidates.** `tools/t1300_score.py`: for each labelled frame and each
   path file (`scripts/lab-ball-path.mjs` output), *right* (shown within max(15 px, 1.5 ball widths)
   of the drawn ball), *wrong* (shown elsewhere while a ball is drawn), *false* (shown, none in sight),
   *missed* (none shown, one drawn), *quiet* (none shown, none in sight). Per stratum, per match.
3. **A noise-aware go rule.** Paired by frame, 2,000 resamples by frame: report the gain in *right*
   share and its 90% range. **Go:** pooled lower bound >= 0 and pooled mean > 0, and no match's upper
   bound below -0.05. Written here before any step is judged.
4. **Whole-match checks without labels.** On a whole-pitch run `sample.mp4` is Veo's follow-cam, so its
   picture centre is Veo's own aim. `tools/t1300_proxy.py`: per path, the share of shown time the ball
   is over 20 m (pitch metres, `veo_geometry.json`) from the aim, and *jumps*: steps where the shown
   ball moves over 15 m between sightings under 1 s apart, per 10 minutes. An alarm, not a score:
   Veo lags long kicks.

### Step 2: a hidden ball in the path (app, `ballChains.ts`)
A first pass chooses as today. Where the ball was last seen moving with a player and is next seen
near the same player (or the gap is under `HIDE_S`), the ball is *hidden with that player*: those
times count as "a ball is being played" for the spare rule in a second pass, so a still chain inside
them is a spare. Judged on step 1 (gap and seen strata), the proxy, and the Wolves candidate set.
Kept only on a go.

### Step 3: retrain the ball model with what the Lab learned (offline, MacBook)
Training data = ball-v2's set + the owner's confirmed missed-ball frames (spec 970 sets) + hard
negatives: sightings on chains the Lab rejects as still spares, mined from Cropredy and Leamington
(never Easington, which stays held out), checked by eye on a sample. Scored on the 130 held-out
candidate frames and Easington truth (step 1) through the full path. Deployed only on a go
(found balls not down, false balls down), by the model sync route.

### Step 4: restarts pin the ball (app)
`ChainContext.restarts` (Veo's kick-offs, corners, goal kicks, throw-ins, run time and kind). Within
`RESTART_S` of one, a sighting whose ground point fits the restart (centre spot within 3 m; a corner
within 4 m; the attacking six-yard area within 4 m; a touchline within 3 m) gains `PINNED`, one that
cannot fit gains nothing. Runs without `ground` or tags read as today. Judged on the *restart* stratum
and overall. Kept only on a go.

### Step 5: sound (offline trial)
`tools/t1300_whistle.py`: whistle candidates from the parts' audio (band 2.5-4.5 kHz, narrow peak,
0.15-2 s), scored against Veo's tag times (fouls, out-of-plays, goals, kick-offs) within 2 s:
precision and recall per match. Live use only if recall >= 0.6 at precision >= 0.6 on two matches;
otherwise recorded and stopped.

## What must NOT change
- Tags, possession and moments on runs where a step is off or not deployed; runs without the files a
  step needs read exactly as today.
- The live ball model until a retrain passes; the worker and both Macs' parity.
- No frame, crop or label of children in git.

## Non-goals
New detector architectures (WASB, RF-DETR), SAM labels, live audio, Hudl fixed-camera truth (no
fixed-camera run is left on disk: open question 1).

## Open questions (and the provisional default in use)
1. **Hudl fixed-camera truth (Stoke-like).** Default: Veo only now; the owner can queue a Stoke window
   and the same picker covers it.
2. **Label time.** About 360 frames over three matches (perhaps 60-90 minutes). Default: the sets are
   made; logic steps are judged on the proxy and Wolves until labels arrive, and re-judged after.

## Test plan
| Test | Proves | Seen red by |
|---|---|---|
| hidden ball, synthetic: ball seen with a player, hidden 2 s, a still round chain by them | second pass leaves the still chain out | pass off: path takes the still chain |
| hidden ball, a real still ball before a set piece with no ball played | still taken (rest stays) | |
| restart pin: kick-off with a sighting on the centre spot and a cone 20 m away | path on the centre spot | pin off: path on the cone |
| restart pin: no ground | identical path to today | |
| scorer, picker, proxy, whistle (pytest in `~/fm-eval/t1300`) | rules as above on synthetic data | each rule's own break |

## Results (15 December 2026)

Tools in `~/fm-eval/t1300/tools` (not in git: they read footage of children), tests in
`~/fm-eval/t1300/tests` (7, each seen red by a break). Paths per part in `~/fm-eval/t1300/paths/<tag>/`.
Parts: the published records' windows (Easington 6, Cropredy 6, Leamington 5), `parts.json`.

**Step 1, measure.**
- Truth sets made: 17 label sets "Ball check (spec 1300) <match> part n", 360 frames (120 a match,
  up to 20 a stratum: restart, stoppage, seen, gap 0.5-1 s, 1-2 s, 2 s+), in the live
  `runtime/label-sets/`, owner the admin. Neutral reason ("Random check"), no proposals. Every frame
  landed within 0.2 s of its asked time (360 of 360). The strata stay outside the sets
  (`~/fm-eval/t1300/sets/strata.json`). **Waiting for the owner to label** (open question 2).
- `score.py` (positions: right / wrong / false / missed / quiet, per stratum and match) and `judge.py`
  (the go rule above) are written and tested; nothing is judged until labels exist.
- `proxy.py`, whole matches without labels. Veo's follow-cam keeps the ball about 0.3 of the way
  down the picture (median of the base paths 0.25-0.30), not at the centre: the aim is (0.5, 0.3).
  The follow-cam homography maps picture **fractions**, not pixels. Jumps are measured in the picture
  (480 px inside 0.5 s): in metres, far-side and airborne balls stretch every step (155 "jumps" per 10
  minutes on Easington, mostly real balls). Base, per match (far share / jumps per 10 min / shown per
  s): Easington 0.119 / 11.5 / 5.65, Cropredy 0.050 / 2.9 / 5.32, Leamington 0.191 / 11.0 / 5.10.
  Most "far" points are balls seen in both views, moving, players by them (Easington 1,151 of 1,947):
  the proxy is an alarm. The suspect bucket is far, one view only, still, players near (Leamington 419).

**Step 2, a hidden ball** (`ballChains.ts` `hideAmongPlayers`, `ChainContext.hide`, off). Between two
played sightings under 6 s apart, a still chain more than 0.15 picture widths from both ends is worth
nothing. Tests: 2 seen red (the path took the cone), plus the free-kick ball kept and an off control.
On the 17 parts it changes 47 of 42,886 sightings; proxy unchanged (far 0.119 -> 0.118, jumps 11.5 ->
11.5, 2.9 -> 2.9, 11.0 -> 11.2). **Not a go on anything yet; off until the truth sets judge it.**

**Step 3, retrain.** Automatic hard negatives are unsafe on this footage: these matches play with
yellow balls, and t1080's cone-colour test called match balls at players' feet "cones" (a sheet of
24 of 560 crops). Shape and stillness alone (flat chains over 4 s, red wheels) still caught real balls
in 13 of 41 (a resting white ball, a close yellow ball); the rest were autumn leaves and pink cones.
Only 12 confirmed missed-ball frames exist (Sheffield set). So no training run: 11 label sets "Ball or
not (spec 1300) ..." (71 frames, Cropredy and Leamington, unchosen still chains, proposals kept) are in
`runtime/label-sets/` for the owner to keep or remove each box. `retrain.sh` then builds crops from
every confirmed frame (missed-ball and Ball or not sets; Ball check sets are the judge, never
trained), refuses under 100 crops, and fine-tunes ball-v2 with its own recipe (imgsz 1024, 3 epochs,
its data) on the MacBook. Nothing deployed.

**Step 4, restarts pin the ball** (`ChainContext.restarts`, `restartGround`, `pinRestarts`, off;
whole-pitch runs measure in Veo's geometry, `ballWhole.toPitch`, which no other chain rule uses).
Tests: 2 seen red, a no-ground control. Base paths sat a steady 3.5 m from the computed centre spot
before kick-offs and 10 m from the goal line at goal kicks, so the first limits (3 m, 10 m) dropped
real balls; widened to 7 m / 6 m corner / 15 x 14 m goal kick / 5 m touchline. Around Veo's restarts
(`restarts_check.py`, the rule's own measure, so not a score): every shown sighting fits at kick-offs
21 -> 34 of 38, corners 20 -> 28 of 48, goal kicks 35 -> 36 of 43, throw-ins 34 -> 38 of 41; a ball
shown at kick-offs 38 -> 34, corners 37 -> 29, goal kicks 42 -> 37. 1,259 of 42,886 sightings change;
proxy level. **Off until the restart stratum of the truth sets judges it.**

**Step 5, sound: no-go.** `whistle.py`: a tone detector in 2.5-4.5 kHz. Loose settings find 7-30
"whistles" a minute at precision 0.16-0.28 (recall 0.44-0.95 for fouls, goals, kick-offs within 2 s);
strict ones find under one a minute at recall 0.10-0.27. Best on any match: precision 0.6 at recall
0.1 (Leamington). The bar (0.6 / 0.6 on two matches) is not met; a classifier trained on Veo's tag
times is the untried next step. Nothing built in the app.

**Unchanged:** with both trials off the 17 parts' paths are byte-identical to the base (17 of 17);
frontend 2,178 tests, typecheck and build pass.

**To finish (needs the owner):** label the 17 "Ball check" sets and the 11 "Ball or not" sets on Video
Lab's Label frames page; then, in `~/fm-eval/t1300/tools` with the worker's Python and
`PYTHONPATH=~/Football-Video-Coordinator-730/src`: `score.py ~/fm-eval/t1300/sets base hide` and
`score.py ~/fm-eval/t1300/sets base pin` (labels are read from the live label sets), and `retrain.sh`.
A trial whose result says GO is switched on in `labBall` (the Lab and `appAnalytics`) with its tests.

## Results (28 December 2026): the truth sets read, and the outline rule judged

**The 360 frames were read by eye by the assistant, not the owner**, without seeing any detector's or path's answer (six readers, close-ups with the
moments 0.4 s either side). 335 settled, 25 doubtful; 48 were read twice: 44 agree, and 40 of 40 where both were sure. Answers in
`t1300/assistant/answers*.jsonl`; the live `labels.json` files are untouched. Scorer `t1300/assistant/score_assistant.py`.

| Today's path (with spec 1520), 335 frames | right | wrong | missed | false | quiet |
|---|---|---|---|---|---|
| all (gaps over-sampled on purpose) | 132 | 9 | 160 | 2 | 32 |
| weighted to the time in the three matches (estimate) | 64% | 2% | 29% | 1% | 4% |

The 25 doubtful frames do not change any conclusion. **The ball shown is right; the fault is the ball not shown.** (Corrected below: most of the "missed" draw a guess in the wrong place.)

- **Where the 160 missed go** (the live detector run again on the frames): it sees nothing on 113, also with the place enlarged twice; faint on 4;
  clear (0.4 or more) on 43. Of those 43, 15 are in no saved chain (seen once), 28 are in one: 9 on the chosen chain where it counts for
  nothing, 19 rejected, mostly a ball that hardly moves (a wait before a restart read as a spare).
- **"Ball stays with its player" (spec 1080) is often far out:** of 36 frames where only its guess is shown, 19 are 59 px or more from the ball.
- **Hidden ball (`hide`) and restarts (`pin`): no go.** Not one of the 335 frames changes. Both stay off.
- **Outside model (gegen, 1024) on the same frames:** clear on 10 and faint on 33 of the 113. The frames were picked where the live path had
  gaps, which flatters any other model; it lost on whole paths in spec 1510.

**The outline rule** (`OUTLINE_SHARE`, a chain four fifths outside the outline is a spare, moving or not) **never runs on a whole-pitch Veo match**: the
page gives those no camera. None of the 56 runs on disk uses it, so the 360 frames could not judge it. Judged on the 40 Hudl runs of spec
1380 instead (95,885 sightings), on every changed stretch of 3 or more sightings and 30 of the 108 shorter ones, marks unlabelled as to version (26 of 27
shared marks agree). Sightings, the short ones scaled up:

| Trial | new, right | new, wrong | wrong to right | wrong removed | right lost | runs better / worse |
|---|---|---|---|---|---|---|
| keep a moving ball outside the outline | 466 | 81 | 70 | 40 | 0 | 10 / 0 |
| the same, and past the far touchline too (`FAR_SHARE`) | 485 | 230 | 74 | 93 | 65 | 12 / 7 |

The first is a clear gain (net 566, 90% range 300 to 874 by run), about 0.6% of sightings, on Hudl film only. The far-touchline rule stays.

**Applied 28 December 2026** on the owner's "yes, rewrite the test": `ballChains.test.ts` "a ball that stays outside the pitch outline is a
spare" is now two tests, a ball that lies there (a spare) and one that moves there (kept).

## The balls seen and then lost (28 December 2026)

Owner: "fix the 43 lost balls". `ballGaps.ts`, whole-pitch Veo runs only.

**A correction first.** The table above calls a frame missed when no sighting is within 0.07 s. The app draws a line between sightings up
to 1.5 s apart, holds one for 0.2 s, takes the whole pitch's ball and guesses with "Ball stays with its player". Scored on what is drawn
(`t1300/assistant/shown.py`, `weighted.py`), 9 of the 43 were already right, and the 29% missed is wrong:

| 335 frames, what is drawn | right | wrong | missed | false | quiet |
|---|---|---|---|---|---|
| before | 156 | 109 (88 a guess) | 36 | 19 | 15 |
| now | 175 | 104 (85 a guess) | 22 | 22 | 12 |
| share of match time, before (estimate) | 68% | 20% (14% a guess) | 6% | 3% | 2% |
| share of match time, now (estimate) | 70% | 20% (14% a guess) | 4% | 4% | 2% |

The 43: 9 right before, **26 now**. Of the rest, 9 were never saved by the worker (one sighting in no chain), three are one ball that reads as
a flat cone, and five are refused for other reasons. The rule was made on these frames, so they are not proof of it.

**The rule:** between two stretches of the path, a clear sighting (0.5) that one ball could have reached from where the path left off, and
left in time to be where it is picked up, is the ball. In a gap over 3 s it must be near one of the ends. Refused: a spectator's, on a body,
a still flat thing, over 5 m off the pitch, a spot seen in 8 or more other 2 s slots, and **a chain that was in sight while the path
followed another ball**. That last one came from the first blind check.

**Blind checks on matches it was not made on** (added sightings, weighted by length; earlier path marks mixed in; two readers agreed on 22 of 24 and 17 of 18):

| | right | wrong | unclear |
|---|---|---|---|
| first version, Veo, 12 stretches of 4 matches (97 marks) | 70% | 25% | 5% |
| first version, Hudl, 40 runs (105 marks) | 28% | 72% | 0% |
| **final, Veo, 12 other stretches of the same 4 matches (58 marks)** | **82%** (90% range 73 to 90) | 7% | 11% |
| final, Hudl, other moments of the 40 runs (67 marks) | 47% | 51% | 1% |

**Not on Hudl** (54% of marks even with near misses counted right): markers, cones and spares that never move, and no fixed view there to
tell a spot that shows a "ball" all match. Rule 80's gap, open: give Hudl runs `seenOften` from the camera's steadied picture, then judge again.

**What it does to the seven published matches** (the real page over saved parts, `t1300/gaps-stats`): goals, shots, corners, fouls, free kicks
and every restart identical. Passes 1,830 to 1,864 (64 gone, 98 new), balls won 782 to 761, box entries 302 to 312, possession moves 2.4 points at most
(Cropredy 61.6 to 59.2). Whether those passes are better was not judged.

**Refreshed 28 December 2026** on the owner's "Refresh them": 41 of 42 parts (one had no change), `library_analytics.before-1300.json` beside each.
Live totals: passes 1,831 to 1,865, balls won 782 to 761, crosses 65 to 64, box entries 302 to 312; 56 goals, 288 shots and every restart as they were.
**Two shot credits were kept as they were, not refreshed** (Studley): `a36e` at 188.7 s would have gone from the right player to Studley's keeper (read on
film), and `8f30` at 182.7 s from nobody to a player too unclear to confirm. **Fixed the same day** (owner: "Fix the goalkeeper bug"): the app
knew him as Studley's keeper by where he stood, but for single moments he read as ours by his shirt. `shooters.ts` now goes by what somebody is for most of
the 3 s either side (`theirKeeper.ts`), and so does spec 1980's rule for goals in the air. All 42 parts built again: of 198 shots of ours only his changes player (one more moves between two pieces of the same
boy's track, `085a` 117 s). The 47 film-read goals stay at
40 right, 4 wrong, 3 nobody. A refresh from the page now keeps `a36e` right; it would still name somebody for `8f30`. Use `research/kicks-1960/go.sh` to rebuild parts: it matches the
live files, while spec 1520's old page loses tags in a part's first second. Script: `t1300/gaps-stats/refresh.py`.

**Next:** (1) "Ball stays with its player" is now the largest fault: 14% of match time in the wrong place, right on 23 of 108 guesses where a ball
was visible. (2) The balls the detector never sees: training on yellow balls, never these 360.
