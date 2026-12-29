# 2020: Hudl teams told apart by brightness as well as colour

**Status:** kit finder in the worker; no live effect, because match moments do not run on Hudl matches. New moments model: no-go.
**Sensitive:** no. Nothing new was asked of Hudl; analysed runs and cached codings only.

Owner, 28 December 2026: "build 1-6". This is 3.

## Why

The kit finder knew a shirt by its colour without its brightness, so black and white shirts were never learnt, and black shirts lost in dark
turf had no colour at all (about 6 people in 10 against Manchester City).

## How

`hudl_kits.py` learns two kits in full Lab with brightness at half weight, counts an unreadable shirt as dark, and leaves keepers in neither.
Only Hudl windows use it. Veo inputs are byte-identical on 21 matches.

## Results

Three Hudl matches (Stoke, Cardiff, Manchester City). West Brom is left out: all four of its pitch fits are wrong by eye. Each match is read by
models that never saw it. "Team right" is of the moments whose kind and time agree with Hudl's codings.

| Models | Kits | Team right | Kind F1 | Team F1 |
|---|---|---|---|---|
| Old joint | Old | 96 of 243 (40%) | 0.352 | 0.139 |
| Old joint | **New** | 162 of 253 (64%) | 0.364 | 0.233 |
| New joint | New | 174 of 278 (63%) | 0.379 | 0.237 |

The kit finder is the whole gain; training again adds almost nothing. Takers of throw-ins and corners in the right kit: 67 of 98, was 39 of 67.

On 21 Veo matches, all scored by the same code:

| Models | Kind F1 | Team F1 |
|---|---|---|
| Veo only | 0.730 | 0.665 |
| Old joint | 0.723 | 0.663 |
| New joint | 0.723 | 0.666 |

So no new model goes live.

## Limits

- The test was told which shirt was ours that day. A new match needs a taught kit. The old kits' row had no such help.
- Three matches, one club's fixtures. Hudl's codings are the yardstick, not film read by eye.
- Even so, half of the moments called agree with Hudl's codings, and 3 in 10 of the coded ones are found. That is not good enough to show
  moments on Hudl matches or to publish them with the button (rule 80: the card says so).

Scripts: `~/Football-Memories-Workspace/research/hudlkits-2020` (scores in `f1.log` to `f5.log` on the MacBook).
