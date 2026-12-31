# 2530: Crosses and balls won by trained weights

Owner, 31 December 2026: everything in Video Lab built into trained weights (follow-on from spec 2520, passes).

## What was done

- `touchJudge.ts`: what is measured of a possible cross (41 numbers) and a possible ball won (56), using the pass
  judge's picture measures (the ball at somebody's feet, who is nearest it) plus, for balls won, how fast play is
  moving, how near a stoppage is and how many players each team strings together.
- 456 film cards read blind (`research/touch-2530`, `READ.md`): every cross the rule makes (56), a random 45 balls
  won per match and 40 changes of possession the rule rejected. Two readers agreed on right or wrong for 59 of 76.

## What film showed

- Balls won shown: **147 right of 359 (41%)**. Most wrong ones were no change of possession at all: a stoppage, a
  goal kick, the ball staying with one team. Of 40 rejected changes, 12 were real.
- Crosses: **30 right of 56 (54%)**.

## Balls won: weights live

Held out (each match scored by weights that never saw it), cut 0:

| Match | Rule right/wrong | Weights right/wrong |
|---|---|---|
| Leamington | 22/23 | 12/10 |
| Wolverhampton | 20/25 | 10/11 |
| Stratford | 17/28 | 11/7 |
| Studley | 19/25 | 10/13 |
| Easington | 12/33 | 7/8 |
| Cropredy | 24/21 | 12/4 |
| Birmingham | 19/26 | 10/6 |
| Sutton | 14/31 | 11/6 |
| **All** | **147/212 (41% right)** | **83/65 (56% right)** |

Wrong balls won fall by about seven in ten; about half the real ones are lost too. Two matches (Wolverhampton,
Studley) still show slightly more wrong than right. `wonWeights.json`: 5 nets of 4, all 399 labels.

## Crosses: still the rule

Held out the weights did better (22 right, 11 wrong against 30, 25), but there are only 56 crosses in all eight
matches: too few to trust weights with 41 inputs. The cross measures and probe are in place; retrain with
`research/touch-2530` once more matches are published.

## How to retrain

`refresh-2440/gopc.sh ARM` (the last commit plus the judge files only, so other sessions' unfinished edits stay out),
`touch-2530/collect.py ARM`, `cards3.py` on the MacBook, blind readers with `READ.md`, `labels.py`, `train.py KIND`
(held out), `ship.py KIND CUT OUT`.

## Live, 31 December 2026

- bf9bb8d4 on main, released inside faa88214 (spec 2540); admin moved by the update round, 8765 rebuilt from main.
- Refreshed: 48 of 48 published parts, written once by the spec 2540 refresh built from main on top of this change
  (backups `library_analytics.before-2540.json`). Live balls won 847 to 317; 38 parts are identical to this spec's own
  build, the other 10 differ by two balls won in all, from the restarts spec 2540 changed.
- Not measured: Player Stats per player after the change (balls won per shirt fall with the totals).
