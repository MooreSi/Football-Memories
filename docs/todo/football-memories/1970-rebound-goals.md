# 1970: a rebound goal goes to whoever put it in

Owner, 28 December 2026: "fix the rebound goal credits".

## What was wrong

The match moments model gives one shot and one goal when a shot is blocked, or is really a ball across goal, and somebody else puts it in.
The goal went to whoever was last on the ball before that shot (specs 1630 and 1960).

## The rule (`shooters.ts`)

The shot that was a goal belongs to the last of ours to **have** the ball by the time of the goal: at least 0.2 s at it, and no further from
whoever of ours had it before him than a ball at 20 m/s could have gone, because the tracker's ball can jump to a bystander. Nobody credited for the shot stays
nobody. The shot itself carries the scorer, so goals, shots, on target, assists and the shot map agree and no shot is added to the match. So
the player whose shot was blocked is no longer listed with that shot.

## Measured on film: all 50 goals of ours in the 42 published parts

Read before any rule was run. Three could not be judged and are left out.

| | Right | Wrong | Nobody |
|---|---|---|---|
| Before | 29 | 13 | 5 |
| Now | 36 | 6 | 5 |

- Seven wrong goals put right, none that was right lost. Two more changed from one wrong player to another (`7245`, 524 s; `b460`, 40 s).
- All 42 parts built again with the real Lab page: nine shots differ from before, nothing else.
- **On the ball path of spec 1300** (landed the same day; the seven matches' saved statistics are from the path before it): 35 right, 7 wrong,
  5 nobody. The one lost is `bb67`, 3 s: the new path no longer has the ball at the scorer. Measuring the kick from the shooter, as first
  written, lost a second one (`b460`, 79 s). Score this again (`rebounds-1970/compare.py`) after any change to the ball path.
- The settings were chosen on these same 47 goals, so expect less on a new match. Every one of 96 nearby settings was better than no rule.
- "Last of ours near the ball", without the two guards, took three right goals away.

## Not fixed

- **Six wrong:** in four the ball was not followed to the scorer at all, Stratford's (`1c18`, 591 s) among them; the other two are above.
- **Five with nobody:** no shot found, or the ball not followed before it.

Tools: workspace `research/rebounds-1970` (`truth.py` the film answers, `seq.py`, `final.py`, `grid.py`), rebuilds with `research/kicks-1960/go.sh`.
