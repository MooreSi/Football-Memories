# 1120 Ball predictor: PROGRESS

**Shared status log. Any agent picking up a task updates this file.**

_Last updated: 2026-12-06 16:35, 010 nearly done (held-out sources found, spares marked); 020 and 030 data built and checked, training queued on both Macs._

## Status key
`not started` / `in progress` / `blocked` (say why) / `done` (date + commit)

## Overall
- Offline trial: done 7 Dec 2026. No part beats today's ball path at picking the ball; the filter with facing rays and posture halves gap-fill error from 2 s on. Nothing goes live.
- Gates: no real-money surface. Tests first for the filter and ray map (pytest, offline tools).

## Tasks

| Task | Status | Owner | Notes |
|---|---|---|---|
| [010 data and pose](010-data-and-pose.md) | done | 6 Dec | pose size measured (table below); poses on all rows (`tools/t1120_pose_all.sh`); truth for all 27 windows; spares marked (`tools/t1120_spare.py`); held-out sources found and mined, every held-out frame decodes to its saved jpg (`tools/t1120_heldout_align.py`); held-out poses queued (`tools/t1120_heldout_pose.sh`; Stoke's other two row offsets `tools/t1120_heldout_pose2.sh`) |
| [020 posture model](020-posture-model.md) | done (no gain) | 7 Dec | posture-m done (val top-1 0.398 / top-5 0.844, best epoch 5, early stop 11) and scored (below): no better than posture-s or the keypoint MLP; posture-s scored: bearing signal, no gain over keypoints; crops built (`tools/t1120_posture_build.py`, painted + decoys, checked by eye); 98,771 train / 5,696 val crops from all 27 windows; posture-s training on the mini, then m (`tools/t1120_posture_queue.sh`); keypoint MLP ablation and held-out scorer written |
| [030 neighbour detector](030-neighbour-detector.md) | done (no gain) | 7 Dec | twin scored: same balls, more false picks (below); 5-channel model done (10 epochs, 6.6 h, val mAP50 0.874) and scored on held-out (below): 71 balls against ball-v2's 79 on the same path, Wolves 9 against 19; twin training on the MacBook since 00:37 (`tools/t1120_n5_score.py` scores it when done); crops built (13,697 train / 996 val); 5-channel model training on the MacBook since 17:53 (about 40 min an epoch), then the twin there (`tools/t1120_twin_after.sh`; moved off the mini, where posture s and m take over 12 h), 10 epochs each |
| [040 facing rays](040-facing-rays.md) | done | 6 Dec | `tools/t1120_rays.py`, 4 tests seen red, break-checked (raw sum instead of sum-less-top fails 2); held-out: keypoint rays rank the ball's cell 376 of 8,160 (median) against 3,150 from players' places (below) |
| [050 particle filter](050-particle-filter.md) | done | 5 Dec | `tools/t1120_pf.py`, 7 tests seen red; over 20 seeds 6 pass 20/20, the cone test 16/20 (see open) |
| [060 fusion and scoring](060-fusion-and-scoring.md) | done (gap fill only) | 6 Dec | `tools/t1120_fuse.py`; first held-out scores below: gap fill gains, ball picking does not |

## Decisions log
- Run without questions; defaults recorded in the README (owner, 5 Dec 2026).
- Owner, 6 Dec: "You can also use the Mac mini to split the workload". Footage stays on the MacBook
  (mini disk 94% full): it packs each window's frames losslessly (`tools/t1120_sample.py`, PER 0), the
  mini pulls, runs and deletes. Mini jobs at nice 20 (background QoS made SAM 3.2x slower).
- Pose: top-down, YOLO26-L COCO persons then YOLO26-L pose on 384 px crops (table below) (6 Dec).
- Filter control = today's path as a filter: no physics, re-seeded each step at any detection reachable at
  35 m/s since the last supported sighting (gate widens with time). A pure random walk could not even
  follow the observed ball, so it was no control (5 Dec).
- Filter estimate = dominant mode's main hump (mean shift, 2 m kernel), not the whole-cloud mean: the
  mean of "rising" and "rolling away" lies on neither. Spread and "lost" stay the whole cloud's (5 Dec).
- Resampling jitter on velocity is 1 m/s^2 x step (was a fixed 0.3 m/s, which let a roll fake gravity) (5 Dec).
- Bug fixed: at start, the "held" third with no player near became all roll (2:1 prior over flight);
  it now splits evenly (5 Dec).

## Pose size (task 010, 6 Dec, 200 frames, 8 per train window; reference YOLO26-L COCO persons at 0.5, imgsz 1280: 2,974 persons, 514 under 60 px)

Whole frame, imgsz 1280, conf 0.25: every size found 13-16% of the reference persons and almost none
under 100 px tall (one frame: 15 reference persons 50-187 px; L-pose found 1). The spec's plan of
pose on the whole frame does not work on these wide shots. Top-down instead: each reference person cut
square at 1.6x its longer side, pose on the crop; "placed" = a shoulder and an ankle at 0.5 or more,
shoulder in the box's top part and ankle in its bottom quarter. ms per person on the mini (M4, MPS).

| crop, conf | size | found | all placed | under 60 px placed | ms/person |
|---|---|---|---|---|---|
| 256, 0.25 | n / s / m / l / x | .936 / .869 / .711 / .545 / .442 | .910 / .836 / .681 / .517 / .423 | .819 / .732 / .447 / .354 / .243 | 6 / 6 / 10 / 11 / 20 |
| 256, 0.05 | n / s / m / l / x | .960 / .954 / .915 / .840 / .698 | .926 / .918 / .879 / .806 / .673 | .870 / .870 / .770 / .710 / .512 | 7 / 7 / 11 / 12 / 22 |
| 384, 0.05 | n / s / m / l / x | .958 / .959 / .960 / .964 / .963 | .921 / .917 / .923 / .930 / .930 | .850 / .862 / .870 / .899 / .891 | 8 / 10 / 21 / 25 / 47 |

Rule (smallest within 2 points of the best on both shares): L at 384 (best .930 / .899; n at 256 is
2.9 points short on small players). Larger models need the larger crop: at 256 they lose confidence.

## 010 findings (6 Dec)

- Held-out sources (each saved frame matched at the squared error spec 1000 recorded): RCW
  `samples/veo-03964514...mp4` (30000/1001, constant), Stoke `samples/hudl-5b0125cf...mp4` (25
  nominal, 24.50 average: decode order), Wolves `samples/hudl-1e923280...mp4` (60, constant). The
  240 s Stoke run (`hudl-5097091d`) holds only the first 12 held-out frames; the 600 s sample holds
  all 31. Rows mined with spec 990's detector pair (YOLO11-L COCO + ball-v2) on the mini
  (`rows-heldout/`); every RCW held-out frame lies on a row; Wolves (60 fps, step 8) has 30 of 60 on
  the grid from 0, the other 30 on a second grid from frame 4 (`wolves4`).
- Spares: the first rule (still, surely seen, every sighting over 3 player heights from every posed
  person) gave 7 chains. Of 12 sampled rows by eye: 3 a resting ball by a goal or on the pitch, 5 a
  portable goal's wheel, 2 an object a spectator held over the fence, 1 a speck in a tree, 1 a ball set
  down beside a keeper the person pass missed (could be the ball in play). Added: the chain must last
  4 s (that one lasted 3.5 s). One chain is left (a goal corner, wheel and resting ball). Spares are
  only negatives (never truth), so wheels and specks among them do no harm; there are few.

## 020 and 030 data checks (6 Dec)

- Posture crops: painting the ball out leaves a smudge a model could learn as "the ball was here".
  Every crop now gets the same smudge at 2 random places too (decoys). 24 painted crops by eye: no ball
  visible, three alike smudges each; control: the same 24 unpainted all show the ball. 22 windows
  built: about 87,000 crops (at_feet about 5 %, far capped at 2 a row).
- Classifier augmentation keeps bearings true: no flips (bin 0 would become bin 4), no RandAugment
  (rotation, shear), crop 85-100 % of the area.
- 5-channel crops: OpenCV writes at most 4 channels a page, so the TIFF holds 5 grey pages, which
  Ultralytics' `imread` stacks into 640 x 640 x 5 (checked). Ultralytics applies HSV jitter only to
  3-channel images, so both the 5-channel model and its twin train with colour jitter off.
- Alignment, 12 sure balls on panning rows (nl-bournville-w0): median |t - warped neighbour| 1-2 grey
  levels against 3-9 unwarped (control); lines, goals and fences cancel; the ball stands out (29-181 at
  the ball; the low ones are a ball at a player's feet). One "sure" truth on that sheet sat on a yellow
  disc cone: the cone check now drops any truth point, not only SAM's.

## 020 and 040 first held-out scores (6 Dec, posture-s)

Held-out: 54 frames with one in-play ball and poses (Stoke's 15 frames off the row grid wait for
`tools/t1120_heldout_pose2.sh`), 1,181 players. `tools/t1120_posture_eval.py`, `tools/t1120_rays_eval.py`.

- posture-s (YOLO26-S-cls, 160 px): early stop at epoch 11, best epoch 5, val top-1 0.366 / top-5
  0.817. It overfits fast (98,771 crops but only 27 windows' worth of players).
- Per player, the 18 classes: posture-s top-1 0.384, top-3 0.677; the keypoint MLP 0.378 / 0.721.
  Both are below "always far" on top-1 (0.493: half the held-out players are more than 6 heights
  from the ball). at_feet: posture-s precision 0.197, recall 0.483 (14 of 29); the MLP 0.364 / 0.138.
- Bearing, on the 570 players 0.5 to 6 heights from the ball (best ring class's bin): posture-s
  0.404 exact, 0.718 within one bin; the keypoint MLP 0.423 / 0.712; the training prior 0.282 /
  0.482 (chance 0.125 / 0.375). There is a direction signal, and the image adds nothing over the
  17 keypoints.
- Facing map (040), rank of the ball's 16 px cell among 8,160 (1 = top), median over 54 frames:

  | Rays from | Median rank | Top 1 % | Top 5 % | Same rays shuffled between players |
  |---|---|---|---|---|
  | uniform bearings (players' places only) | 3,150 | 0.000 | 0.056 | - |
  | head keypoints (nose against ears, left or right) | 616 | 0.185 | 0.426 | 968 |
  | keypoint MLP | 376 | 0.111 | 0.463 | 1,185 |
  | posture-s | 1,574 | 0.037 | 0.056 | 2,407 |

  Keypoint rays point at the ball: the ball's cell sits in the top 5 % on 46 % of frames against
  6 % from players' places alone. posture-s's rays are much weaker although its per-player bearing
  is about as good; neither keeping its at_feet players nor scaling each player's weights to 1
  changes that (1,644 and 1,542). Provisional choice for 060: rays from the keypoint MLP, the head
  rays as a second term; posture-m (training) is scored the same way when it ends.
- Caveat: 54 frames; these held-out frames are the 060 test set too, so nothing here is tuned on
  them beyond the two probes named above.

## 030 first held-out scores (7 Dec, 5-channel model)

`tools/t1120_n5_score.py`: each held-out frame decoded with the frames one row step before and after
(RCW 4, Stoke 3, Wolves 8), the 5-channel input built as in training, whole frame at imgsz 1920,
scored beside yolo11l as `t1080_ball_score`. ball-v2 run through the same path is the fair control
(the saved live rows give 82 / 59 at 0.40).

| Detector (beside yolo11l) | Thr | RCW M/F | Stoke M/F | Wolves unseen M/F | Total M/F |
|---|---|---|---|---|---|
| ball-v2, same path | 0.40 | 41 / 28 | 19 / 24 | 19 / 10 | 79 / 62 |
| ball-v2, same path | 0.50 | 41 / 21 | 19 / 21 | 19 / 9 | 79 / 51 |
| 5-channel | 0.40 | 42 / 22 | 20 / 26 | 9 / 13 | 71 / 61 |
| 5-channel | 0.50 | 42 / 21 | 20 / 22 | 9 / 13 | 71 / 56 |

Level on RCW and Stoke, far worse on Wolves (the 8-frame step there is the widest; the warp may
blur a fast ball into the neighbours). Not yet separated from the recipe: the 3-channel twin, same
crops and epochs, says whether the neighbour frames or the training set is the cause.

## 060 first fused scores (6 Dec; Stoke 12 of 31 frames until its offset poses land)

`tools/t1120_fuse.py`: each target gets a 5 s run-in of the filter (050) over the mined rows, in the
shot's steadied picture; evidence = detector (live pair; a detection still for 2 s counts a tenth:
on TFA a resting ball seen every row otherwise held the filter) x at_feet (1 + A_HELD P(at_feet)
near feet) x facing (1 + A_FACE map / max), probabilities from the keypoint MLP. Shown: the
estimate unless lost, snapped to the row's detection within 1 m. "today" = the filter with physics
off (the jump-gated path in filter form): the app's own path (`frontend/scripts/lab-ball-path.mjs`)
needs a full analysis run, and only Wolves has one, so it is not the baseline here.

Weights fitted on TFA only (gap test, 120 sure targets; grid 0 / 1 / 3 / 10 / 30): A_HELD 10,
A_FACE 3. TFA medians (px) with 0.5 / 1 / 2 / 3 s of detections hidden: physics alone 185 / 426 /
549 / 891; chosen 159 / 197 / 214 / 248; last seen 147 / 243 / 372 / 608.

Held-out, at each labelled frame (M = ball in play shown; wrong = shown more than max(12 px, 3 ball
widths) from the M label, or shown with none labelled):

| Variant (lost past) | RCW M / wrong / shown | Wolves (before 118 s) M / wrong / shown |
|---|---|---|
| today (6 m) | 28 / 8 / 35 | 12 / 6 / 16 |
| physics (6 m) | 26 / 23 / 49 | 13 / 15 / 26 |
| + both (6 m) | 20 / 34 / 54 | 10 / 26 / 35 |
| + facing (1 m) | 21 / 4 / 25 | 10 / 10 / 18 |
| + both (1 m) | 19 / 8 / 27 | 13 / 10 / 21 |

The 2 m and 1 m rows are a sweep on these frames (a curve, not a fitted setting). No variant beats
today on both found and wrong; the filter mostly adds wrong showings where the detector saw nothing.

Gap fill against the M labels, median px at 0.5 / 1 / 2 / 3 s hidden (RCW n 42, Wolves n 17-21):
- RCW: + both 153 / 208 / 226 / 273; last seen 134 / 243 / 541 / 692.
- Wolves: + both 78 / 92 / 99 / 123; + at_feet 45 / 114 / 124 / 147; last seen 109 / 201 / 234 / 365.

Reading so far: the fused filter is a gap filler (2 to 3 s gaps at a third to a half of last
seen's error), not a better ball picker. Pending: Stoke whole, posture-m, the 5-channel detector.

## 060 with Stoke complete (7 Dec; all 31 Stoke frames on a posed grid, weights still 10 / 3 from TFA)

Stoke at each labelled frame (M found / wrong / shown) and gap fill (median px at 0.5 / 1 / 2 / 3 s):

| Variant | 6 m lost: M / wrong / shown | 1 m lost: M / wrong / shown | Gap fill 6 m | Gap fill 1 m |
|---|---|---|---|---|
| today (physics off) | 11 / 8 / 18 | 0 / 0 / 0 (shown only through the filter) | 205 / 357 / 334 / 367 | same |
| physics | 7 / 20 / 25 | 7 / 15 / 22 | 367 / 430 / 438 / 647 | 107 / 374 / 511 / 611 |
| + facing | 9 / 20 / 27 | 9 / 13 / 22 | 69 / 116 / 252 / 456 | 60 / 207 / 285 / 268 |
| + both | 7 / 24 / 30 | 8 / 13 / 21 | 263 / 271 / 281 / 194 | 62 / 107 / 273 / 282 |
| last seen | | | 144 / 149 / 401 / 535 | same |

RCW and Wolves unchanged from the table above (same frames). With Stoke complete the picture holds:
fused ball picking finds fewer balls than today and shows more wrong objects on all three matches;
gap fill beats last seen from 2 s on (Stoke + both 273 / 282 px against 401 / 535 at 1 m lost),
not at 0.5 to 1 s on Stoke, where last seen is already 144 / 149 px.

posture-s with Stoke complete (69 frames, 1,495 players): top-1 0.360 (always-far 0.518), bearing
exact / within one bin 0.377 / 0.696 against the prior's 0.272 / 0.484; keypoint MLP 0.395 / 0.681.

## 020 and 040 with posture-m (7 Dec, 69 held-out frames, 1,495 players)

| Model | top-1 | top-3 | at_feet P / R | Bearing exact / within 1 | Ray rank (median of 8,160) | Ray top 5 % |
|---|---|---|---|---|---|---|
| prior | 0.106 | 0.695 | | 0.272 / 0.484 | | |
| always far | 0.518 | 0.695 | | 0.272 / 0.484 | | |
| uniform rays | | | | | 3,025 | 0.058 |
| head keypoints | | | | | 803 (shuffled 1,104) | 0.362 |
| keypoint MLP | 0.357 | 0.714 | 0.33 / 0.11 | 0.395 / 0.681 | 471 (shuffled 984) | 0.420 |
| posture-s | 0.360 | 0.667 | 0.23 / 0.50 | 0.377 / 0.696 | 1,575 (shuffled 2,264) | 0.087 |
| posture-m | 0.345 | 0.647 | 0.31 / 0.58 | 0.387 / 0.708 | 1,740 (shuffled 2,444) | 0.087 |

The bigger image model does not help: the bearing signal is the same, and its rays point worse than
the 17 keypoints through a small MLP. The posture image models only add at_feet recall.

## 030 twin (7 Dec, 3-channel, same crops and 10 epochs; val mAP50 0.826 against the 5-channel's 0.874)

| Detector (beside yolo11l) | Thr | RCW M/F | Stoke M/F | Wolves unseen M/F | Total M/F | unlabelled picks |
|---|---|---|---|---|---|---|
| ball-v2, same path | 0.50 | 41 / 21 | 19 / 21 | 19 / 9 | 79 / 51 | 0 |
| 3-channel twin | 0.50 | 42 / 21 | 20 / 30 | 9 / 13 | 71 / 64 | 15 |
| 5-channel | 0.50 | 42 / 21 | 20 / 22 | 9 / 13 | 71 / 56 | 4 |

The neighbour frames cut false picks (Stoke 30 to 22, unlabelled 15 to 4) and find no extra ball.
The Wolves drop is in the twin too, so it comes from the training crops (spec 1120's 27 windows),
not the neighbour frames. Neither model beats ball-v2; ball-v2 stays live.

## Blockers / open
- Spec 1110 ended: ball-v5 79 / 43 against ball-v2 82 / 47, no gain; ball-v2 stays the baseline.
- Held-out scorer for 030: `tools/t1120_n5_score.py` (5-channel stacks at the live row step, whole frame at imgsz 1920, live rules).
- Filter, open: with 3 observed rows, "rising" and "rolling straight away up the picture" are not
  separable in the flat test scene (gravity bends the path ~2 px against 2 px noise). The cone test
  passes at its seed, fails 4 of 20 seeds (never cone capture: no particle near the cone; the estimate
  takes the roll hypothesis). Not loosened. In footage the ball's size separates them (rolling away
  shrinks, rising does not): 060 adds a size term and a perspective test.
