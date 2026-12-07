# 010: Ball truth, player poses, held-out sequences

**Status:** Done (7 Dec 2026; results in PROGRESS.md)
**Depends on:** none (MacBook GPU free of spec 1110)
**Real-money surface:** no
**Leverage:** t990 rows, t990_build `classify`, spec 1080 / 1110 gap labels, t990_eval_stacks

## Problem

The rows hold balls and the camera matrix but no players. The posture model and facing rays need
every player with keypoints; the filter and scorer need held-out sequences, not only stills.

## Decision

1. Pose size: run yolo26{n,s,m,l,x}-pose on 200 frames sampled across the training windows. Per
   size: persons found against YOLO26-L COCO at 0.5 (IoU 0.5), share of persons under 60 px tall with
   ankle and shoulder keypoints at 0.5 or more, ms a frame on MPS. Take the smallest size within 2
   points of the best on both shares; L if none.
2. Poses on every row of every train window and the TFA (val) windows: `out1120/pose/<name>.json`,
   per row the person boxes, 17 keypoints and confidences.
3. Ball truth per row: the sure point of a "ball" chain (score 0.4 or more), else a spec 1110 SAM 3
   gap label, else a spec 1080 SAM 2.1 gap label; `why` kept. Rows where a sure non-ball chain is
   still and far from players are marked `spare`.
4. Held-out sequences: for each held-out frame, find its source clip and time (as
   t990_eval_stacks), build rows for 4 s either side with the live detector pair (ball-v2 + YOLO26-L
   COCO), plus poses. `out1120/heldout/<set>/<frame>.json`.

## Tests first (TDD)

N/A for the app (offline tools). Checks with a control each:
- Ball truth: drawn on 48 random rows as a contact sheet, by eye; control: 12 rows marked spare must
  show a still ball away from play.
- Held-out sequence alignment: the frame at the held-out time must match the saved jpg (mean abs
  difference under 2 grey levels); control: the frame one step away must not.

## Acceptance

- Pose size chosen with the table in PROGRESS; poses written for every train and val row.
- Every held-out frame has a sequence, or is listed as not found with the reason.
