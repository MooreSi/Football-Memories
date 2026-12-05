# 1120 Ball predictor: PROGRESS

**Shared status log. Any agent picking up a task updates this file.**

_Last updated: 2026-12-05, pack scaffolded; waits for spec 1110 (SAM labels, ball-v5) to free the MacBook._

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
| [040 facing rays](040-facing-rays.md) | not started | - | from 020 bearings; head keypoints as ablation |
| [050 particle filter](050-particle-filter.md) | not started | - | roll / flight / held, 2,000 particles |
| [060 fusion and scoring](060-fusion-and-scoring.md) | not started | - | held-out only; weights fitted on TFA |

## Decisions log
- Run without questions; defaults recorded in the README (owner, 5 Dec 2026).

## Blockers / open
- MacBook busy with spec 1110 until ball-v5 is trained and scored.
