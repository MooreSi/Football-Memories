# 1960: a free-kick shot goes to whoever struck it

Owner, 28 December 2026: yes to "Shall I fix the free-kick credits?", after Easington's free-kick goal was found on a team-mate.

## What was wrong

A shot belongs to the last of ours on the ball just before it (spec 1630). At Easington (run `0a340a8a`, 223 s) the ball lay still by
shirt 8, who struck it; 0.13 s later the tracker had it 6 m away, beside a team-mate standing in front, and he got the shot and the goal.

## The rule (`shooters.ts`)

A ball that lay still (within 1 m for a second) until half a second or less before was struck by whoever of ours stood at it. Nobody else had
time to. If nobody of ours stood at it, the rule of spec 1630 stands. No free-kick tag is needed, so corners and penalties are covered too.
**Not** "the free kick's taker always": at Birmingham (run `73a9a94a`, 249 s) the kick was rolled to a team-mate who shot, rightly his.

## Measured, seven published matches, 198 shots of ours

- **Fourteen at or just after a free kick, read on film before any rule was run:** 11 right, 1 wrong, 2 with nobody. Now 12, 0 and 2.
- **All 42 parts built again with the real Lab page:** one field differs from before, that shot's player. At 27 settings of the three numbers
  the Easington shot always changes, and at most two others.
- The 29 shots judged for spec 1630 that are in these matches: 24 right, 3 wrong, 2 nobody, before and after.

## Not fixed

- **The two with nobody** (Studley `40fd77aa` 413 s, Leamington `e826e5ca` 408 s): the ball was not followed there at all.
- **A goal from a rebound** (since then: spec 1970, though not this one) goes to whoever took the shot that was blocked. Stratford `1c186426` 591 s: shirt 6 shot, the keeper blocked it and
  shirt 14 put it in. The ball is lost in the air, and the model gave the shot a 4% chance of being saved, so nothing kept tells them apart. A rule on
  "somebody else on the ball between" would change about 16 of 50 goals and was not tried on film. Stratford is on its earlier players run, which was not sure
  who shot and so credits nobody.

Tools: workspace `research/kicks-1960` (`go.sh base|new`, `rules.py`, `still.py`, `goals.py`).
