# 030: Ball detector fed with neighbouring frames

**Status:** Done (7 Dec 2026; results in PROGRESS.md)
**Depends on:** 010
**Real-money surface:** no
**Leverage:** t1080_build crops and filters, t1110_train recipe, Ultralytics `channels`

## Problem

In one frame a small white ball and a white disc cone look alike. Across neighbouring frames the
ball moves and the cone does not. Spec 1000 tried grey t-1, t, t+1 and lost (70 / 86 against
82 / 59): it dropped colour and never saw a resting spare as a negative.

## Decision

Five channels: BGR at t, grey at t-1 and t+1 (one row step, 4 frames at 30 fps), each warped onto t
by the rows' camera matrix. Saved as 5-channel TIFF crops (960 x 544, as spec 1080) with YOLO labels
from 010's ball truth; spares unlabelled in their crops (negatives). Data file `channels: 5`.
YOLO26-M from `yolo26m.pt` (first convolution widened by Ultralytics; check it loads the rest),
spec 1080's recipe, hue and saturation augmentation checked to apply only where valid for 5 channels.
A 3-channel twin (BGR at t, same crops and epochs) is trained as the control, so any gain is the
neighbours'.

## Tests first (TDD)

N/A for the app. Checks with a control each:
- Crop channels: on 12 crops, channel 4 and 5 equal channel 1-3's grey where nothing moves (camera
  warp right) and differ at the ball; control: an unwarped crop differs everywhere on a panning shot.
- Held-out 130 frames through the live scoring rules (beside YOLO26-L COCO at 0.5), stacks from
  010's sequences: found / false against ball-v2 82 / 47 and the 3-channel twin.

## Acceptance

- Held-out found and false reported for both models; kept only if found > 82 with false at most 47
  (or better than ball-v5 if that won spec 1110).
