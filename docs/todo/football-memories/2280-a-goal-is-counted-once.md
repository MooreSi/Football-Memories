# 2280: a goal is counted once

**Status:** built and measured, 30 December 2026

## Problem
Owner, after Sutton United's 3-2 first read 4-2: "you need to fix and ensure double counting goals doesn't occur as this messes up the stats, build in the rules, log, weights, ml learning etc."
A match is analysed in parts that overlap by 12 s, and both can see a goal at a join. The first fix that day (813cdc4e) only joined two sightings within 2 s **for the same team**.

## How it was measured
Goal readings of 21 matches by models that never saw them (`research/goals-1420`), each of 172 goals cut in two at every half second from 9 s before to 9 s after it: 6,613 joins.

| | Joins with a goal counted twice | Real goals found | False goals |
|---|---|---|---|
| Before 30 December | 62 | 16,407 | 872 |
| 813cdc4e, that afternoon | 62 | 16,407 | 872 |
| This spec (the app's own code) | **0** | 16,407 | 872 |

- Two sightings of one goal are up to 4.3 s apart (95% within 1.3 s). In all 62 the parts gave the goal to **different teams**.
- Real goals: in 57 Veo matches, 416 goals, the closest two are 18 s apart; as the app reads them, 16.7 s. A limit of 18 s already loses one, so the limit is **12 s**.
- Asking for a kick-off between two goals as well changed nothing, so it is not in the rule.

## What was built
1. **The rule** (`components/videoLab/oneGoal.ts`): two goals within 12 s are one, whichever part or reader saw them and whichever team each gave it to. Veo's team decides, else the first sighting stands.
   Used by the library (`appAnalytics`, before and after Veo's missed goals are added) and the Lab. Every score, scorer, reel, stat and commentary reads from there.
2. **One of Veo's goals stands for one of the app's** (`goalSettled.ts`). A false goal within 30 s of a real one used to be kept as "the club has it too"; the second of two quick goals was taken for the first and not added.
3. **Shots and restarts** at a join are one too when the parts give them to different teams.
4. **The log.** The counting service writes a line a match: score, Veo's score, how many were seen twice. A goal counted twice, or a score unlike Veo's, is a warning. The sightings are kept in `player-numbers/<match>.json` (`goals`).
5. **Before publishing**: a goal still counted twice stops it; a score unlike Veo's says which goals differ and when.

## Weights: tried, not used
Whose goal it was, when two parts disagree, was put to a logistic model on how sure each part is, the kick-off each saw and where the join is. Each match left out: **0 of 62 right**. The 62 are only three goals in
two matches, too few to learn from. The first sighting is right in 61, which is two goals of one match, so it is a default and not a finding. Veo's word decides on every published match today.
Each new match keeps its joined goals with both readings, so there is something to train on later: `research/one-goal-2280` (`data.py`, `score.py`, `pick.py`). Try again from about 20 goals in 8 matches.

## Open
- False goals away from a real one (872 in the table, 11 when no part is cut) are another fault: the goal judge's (spec 1420).
- A Hudl match with no Veo tags has no second opinion on whose goal it was.
