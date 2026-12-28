# 1970: a rebound goal goes to whoever put it in

Owner, 28 December 2026: "fix the rebound goal credits".

## What was wrong

The match moments model gives one shot and one goal when a shot is blocked, or is really a ball across goal, and somebody else puts it in.
The goal went to whoever was last on the ball before that shot (specs 1630 and 1960).

## The rule (`shooters.ts`)

The shot that was a goal belongs to the last of ours to **have** the ball by the time of the goal: at least 0.2 s at it before the goal, and no further from
whoever of ours had it before him than a ball at 20 m/s could have gone, because the tracker's ball can jump to a bystander. Nobody credited for the shot stays
nobody. The shot itself carries the scorer, so goals, shots, on target, assists and the shot map agree and no shot is added to the match. So
the player whose shot was blocked is no longer listed with that shot.

## Measured on film: all 50 goals of ours in the 42 published parts

Read before any rule was run. Three could not be judged and are left out.

| | Right | Wrong | Nobody |
|---|---|---|---|
| Before | 30 | 12 | 5 |
| Now | 36 | 6 | 5 |

- Six wrong goals put right, none that was right lost. One more changed from one wrong player to another (`7245`, 524 s).
- All 42 parts built again with the real Lab page: seven shots differ from before, nothing else.
- **The same on both ball paths**, the one the seven matches' saved statistics were made with and spec 1300's, which landed the same day. Two faults
  in the first version showed only there or in the shirts the page would show, and are tests now: the kick was measured from the shooter, not
  from whoever of ours had the ball last (`b460`, 79 s), and time at the ball after the goal was counted (`b460`, 40 s, which put a right goal wrong).
- One film answer was corrected: at `b460` 40 s the tracker swapped two players' labels, so the old credit (shirt 16) had been right.
- The settings were chosen on these same 47 goals, so expect less on a new match. Every nearby setting tried was better than no rule.
- Score it again (`rebounds-1970/compare.py`) after any change to the ball path.
- "Last of ours near the ball", without the two guards, took three right goals away.

## Not fixed (four of these since, in [spec 1980](1980-goals-in-the-air.md))

- **Six wrong:** in four the ball was not followed to the scorer at all, Stratford's (`1c18`, 591 s) among them; then `7245`, and `bb67` at 3 s, where the
  scorer is at the ball only as the goal is given.
- **Five with nobody:** no shot found, or the ball not followed before it.

Tools: workspace `research/rebounds-1970` (`truth.py` the film answers, `seq.py`, `final.py`, `grid.py`), rebuilds with `research/kicks-1960/go.sh`.
