# 1120 Ball predictor: PROGRESS

**Shared status log. Any agent picking up a task updates this file.**

_Last updated: 2026-12-05, filter and ray map written tests first (CPU, mini); data, models and scoring wait for spec 1110 to free the MacBook._

## Status key
`not started` / `in progress` / `blocked` (say why) / `done` (date + commit)

## Overall
- Offline trial: not started
- Gates: no real-money surface. Tests first for the filter and ray map (pytest, offline tools).

## Tasks

| Task | Status | Owner | Notes |
|---|---|---|---|
| [010 data and pose](010-data-and-pose.md) | not started | - | pose size by measurement, provisional L |
| [020 posture model](020-posture-model.md) | not started | - | YOLO26-cls s / m, ball painted out |
| [030 neighbour detector](030-neighbour-detector.md) | not started | - | YOLO26-M, 5 channels, 3-channel twin as control |
| [040 facing rays](040-facing-rays.md) | in progress (map done) | 5 Dec | `tools/t1120_rays.py`, 4 tests seen red, break-checked (raw sum instead of sum-less-top fails 2); held-out scoring waits for 020 |
| [050 particle filter](050-particle-filter.md) | in progress (filter done) | 5 Dec | `tools/t1120_pf.py`, 7 tests seen red; over 20 seeds 6 pass 20/20, the cone test 16/20 (see open) |
| [060 fusion and scoring](060-fusion-and-scoring.md) | not started | - | held-out only; weights fitted on TFA |

## Decisions log
- Run without questions; defaults recorded in the README (owner, 5 Dec 2026).
- Filter control = today's path as a filter: no physics, re-seeded each step at any detection reachable at
  35 m/s since the last supported sighting (gate widens with time). A pure random walk could not even
  follow the observed ball, so it was no control (5 Dec).
- Filter estimate = dominant mode's main hump (mean shift, 2 m kernel), not the whole-cloud mean: the
  mean of "rising" and "rolling away" lies on neither. Spread and "lost" stay the whole cloud's (5 Dec).
- Resampling jitter on velocity is 1 m/s^2 x step (was a fixed 0.3 m/s, which let a roll fake gravity) (5 Dec).
- Bug fixed: at start, the "held" third with no player near became all roll (2:1 prior over flight);
  it now splits evenly (5 Dec).

## Blockers / open
- MacBook busy with spec 1110 until ball-v5 is trained and scored.
- Filter, open: with 3 observed rows, "rising" and "rolling straight away up the picture" are not
  separable in the flat test scene (gravity bends the path ~2 px against 2 px noise). The cone test
  passes at its seed, fails 4 of 20 seeds (never cone capture: no particle near the cone; the estimate
  takes the roll hypothesis). Not loosened. In footage the ball's size separates them (rolling away
  shrinks, rising does not): 060 adds a size term and a perspective test.
