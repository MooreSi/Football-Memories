# 2260: a coach in a tracksuit of the kit's colours has no player's ring

**Status:** done, 30 December 2026

## Problem
Sutton United Tigers, 6 December 2026, is the first match analysed after the weights for people who are not playing (spec 2140) were trained, so it is their first fair test. They found
95% of the coaches, neighbours' players and substitutes in bibs. They missed one man all match: the other side's coach, in a green tracksuit over their green kit. 189 pictures of him,
nearly all with a player's red ring, and the weights sure he was a player.

## What was done
The match's people were put in 72 groups of pictures and read by eye, and the weights trained again on all eight matches (`bystanderWeights.json`, same shape, same bar). No rule changed.

## Measured
On matches the weights never saw, average of the seven older ones: 87% of such people found, 0.5% of players lost, about what seven matches gave. More copies averaged, or another bar, gave nothing.

| | Rings of the other side that go | come back |
|---|---|---|
| Sutton United | 3,929 | 49 |
| The seven others | 487 | 509 |

18 of 18 looked at that go at Sutton United are the coach. In the others it is the same people as before, a few more here and a few fewer there. Every goal keeps its player and no number changes.

## Open
- A coach in his team's colours at a match the weights have not met may still be missed: held out, Sutton United's was. Add each new match (`research/bystanders-2140`: `label8.py`, `train8.py`, `ship8.py`).
