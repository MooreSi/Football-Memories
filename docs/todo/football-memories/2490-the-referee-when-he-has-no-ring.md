# 2490: the referee when he has no ring

**Status:** measured 31 December 2026; no change.
**Sensitive:** no. Analysed runs only.

Owner, 31 December 2026: item 4 of the weakest figures, "the referee is missing from 8 to 21% of pictures".

## Measured

160 random looks across the eight published matches where nobody had the referee's ring were drawn whole, with the page's rings, and
read by eye (`~/Football-Memories-Workspace/research/referee-2490`: `pick.py`, `sheets/`, `JUDGE.md`, `answers*.jsonl`).

| The referee was | Looks |
|---|---|
| Out of the picture | 129 |
| Maybe in it (an adult in black far off, could be a coach) | 16 |
| Plainly in it | 15 |

**So he is missing while in the picture in about 1 look in 10 of those without his ring: roughly 1 to 3% of all looks, not 8 to
21%.** Of the 15 he was plainly in:

| What he had | Looks | Why (from the page's own rows) |
|---|---|---|
| The other side's ring | 6 | 4 at Easington: shirt colour gave him ours, then the "not ours, playing" rule (spec 2130) turned him to theirs; the referee weights never called him |
| Grey (nobody) | 5 | Nothing knew him; colour gave nothing |
| Ours | 2 | Wolves: the referee weights called him but a shirt read of 15 overrode them; Stratford: colour |
| Our keeper's | 1 | Birmingham: the referee weights called him, the keeper tag went by his track |

## Why no change

The two where an override beat the referee weights look like a guard to add ("a shirt read or the keeper does not overrule the
weights' referee"). Across all eight matches those weights' referee is overruled on 310 of 62,700 looks, and most of those
overrules are shirt reads of our numbers (16, 8, 7, 4...), which are probably right: the weights calling a player of ours the
referee. A guard would swap a few right looks for a few wrong ones, unmeasured. The real misses are the weights not calling him at
all (Easington): that needs more referees to train on, `research/referee-2090`.

## Open

- Retrain the referee weights with the Easington referee (and other dark kits near ours) when the next match comes in.
