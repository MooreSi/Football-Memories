# 2670: who shot, measured again; nothing shipped

Owner, 2 January 2027: "Fix shot naming", then "ensure you are building all of this into the rules and weights, i don't want to lose
anything for when we next analyse a new match". So only changes to the worker's weights or the app's rules counted; no stored answers.

## Where it stands

The live system (worker `strikers.npz` from spec 2510, the app's rule counted 3) on the eight matches, each match scored by networks
that never saw it: **129 of 155** of our shots read on film (46 of 50 goals, 83 of 105 other shots). Spec 2510 quoted 81 of 105; two
more come right at the same setting on the same networks.

## Why the 26 go wrong

| Cause | Shots |
|---|---|
| The one who struck it wears their ring (`0a34-20`, `1c18-13`, `a36e-26`, `e826-32`). Two are clearances, one is ours with the wrong ring, one is a real shot with the wrong player: spec 2680 | 4 |
| One of ours with no team ring at the time, so never a candidate (`6556-19`) | 1 |
| The network right, the rule overruling it (`3d9e-5`, `3d9e-16`, `7245-41`, `8615-57`, `e826-29`) | 5 |
| Both wrong: mostly the strike far from the shot's marked time, a few with two of ours striking a second apart | 16 |

How far the strike is from the marked time decides it:

| Strike from the marked time | Shots | Named right |
|---|---|---|
| under 0.35 s | 74 | 96% |
| 0.35 to 0.75 s | 44 | 77% |
| 0.75 s or more | 27 | 52% |

## Tried, each match by networks that never saw it

| Change | Right of 155 |
|---|---|
| Live (log odds + 3 for the rule) | 129 |
| Other blends: mixed chances, the rule only when the network is unsure, the rule only if the network gives him a chance | 124 to 129 |
| The moment of the strike from the ball's picture (sudden speed, the camera's move taken off) as three more inputs | 125 |
| Eight networks averaged instead of three | 127 |
| The rule asked at the network's own time of the strike instead of the marked time (a Python copy of `shooters.ts`, 133 of 155 the same as the page) | 121 to 124, against 123 for the copy at the marked time |

The strike-moment signal does not find the strike: its peak is a median 1.0 s from the strike read on film (the marked time is 0.4 s
off), and the person nearest the ball then is the striker 103 times in 234. The ball's chain points are too sparse and jumpy for it.

## What would move it

- **The four with their ring** were first put down to the wrong side; looked at again in spec 2680 none was, and two are not shots.
- **More matches to learn from.** Eight matches and 282 shots is the limit here; every change above sits within three shots of the
  live one. The 40 Hudl parts on the MacBook are no help as they are: old analysis, no moments file, teams too often wrong.
- **A better strike time** would help most (the 27 shots 0.75 s or more off are half wrong), but it has to come from the film at
  more than three frames a second, not from the ball's chain points.

Scripts: `research/scorer8/miss8.py`, `blend8.py`, `tim8.py`, `ruleat.py`; strike signal in `research/scorer8imp/kickfeat.py`; eight
networks in `research/scorer8imp/s8` (MacBook). Pictures of children: never commit.
