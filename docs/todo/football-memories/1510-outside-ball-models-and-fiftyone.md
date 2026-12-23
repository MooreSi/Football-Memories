# 1510: Two outside ball models scored against ball-v2, and FiftyOne tried

**Status:** Trial done 23 December 2026: gegen won on single frames and lost on whole ball paths, so it is not taken on. Nothing live changed; `detector.json` untouched.
**Sensitive:** no account or credential surface. Two public downloads the owner approved; footage stayed on this Mac.

Owner, 23 December 2026: asked which outside models could help, then "yes do this and also try fiftyone" (download the two
ball models, score them against ball-v2, change nothing live).

## What was compared
| Model | Source, pinned | sha256 | Licence |
|---|---|---|---|
| gegen-detector, RF-DETR Medium, run at 1344 as published | `fattymango/gegen-detector` 39084f5c | 611feb6a... | AGPL-3.0 |
| reco-yolo26s-football, run at 1920 | `Dura-S/reco-yolo26s-football` d2023148 | 1676f0ad... | AGPL-3.0 |

Both hashes match the published ones. Scanned before loading: only model layers and tensors in either file.
Same 130 held-out frames, labels and scoring functions as specs 990 to 1110. Control: ball-v2 beside YOLO26-L gave 82 / 47 again.

## Results
Frames with the ball in play found / false balls. The labels were made before these models existed, so 30 places they (or the
COCO model) boxed had no verdict. They were judged from shuffled crops with the model hidden, by the assistant, not the owner.
Twelve known places were mixed in: two were called unsure, none was called the other way.

| | Old labels: found / false / no label | With the 30 judged: found / false |
|---|---|---|
| **Live: ball-v2 @0.40 beside YOLO26-L** | 82 / 47 / 6 | 82 / 53 |
| ball-v2 @0.40 alone | 78 / 39 / 0 | 78 / 39 |
| **gegen @0.50 alone** | 81 / 19 / 9 | **84 / 23** |
| gegen @0.40 alone | 82 / 25 / 16 | 88 / 33 |
| gegen @0.40 beside YOLO26-L | 83 / 41 / 22 | 89 / 55 |
| reco @0.30 beside YOLO26-L | 71 / 33 / 14 | 71 / 47 |
| reco @0.30 alone | 35 / 7 / 8 | 35 / 15 |

- gegen @0.50 alone against live: 30 fewer false balls (95% range 16 to 45, frames resampled in pairs), 2 more found (-4 to +8,
  so level). Against ball-v2 alone: 16 fewer false (5 to 28), 6 more found (-1 to +13).
- By match, gegen @0.50 against live, found / false: RCW 42 / 15 v 43 / 30, Stoke 20 / 7 v 18 / 20, Wolves 22 / 1 v 21 / 3.
- **It passes the ball gate of spec 1110** (more than 82 found with 47 or fewer false), the first model to do so.
- reco finds nothing on the indoor match and adds no ball ball-v2 misses. Not worth more time.

## Before gegen could go live
1. **A second test.** The 0.50 was picked on these same frames, and they come from three matches. The 17 "Ball check (spec 1300)"
   label sets (360 frames, three other matches) are the right judge and have no owner labels yet (0 of 360).
2. **Speed: done at 1024, see "Core ML" below.** The 1344 original stays about six times slower than ball-v2.
3. **The whole ball path.** Detector scores have not predicted the Lab's chosen ball before; compare paths on whole runs.
4. The gegen card says its four amateur Veo matches were labelled for that project. Not checked whether any is one of ours.

## Core ML (owner: "Convert it", 23 December 2026)
Made with RF-DETR 1.14.0's own exporter and coremltools 9.0. "ANE" is its rewrite for the Neural Engine. Times are medians of ten
frames on the mini at low priority with the worker running. Read with numpy and OpenCV only (`tools/cml.py`), no PyTorch.

| Version | Seconds a frame | Found / false / no label @0.40 | @0.45 | @0.50 |
|---|---|---|---|---|
| Live pair, for comparison | ball-v2 alone 0.08 | 82 / 53 / 0 at its own cut-offs | | |
| 1344, graphics chip | 0.47 | 88 / 30 / 0 | 86 / 25 / 0 | 84 / 22 / 0 |
| 1344, ANE | 0.50 | not scored | | |
| 1152, ANE | 0.23 | 83 / 29 / 6 | 82 / 24 / 3 | 81 / 22 / 3 |
| **1024, ANE** | **0.09** | 82 / 28 / 8 | **82 / 26 / 5** | 79 / 20 / 4 |
| 1024, graphics chip | 0.13 | not scored | | |
| 896, ANE | 0.07 | 80 / 28 / 13 | 77 / 25 / 7 | 75 / 23 / 1 |

