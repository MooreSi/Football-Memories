# 2200: a plain 6 is not a 16

**Status:** live since 14:08, 30 December 2026 (worker 668f76d on both Macs). The seven finished matches were refreshed and each came out exactly as measured. The state before is a0b8da8, with `squad_tracks.json.before-2200` beside each result.

## Problem
A 16 seen side on reads 6, so one 16 read among up to three 6s made somebody a 16. All 42 people in the seven matches whose shirt read as the shorter number more, but who were shown the longer, were looked at on film: 28 are the
longer number, 9 plainly wear the shorter (once with the real 16 beside him), 5 cannot be told. At Birmingham nobody wears 14, yet one stray reading made a 4 a 14.

## What was built
`squad_people.py` in the worker:
- where the shorter number was read as often or more on one stretch, his looks say which of the two players he is, as they already did for two stretches of one label;
- a number nobody plainly wears in the match hides in no shorter one: read on a 4, it is a 4.

Everybody else is named as before. Letting the settled people teach the looks, or leaving them out, moved about 1,200 to 1,400 looks at Studley, some for the worse on film (a plain 4 shown 17), so neither was kept.

## Measured
All 9 put right, all 28 still right. Four matches do not change at all. Same scorers. Looks that change: Studley 212 (177 gain a number, 31 change, 4 lose it), Stratford 84, Birmingham 45.
Against people named by eye in two Studley parts: 1 wrong in 1,406, was 0. The five that cannot be told: four now read 6, one stays 14.

## The new shirt reader and finished matches
Measured at the same time: players of Studley and Stratford built again with `taught-727582b99f54` (spec 2040). Stratford, which it never learnt from, is the fair one: of the changes that could be judged on film about 7 were better
and 8 worse. At Studley the named people were all right before. **Finished matches are not built again with it**; new matches use it. The other five were not measured.

## Left
- Stratford, third part 27 to 37 s: a bare-armed player shown 16, unsure, by the whole-pitch view (he cannot be named on film); first part 17 to 19 s: an 8 shown 11.
- **Tried and dropped:** hiding the whole-pitch view's number on somebody the match video cannot name, where his looks say another player. Looks seemed to say half of those at Studley were wrong. On film, blind, of 40 such
  people at Studley and Stratford 20 could be told: the whole-pitch view was right on 15, looks on 3. It would have hidden mostly right numbers (`linkcheck.py`, `linkpick.py`).
- Tools: `research/reread-2200` (`mk.py` remakes the documents, `teencheck.py` scores the 42, `blind.sh` draws changes without the answers).
