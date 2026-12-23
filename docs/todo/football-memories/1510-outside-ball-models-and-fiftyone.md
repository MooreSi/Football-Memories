# 1510: Two outside ball models scored against ball-v2, and FiftyOne tried

**Status:** Trial done 23 December 2026. Nothing live changed; `detector.json` untouched.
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
2. **Speed.** 0.62 s a frame as published on the mini's graphics chip, against 0.08 s for ball-v2 in Core ML, both timed at low
   priority with an analysis running. It needs a Core ML export, then the same score again.
3. **The whole ball path.** Detector scores have not predicted the Lab's chosen ball before; compare paths on whole runs.
4. The gegen card says its four amateur Veo matches were labelled for that project. Not checked whether any is one of ours.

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
