# 900: Match moments from whole-pitch Veo runs, aligned with Veo's own events

**Status:** Shipped to admin 29 November 2026 with spec 880's Video Lab part (owner: "start the
Video Lab part and deploy it"); model v3 deployed the same day (worker bf2db20 on both Macs,
`--moments-model models/match-moments-v3`), gateway match-moments-7957037, app released to admin.
**Model v5 deployed 30 November 2026, 11:53** (worker main 8bb941a on both Macs, `--moments-model
models/match-moments-v5`): trained on four RCW matches (decision 022); on the three away matches,
each scored unseen, F1 0.58 on kind and 0.56 with team (v3 0.39 / 0.24, v4 0.55 / 0.42). v4 was
live from 11:12 the same day. See "Four RCW matches" below.
Owner goal: "run an analysis on the new code, use RCW vs
Leamington ... complete once the app's analytics moments align with Veo's moments ... keep going
until your model is developed and training/weights aligns with this."
Code: worker main 8bb941a (v4 5349681, v3 bf2db20), gateway main 7957037, app main (codex/match-moments-lab merged).
Every new whole-pitch run on the mini gets `match_moments.json`; Remote runs do not.
**Sensitive:** v1-v3 used the Leamington renders spec 870 saved on 28 Nov. v4's three further
matches were read from Veo read only into a scratch folder, never the library, on the owner's "Yes,
read those 3" (decision 022, 19.1 GB). No credential, session or library change. Any other match
needs its own yes.

## What was wrong
Video Lab's pitch analytics tags (`analyticsTags.ts`) read events off the rebuilt camera. On the
existing 3-minute Leamington run they matched Veo's events with precision 0.20: the rebuilt camera
put the ball up to 79 m across a 47 m pitch, so "out of play" and throw-ins fired constantly.

## What changes
A whole-pitch run (spec 880) already knows where every player is (Veo's calibration), where the
ball is (follow-cam detections through Veo's per-frame ground homography, panorama balls) and how
Veo's camera moved. A small model turns that into Veo-style match events with the team:
kick-off, shot, goal, out of play, goal kick, corner, throw-in, foul, free kick, penalty.

### Worker (`match_moments.py`)
- **Kits:** two team kits learned per window (k-means on torso chroma); "own" is the kit nearest
  a reference colour (the kit taught in Video Lab), else just the larger kit.
- **Ends:** which goal our team defends, from the opponent keeper's (or our keeper's) position.
  Every feature is measured from the goal "own" defends, and the model also reads each window with
  the teams swapped (a swapped "own" is the opponent), so it learns football, not this match.
- **Ball:** one globally best path (Viterbi over candidates): follow-cam balls placed with Veo's
  homography, panorama balls, near where Veo's camera aims; spare balls masked (a spot holding a
  detection in 45% of a minute); a jump faster than 28 m/s refused.
- **Features per step (3 a second), 43:** camera aim, zoom and pan; players' speeds and team shapes;
  kick-off line-up; players in each box, by corners and touchlines; the ball's place, speed and
  distance to lines, goals and the nearest player of each team; a ball held overhead (throw).
- **Model:** a bidirectional GRU ensemble (6 seeds) with three heads: per-class event probability,
  P(own) for the team, and the play state (ball out of play) taught densely from how Veo's events
  pair up (out-of-play to its restart, goal to kick-off, foul to free kick; restarts Veo did not
  log are "unknown"). The play-state head is the biggest single gain after the ball path.
- **Decoding and football rules:** peaks per class; a kick-off needs Veo's camera on the centre; a
  kick-off (not a half's first) means the other team scored 8-75 s before; a goal needs its
  kick-off unless the half ends; one restart per stoppage; out-of-play goes to the team that did
  not take the restart.
- **Since v4 (team inputs 2, worker 4366fd9..5349681):** anyone on the pitch with no kit counts as
  the other side (white and dark kits learn no colour); the end a team defends is the side with more
  players goal-side of the ball in an end third (`defended_end`, worker 3a69322); Veo metres are
  rescaled when Veo's camera height is outside 3.5-6.5 m (`veo_scale`: a pitch set far off its real
  size in Veo); people who stay within 3 m of a touchline for 90% of 30 s or more are spectators; a
  colour on under 3 tracks or under 15% of the colourful samples (a keeper) is no kit; with no taught
  kit the kits are ordered by the model's own training colour (`kits_ordered_by_ab`). A model
  records its team inputs version and v4 code refuses v1-v3.
- **Job path:** `whole_pitch(moments=...)` writes `match_moments.json` (declared in the manifest)
  when the worker runs with `--moments-model`; `summary.match_moments` records the model hash.
  CLI: `train-moments` and `spot-moments`. Every moment is `confirmed: false`,
  `label_origin: analytics_model`.

### Gateway
`match_moments.json` joins the artifact allowlist (served only when declared and complete).

### Video Lab
A run with `match_moments.json` shows the model's moments in the moments rail and the analytics
summary in place of the pitch-read tags. Teams come from the file only if the worker had the taught
kit; otherwise from the kit taught in the lab; with none, no team.

## How it was measured (RCW vs Leamington, 22 Nov 2026)
- The whole match, both halves, as five whole-pitch windows (745-1236, 1224-1715, 1703-2194,
  2411-3001, 2989-3579 s) through the worker's real job path (`process_one`, live models) in a
  scratch runtime; the live queue untouched. Windows 1 and 4 were re-run from frame-exact cuts
  after the cut-timing bug (spec 880, app cfe8a78).
- Reference: Veo's 195 team events for the match (out of play 65, shot 37, kick-off 18, goal kick
  18, goal 17, corner 17, throw-in 14, foul 5, free kick 3, penalty 1). Veo's highlights (37 shots
  on goal, 17 goals) are the same moments.
- A predicted event matches a Veo event of the same kind within 3 s, one to one; "with side" also
  needs the same team. Main kinds: kick-off, shot, goal, out of play, goal kick, corner, throw-in.
- Every score is on windows the model never trained on. Main protocol: leave one window out,
  per-class thresholds chosen by an inner leave-one-out on the training windows only (nested).
  Also: train on the first half, test on the second. One match only: these are same-match
  held-out windows, not other matches.

