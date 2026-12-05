# 1120: Ball predictor: posture, physics and neighbouring frames

**Status:** planning (pre-implementation). Starts once spec 1110's ball-v5 training has finished on the MacBook.
**Domain:** video-analytics (offline trial; nothing live changes)
**Created:** 2026-12-05
**Sensitive:** no. Offline, on analysis windows and held-out frames already on disk. No Hudl request,
no library file.

## Picking this up (agents start here)

1. Read this hub, then the video-analytics domain README sections "Ball trials ... (spec 1000)",
   "Ball stays with its player ... (spec 1080)" and the research note
   `docs/system/domains/video-analytics/ball-tracking-research-2.md` ("Players carry the ball" and
   the ranked plan).
2. Check [PROGRESS.md](PROGRESS.md), claim a task row, work from its file, update the row.
3. One heavy job at a time on the MacBook (two SAM-sized jobs together swapped it to a stall, spec
   1110). Never train beside spec 1110's runs. The mini does not train (spec 1000).

## What we're building and why

Owner, 5 December 2026: "build a ball prediction model which should dramatically improve the match
analytics ... use whichever YOLO26 and whichever size is most appropriate", with three parts:
a model trained on images of players that estimates where the ball is relative to each player from
their posture; a particle filter that tracks the ball with physics (free flight); and a ball detector
fed with neighbouring frames, with players' facing directions crossing to point at the ball.

Today the ball is a best path (Viterbi, 28 m/s jump limit) through detections from ball-v2 and
COCO. It must pass through some detection whenever one is in reach, so when the real ball is hidden
it takes a cone, wheel, head or spare (domain README, spec 940; research note). The three parts
attack that from three sides: players say where the ball is when the detector cannot see it; physics
says where it can be, so a cone off the flight path loses; and neighbouring frames show a moving ball
that a single frame confuses with a white cone.

Honest prior: two of these failed before in weaker forms. Spec 1000's grey three-frame motion model
lost to ball-v2 (70 found / 86 false against 82 / 59) because resting balls were left out of
training; box2boxcam found body orientation a weak signal on amateur footage. So each part is
measured alone and fused, on held-out matches, and only what wins is proposed for the worker (a
later spec, tests first, in the worker repo).

## Doc index

| Doc | Contents |
|---|---|
| [PROGRESS.md](PROGRESS.md) | Live shared status log |
| [010-data-and-pose.md](010-data-and-pose.md) | Ball truth, player poses on every training frame, held-out sequences; pose model size chosen by measurement |
| [020-posture-model.md](020-posture-model.md) | YOLO26-cls on player crops (ball painted out): where the ball is relative to the player |
| [030-neighbour-detector.md](030-neighbour-detector.md) | YOLO26 ball detector on 5 channels: colour at t plus the neighbours at t-1 and t+1 |
| [040-facing-rays.md](040-facing-rays.md) | Players' bearings to the ball as rays; where they cross |
| [050-particle-filter.md](050-particle-filter.md) | Ball particle filter: rolling, free flight with bounce, with a player |
| [060-fusion-and-scoring.md](060-fusion-and-scoring.md) | All evidence into the filter; held-out scoring against ball-v2 and today's path; ablations |

## Decisions locked (2026-12-05)

| Decision | Choice | Source |
|---|---|---|
| Run without questions | Safe defaults, recorded here and in PROGRESS; owner reads results at the end | owner ("run it through to the end, no questions"; memory) |
| Pose model | YOLO26 pose, size by measurement in 010 (n/s/m/l/x on small players: person recall against YOLO26-L COCO and keypoint confidence, against time). Provisional default: L (spec 1080: M missed people that L found) | user + evidence |
| Posture model | YOLO26-cls (s and m tried), classifying the ball's bearing and distance from the player in bins; crop with the ball painted out so the posture, not the ball, decides | evidence: Ultralytics trains and exports cls natively |
| Neighbour detector | YOLO26-M from `yolo26m.pt`, 5 channels (BGR at t, grey t-1 and t+1 warped onto t by the rows' camera matrix), `channels: 5` in the data file | evidence: Ultralytics 8.4.219 reads `channels` (data/utils.py:796); M because L gave no held-out gain in spec 1080 |
| Resting balls | Still, sure chains far from every player for the whole chain are spares: crops kept, unlabelled (negatives). Still chains near players stay "unsure" (no crop) | spec 1000 lesson |
| Facing | Bearings come from the posture model's direction distribution; head keypoints (nose against ears) are the geometric ablation | design |
| Filter space | 2.5D in the steadied picture (rows' camera matrix removed): ground point, height, velocity; pixels per metre from player heights at that row | evidence: rows carry the camera matrix, not every window has a homography |
| Judge | Detector: the 130 held-out frames, live scoring rules, against ball-v2 82 / 47. Tracker: held-out sequences, wrong-object rate and gap-fill error against today's path | spec 1080: validation does not predict held-out |
| Baseline if ball-v5 wins | ball-v5 replaces ball-v2 as the detector baseline and as the filter's single-frame input | spec 1110 |

## Building blocks we reuse (do not rebuild)

| Need | Existing code |
|---|---|
| Detection rows per window (balls, camera matrix `m`, cuts) | MacBook `~/fm-eval/t990/rows/*.json` (spec 990) |
| Sure chains, ball / unsure / junk | `~/Football-Ball-Model/tools/t990_build.py` (`classify`, `SURE` 0.4), worker `football_video_analytics/ball_chains.py` (`link`) |
| Gap labels | spec 1080 SAM 2.1 (`out1080/`), spec 1110 SAM 3 / 3.1 (`out1110/gap`, `out1110/text`) |
| Crop builder and filters (cone yellow, wheel red, aspect) | `tools/t1080_build.py` |
| Held-out frames and their neighbours | `~/Football-Ball-Model/eval/{rcw,stoke,wolves}`, `tools/t990_eval_stacks.py` (finds each frame in its source clip) |
| Held-out scorer, live rules | `tools/t1080_ball_score.py`, `tools/t990_t1_score.py` (`UNSEEN_WOLVES_S`) |
| Training recipe | `tools/t1080_train.py` / `t1110_train.py` (MacBook) |
| Today's ball path for comparison | app `scripts/lab-ball-path.mjs <job> <out>` (`ballChains.ts`) |

## Out of scope

- Any worker, gateway or app change. A winner gets its own spec in the worker repo, tests first.
- Core ML export of the 5-channel detector (image inputs are 3-channel; a multi-array input is a
  worker change). Scored in PyTorch on the MacBook.
- 3D camera calibration. The filter's height uses pixels per metre from player heights.
- New labelling by the owner.

## Open questions

- Held-out source clips: spec 1000 found each held-out frame in its source clip, but the clip paths
  are not recorded in the spec. Default: find them again from `frames.json` times and the runs in the
  admin library, read-only.
- Whether "dramatically" is reachable: the research note expects tracking logic, not detectors, to
  give the largest cut. The fusion task reports each part's share so the owner can see where any gain
  came from.
