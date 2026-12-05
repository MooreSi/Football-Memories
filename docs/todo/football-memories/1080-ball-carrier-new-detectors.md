# 1080: The ball stays with its player, new detectors (YOLO26), and an Advanced tab

**Status:** Done (4 December 2026). Live: ball carrier, Advanced tab, YOLO26-L detector. Not live: the
new ball model (did not beat ball-v2; its switch shows as not available yet).
**Sensitive:** no (Video Lab display, a gateway admin setting, worker detector choice, offline
training on footage already on the two Macs. No Hudl or Veo request, no credential, session or
library change. Models, frames and datasets stay outside Git.)

## Owner request (4 December 2026)
After the ball tracking research (tracking-research.md, 4 December): "do 1, 2, and 3 and also
make these detections options a toggle in video lab in a new tab next to training called
Advanced so i can turn them on/off. Implement them and turn them on by default, also implement
yolo26 using the best version of this to deliver more accuracy whether that is m,l etc. you
decide based on accuracy for analytics for players, balls, pitch etc".

1. The ball stays with the player who has it while it is unseen.
2. Video-tracked labels: SAM follows the ball through the gaps in chains the detector saw clearly;
   those frames train the ball model.
3. box2boxcam's amateur ball dataset (annotations CC BY 4.0) joins the training mix.

## What changes
- **Lab (app): ball carrier** (`ballCarrier.ts`). Between two path sightings, when the same
  person (track) is beside the ball at both ends, the ball rides at that person's feet through
  the gap instead of a straight line over grass (or nothing past 1.5 s). When only one end has
  someone beside it, the ball stays with them and covers the rest in a straight line in the last
  part of the gap. Points so placed are marked `carried`. Up to 8 s; nobody beside it at either
  end leaves the path as it was.
