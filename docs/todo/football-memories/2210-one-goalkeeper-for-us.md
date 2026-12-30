# 2210: our goalkeeper is one person

**Status:** built and checked, 30 December 2026 (app only; no match is analysed again).

## What was wrong

Two people had our goalkeeper's ring at once in 477 moments of the seven matches. At Easington their 12 had it for twenty seconds in our area, and our 11 and a coach in other parts. At Studley and
Leamington it was the other way round: the tracker's number the keeper had went over to an opponent beside him at a corner and took the GK tag along, while he had a new number with only the ring. At
Cropredy our coach had the tag for 17 seconds as he stood beside our keeper.

## The rule (`filmPeople.ts`)

- **The tag moves** to the one with the ring when the tagged person's own picture then is an outfield player's (`wentOver`), unless the one with the ring is known to be an outfield player of ours (by
  number, by being one of ours the players run cannot name, or by looks) or is mostly the referee (`couldBe`).
- **The ring goes** from anybody else who has it while our keeper is somebody else: a player's ring of ours if he is known to be ours, else the side he mostly has, or none (`ringsWith`).
- Neither where one of the two tracker's numbers has just begun or is about to end (half a second): that is often the keeper himself with two numbers.
- What you said of somebody stands.

## Measured on the seven matches (against what was live)

- Moments with two of our goalkeepers: 477 to 99. What is left is mostly the keeper with two numbers for a look.
- 554 looks change. Same scorers. No other number changes: numbers gained and lost are the tag moving.
- On film: the large cases, 48 changed stretches drawn at random and all 54 not seen before. The faults found (about a dozen looks where the keeper lost his ring as his number changed, and five where
  one of ours became the keeper) are fixed by the last two rules, each with a test.
- Left: in one Studley corner (about 5 looks) the tag is on one of ours beside the keeper, and it was on an opponent before; three or four single looks are worse than they were.

Scripts: `research/reread-2200` (`gk2.json`, `k1b`, `k2b`, `strips2.py`), pages compared with `swap-2110/trydocs.sh k3 ../reread-2200/docs-h4 h4`. The next comparison starts from tag `k3`.