## Results (held out, main kinds)
| | F1 type | F1 type and team |
|---|---|---|
| Today's pitch analytics tags (3-min run, Veo-mapped kinds) | 0.32 (precision 0.20) | |
| Veo's camera path alone (no players) | 0.44 | 0.08 |
| Spotter, first version (window means + MLP), first half only | 0.53 | 0.51 |
| GRU + best-path ball, first half only | 0.65 | 0.64 |
| Train first half, test second half (single threshold) | 0.56 | 0.51 |
| Leave one window out, single threshold | 0.58 | 0.55 |
| + play-state head | 0.62 | 0.58 |
| + goal-needs-kick-off and one-restart rules | 0.66 | 0.63 |
| + nested per-class thresholds | 0.67 | 0.64 |
| + frame-exact windows 1 and 4, 64-unit GRU | 0.71 | 0.67 |
| + goal = last shot or goal before the kick-off; rules over whole windows (v1) | 0.74 | 0.70 |
| + trained on each window twice (sampled and 10/s ball), last-touch feature (v2) | **0.75** | **0.73** |
| + 2 randomised copies of each (pitch shifted/stretched, kits hidden) (v3, deployed) | 0.73 | 0.70 |
| v2 on an unseen match: TFA Lions, 3 min, Veo's 10 events | 0.20 | 0.10 |
| v3 on that unseen match | **0.50** | **0.50** |
| v3 on three whole unseen RCW matches (TFA Lions, Kidderminster CG, SBITC Eagles), live code | 0.39 | 0.24 |
| v4's method on the same three, each unseen (trained on the other three, thresholds tuned on them) | **0.55** | **0.42** |
| v4's method, all four matches each unseen | 0.57 | 0.48 |
| + kick-off line-ups decide the ends; still spectators by a touchline left out (v5), three away | **0.58** | **0.56** |
| v5's method, all four matches each unseen | 0.60 | 0.58 |

The last two rows' rules were refined after looking at these same held-out errors (general
football logic: play stops after a goal), so they lean slightly optimistic.
Per kind (v2, with team): kick-off 15/18 found (16 given), shot 22/37 (33), goal 14/17 (14, none
wrong), out of play 51/65 (73; 56 at the right time), goal kick 13/18 (14), corner 13/17 (18),
throw-in 2/14 (4). Overall the app finds 70% of Veo's moments and 76% of its moments are Veo's
(F1 0.754 on kind, 0.726 with team). Per window with team: 0.79, 0.85, 0.76, 0.72, 0.57.
v1 for comparison (with team): shot 23/37, out of play 44/65, throw-in 3/14; on kind alone v1
found 72% of Veo's moments with 77% right, v2 73% with 78% right.
Report page (private): https://claude.ai/artifact/CFru3WoGW5ywn6KC4gJSMn

