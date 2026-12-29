# 2140: grown-ups at the side do not wear a team's ring

**Status:** done, 29 December 2026

## Problem
Twenty-one whole frames of the seven analysed Veo matches were drawn as the page shows them, picked at random. The numbers were nearly all right. What stood out was coaches,
subs in coats and parents wearing the other side's red ring: three or four in every Studley frame (blue coats, blue kit, a far line hardly seen), now and then elsewhere. More than
nine red rings at once: 27.7% of Studley's moments.

## What was built
`bystanderModel.ts` and `bystanderWeights.json` in the app, next to the referee's weights (spec 2090) and on the same measurements, so every whole-pitch Veo match gets it without being
analysed again. Each ten seconds of everybody is judged by how tall he is beside the others, how he moves, where he stands, and his fingerprint along the 32 directions people differ most in.
- Taught on 504 groups of pictures from seven matches, read by eye. Scored on each match by weights that never saw it.
- He loses the other side's ring only. Ours is never taken: of 15 such changes looked at, 12 were our players standing beside a grown-up.
- Keepers, the referee and anybody you labelled are left alone, and nobody without a fingerprint is judged.

## Measured
Held out, at key frames: 340 of 356 rings known to be on a bystander go; about 23 looks lost on players of some 18,000.

| More than nine red at once | Before | Now |
|---|---|---|
| Studley | 27.7% | 1.2% |
| Leamington | 3.1% | 1.6% |
| Cropredy | 1.3% | 0.4% |
| Easington | 0.8% | 0.6% |
| Birmingham | 0.5% | 0.2% |

22,202 red rings go in all. 128 of them were looked at (the shipped weights): about 117 were grown-ups or subs in coats. Every goal and shot keeps its player, two numbers are lost, possession moves
half a point at most.

## Open
- The few mistakes are mostly at Stratford and Easington: a player who shares a track with a grown-up for part of ten seconds.
- Seven matches is little to learn from. After more are published, read their groups too (`research/bystanders-2140`: `group.py`, `label.py`, `train.py`, `ship.py`).
- Hudl matches have no whole-pitch view and do not change.
