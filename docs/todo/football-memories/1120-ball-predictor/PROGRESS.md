# 1120 Ball predictor: PROGRESS

**Shared status log. Any agent picking up a task updates this file.**

_Last updated: 2026-12-06, pose size chosen (L, top-down on 384 px crops); poses on every row running on the mini while ball-v5 trains on the MacBook._

## Status key
`not started` / `in progress` / `blocked` (say why) / `done` (date + commit)

## Overall
- Offline trial: not started
- Gates: no real-money surface. Tests first for the filter and ray map (pytest, offline tools).

## Tasks

| Task | Status | Owner | Notes |
|---|---|---|---|
| [010 data and pose](010-data-and-pose.md) | in progress | 6 Dec | pose size measured (table below): YOLO26-L pose, top-down on 384 px crops; poses on all rows running on the mini (`tools/t1120_pose_all.sh`) |
| [020 posture model](020-posture-model.md) | not started | - | YOLO26-cls s / m, ball painted out |
| [030 neighbour detector](030-neighbour-detector.md) | not started | - | YOLO26-M, 5 channels, 3-channel twin as control |
| [040 facing rays](040-facing-rays.md) | in progress (map done) | 5 Dec | `tools/t1120_rays.py`, 4 tests seen red, break-checked (raw sum instead of sum-less-top fails 2); held-out scoring waits for 020 |
| [050 particle filter](050-particle-filter.md) | in progress (filter done) | 5 Dec | `tools/t1120_pf.py`, 7 tests seen red; over 20 seeds 6 pass 20/20, the cone test 16/20 (see open) |
| [060 fusion and scoring](060-fusion-and-scoring.md) | not started | - | held-out only; weights fitted on TFA |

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

## Blockers / open
- MacBook busy with spec 1110 until ball-v5 is trained and scored.
- Filter, open: with 3 observed rows, "rising" and "rolling straight away up the picture" are not
  separable in the flat test scene (gravity bends the path ~2 px against 2 px noise). The cone test
  passes at its seed, fails 4 of 20 seeds (never cone capture: no particle near the cone; the estimate
  takes the roll hypothesis). Not loosened. In footage the ball's size separates them (rolling away
  shrinks, rising does not): 060 adds a size term and a perspective test.
