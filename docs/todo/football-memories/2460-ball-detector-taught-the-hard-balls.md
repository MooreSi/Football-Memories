# 2460: the ball detector taught the balls it misses

**Status:** LIVE for new matches 31 December 2026 (worker restarted 22:10, ball model ball-v3a-1920, tree e913ba60...). Published matches: ball search with it running (rule 87).
**Sensitive:** no. Analysed runs only. Pictures of children stay in the research folder, never in the repo.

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
