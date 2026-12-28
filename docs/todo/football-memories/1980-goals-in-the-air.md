# 1980: a goal headed or volleyed in goes to whoever the ball was at in the picture

Owner, 28 December 2026: "improve the ball tracking so the remaining goals are right". After spec 1970, 11 of the 47 goals that could be judged on
film were still wrong (6) or had nobody (5).

## What was wrong

In most of the 11 the ball **was** seen beside the scorer. Who has the ball is worked out in metres on the pitch, and a ball in the air is drawn
where the ground behind it is: Stratford's header was placed 11 m behind the goal. So nobody was near it.

## The rule (`ballInPicture.ts`, used by `shooters.ts`)

For a shot that was a goal, look at the ball and the people in the picture instead. The last sighting (at least 50% sure, up to 2.2 s before the goal)
within 0.35 of a player's height to his side, from his feet to just over his head, is at him, unless one of theirs is nearer. He gets the goal when
that is later than the ground reading had it, or the ground reading had nobody. Shots that were no goal, and passes, are not touched.

## Measured on film: the same 47 goals

| | Right | Wrong | Nobody |
|---|---|---|---|
| Before | 36 | 6 | 5 |
| Now | 40 | 4 | 3 |

Two of the 47 are goals seen twice, in two overlapping parts. **Counted once each, 45 goals: 36 right, 5 wrong and 4 nobody before; 39, 4 and 2 now.**

- All 42 parts built again with the real Lab page: four shots change player, all four to the right track, and nothing else changes. They are three
  goals: Stratford 22:56 (in two parts), Studley 38:57, Cropredy 29:35.
- Settings chosen on six matches and scored on the seventh, each in turn, give the same. About one setting in ten tried was worse than no rule,
  mostly those that trust doubtful sightings.
- Three of theirs that are clear on film, run with the teams swapped: unchanged, two right and one wrong.
- The boxes in the run files are fractions of the picture, not pixels. The first version had that wrong and so did its tests; only the
  rebuild with the real page showed it.

## What the pages show

Shirts as the server hands them out, against close-ups of each scorer: Stratford 22:56 is now shirt 14 (nobody before) and Studley 38:57 shirt 6
(nobody before). Cropredy 29:35 has the right track at the shot, but that track covers an opponent, the scorer and shirt 16 within six seconds, so
the app is not sure who it is and still shows nobody. The table above counts tracks, so on the pages one goal fewer has its scorer.

## Tried and not used

- **Trusting a touch on the ground only where the picture shows the ball there:** one goal that was right went wrong at every setting.
- **Reading every picture instead of every fourth** (47 goals read on the MacBook): one more right (`7245`, 524 s), for a new worker stage. Kept
  for later: `research/ball-1980/dense`.
- **A credit for a goal with no shot:** see below.

## Not fixed

- **Four wrong:** `420d` 525 s, `7245` 524 s, `a0a2` 588 s, `b460` 588 s. The ball is hardly seen or not seen at the scorer.
- **Three with nobody:** `f4b6` 1 s is the goal of `b460` 588 s again, in the overlap of two parts. At `8a8f` 563 s and `999b` 182 s Veo's time for the goal
  is a little before the app's own shot, so the shot is dropped as play after the goal (`afterGoals`). Keeping it would name the wrong player in
  both, so they stay with nobody.

Tools: workspace `research/ball-1980` (`cv45.py` the settings, `conf.py`), film answers in `research/rebounds-1970/truth.py`.

**28 December, later:** Cropredy 29:35 shows shirt 7 since spec [2060](2060-one-label-handed-between-players.md).
