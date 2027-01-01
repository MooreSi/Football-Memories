# 2460: the ball detector taught the balls it misses

**Status:** HELD BACK 1 January 2027. Live for new matches 31 Dec 22:10 to 1 Jan 15:00 and applied to all 48 published parts, then
put back everywhere: on film the passes it led to were worse (see "Passes on film"). ball-v2 is live again; the round A files are kept
beside the old ones (`*.after-2460.json`, `models/detector.json.after-2460`) for when the pass and ball-won weights learn the new ball.

Owner, 31 December 2026: item 1 of the weakest figures (the ball drawn in the wrong place about 1 moment in 5, spec 2010 truth frames).

## Where the misses come from

On the 335 settled held-out frames (Leamington, Cropredy, Easington; spec 1300), 125 of the 160 balls the live path misses were
never sighted by the detector at all, and a zoomed second look at 0.15 still found nothing for 120 of 301 balls. The path cannot
follow what is never seen: the detector is the place to work. Misses read on film: in a keeper's hands, half hidden at a player's
feet, blurred, in the air.

## Labels

480 frames from five matches that are not in the test set (`label/prep.py`, seeded), read by eye in eight groups with zoomed crops
(`label/READER.md`, `zoom.py`): the match ball, spare balls, or why none (hidden, out, no game). 150 frames with any unsure ball are
left out of training. `build.py`: ball-v2's own training data (ball-v1 public plus ours-v1 twice) plus three 640 px tiles round each
sure ball (290 frames) and one tile of each frame with no ball (40).

## Fine-tune (MacBook, ball-v2's recipe)

From ball-v2's weights, 3 epochs, imgsz 1024, batch 8, freeze 10, mosaic 1, scale 0.5, seed 2460. Round A used the first 321
frames read (218 with a sure ball); round B all 480.

**Model alone (PyTorch at 1920), held-out 335 frames, 301 balls:**

| | Found at 0.15 | at 0.25 | at 0.40 (live cut) | Other boxes at 0.40 |
|---|---|---|---|---|
| ball-v2 (live) | 148 | 134 | 111 | 49 |
| Round A | 186 | 168 | **145** | 54 |
| Round B (all labels) | 189 | 164 | 125 | 36 |

Round B is more cautious, not better: at 0.25 and 0.40 it finds fewer balls and gives fewer false boxes (at 0.15 it is level). Round A goes to the path test.

**The worker's whole detector** (`CoreMLDetector.ball_candidates`: the general model's balls at 0.5 beside the ball model at 0.4,
Core ML at 1920x1088; `eval_cml.py`):

| | Found at 0.15 | at 0.25 | at 0.40 | Other boxes at 0.40 |
|---|---|---|---|---|
| Live (ball-v2) | 180 | 176 | 175 | 154 |
| Round A | 202 | 197 | **183** | 167 |

The general model already finds many of the balls ball-v2 misses, so the gain through the whole detector is 8 balls, not 34.

## Whole ball paths (spec 1510's rule: frame scores have misled before)

The worker's own search (`ball_chains.find` with `CoreMLDetector`, `chains_arm.py`) on all 17 parts of the three held-out matches,
the app's own choice of match ball (`scripts/lab-ball-path.mjs`, from a clean copy of the pushed frontend in `fe/`, because the shared
checkout had another session's unfinished edits), against today's path from the saved live chains (`tools/paths.py base`).