- **Lab: Advanced tab** beside Training, three switches, all on by default:
  - Ball stays with its player (Lab display; applies at once to every run).
  - New ball model (worker; new runs).
  - New player and ball detector, YOLO26 (worker; new runs).
  Saved by the gateway (`/_admin/api/video-analytics/detection`, `runtime/detection.json`). Off writes the
  old choice into each new request; on writes nothing (the worker's default).
- **Worker: two detectors** in one config. `detector.json`'s root is the new set; `classic_person`
  and `classic_ball` hold the previous COCO model and ball model. A request's `detector`
  {"person": "classic"} / {"ball": "classic"} picks the old part. The model keeper copies nested
  model entries already, so the MacBook gets both; Split checks the chosen ball identity.
- **Models**: the person detector size is chosen by measured accuracy (owner-confirmed person
  boxes, the held-out ball frames' COCO balls) and speed; the ball model is YOLO26 trained on
  ball-v2's data, spec 1000's hindsight crops, SAM gap labels and box2boxcam.

## What must NOT change
- Finished runs and their files; held-out labels; label sets.
- No existing test edited, in any repo, with one exception the request itself makes:
  `TrainingTab.test.tsx` pinned the lab's tab list as Analysis and Training; it now expects
  Analysis, Training and Advanced (the owner asked for the third tab). Nothing else in it changed.
- With every switch off, a new run is made exactly as today (same models, same thresholds).

## Pitch
No YOLO model is in the pitch path (lines and keypoints come from PnLCalib and the line tools).
The YOLO pitch keypoint model tried on 28 November had no in-domain labels and failed on our
pitches; YOLO26-pose would need the same labels. Not changed here.

## Gates (measured, reported whatever they show)
- Ball model: held-out frames (RCW 60, Stoke 31, Wolves before 118 s 39), in-play ball found /
  false beside COCO, against ball-v2 (82 / 59).
- Person detector: recall of owner-confirmed person boxes and COCO-ball recall on the held-out
  frames, and time a frame on the mini, against YOLO11l.
- Ball carrier: Lab path on the held-out labelled frames, right / wrong / missed, against today.

## Open questions (and the provisional default in use)
- SAM 3 needs Meta's licence accepted on Hugging Face by the owner. Default: SAM 2.1 (Apache-2.0).
  ANSWERED 4 December 2026: owner accepted it; SAM 3.1 trial is spec 1110.
- Families' runs follow the worker default (the new set), as every family runs the same build.

## Results

### Person detector (YOLO26 size)
All four run through the worker's own box code at 1920x1088 on the mini, scored on the held-out
frames: 51 owner-confirmed person boxes, 130 frames with in-play ball labels.

| Model | People found | Extra people | COCO ball found / false | Beside ball-v2 found / false | Time a frame |
|---|---|---|---|---|---|
| YOLO11l (today) | 50/51 | 4 | 60 / 38 | 82 / 59 | 0.090 s |
| YOLO26m | 49/51 | 7 | 54 / 23 | 81 / 41 | 0.079 s |
| YOLO26l | 51/51 | 7 | 68 / 31 | 82 / 47 | 0.092 s |
| YOLO26x | 51/51 | 6 | 59 / 28 | 82 / 48 | 0.157 s |

Chosen: **YOLO26-L**. Every confirmed player, the most COCO balls, 12 fewer false balls beside
ball-v2 at the same speed as today. X costs 1.7x the time and finds nothing more. The YOLO26
models also boxed 6-7 balls each that the held-out labels lack (not counted as found).

### Ball carrier (run 6960e968, NL vs Boldmere)
- A ball is shown at 550 of 718 sampled moments with carrying on, 477 with it off; 150 moments
  use carried points.
- 32 carried moments checked by eye on the frames (labels by the assistant, not the owner):
  12 right, 3 near, 4 wrong, 13 could not be told (ball hidden in a crowd).

### SAM gap labels and box2boxcam
- SAM 2.1 base (Apache-2.0) on CPU; on MPS it was about 3x faster but kept about half the gaps
  (4 against 7 on the same rows), so CPU.
- A gap's labels are kept only when the track lands on the next clear sighting.
- First window: 5 of 40 labels were yellow disc cones; an aspect (0.6-1.3) and cone-colour check
  removed them (143 labels on the smoke window to 48 crops, all footballs by eye).
- box2boxcam: train 1,673 / val 292 / test 396 full frames, cut to 1,739 640-px crops.
- All 26 training windows (the 2 TFA windows are validation and were left out of the crops):
  2,776 gaps, 1,682 followed onto the next sighting, 2,903 labels.
- A contact sheet of 48 random crops from every window had 6 not-balls: 4 portable-goal wheels
  and 2 white disc cones. A goal-wheel check (12% or more saturated red; wheels 7-18%, every ball
  9% or less) removed 110 labels; the white cones pass every check and a few stay in.
  Crops: 2,822 labels in, 655 shape, 202 cone, 110 wheel, 608 near an unsure place out; 1,178 crops.
- ball-v2 itself scores those goal wheels as balls (one at 0.48): a likely source of its false
  balls near goals.

### Ball model (ball-v4: YOLO26-M, 8 epochs, not live)
- YOLO26-M from COCO weights on colour (7,808) + box2boxcam (1,739) + v1 (4,174) + ours (954) +
  SAM (1,178) crops, imgsz 640, 8 epochs on the MacBook (about 41 min each). M, not L or X, for
  time and to match ball-v2's size and speed; larger sizes were not tried.
- Validation (TFA windows): mAP50 0.76 after epoch 1, 0.93 after epoch 8, still rising.
- Held out (130 frames, the live scoring), beside YOLO26-L's balls:

| Ball model | Found | False | Unlabelled |
|---|---|---|---|
| ball-v2 @0.40 (live) | 82 | 47 | 6 |
| ball-v4 @0.35 | 77 | 48 | 18 |
| ball-v4 @0.40 | 77 | 48 | 16 |
| ball-v4 @0.50 | 75 | 46 | 11 |

  Per set at 0.40: RCW 42 found against 43, Stoke 18 against 18, Wolves before 118 s 17 against 21
  (ball-v2 trained on Wolves after 120 s). Of ball-v4's extra unlabelled hits, by eye (assistant,
  not owner): about 4 look like the ball at a player's feet, 2 are clearly not balls, 2 are balls
  in or beside the net. Even counting every plausible one it stays under ball-v2's 82.
- Not live. `detector.json` keeps ball-v2 as `ball`; the Advanced tab shows "New ball model" as not
  available yet, with the numbers, until a model beats ball-v2. Model and export kept outside Git:
  `~/Football-Ball-Model/runs1080/ball-v4-m-best.pt`, `export1080/ball-v4-1920.mlpackage`
  (sha 273863dc...), scores `eval/t1080-ball-v4.log`.
- Not measured separately: what the SAM labels or box2boxcam add on their own (one combined run).

### Ball model, second try (5 December 2026: YOLO26-L, and ball-v4 trained longer; not live)
Owner, 4 December evening: "try yolo26l for the ball and train longer". Same crops as ball-v4.
- YOLO26-L from COCO weights, 20 epochs, batch 8, last 3 without mosaic, on the MacBook (about 53
  min an epoch). Validation mAP50 0.946, mAP50-95 0.703 (ball-v4: 0.93 / 0.67).
- ball-v4 (M) trained 12 more epochs from its best weights (lr0 0.002, no warmup) on the mini at
  background priority (about 90 min an epoch). Validation mAP50 0.932, mAP50-95 0.688.
- Held out (130 frames, beside YOLO26-L's balls):

| Ball model | Found | False | Unlabelled |
|---|---|---|---|
| ball-v2 @0.40 (live) | 82 | 47 | 6 |
| YOLO26-L @0.30 | 83 | 60 | 23 |
| YOLO26-L @0.35 | 83 | 59 | 19 |
| YOLO26-L @0.40 | 81 | 56 | 19 |
| YOLO26-L @0.50 | 80 | 48 | 15 |
| ball-v4 longer @0.35 | 78 | 48 | 18 |
| ball-v4 longer @0.40 | 76 | 46 | 14 |
| ball-v4 longer @0.50 | 76 | 44 | 8 |

  YOLO26-L @0.35 per set: RCW 42/29 (ball-v2 43/28), Stoke 21/29 (18/17), Wolves before 118 s 20/1
  (21/2). It finds a few more balls at Stoke and pays with twelve more false ones there.
- Neither is live; ball-v2 stays. Better validation did not carry over to the held-out frames.
  Kept outside Git: `~/Football-Ball-Model/runs1080/ball-v4-l-best.pt`,
  `ball-v4-m-more-best.pt`; exports `export1080/ball-v4l-1920.mlpackage` (sha 132ba8e7...),
  `ball-v4m2-1920.mlpackage` (sha 4ecf606d...); scores `eval/t1080-ball-v4l.log`,
  `eval/t1080-ball-v4m2.log`.
- Next things worth trying, not done: look at the Stoke false balls (what they are decides whether
  hard-negative crops would fix them), tile-based inference for small far balls.