- **The conversion is faithful.** 1344: all 117 of the original's balls over 0.5 at the same place, scores within 0.011. 1024 ANE
  against PyTorch at 1024: all 156 balls over 0.3, median score difference 0.004, largest 0.081.
- **What 1024 loses is from the smaller picture**, not the conversion: PyTorch at 1024 scores the same. It costs a few balls.
- **1024 ANE is the one to take on:** level with live on balls found, about half the false ones even if all 5 unlabelled places
  are false (31 v 53). Its cut-off was again picked on these frames.
- Let Core ML choose the chip ("all") and the 1344 version took 1.09 s: name the chip.
- An ANE version takes 19 to 29 s to load the first time. Not measured on the MacBook, nor beside YOLO26-L in a real run.
- The worker cannot load it as it stands: `coreml_detector.py` expects YOLO's image input and box output, and grey bars rather
  than a stretched picture. It needs its own small reader.

## Whole ball paths (owner: "Compare ball paths", 23 December 2026): do not take gegen on

Three whole matches (Easington, Cropredy, Leamington: 17 parts, 147 minutes, 66,152 searched moments). gegen at 1024 went through the
worker's own `ball_chains.find` and the app's own choice of match ball (`scripts/lab-ball-path.mjs`), against the saved live path,
rebuilt with today's app and equal to 15 December's on all 17. The judging rule was written before any gegen path was seen.

| Where the two paths differ (48 moments each, arms hidden) | Live on the match ball | gegen on the match ball |
|---|---|---|
| Both show a ball, in different places (7.4% of moments) | **30** | 6 |
| Only live shows one (6.6%) | 39 | none shown |
| Only gegen shows one (18.5%) | none shown | 24 |

- **Weighted back, per 100 moments: right +0.4 (95% range -2.7 to +3.5), wrong +11.4 (+8.2 to +14.4).** Wrong rose in every match:
  Easington +13.2, Cropredy +5.1, Leamington +16.5. Fails the rule.
- gegen shows a ball more often (76.7% of moments v 64.8%), and the extra is about half wrong: cones, boots, socks, a round fence sign.
- **Alarms** (live, then gegen): jumps in ten minutes 11.5 / 15.6, 2.9 / 5.5, 11.0 / 11.9.
- **Why, and why the frame test missed it:** the frame test counts only sightings over 0.45. The path also reads faint ones, down
  to 0.15, and trusts them because ball-v2's faint sightings are often the ball. gegen's are often not, and it has nearly twice as
  many sightings (198,412 on chains v 107,123, 65% under 0.40 v 33%). Most of its wrong choices scored under 0.35. At 40 of the
  69 moments where only live was right, gegen had no sighting of the ball at all.
- **Leaving out the faint ones does not make it better than live** (tried afterwards, same judged moments, so a hint only). Bar at
  0.30: wrong 2.6 v live's 4.0 per 100 but right 7.4 v 9.5, with 4.4 not judged. Bar at 0.40: right 5.3. The second arm fixed
  beforehand (0.45 read as 0.40): right 10.7, wrong 5.4, 6.2 not judged, so not settled.
- **Limits:** judged by the assistant, not the owner. The whole-pitch sightings saved in each run are ball-v2's in both arms. gegen
  ran without the general model's balls beside it. Not tried: gegen as a second opinion beside ball-v2.

## FiftyOne 1.22.1
Works on this Mac, local only: bound to 127.0.0.1, usage tracking off, its database inside the trial folder. It holds the 130
frames, every label and each model's balls marked found, false or unsure, with saved views ("only gegen finds it",
"false balls: ball-v2"...).
- **What it showed:** most false balls are real spare balls (28 of ball-v2's 39, 17 of gegen's 23). A better detector cannot
  remove those; choosing the match ball can.
- **Worth keeping** for sorting mistakes and picking frames to label. It does not replace the Lab's Label frames page: the
  owner's labels live there.

## Where it is
`~/Football-Memories-Workspace/research/ball-1510` on the mini (not in git: it reads footage of children): models, tools,
`out/heldout.json`, `out/labels-1510.json`, `requirements.lock`. The held-out label files were not changed. To open FiftyOne:
`cd` there, `. ./env.sh`, `.venv/bin/python tools/fo_app.py`, then http://127.0.0.1:5151/datasets/ball-1510.
