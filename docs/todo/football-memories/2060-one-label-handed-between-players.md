# 2060: one label handed from player to player

**Status:** live 28 December 2026 (worker a09c669); state in [HANDOFF](../../HANDOFF.md)
**Sensitive:** no

Owner, 28 December 2026: "fix the Cropredy goal so it shows the scorer and ensure the logic, weights and model are developed so
this improves for the next match".

## Why the goal had no scorer

The app follows people in the picture with a label. At Racing Club Warwick v Cropredy, 29:35, our 7 scored. His own label was
lost 1.6 seconds before the shot is marked and found again as another one just after the goal. In between, a label that had
been on one of theirs was on him, and half a second later it was on our 16, where the shirt was read. A shirt names a stretch
before its first reading, so the scorer was called 16 while the real 16 was being read a few metres away. Two people cannot
both be 16, so the app credited nobody.

## The rule (worker, `squad_relay.py`)

1. **Lost and found.** A player whose shirt was read is lost and found again within 4 seconds. A label that became one of ours
   after he was lost, is on his body where he was lost and where he is found, and has no shirt read on it between, is him.
2. **One number is one person.** Where a stretch is a number only by a shirt read later or earlier, and somebody else is read
   as that number before and after that moment, the stretch is one of ours nobody can name.

It runs at the end of every players run, so every new match has it. Finished runs take it with `cli film-people`.

## What did not work

"A label on him where he is lost and where he is found is him" alone was wrong most of the time: it is usually an opponent in
front of him, which is why he was lost. So the label must be in our kit, begin after he is gone, and not have been another of
ours beside him just before. A new label that starts on a lost player with nothing at the other end was right 89 times in 100,
which is too few to put a goal on somebody.

## Measured on the seven matches (on top of spec 1990)

- Rule 1 changes 13 short stretches, 9 seconds in all. Every one was looked at on film: right, but one that is half right (a third of
  a second, with nothing credited in it).
- Rule 2 takes a number off 195 stretch ends, 18 minutes in all. 17 with a moment in them were looked at before the rule was
  tightened: 14 right, 2 wrong, 1 unclear. Both wrong ones were a player whose shirt was read only after a break; the rule now asks
  for a reading before and after, and they became tests.
- What the pages show: **Cropredy 29:35, goal and shot, to 7**. Nothing is lost by anybody. Eleven other counts are new: five passes, two
  balls into the final third, two chances, a cross and an assist. On film none looks wrong, but in several the shirt cannot be seen:
  those rest on the whole-pitch view.
- Goals: 45 on film, by who is shown: one more right than before this spec.

## What it teaches

The shirt reader learns from people whose shirt was read, pictures of them before the first reading included. So the 7's pictures
at Cropredy were lessons for 16. They are left out now, in every match (`reader_lessons.RULES` 3). The worker takes every
match's examples again and teaches a new round by itself, and goes over to it only if it beats the one in use.

This spec itself is a rule, not trained weights: 13 examples are far too few to train on.
