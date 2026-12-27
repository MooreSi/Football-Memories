# 1740: the kick-off is the very next restart

Owner, 27 December 2026, on a goal shown at 20:38 of Norton Lindsey v Studley (42:53 on the film): "this is just one of the
players kicking the ball into the goal after it had already gone out of play, you need to build in the logic that a goal is
determined by both a ball going into the goal and then the next moment will be a kick-off this is the absolute identification
of a real goal and not just someone kicking the ball into the goal".

Rule and numbers: [90-kick-off.md](../../system/rules/90-kick-off.md), "The kick-off is the very next restart".

## What had happened

- The app's model called no goal there. Spec 1650 wrote a Studley shot and goal at 42:53 into the match record by hand
  ("seen on the film"), making Veo's 5-0 into 5-1. That reading was wrong.
- Spec 1660's rule kept it: Veo logged a Norton Lindsey kick-off 58 s later, inside the 75 s the rule waits.
- The app's own reading had a Norton Lindsey goal kick 44 s after the "goal" (96% sure), before that kick-off. The rule did
  not look at what came between.

## What changed

1. **App** (`goalSettled.ts`, tests first): a goal only the club's tags have is added to the library's list only when the
   kick-off is the very next restart, by the club's tags and by the app's own reading.
2. **This match's record**: the hand-written shot and goal are out, the counts and score are Veo's again (5-0), in the
   owner's and Lambro's libraries. Copy of the record before: `research/goals-1730/record-before.json` in the workspace.

## Measured

Seven published matches, the app's own code over the live records and part runs: every score equals the record's, from the
saved library versions and from the model's raw output; Studley 5-0 with the record as it was and as it is now. None of the
47 real goals has a restart read between it and its kick-off.

## Not done

- A goal the app calls itself keeps the older rule: [decision 042](../../owner-decisions/042-app-goal-with-a-restart-before-its-kick-off.md).
- "Already out of play" is not read: nothing tagged the ball going out here.
- Veo's kick-off at 43:51 is still listed. It is Veo's own event and was left alone; on the film it looks like a free kick.
- The worker's goal judge was not changed: it already asks for a kick-off with no other restart first, and it called no goal here.
