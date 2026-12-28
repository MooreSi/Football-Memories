# 2070: who shot, learnt from film (trained weights in the worker)

Owner, 28 December 2026: "fix the 4 wrong goal scorers and ensure this is built into the model weights for ml and not just ai".

Until now the match moments model said a team shot, and rules in the app (specs 1630, 1960, 1970, 1980) named the player. No weights had
learnt who strikes a ball.

## What it does now

1. **Worker, `strikers.py` + `strikers.npz`** (470 KB, hash pinned). Each person near a shot is cut out of the follow-cam ten times a second, from
   2.2 s before to 1.7 s after. The pinned football action network's picture layers (T-DEED, as published) read the cuts. Five small networks
   trained here weigh that with where the ball was beside each person, and the times of the shot and of the goal after it. Every shot in
   `match_moments.json` gets `strikers`: `[track, log odds]`, best first. They compare people within one shot and mean nothing alone.
2. **App, `shooters.ts`**: the rules' answer counts 4.5 more (`strikers.rule` in the file); the highest of our side has the shot. Their goalkeeper
   never counts as ours. A run without `strikers` goes by the rules alone, as before.
3. **`struck_by`** on a shot: a scorer checked on film by eye. It goes before everything. The worker never writes it; it is only on published goals.

## The lessons

All 294 shots of both sides in the seven published matches, read blind from numbered picture cards by the assistant (not the owner's labels).
30 were read twice: of the 26 where both named somebody, 23 agree. Where a reader was sure, 27 of 28 goals agree with the earlier film answers.
252 shots teach; a doubtful reading counts 0.4, a goal 3.

**The readings also showed that ordinary shots were worse than goals:** on the 100 of ours read with certainty, the rules had 67 right, 23 wrong
and 10 with nobody.

## Measured on matches left out

Each match is scored by networks that never saw it. The rules' weight is chosen on the other six.

| | Rules alone | With the network |
|---|---|---|
| Goals (47 judged on film) | 40 | 44 |
| Our other shots, read with certainty (100) | 67 | 77 |

The network alone: 35 goals and 72 shots, so it is not used alone. Five variants were compared on these same matches, so expect a little less on new ones.

## The four

| Goal | |
|---|---|
| `7245` 524 s, `b460` 588 s | right, also when their match was left out |
| `420d` 525 s, `a0a2` 588 s | the final weights, which were shown them, name the right player, but not by enough to overrule the rules. A lower weight for the rules would fix these two and lose about four goals on unseen matches. They carry `struck_by` |

**What the library hands out now** (shirts, against the film): `7245` 5, `420d` 16, `a0a2` 7, `b460` 7. All right. For `420d` the first answer had the right boy's
label at the kick, but a second earlier, at the shot's marked time, that label was on a team-mate, so the page had nobody. `struck_by` must be the
label that was on him at the shot's own time.

`f4b6` 1 s (nobody before) is named too. `8a8f` 563 s and `999b` 182 s still have no shot for their goal (`afterGoals`), so nobody.

## On the published matches

All 42 parts built again with the real Lab page: 40 shots change player and nothing else does. 41 were put live (one more had been held back by hand
before; one is the same boy under two labels and was left). Goals 45 right, none wrong, 2 with nobody (40, 4, 3 before). Other shots read with
certainty: 86 right, 13 wrong (67, 23, and 9 or 10 with nobody). **These matches taught the weights, so expect the figures above on a new one, not these.**
Copies `*.before-2070.json` are beside each changed file.

## Tried and not used

- 425 ordinary kicks labelled by the ball itself as extra lessons: 39 goals and 76 shots.
- Centring on the goal's time instead of the shot's: 43 and 75. Without the extra weight on goals: 43 and 75.
- The app's own pitch distances and rule answer as inputs: 41 and 75, and the worker does not have them.

Tools and pictures (private, never commit): workspace `research/scorer-model` (`prep.py` cards and crops, `READ.md`, `labels*.jsonl`, `train.py`,
`fuse.py`, `which.py`, `ship.py`, `name.py` runs the worker's code over published parts, `checked.py`).
