# 2460: the ball detector taught the balls it misses

**Status:** trial running 31 December 2026; nothing live changed, `detector.json` untouched.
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
- Round A: running.

Tools and data: `~/Football-Memories-Workspace/research/ball-2460` on both Macs (the MacBook copy has the training venv `.venv`;
Core ML export needs the mini's `research/Football-Ball-Model/.venv`, torch 2.7: the MacBook's torch 2.16 breaks coremltools 9).