Tried and not kept (each measured, each worse): T-DEED ball-action scores as inputs (weak on this
footage: shot and goal scores near zero at Veo's events); flipping near and far touchlines as
augmentation; a play-state gate on the events; 30-fps camera pan, zoom and tilt rates;
rate-based decoding; each goal's nearest player (keeper) distance and speed; running on the ball
detected 10 times a second (refine-moments --whole-clip: follow-cam ball on the path 63% -> 79% of
steps, but held out 0.71 / 0.68, and averaging both models 0.69-0.71 with team: within seed noise,
not worth 20-25 min more per window). What did help (v2): training on both versions of each window
and still running on the sampled ball.

On one match the model has levelled off near 0.75 on kind and 0.73 with team (v2). Seed noise is
about 0.02: a single-threshold leave-one-window-out of v2's training gave 0.69-0.71 with team
depending on seeds, so the v1 -> v2 step is real but small. The scratch runs were
trimmed to the files it trains on (about 410 MB in `runtime/align-leamington-v1|v2|dense`, owner:
yes); the five published viewing runs keep their files through hard links.

Found and fixed on the way: which end a team defends was read from a green keeper (Leamington's);
with no taught kit "own" can be either team, and the ends then came out reversed (window 1 lost
every goal and kick-off). Ends now come from where each team's players stand (worker e8e3806).

Trained model (deployed): `~/Football Video Analytics/models/match-moments-v3` (worker bf2db20): v2's
training plus 2 randomised copies of each window version (`train-moments --randomise 2`: one map
shifts and stretches the whole pitch as another match's Veo calibration would, up to 5% along,
-12..+15% across, 2 m and 4 m; a quarter of tracks lose their kit), v2's thresholds. Chosen over
v2 because the live worker only sees new matches: held out on Leamington it is 0.02 lower (about
seed noise), on the unseen TFA window 0.40 higher with team. Why v2 failed there: TFA's Veo pitch
is 53.8 m wide and offset (5% of player positions below y = 0), and RCW's yellow reads paler, so
a quarter of player samples had no kit (Leamington: 1.5%). The five published Leamington runs
keep v2's nested held-out moments.

Model v2 (`~/Football Video Analytics/models/match-moments-v2`, outside Git, worker
fe5370d, kept for rollback): six GRUs of 64 units on all five windows, each also with its 10/s ball
(`train-moments --dense-ball`), per-kind thresholds from the pooled leave-one-window-out of the same
training (shot 0.9, out of play 0.7, throw-in 0.9, others 0.6; tuned score 0.73, optimistic), Veo's
halves. `match-moments-v1` (a18ae13 code; thresholds shot 0.9, goal 0.3, out of play 0.8, corner
0.7, throw-in 0.9) is kept for rollback; it does not load with fe5370d (feature list changed).

## Four RCW matches (decision 022, 30 November 2026)
Every match re-analysed on spec 930's live Kalman tracker in scratch runtimes
(`runtime/train-moments-{leamington-k,tfa-k,kidderminster,sbitc}`, 23 whole-pitch windows, 771 of
Veo's team events). Scored as before: Veo's team events, main kinds, 3 s, one to one, per match.

| F1 kind / team | Leamington | TFA Lions | Kidderminster CG | SBITC Eagles | three away, pooled |
|---|---|---|---|---|---|
| v3 (deployed until now), live code | 0.88 / 0.88 (trained on it) | 0.37 / 0.27 | 0.11 / 0.08 | 0.57 / 0.30 | 0.39 / 0.24 |
| new code, trained on the other three, v2 thresholds | 0.63 / 0.61 | 0.46 / 0.42 | 0.55 / 0.41 | 0.59 / 0.39 | 0.54 / 0.40 |
| same, thresholds tuned on the other three's unseen predictions | 0.61 / 0.59 | 0.48 / 0.45 | 0.55 / 0.40 | 0.61 / 0.41 | **0.55 / 0.42** |
| v4 through the live path, in training (not a test) | 0.80 / 0.77 | 0.62 / 0.60 | 0.69 / 0.53 | 0.74 / 0.51 | |

v5 (same day): kick-off line-ups decide the ends and people standing still by a touchline are
left out; ends right in 23 of 23 windows (v4's code 19). Unseen, kind / team: Leamington 0.66 /
0.64, TFA 0.51 / 0.49, Kidderminster 0.60 / 0.58, SBITC 0.64 / 0.60 (three away 0.58 / 0.56, all
four 0.60 / 0.58). Through the live path, in training: 0.75, 0.63, 0.65, 0.69 with team.

Every match gains on both scores, Kidderminster most. All four unseen pooled: 0.57 / 0.48. Decoding
as the live worker does (no half times) changes these by 0.005 at most.
Causes found and fixed on the way (tests seen failing first):
- TFA play in white: the kit learner only clusters colourful shirts, so their players read as no kit
  and people by the far touchline as the opponent; the rearmost-player vote put RCW at the wrong end
  for a whole half. Fixed by team inputs 2 and `defended_end` (true end 11 of 11 windows, old 8).
- Kidderminster's pitch is set to 40 x 26 m in Veo (a 9v9 pitch; Veo's camera height reads 2.3 m,
  4.2-4.9 m elsewhere), so every Veo metre was about half size; its pink keeper took the second kit;
  parents on the far touchline stood inside Veo's pitch. `veo_scale` makes it 78 x 51 m (player and
  ball speeds then match TFA's).
- Low sun (SBITC, second half): RCW's amber read lime in the sunlit half (a keeper's colour,
  counted with the other side) and SBITC's sky blue white, so the goal-side vote put us at the
  wrong end of two windows and every team there came out reversed. A kick-off line-up (our players
  in one half, the rest in the other, Veo's camera on the centre) now decides when a window has
  one: its sign was right in all 12 windows that had one.
- Parents standing still 1 to 7 m inside Veo's far touchline (Kidderminster, 3 to 7 a window)
  counted as the other side; a person within 8 m of a touchline and within 4 m of one spot for 90%
  of a minute or more is now a spectator. That fixed the last wrong end.
- With no taught kit (every live run) the first kit was the other team in 8 of 23 windows; v4's
  inputs are not symmetric, so `spot` now orders the kits by the model's training colour.
- Found in the scoring itself: pooling several matches' events let a moment of one match pair with
  Veo's moment at the same second of another (all share the source clock). The first threshold
  tuning and pooled lines used that; fixed (matches kept apart), thresholds re-tuned, v4 retrained.
  Per-match numbers were never affected.

Tried on v5's code and not kept (leave one match out, three away matches, kind / team; v5 itself
0.58 / 0.55 with six seeds, 0.58 / 0.56 with three; seed noise about 0.02-0.03): four randomised
copies instead of two 0.56 / 0.53; 96 GRU units 0.56 / 0.51 (on v4-era code); 500 epochs 0.59 /
0.56; a lower shot threshold before end-line outs +0.005; kits matched by hue instead of colour
distance (low sun) 0.57 / 0.41, because whole windows' ends flipped again. Timing against Veo has
no bias (median offset within a second for every kind).

Tried after v5 went live (30 Nov afternoon, same scoring; v5's recipe on a second set of six seeds
0.59 / 0.54, so two six-seed runs of one recipe differ by up to 0.03):
- 10/s ball for every window (18 more windows refined, two of them on the MacBook): as training
  copies 0.54 / 0.51; also reading the test match with it, as a dense live pass would, 0.55 /
  0.52. No 10/s copies at all (not even Leamington's) 0.60 / 0.57 and 0.57 / 0.54 on the two seed
  sets: level with v5. The ball's sampling rate is not what limits it.
- Twelve networks (both seed sets averaged) 0.58 / 0.54: no better than six.
- Cut-offs from rates instead of probabilities (each type's N best peaks, N = a rate per minute
  tuned on the other matches; kick-off and goal kept on probability): over the match, +0.016 on
  the three away matches with team, better in 8 of 10 earlier runs' predictions; per 8.6-minute
  window +0.002. Live runs are 3 to 4 minute clips, so not used.
- Where the misses are (v5's recipe, three away matches): 31 of the misses are the right moment
  given another kind (most: a shot where Veo has out of play); 210 of the app's moments and 154 of
  Veo's have nothing of the other's within 3 s. Widening 3 s to 5 s adds only 0.03.
- Learning curve, each match unseen, trained on 1, 2 or 3 of the others (three seeds, v5
  thresholds): 0.52 / 0.49, 0.59 / 0.56, 0.61 / 0.58 (one match: the nine runs that found
  anything; trained on Kidderminster alone it finds nothing at v5's cut-offs). More matches still
  help, by smaller steps: decision 025.
- Live runs are 3 to 4 minute clips, the tests above 8.6-minute windows. Each window cut into
  4-minute slices (its tracks, detections, geometry and camera path, so kits and ends come from
  the slice alone), each match unseen, v5 thresholds, same seconds scored: kind 0.598 whole and
  0.598 sliced on the three away matches, team 0.565 whole and 0.488 sliced (SBITC 0.59 -> 0.41,
  Kidderminster 0.57 -> 0.55, TFA 0.53 -> 0.52, Leamington 0.61 -> 0.61). Kits hold; the end does
  not: wrong in 8 of 51 three-minute and 6 of 46 four-minute slices (none of 23 whole windows),
  mostly SBITC's low-sun second half, where only a kick-off line-up somewhere in the window gets it
  right and most slices have none. Other votes measured on the slices, none better: explicit kits
  only, team centres, rearmost players, the keeper colour left out, an end counted only with two of
  ours in it (open question 4).

Model v5 (`models/match-moments-v5`, worker 8bb941a): v4's training on v5's code; thresholds tuned on
all four matches' unseen predictions: kick-off 0.8, shot 0.8, goal 0.3, out of play 0.65, goal kick,
corner, throw-in 0.9. Rollback to v4: worker 5349681 with `models/match-moments-v4` and
`models/worker-before-moments-v5.plist`.

Model v4 (`~/Football Video Analytics/models/match-moments-v4`, outside Git, worker 5349681): six
GRUs of 64 units on all 23 windows of the four matches, Leamington also with its 10/s ball, 2
randomised copies of each, each match taught by its own Veo events and halves (`train-moments
--events-for`), RCW's yellow (a, b 151, 178) as own. Thresholds tuned on all four matches' unseen
predictions: kick-off 0.7, shot 0.9, goal 0.35, out of play 0.8, goal kick, corner, throw-in 0.9.
v4 scores lower than v3 on Leamington itself (0.77 against 0.88 in training) because it no longer
fits one match. Rollback: worker 4f81338 with `models/match-moments-v3` and the plist
`models/worker-before-moments-v4.plist` (code and model go back together).

## More Veo matches (decision 025, 30 November - 1 December 2026)

The owner answered decision 025 "yes". 14 more Veo matches with team events (6 RCW, 8 NL) were read
read-only, by spec 870 `save_sources`. They were analysed as whole-pitch windows in scratch
runtimes on both Macs, with the renders stored on the MacBook. The sides were fixed per match by
v5's team agreement (`own_kit.py`): Melton and Kidderminster RMC were swapped, and RCW v NL is mixed
by window. By 1 December afternoon, seven matches were complete for training (the four plus
Tamworth, Blaby and Melton) and three more were partly complete for testing.

- v5 unseen on the new matches (kind / team): Tamworth 0.665 / 0.635, Blaby 0.613 / 0.587, Melton
  0.640 / 0.524, Wolves 0.663 / 0.626, RCW v NL 0.531 / 0.294 (sides mixed), Kidderminster RMC
  0.560 / 0.410.
- Seven-match leave-one-match-out, two seed sets (mini A, MacBook B), thresholds tuned on the other
  matches. Centring the five inputs per window (worker `codex/moments-centred` caf960d) against
  plain:
  - Leamington: 0.738 / 0.720 against 0.668 / 0.681 by kind, and 0.727 / 0.704 against
    0.654 / 0.667 with the team, so +0.055 on both seeds.
  - SBITC: +0.036. TFA: -0.026.
  - All seven pooled: +0.006 by kind and +0.012 with the team.
- v6 is the centred recipe on all seven matches (`models/match-moments-v6`, thresholds tuned over
  the seven, kick-off, shot, goal kick, corner and throw-in 0.9, out of play 0.8, goal 0.3). It is
  NOT DEPLOYED. On the three matches no model was trained on (Wolves 8 windows, RCW v NL 4,
  Kidderminster RMC 4), kind / team:
  - v5: 0.615 / 0.514.
  - Seven matches plain (scratch `runtime/scratch-models/match-moments-v6plain`): 0.587 / 0.496.
  - v6: 0.564 / 0.481. Centring cost RCW v NL 0.531 -> 0.286 by kind (recall 0.20), and no
    threshold set brings it back (best 0.416).
  The team numbers lean towards v5, because v5's agreement set those matches' sides. The kind
  numbers do not.
- So far, four to seven matches did not lift unseen matches. Centring helps Leamington, but on a
  new match it can remove what the model needs. v5 stays live. Next: the remaining matches finish,
  then the same leave-one-out runs and the same held-out check, before any new model goes live.
- Scorer fix found on the way: `eval_prod.predict_window` built inputs with `mm.inputs`, which
  bypasses a saved model's centring and gave v6 no predictions. It now uses the model's own
  `inputs`, as `match_moments.spot` (the live path) does.
- 1 December evening, RCW v NL complete (6 windows): its sides are swapped (own = the kit nearer
  RCW yellow). v5's team agreed on 30 of 73 moments unswapped. A check that uses no model agreed
  too: for Veo's throw-ins, corners, goal kicks and kick-offs, the kit of the person nearest the
  ball (`taker_kit.py`, scratch) matched the swapped file 21 of 33 times with the rule below. The
  same check reads 72-100% on the four first matches and 89% on swapped Melton.
- Why RCW v NL scored low: about half of all person samples in every window lay in one 5 m band,
  5 to 9 m inside Veo's far touchline, at 4.4 to 5.8 times the middle's density. All of them read
  as the other side's kit, they were dark (lightness 45 against 111) and moved at half the speed:
  a line of people (or false detections), not play. The touchline rules miss anything more than
  8 m in. So the other kit was learned partly from them, 80% of people on the pitch counted as
  theirs, and our end was wrong in four of six windows (ends against Veo's goal kicks and corners,
  `ends_truth.py`: 53 of 59 windows right over ten matches before the change).
- Worker `codex/moments-centred` 9a39e33 (not deployed): `crowd_line()` finds such a band (a
  quarter of the samples at 4x the middle's density, in the outer 35% either side) and
  `load_window` leaves out tracks with half their samples in it. It fired on every RCW v NL window
  and on none of the 61 windows of the eleven other matches, nor on any of 739 three- and
  four-minute slices of them (live runs are clips). The rule was tuned on RCW v NL itself.
  Models unchanged, the three unseen matches (kind / team):
  - v5: 0.605 / 0.494 -> 0.626 / 0.528 (RCW v NL 0.523 / 0.308 -> 0.608 / 0.454).
  - v6: 0.547 / 0.466 -> 0.610 / 0.531 (RCW v NL 0.320 / 0.204 -> 0.571 / 0.467): the crowd was
    what centring had amplified.
  - Seven plain: 0.578 / 0.472 -> 0.582 / 0.491.
  RCW v NL's ends: 4 of 6 windows right (2 before). It goes into the final leave-one-out runs and
  ships with the next worker release either way.
- 1 December night, ten matches complete (the four, Tamworth, Blaby, Melton, Wolves, RCW v NL,
  Kidderminster RMC), grouped folds (scratch `eval_matches.py FOLDS=5`: each fold model trains on
  about eight matches and predicts the two it never saw; thresholds tuned on the other matches),
  crowd rule on, on the six new matches (kind / team):

  | | seeds A | seeds B |
  |---|---|---|
  | v5 (four matches) | 0.635 / 0.548 | 0.634 / 0.541 |
  | plain folds | 0.643 / 0.544 | 0.637 / 0.531 |
  | centred folds | 0.661 / 0.571 | 0.646 / 0.549 |

  More matches alone did not help (plain); centred did, on both seed sets. Thresholds above the
  0.9 grid top and wider same-kind separation (Veo logs two of one kind within 10 s for 2% of
  out-of-plays) changed nothing (0.642 / 0.544 and 0.640 / 0.544).
- v7 (centred, crowd rule, all ten matches, thresholds from the folds' unseen predictions) and a
  replicate v7r (seeds +100), scratch `~/fm-eval/models` on the MacBook, NOT DEPLOYED. Scored on
  the NL matches none of v5, v6, v7 trained on (AFC Birmingham 4 windows, Bolehall (1) 3, Sutton
  Pumas 3, Solihull CB (1) 2), kind / team:

  | | whole windows | 4-minute clips | 3-minute clips |
  |---|---|---|---|
  | v5 | 0.629 / 0.512 | 0.644 / 0.547 | 0.657 / 0.545 |
  | v6 | 0.672 / 0.561 | 0.683 / 0.563 | 0.687 / 0.550 |
  | v7 | 0.648 / 0.525 | 0.644 / 0.522 | 0.673 / 0.543 |
  | v7r | 0.655 / 0.512 | 0.650 / 0.538 | 0.675 / 0.554 |

  Clips are cut as live runs are (kits, ends and centring from the clip alone). v7 and v7r differ
  by up to 0.09 on one match: one training run is noisy on four test matches. Centred models beat
  v5 by kind on whole windows; on clips only v6 clearly does, and v6 was below v5 by kind on the
  three RCW matches. Not enough to replace v5 yet.
- Retuning v5's own thresholds on 4-minute clips decoded as live (no half times, the clip's start
  as a start; tuned on the other matches): 0.643 / 0.532 against 0.635 / 0.525 over the ten new
  matches. Within noise. The final evaluation tunes and scores on clips (scratch `CLIPS=240`,
  `honest_clips.py`), since live runs are clips.
- NL v Solihull Academy is unusable as it stands: Veo's calibration draws the pitch 68 x 87 m and
  puts a median of 66 people on it (other matches or crowds on neighbouring pitches); every model
  scores under 0.3 there. Left out of training and of the pooled numbers above.
- Sides: Bolehall (1), Sutton Pumas and Solihull CB (1) swapped, AFC Birmingham and Solihull
  Academy kept; v5's agreement and the model-free set-piece check agreed on all five. Kidderminster
  RMC's swap stands: its kick-off line-up agrees.
- Three NL v AFC Birmingham windows (run on the mini from cuts made on the MacBook) failed in the
  worker's review step (appearance crops / identities) after their training files were final; the
  worker records only the error type. Checked whole and marked `training-usable.json`; the
  scratch lane now logs the error text.

## Eighteen matches: v8 (2 December 2026; replaced by v9 the same day)

- CORRECTION (2 December, afternoon). Two things in this section were wrong and are put right in
  "Longer training: v9" below. (a) The fold evaluation here ran without the centring setting, so
  "v8 recipe" 0.638 / 0.512 and 0.634 / 0.511 are the PLAIN recipe; v8 as deployed was centred,
  and its recipe scored like for like is 0.636 / 0.522. (b) "The model is not overfitting, the
  inputs set the ceiling" was the wrong reading: v8 scored the same on its own training matches
  as on unseen ones because it was UNDER-trained (300 optimiser steps whatever the data size).
  The text below is kept as written.

- All of decision 025's matches are in: 7 more NL matches finished overnight (AFC Birmingham,
  Bolehall (1) and (2), Sutton Pumas, Solihull CB (1) and (2), Bournville, Boldmere). Solihull
  Academy stays out (Veo's pitch is wrong). 18 matches, 107 usable whole-pitch windows.
- Sides (v5's agreement and the model-free set-piece check): Bournville and Boldmere right as
  fetched (89%, 85%); Bolehall (2) swapped (both checks) and its window 4 learned the kits the
  wrong way round, so that window is left out of training; Solihull CB (2) kept but weakly
  confirmed (set pieces 8 of 16, v5 71%); Bolehall (1) weak (kits close in colour, 54%).
- Final evaluation, as live: every window cut into 4-minute clips (kits, ends and centring from
  the clip alone, no half times), grouped folds over 17 matches (each fold model predicts matches
  it never saw; thresholds tuned on the other matches' clips), two seed sets. Pooled over the 13
  matches v5 never saw (kind / kind and team):

  | | 4-minute clips, unseen |
  |---|---|
  | v5 as live (its own thresholds) | 0.618 / 0.498 |
  | v5, thresholds re-tuned on these clips | 0.624 / 0.504 |
  | v8 recipe, folds, seeds A | 0.638 / 0.512 |
  | v8 recipe, folds, seeds B | 0.634 / 0.511 |

  Per kind on the same clips (Veo / app / found, F1 by kind), folds seeds A against v5:

  | | folds | v5 |
  |---|---|---|
  | KICK OFF | 130 / 154 / 115, 0.81 | 130 / 152 / 113, 0.80 |
  | SHOT | 454 / 623 / 326, 0.61 | 454 / 510 / 287, 0.60 |
  | GOAL | 105 / 119 / 79, 0.71 | 105 / 116 / 71, 0.64 |
  | OUT OF PLAY | 817 / 1016 / 613, 0.67 | 817 / 1117 / 627, 0.65 |
  | GOAL KICK | 233 / 241 / 174, 0.73 | 233 / 193 / 140, 0.66 |
  | CORNER KICK | 145 / 201 / 107, 0.62 | 145 / 179 / 103, 0.64 |
  | THROW IN | 157 / 207 / 54, 0.30 | 157 / 168 / 43, 0.26 |

- Saved models as live on 4-minute clips of the eight NL matches none of them trained on (90
  clips): v5 0.610 / 0.479, v6 0.628 / 0.492, v7 0.623 / 0.497, v7r 0.630 / 0.508. NL v Boldmere
  alone (the match the owner asked about): v5 0.589 / 0.462, v7 0.614 / 0.512, v7r 0.643 / 0.538;
  every model finds its 5 goals.
- Training on 4-minute clips instead of whole windows: 0.651 / 0.533 against 0.661 / 0.536 on the
  earlier 14-match set. Dropped.
- v8 = centred inputs, crowd rule, all 18 matches (106 windows, 3,602 Veo events), six nets,
  thresholds tuned on both seed sets' unseen clip predictions together (alone the two sets
  disagreed on GOAL 0.35 / 0.6): KICK OFF 0.8, SHOT 0.8, GOAL 0.5, OUT OF PLAY 0.7, GOAL KICK 0.9,
  CORNER KICK 0.9, THROW IN 0.9.
- DEPLOYED 2 December 10:42 with worker main 3a33136 (mini coordinator and MacBook node, digests
  equal, both ready). Rollback: flag back to v5 (`models/worker-before-moments-v8.plist`); v5
  loads with this code.
- What this means: the gain over v5 is real on both seed sets and on the saved models, and it is
  small (about +0.02 by kind, +0.01 with team). Going from 4 to 18 matches moved unseen scores
  very little. v8 scores about the same on clips of matches it trained on (0.60-0.62) as the folds
  do on matches they never saw, so the model is not overfitting: what limits it is what the
  inputs can tell (sampled ball, people as dots, no pose) and how consistent Veo's own tags are.
  More Veo matches will not change that much. The next step up needs better inputs for shots and
  throw-ins, not more matches.
- The owner's own run. A whole-pitch run of RCW v Leamington 15:00-19:00 from Video Lab
  (2 December 07:10, Split) FAILED: every new analysis in Split mode had failed since 29 November
  (worker 0034830, spec 930) because the review step wrote `identities.json` and the Split merge
  refused it. Fixed in worker 9b0a3e5 (test with the real review step, seen failing). On that
  clip's re-run stage, against the 16 Veo tags the app sent with it: v5 finds 14 with 10 extra,
  v8 13 with 8 extra, every team right; goal, kick-off, both corners and 3 of 4 shots found by
  both (Leamington is a training match for both, so this is fit, not a test).
  The failed job was put back in the live queue after the deploy and completed in Split with
  v8: 13 of Veo's 16 found, every team right, 8 extra (missed two goal kicks and a shot).

## Longer training: v9, DEPLOYED (2 December 2026, 13:46)

- Cause found. `Spotter.train` runs a fixed number of optimiser steps (`--epochs`, default 300),
  each on eight random 240-step chunks, whatever the data size. Measured: the 18 matches build
  666 sequences of 1,039,386 steps, 541 optimiser steps a pass, so 300 steps is 0.55 of a pass
  (2.2 passes over the four-match set). Every model since the matches grew was
  under-trained, which is why more matches "stopped helping" and why v8 scored no higher on its
  own training matches than on unseen ones.
- Measured on centred grouped folds (5 folds over 17 matches, 3 nets, each fold model predicts
  matches it never saw), 4-minute clips decoded as live, thresholds tuned per match on the other
  matches' clips ("honest"). Pooled over the 13 matches v5 never saw / all 17, kind / kind and
  team:

  | training | 13 matches v5 never saw | all 17 |
  |---|---|---|
  | v5 as live (its own thresholds) | 0.618 / 0.498 | |
  | 300 steps (v8's recipe, like for like) | 0.636 / 0.522 | 0.629 / 0.525 |
  | 1,500 steps | 0.710 / 0.610 | 0.706 / 0.616 |
  | 4,000 steps (v9's recipe) | 0.734 / 0.632 | 0.727 / 0.633 |
  | 4,000 steps, hidden 128 | 0.723 / 0.634 | 0.718 / 0.636 |
  | 10,000 steps | 0.727 / 0.629 | 0.725 / 0.633 |

  By kind every one of the 17 matches improves from 300 to 4,000 steps (lowest gain +0.02
  AFC Birmingham, highest +0.17 Blaby and Solihull CB (2)); with team 16 of 17 do (Sutton Pumas
  0.627 to 0.609). 10,000 steps and a network twice as wide add nothing: 4,000 is where it
  levels off.
- Per kind on the same clips, 13 matches v5 never saw (Veo / app / found, F1 by kind):

  | | 4,000 steps | 300 steps | v5 |
  |---|---|---|---|
  | KICK OFF | 130 / 131 / 120, 0.92 | 130 / 129 / 109, 0.84 | 130 / 152 / 113, 0.80 |
  | SHOT | 454 / 406 / 291, 0.68 | 454 / 565 / 296, 0.58 | 454 / 510 / 287, 0.60 |
  | GOAL | 105 / 99 / 89, 0.87 | 105 / 98 / 71, 0.70 | 105 / 116 / 71, 0.64 |
  | OUT OF PLAY | 817 / 754 / 602, 0.77 | 817 / 1030 / 628, 0.68 | 817 / 1117 / 627, 0.65 |
  | GOAL KICK | 233 / 229 / 192, 0.83 | 233 / 254 / 174, 0.71 | 233 / 193 / 140, 0.66 |
  | CORNER KICK | 145 / 154 / 109, 0.73 | 145 / 189 / 98, 0.59 | 145 / 179 / 103, 0.64 |
  | THROW IN | 157 / 151 / 53, 0.34 | 157 / 202 / 57, 0.32 | 157 / 168 / 43, 0.26 |

  Every kind improves; goals most (0.64 to 0.87: 89 of Veo's 105 found with 10 extra, against 71
  with 45 extra). The app now logs about as many moments as Veo does (1,924 against 2,041; v5
  2,435). Without throw-ins, which Veo logs for only about half of those it shows, the six other
  kinds together score 0.77.
- v9 = v8's recipe and data (centred inputs, crowd rule, 18 matches, 106 windows, 3,602 Veo
  events, six nets, two randomised copies) trained for 4,000 steps (`train-moments --epochs
  4000`; 17 minutes on the MacBook). Thresholds from one joint tune over the 4,000-step folds'
  unseen clip predictions: KICK OFF 0.65, SHOT 0.9, GOAL 0.3, OUT OF PLAY 0.8, GOAL KICK 0.9,
  CORNER KICK 0.9, THROW IN 0.9. `moments-model.json` sha256 4d179aab...
- Fit against unseen, same clips, kind / team (five matches: Wolves, Boldmere, Tamworth, Sutton
  Pumas, RCW v NL): v8 on its own training matches 0.682 / 0.608; v9 on its own training matches
  0.815 / 0.767; the 4,000-step folds on the same matches unseen about 0.75 / 0.67. So there is
  now a gap between fit and unseen (there was none before): the next gains come from more
  matches, not more steps.
- Varying the training data more did not help. Same folds at 4,000 steps, one joint threshold
  tune over all 17 matches' unseen clips, kind / team: v9's recipe (two randomised copies)
  0.727 / 0.633; six randomised copies 0.715 / 0.628; ball rate, people count and zoom varied
  as well (scratch `AUG2=0.5,0.3,0.1`) 0.715 / 0.630; both 0.720 / 0.627. None kept.
- The owner's clip, RCW v Leamington 15:00-19:00 (16 Veo tags sent with the job; Leamington is a
  training match, so this is fit, not a test), end to end through the real Split path with the
  live code and v9 in a scratch folder: complete in 821 s, 18 moments, 13 of Veo's 16 found,
  every team right, 5 extra (v8 on the same clip: 13 found, 8 extra; v5: 14 found, 10 extra).
  Missed: a goal kick (the app has one 4 s later, outside the 3 s tolerance) and two shots.
  Extra: four shots and that goal kick.
- In the app: the clip was then run again through the live queue as a new job (d07249e2, a copy
  of the owner's request with a new id; the 07:10 run with v8's moments is untouched). The live
  worker completed it in Split with v9: the same 18 moments, 13 of 16 found, every team right, 5
  extra.
- DEPLOYED 2 December 13:46 as a model-only change: LaunchAgent flag `models/match-moments-v9`,
  worker code unchanged (main 3a33136 on both Macs), worker restarted, local and remote ready.
  Rollback: `models/worker-before-moments-v9.plist` (v8 flag), bootout and bootstrap.
- The default is fixed in the worker (main c0cf542, training code only, NOT deployed: spotting
  is unchanged and the live worker stays f4b26d5). With no `--epochs`, `train-moments` takes
  `training_steps()`: about eight passes over the sequences, never under 300 (4,331 for these
  18 matches; v9 was trained with `--epochs 4000`, 7.4 passes). A model now records its `steps`.
  Three tests seen failing first; worker suite 627 passed, ruff, format and project checks
  clean. The next worker deploy carries it (code digest changes, so both Macs).
- What is still weak. Throw-ins (Veo logs about half of those it shows, so they cannot align
  well). Shots against out-of-play (Veo's judgement call). The team on about one clip in five
  where the end a side defends is read wrong from a 4-minute clip (the true end is worth about
  +0.05 on the team score). Kidderminster (RMC) and Bolehall (1) score 0.45 and 0.40 with team
  against 0.74 and 0.69 by kind: their team labels are weak (kits close in colour), not the kind.

## The end a team defends, chosen with the model: DEPLOYED (2 December 2026, 21:10)

- More settings on v9's recipe first (same centred grouped folds, 4,000 steps, unseen 4-minute
  clips, honest thresholds, 13 matches v5 never saw; v9's recipe 0.734 / 0.632): each training
  window also as 4-minute clips 0.725 / 0.625; weight decay 0.01 0.716 / 0.614; dropout 0.5
  0.701 / 0.603; six nets a fold instead of three 0.725 / 0.626. None kept.
- Timing is not the problem: found moments sit a median 0.0 to 0.1 s from Veo's for every kind,
  and a looser tolerance buys little (2 s 0.688 / 0.601, 3 s 0.727 / 0.633, 5 s 0.744 / 0.647).
- Where the team goes wrong (the 4,000-step folds, 13 new matches): 205 of 1,453 kind-matched
  moments (14%). 90 of them (44%) sit in 11 of 144 clips where the whole clip is flipped, in
  three matches: Kidderminster (RMC) 3 clips, Bolehall (1) 5, Sutton Pumas 3.
- The end rule (`defended_end`: where the players stand, a kick-off line-up first) on 190
  four-minute clips of 17 matches, against the end Veo's own goal kicks and corners give for
  the half: right on 154. Reading the clip from both ends and keeping the end at which the
  model names the teams more surely (mean distance of P(own) from 0.5 where it sees an event):
  176; a line-up first and else that: 175; the model's summed event scores instead: 119. Two
  models, each scored only on matches it never saw (ten matches -> seven NL matches; the eight
  NL matches -> the other ten), both 4,000 steps. Kind / team with the rule, with the new
  choice, and with the true end: seven NL matches 0.701 / 0.611, 0.699 / 0.629, 0.701 / 0.643;
  the other ten 0.688 / 0.616, 0.694 / 0.643, 0.693 / 0.651. So the choice recovers most of
  what the true end is worth.
- Worker main e02ac2d: `choose_end` (line-up, else the surer reading, else the rule) used by
  `spot`; `step_features(w, end=)`. Five tests seen failing first; suite 632 passed. Deployed on
  both Macs 21:10 with v9 unchanged. The owner's Leamington clip (it has a kick-off) reads the
  same as before.
- Learning curve, a by-product: the ten-match model scores 0.701 / 0.611 on the seven NL
  matches where the folds' models (13 to 14 matches) score about 0.73 / 0.62 on the same
  matches. More matches still help.
- After the deploy: the owner's Leamington clip end to end through the real Split path in a
  scratch folder with the deployed code and v9: complete in 752 s, the same 18 moments. And the
  folds again (17 matches, each unseen, honest thresholds, 13 matches v5 never saw) with the
  new end choice at spotting: 0.732 / 0.650 against 0.734 / 0.632 with the rule.
- Training ends, tried and NOT kept. In 16 of 107 training windows the rule's end (which
  training also uses) is against Veo's goal kicks and corners for the half (Melton w2, RCW v NL
  w1-2, Kidderminster (RMC) w3-5, Bolehall (1) w1-3, Sutton Pumas w5-6, Bournville w4-6,
  Boldmere w2, Solihull CB (2) w1). Each window read at both ends by a model that never saw
  its match (scratch `diag_config.py`): the model's team agrees with Veo's best at Veo's end in
  almost every window (85 to 100% there), including Bournville's second half, where the
  kick-off line-up itself reads the other way. Seven windows agree poorly at either end
  (Kidderminster (RMC) w3-5, Sutton Pumas w4-5, Bolehall (1) w3 and w5): kits close in colour.
  So training on Veo's ends looked right, and it made unseen clips worse: folds trained that
  way (new end choice at spotting) 0.712 / 0.603; with the seven windows left out as well
  0.725 / 0.594; unchanged training 0.732 / 0.650. Wolves fell from 0.742 to 0.514 with team,
  Bournville from 0.673 to 0.545. Not explained. My reading: in those windows the kits as
  labelled sit at the rule's end, so forcing Veo's end makes positions and kit labels disagree
  and the model learns the kits less well. The worker change (branch
  `codex/moments-taught-ends`, e3e7e89; `end_votes`, `taught_ends`; four tests seen failing
  first; suite 636 passed) is NOT merged.
- Leaving the doubtful windows out of training instead (rule's ends, new end choice at
  spotting) is no better either: the 16 windows left out 0.721 / 0.649, only the seven
  unreliable-kit windows left out 0.723 / 0.647, unchanged training 0.732 / 0.650. Less data
  costs about 0.01 by kind and the team score does not move. No v10 was trained: v9 with the
  end choice stays the live model.

## Kits: a pair in a loud colour: DEPLOYED (3 December 2026, 00:17)

- Where the deployed set-up goes wrong on unseen 4-minute clips (the 4,000-step folds with the
  end choice, 13 matches v5 never saw; scratch `errs_clips.py`, `kinds_match.py`):
  - Timing is right (median 0.0 to 0.1 s from Veo for every kind).
  - Shots: 163 of Veo's 454 missed; 48 of them are an app out-of-play at that moment, and 66 of
    the app's 118 extra shots sit on a Veo event of another kind. That is Veo's own judgement
    call between a shot and the ball going out.
  - Plain misses with nothing near: out of play 156, shots 98, throw-ins 85, goal kicks 37,
    corners 26, kick-offs 9. Extras with no Veo event within 5 s: out of play 97, throw-ins 74,
    shots 37, goal kicks 32, corners 23.
  - Team: 164 of 1,453 kind-matched moments have the wrong team (11%), and 105 of those are in
    three matches: Bolehall (1) 49 (42% wrong), Sutton Pumas 29 (21%), Kidderminster RMC 27 (34%).
- Sutton Pumas, found and fixed. Through the second half two people in red-orange are on the
  pitch all the time (three or four long tracks, 13% of all samples, never three at once). The
  2-means over colourful tracks gave them a kit, and yellow and the dark kit fell together in the
  other. `learn_kits` (worker 761eba0) now treats a group that never has three people on the
  pitch at once (90th centile of tracks present together) as no kit, like a keeper's colour;
  leaves such groups out one after another (one pass had left a keeper's pink as the second kit
  once a pair was out); and when one kit is left takes the largest group left out as the other
  centre. Over the 18 matches the kits change in 5 of 309 whole windows and 4-minute clips, all
  Sutton Pumas second half. A ten-match model that never saw the match, same clips, as deployed:
  0.766 / 0.657 before, 0.801 / 0.772 after. Bolehall (1), AFC Birmingham, Kidderminster RMC,
  Wolves and SBITC with unseen models: unchanged to three decimals. A first version of the rule
  (a mean of under three people at once) was wrong: it dropped real kits read thinly (Wolves in
  purple, SBITC, Sutton's dark kit in the first half); the 90th centile separates them (a pair 2,
  the thinnest real kit 3 to 4).
- Folds with the fix in training and spotting (scratch `KITS=1`, tag s4000kt): 0.716 / 0.646
  against 0.732 / 0.650. Sutton Pumas 0.776 / 0.609 -> 0.785 / 0.751. But Tamworth fell from
  0.757 to 0.715 by kind, Blaby 0.743 to 0.710, Melton 0.748 to 0.713, with the same inputs,
  the same spotting code and at most two changed windows among their fold's training windows.
  So two fold runs of one recipe differ by about 0.015 pooled and up to 0.04 on a match. The
  same holds for the runs judged "not kept" on 2 December (0.712 to 0.725 against 0.732): none
  beat the recipe, and none is shown to be worse by a margin that means much. A change this
  size is judged with one model before and after on the same clips, as above. No v10.
- Not fixable from the kit split:
  - Bolehall (1): both kits read yellow. In the first half 84% of the colourful samples are one
    yellow family (a 114 to 125, b 177 to 210) and the colour follows the place on the pitch
    (bright at one end, dark amber at the other), not the team; in the second half the two kits
    are 25 apart and split.
  - Kidderminster RMC: half the on-pitch samples read white (L 242, no chroma, nine to twelve
    people at once), a third pink and a tenth purple. Counting purple with pink as one team made
    it worse (0.463 -> 0.297 with team). My reading, not proved: pink and purple are the two
    teams and the white is both teams' shirts over-exposed. Everyone white counts as the other
    side, so the team inputs are wrong for many players.
  - Looked at the footage (3 December, stills cut from the stored renders and deleted after):
    Bolehall (1) is a true shirt clash, both teams in yellow shirts (one with green shorts, one
    with blue sleeves and shorts), and some players in orange bibs. Kidderminster RMC is orange
    against RCW's yellow and black in hard low sun: on the panorama 70 to 90% of the pixels of a
    sunlit shirt have a channel at its limit, so an orange shirt's median reads (218, 138, 140)
    and a yellow one (212 to 252, 127 to 131, 129 to 138), both nearly white; the most colourful
    40% of the pixels are only about 12 apart. The colour is not in the picture, so a better
    statistic in the whole-pitch run would not recover it. The shirts cannot tell these two
    matches' teams apart; shorts colour (Bolehall) would be a new input, not started.
- A decode that lets a weaker moment stand when its partner in the game is there (a shot with
  the ball going out or a goal kick or corner after it, an out-of-play with its restart, a
  restart with its out-of-play) was tried on the saved unseen predictions and adds nothing, even
  with its bars tuned on the test clips themselves (0.735 / 0.653 -> 0.733 / 0.652; 33 more
  shots found for 98 more logged). Veo logs an out-of-play within 3 s of 275 of its 662 shots,
  so most "shot read as out of play" cases are a shot the model scored under its threshold
  beside an out-of-play it found, not a confusion. The scores limit this, not the decoder.
- No unread footage: the analysed windows cover 906 of the 909 minutes of play in the 18
  matches (scratch `coverage.py`). More training data means more Veo matches: owner decision
  027, open; no further Veo reads until it is answered.

## Limits (say these with any number)
- v9 (2 December): 18 matches, 10 RCW in yellow and 8 NL, all Veo cameras; its unseen numbers are
  grouped folds of the same recipe, since v9 itself trained on every match. The text below is from
  the four-match model.
- Four RCW matches, all with RCW in yellow, all one Veo camera: unseen numbers are each match left
  out of training in turn. v4 itself is trained on all four, so no match is left to test it unseen.
  A match where RCW wear another kit falls back on the kit taught in Video Lab for the team labels,
  but the model's inputs still take the kit nearer yellow as ours.
  Before decision 022 (one match only):
  First unseen-match check (29 Nov, v2, the 3-min TFA Lions window above, RCW's yellow as own):
  F1 0.20 on kind, 0.10 with team against Veo's 10 events there (shot 1 of 2, goal kick 1 of 1,
  out of play 0 of 4; two goals and two kick-offs Veo does not have). v3 on the same window: 0.50 /
  0.50 (shot 1 of 2, out of play 2 of 4, goal kick 1 of 1, corner 1 of 1; no phantom goals, every
  hit with the right team). Ten events is a small test: other matches need Veo reads (decision 022).
- Veo's events are Veo's own AI, not ground truth. Veo logs about half the throw-ins it shows, so
  throw-ins cannot align well; shots versus out-of-play is Veo's judgement (15 of the spurious
  shots sit on a Veo out-of-play).
- The second half scores lower (about 0.55); its windows are fewer and longer, and calibration
  shifts between halves.

## Open questions (provisional default in use)
1. More matches: no longer the main lever (2 December: 4 to 18 matches moved unseen scores by
   about 0.02; every cached Veo match with team events is now read). Earlier text:
   More matches: still the main lever, now with diminishing steps (learning curve above).
   Each further Veo match needs its panorama (~3.7 GB of Veo reads, read only) and about 5 hours
   of whole-pitch analysis (six windows, live tracker; the MacBook can take half). Default: the
   four matches decision 022 allowed; any other needs its own yes (decision 025).
2. Teams at analysis time: default "own" = the larger kit, mapped in the lab by taught kits.
3. Video Lab shows the model's moments instead of the pitch-read tags on runs that have them.
4. Ends on short clips: a 3 to 4 minute clip without a kick-off can get our end wrong (see the
   slice test; the team then flips for the whole clip). Possible fixes, both product choices: the
   owner sets which end we defend per half once per match in Video Lab (carried to every clip of
   it, like the team setup of decision 021), or the worker remembers each half's end across clips
   of one match. Default: each clip decides alone, as now.
5. Remote mode: ANSWERED 2 December (worker 787e1eb, live as main f4b26d5). A whole-pitch run with execution
   Remote wrote no `match_moments.json`: the whole job goes to the MacBook, which holds no
   moments model. Now the mini spots the moments itself on the result the MacBook sends back,
   before that result is published (`veo_pitch.add_moments` from `RemoteNode.job`). The model is
   not copied to the MacBook: one model on one Mac for every mode, and no change to the synced
   model set. Test seen failing first: a Remote job through the real node task gets the same
   moments file, byte for byte, as the same job on This Mac. On real data a copy of a result the
   MacBook made in Remote mode (NL v Solihull CB (1), window 1) gained 62 moments from v8 in 12 s.
   Limit: in Remote the panorama detections are the MacBook's, so moments can differ a little
   from a run on the mini.
   The 64 MB review bound seen with it ("fails on This Mac, completes through the MacBook") was
   not a difference between the Macs. Of 115 scratch training windows, the 13 with over 19,000
   player views failed (Bournville, Solihull CB (2), AFC Birmingham: 4,166 to 6,026 tracklets in
   8 to 10 minutes) and the 102 with up to 16,399 completed, on either Mac; those three matches
   happened to run on the mini. Solihull CB (2)'s earlier failures on the MacBook "70 to 80
   minutes in" were most likely the same bound, read on the mini as a connection error (not
   proved: the node keeps no traceback). The review step now keeps fewer views a track (6 down
   to as few as 1) when six each would pass the bound, and says so in
   `review_preparation.views_per_track`. Checked on one failed window (AFC Birmingham window
   2, 19,155 views at six each; clip cut again with the job's own sha256): the live code raised
   the same error, the fix completes with four views a track and a 54.5 MB file.