- **Control:** the same search with the live config (`cfg-v2.json`, models from the MacBook's store) on Cropredy part 267baa3f
  reproduced the live path on 99.6% of 1,948 moments (0.3% only live, 0.1% only the control).
- **Judging rule fixed before any round A path was looked at** (`out/RULE.md`, the same rule as spec 1510).

All 17 parts, 66,152 searched moments:

| Kind of moment | Share | |
|---|---|---|
| Both show the ball in the same place | 59.9% | |
| Both show one, in different places | 3.5% | |
| Only live shows one | 3.5% | |
| Only round A shows one | 10.4% | |
| Neither | 22.7% | |

Round A shows a ball on 73.8% of moments, live on 66.9%. Spec 1510's rejected model changed far more (7.4% apart, 6.6% only live, 18.5% only it).

**Blind verdicts** (144 moments, 48 of each kind that differs, 16 a match; arms hidden behind A and B in random order; three readers, the
assistant's, not the owner's; `out/answers-*.jsonl`, scored by `tools/score.py`):

| Kind | Live's ball | Round A's ball |
|---|---|---|
| Apart | match ball 6, not a ball 26, spare 9, can't tell 7 | match ball 14, not a ball 14, spare 8, can't tell 12 |
| Only live | 16, 21, 5, 6 | |
| Only round A | | 25, 14, 3, 6 |

**Weighted back, per 100 moments: right +4.7 (95% range +3.0 to +6.2), wrong +1.0 (-0.7 to +2.7).** Cropredy right +5.1, wrong +0.5;
Easington +4.3, -0.3; Leamington +4.5, +3.0 (-0.9 to +6.7). **Passes the rule**: right up, wrong not up, no match clearly worse.

**Alarms** (spec 1300's proxy, live then round A): ball far from where the camera aims 12.7% / 9.3% (Easington), 5.7% / 6.4%
(Cropredy), 20.1% / 18.0% (Leamington); jumps in ten minutes 13.1 / 9.8, 3.3 / 3.3, 11.9 / 12.8.

What is still wrong on both: cones and marker discs, boots and socks beside the ball, leaves, the round "Russell" sign on the fence at
the turf ground, spare balls in warm-ups. The judged moments include warm-ups before kick-off.

## Live

`~/Football Video Analytics/models/detector.json` `ball` and `classic_ball` point at `models/ball-v3a-1920.mlpackage` (thresholds
unchanged, 0.4 and 0.5); worker kickstarted, local and remote ready; the model keeper copied it to the MacBook (store e913ba60...).
**Rollback:** restore `detector.json.before-2460`, kickstart the worker.

**Limits:** judged by the assistant, not the owner. Round A learnt from 218 frames; round B (all 480) was more cautious, not better.
Three held-out matches, all whole-pitch Veo. Not measured on Hudl.

Tools and data: `~/Football-Memories-Workspace/research/ball-2460` on both Macs (the MacBook copy has the training venv `.venv`;
Core ML export needs the mini's `research/Football-Ball-Model/.venv`, torch 2.7: the MacBook's torch 2.16 breaks coremltools 9).

## Published matches (rule 87, 1 January 2027)

**Ball chains.** The round A ball search ran on all 48 published parts on the MacBook (`rows-v3p/`, people kept, because the gap fill reads
their poses: a first run without them gave 0 posed rows). `tools/rechain.py SRC DETECTOR RESULT ROWS --backup 2460` then calls the worker's
own `ball_chains.add` (chains, summary, manifest, bundle, gap fill) with the age group the part's live run used (the old summary's
`ball_fill.age_group`; the sample ids of published parts are not in samples.json). Control: the live detector's rows through the same tool
gave 324 chains against the live 327, gap fill 190 gaps against 197, posed rows equal. Every part checked after: round A named, every manifest
file's hash right, backups `*.before-2460.json` (ball_chains, ball_fill, summary, manifest).

**Downstream worker outputs are not rebuilt**: `match_moments.json` (moments, shots, trained `strikers`), squad tracks and the namer still hold
what the old ball gave. Redoing `strikers` alone with the new chains (`tools/restrike.py`, nothing written) changed one top name of seven shots
on Sutton's goal part and fixed nothing.

**Library versions** (refresh-2440 `go.sh b2460 origin/main`, 07ad3536): goals unchanged on all eight matches, possession moves up to 3 points,
passes 493 gone / 613 new, balls won 177 / 219, crosses 41 / 35, six shots moved. Written with backups `library_analytics.before-2460.json`.
Scorers on the page code (copy of spec 2560's checker in `scorers/`): against the 46 goals with a film answer (`rebounds-1970/truth.py`) old
and new both 46 right. Two goals outside that table changed: **Sutton 32:03** (part 840b at 192.0 s) went from shirt 7 to 9; on film the
player in the box the old answer named strikes it at 191.3 s and his shirt reads 7 (`shotlook/sutton2.jpg`), so 9 is wrong.
**Studley 41:22** (part 40fd at 561.0 s) lost its scorer: the new detector misses the ball in flight after the long shot and marks a boot at the
striker's feet, so the ball is next seen by a player at the goal mouth with no shirt read (the film table marks this goal unclear).
Both parts' library versions were put back from the backups (the refreshed ones kept as `library_analytics.b2460-held.json`); all 51 goals
have a scorer again and every score is the same as before. Video Lab on those two parts already uses the new chains.

**Hazard found:** the storage tidy (spec 2270) moved three mini parts to the share while they were being refreshed. A run on the mini path then
writes into a folder that no longer exists. Refresh published parts where they will be (the share), or check the folder still exists.
The harness's MacBook copies (`refresh-2440/rt/jobs`) of moved parts must be removed or the page reads the old files.

## Passes on film, and why it was put back

The pass weights (spec 2520) learnt the old ball's paths. Blind cards (`passes/`, 72 cards, two subagent readers, 2 unreadable; strict:
passer and receiver both seen and both in the claimed kit): of 24 passes the refresh **removed**, 13 were right; of 24 it **added**, 8
were right; changed passes old 5 / new 9 of 22. Scaled to the 145 removed and 265 added: right passes about the same (+9), wrong passes up
about 110. Passer alone: removed 17 of 24 right, added 12 of 24. Most answers were marked unsure; the direction is clear, the size is not.

So on 1 January, 15:00: all 45 refreshed library versions put back (`tools/unwrite.py`, refreshed copies kept as
`library_analytics.b2460-held.json`); ball chains, gap fill, summary and manifest of all 48 parts swapped back (`tools/swap.py back`,
every manifest hash checked; the round A set kept as `*.after-2460.json`); `detector.json` put back to ball-v2 (round A kept as
`detector.json.after-2460`) and the worker kickstarted while idle. Control: today's page code (07ad3536) on the restored files gives
exactly the served library versions on all 48 parts. All 51 goals have their scorer.

Also cleaned: `ball_chains.add` wrote a 0.5 to 1.5 GB `bundle.zip` into 30 share parts that had none (downloads are off for published
parts), 32 GB in all, none in a manifest: removed. Its manifests also listed every backup file in the folder.

**To use round A:** teach the pass weights (and `wonWeights.json`, spec 2530) on candidates built from the round A chains, re-judge on
blind cards, then `tools/swap.py forward --write`, restore `detector.json.after-2460`, refresh the library versions and check scorers
(the Studley and Sutton goals above). Saves were not re-scored: `saves-1450/fit2.py` reads features cached in spec 1440, and published
saves come from `match_moments.json`, which this did not rebuild.
