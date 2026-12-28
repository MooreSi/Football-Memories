# 2010: the "Ball stays with its player" guess

Owner, 28 December 2026: "build 1-6" (item 2, better ball position).

**Result: tried, not switched on. No app code changed.** The guess is usually wrong, but no replacement removed wrong balls on
fresh matches without also losing right ones.

## What is wrong with it (`ballCarrier.ts`, spec 1080)

On the 335 settled labelled frames (spec 1300: Leamington, Cropredy, Easington) the guess is on show in 125: 23 right, 85 wrong, 17 with
no ball to see.

| Who was beside the ball | Right | Wrong | No ball in sight |
|---|---|---|---|
| The same person at both ends of the gap | 12 | 7 | 5 |
| Somebody at one end only (or different people) | 11 | 78 | 12 |

The ball has usually left the player, or not reached them yet. Up to 1.5 s a straight line is usually nearer than the player's feet.

**Taking the guess away does not leave an empty picture.** The page then falls back to the worker's `ball_fill.json` bridges, and those are
mostly wrong too: with the guess off, 6 right, 35 wrong and 8 with no ball to see on the same frames.

## The rule tried

Somebody beside the ball at one end only is drawn with it for 0.35 s instead of the whole gap. The same person at both ends is unchanged.

Labelled frames (right / wrong / missed / drawn with no ball / rightly nothing):

| | Today | Rule | Rule, and nothing drawn in its place |
|---|---|---|---|
| All 335 | 177 / 112 / 12 / 26 / 8 | 185 / 89 / 27 / 26 / 8 | 182 / 60 / 59 / 19 / 15 |
| Share of match time right, wrong | 71%, 21% | 71%, 18% | 71%, 13% |
| Best rule chosen on two matches, scored on the third, all three added up | 177 / 112 / 12 / 26 / 8 | 181 / 91 / 29 / 26 / 8 | 178 / 63 / 60 / 18 / 16 |

The 0.35 s was picked after seeing all three matches, so only the last row is a fair test, and there the rule chosen was not always this one
(twice it was the guess switched off altogether).

## Blind check on fresh film

44 moments from the published Veo matches outside the labelled runs and 44 from Hudl runs, drawn at random from moments where the two
versions differ. Close-ups of every mark were shuffled and judged right, wrong or unsure before looking up which version each belonged to.

| | Right | Wrong | Unsure | Nothing drawn |
|---|---|---|---|---|
| Veo, today | 6 | 37 | 1 | 0 |
| Veo, rule | 2 | 30 | 2 | 10 |
| Hudl, today | 3 | 36 | 5 | 0 |
| Hudl, rule | 0 | 29 | 2 | 13 |

On Veo five right ones were lost and one gained. The sample is small, but it points the other way from the labelled frames, and not losing right
ones was the condition. With nothing drawn in place
of the bridges, the same Veo moments would be 1 right, 11 wrong and 32 with nothing drawn: far fewer wrong balls, but 5 of the 6 right ones gone.
Both sources keep today's behaviour.

## What the statistics would do (42 published parts, real Lab page)

- **Rule inside the ball path: no.** Passes 1865 to 1798, balls won 761 to 702, and one right goal credit lost
  (`e826`, 563 s): 35 right, 6 wrong, 6 nobody. The passes reader uses who had the ball last, even when the drawn place is wrong.
- **Rule in the picture only:** all 42 parts identical, goals 36 right, 6 wrong, 5 nobody, as today. Any later try should be done this way.

## If it is picked up again

- A choice for the owner, not a measurement: an empty picture in place of a guess that is right about 1 time in 7.
- The bridges need the same look first, since they take over wherever this guess is removed.
- Patch, tests, cards, verdicts and scripts: `~/Football-Memories-Workspace/research/carry-2010` (`drawn.patch`, `ballCarrierKeep.test.ts`,
  `rules.py`, `loo.py`, `verdict.py`). The pictures show children: never commit them.
