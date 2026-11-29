# 900: Match moments from whole-pitch Veo runs, aligned with Veo's own events

**Status:** Shipped to admin 29 November 2026 with spec 880's Video Lab part (owner: "start the
Video Lab part and deploy it"); model v3 deployed the same day (worker bf2db20 on both Macs,
`--moments-model models/match-moments-v3`), gateway match-moments-7957037, app released to admin.
Owner goal: "run an analysis on the new code, use RCW vs
Leamington ... complete once the app's analytics moments align with Veo's moments ... keep going
until your model is developed and training/weights aligns with this."
Code: worker main bf2db20, gateway main 7957037, app main (codex/match-moments-lab merged).
Every new whole-pitch run on the mini gets `match_moments.json`; Remote runs do not.
**Sensitive:** no new Veo request (the analysis used the Leamington renders spec 870 saved on
28 Nov); no credential, session or library change. Training on more matches would need their
panoramas from Veo: an owner decision (see Open questions).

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

## Limits (say these with any number)
- One match, one camera, one pitch: held-out windows of the same match, not other matches.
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
1. More matches: the main lever now is training data. Each further Veo match needs its panorama
   (~3.7 GB of Veo reads, read only) and about 2 hours of whole-pitch analysis on the mini.
   Default: Leamington only until the owner says which matches may be read.
2. Teams at analysis time: default "own" = the larger kit, mapped in the lab by taught kits.
3. Video Lab shows the model's moments instead of the pitch-read tags on runs that have them.
