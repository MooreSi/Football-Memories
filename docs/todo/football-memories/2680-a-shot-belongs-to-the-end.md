# 2680: a shot belongs to the side attacking that end

Owner, 2 January 2027, on "opponents' clearances counted as our shots" (spec 2670): "Yes and ensure this is built into rules and weights".

## What was wrong

The spotter reads which side a shot is for at one moment. Nothing checked it. Goals have been checked since spec 1420 against the end each
side attacks (the part's shots, corners and goal kicks vote); shots, corners and goal kicks never were.

The four in spec 2670, looked at again:

| Shot | On film |
|---|---|
| `0a34-20`, `a36e-26` | Their defender plays it in front of his own goal. The end is ours to attack, so the side is right; it is not a shot. Veo has none there |
| `e826-32` | Their defender gets it after our cut-back. Veo has a shot of ours there, so the event stands; only the player is wrong |
| `1c18-13` | One of ours struck it: the tracker's number had passed from a defender to him, so he wore their ring. A shot of ours |

So none of the four was on the wrong side. Checking every shot found the ones that were.

## The rule (worker, `goal_judge.events_by_end`)

Each shot, corner and goal kick goes to the side whose end it was at (a goal kick: the side defending it), judged by the votes of all the
others in the part, never its own. Two votes net are needed; within 15% of halfway nothing changes. It runs after the film has judged the
shots, so every new analysis gets it. Goals are still voted on by what the spotter read, before anything is turned.

Against Veo's own sides, each event judged without itself:

| | Put right | Made wrong |
|---|---|---|
| 21 matches the spotter never saw (spec 1430 folds): shots | 15 | 3 |
| goal kicks | 7 | 1 |
| corners | 6 | 0 |
| The eight published matches (Veo has the event) | 6 | 0 |

Votes of 2, 4 or 6 and a halfway band of 10 to 25% all gave about the same. What it cannot mend is a whole part read with the teams the
wrong way round (three of the 21 old matches); none of the published 48 parts is.

Measuring needs care: Veo's log of `2f6e` has the teams the other way round, and `acaa`'s has every part as the first half.

## Tried and left out: dropping clearances

| Signal | Result on 334 film cards |
|---|---|
| Defenders' share of the striker weights (live, everybody near) | of the 54 shots where they hold over 80%, 41 are real (Veo or film) |
| The same on held-out networks | Veo has 30 of the 35 over 70% |
| The same added to the shot judge's own score, held out | AUC 0.747 to 0.783, but the ten it likes least hold 6 real shots, the thirty 18 |

33 of 334 shots have neither Veo nor a film reading behind them. Nothing here tells them from real ones without losing more than it
removes, so those two clearances stay counted. The weights are unchanged.

## Live, 2 January

Worker 21a6c0c on both Macs (rollback c94ae85; MacBook backup `src.c94ae85`). No app code changed.

Refreshed: 8 of 8 matches checked, 48 of 48 parts. Five parts' moments changed (backups `match_moments.before-2680.json`), four of them on
the page (backups `library_analytics.before-2680.json`). No goal and no possession changed.

| Match | What changed |
|---|---|
| `a45d` | A shot is ours, not theirs (`cb5c` 355.7 s): shots 23-11 to 24-10 |
| `edb0` | A shot is ours (`ac74` 360 s): shots 17-23 to 18-22. Two goal kicks swapped and the two balls out before them |
| `2f6e` | A corner is theirs (`a0a2` 232.7 s): corners 17-6 to 16-7 |
| `575d` | A goal kick is theirs (`40fd` 77 s): goal kicks 15-14 to 14-15 |

The fifth, `be26` 189.3 s, is a shot just after a goal that the page does not show on either side. The two shots that became ours are each
given a player by the live weights; the film reader could not see either strike, so those two names are unchecked.

The live worker's whole moments step, run again from the film on `ac74` and `cb5c`, gives exactly the refreshed files: nothing gone, nothing
added, the same sides. The player step (`film-people`) for both matches gave the same content as before. The saved player numbers of the
four matches were counted again by themselves, scores as Veo has them.

Worker suite: every part passes on the MacBook. Each new test was seen to fail with its rule broken.

Scripts: `research/shotside-2680` (`gather.py`, `an.py`, `ends.py`, `ends30.py`, `live.py`, `refresh.py`).
