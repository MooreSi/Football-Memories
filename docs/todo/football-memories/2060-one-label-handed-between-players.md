# 2060: one label handed from player to player

**Status:** live 28 December 2026 (worker a09c669, corrected by f6c6bf0); state in [HANDOFF](../../HANDOFF.md)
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

## Afterwards: the numbers drawn on the video (28 December 2026, late)

The first check counted credits only. A number is also drawn on everybody in the match video, so those were compared too, before and after, in all seven matches
(`research/drawn-2060`). About 2,300 looks at somebody gained a number and about 250 lost one. The 26 largest changes were looked at on film: most are right,
some cannot be told, and a few of about a second are probably wrong.

- **One real fault, corrected in f6c6bf0:** at Studley our 6 was read as 16 once and then as 6, and the real 16 lost his number for four seconds while the 6 wore it.
  A player is elsewhere now only by readings of the number itself, not a 6 for a 16. Counting such readings over the whole stretch was tried first and was
  wrong: at Birmingham the 6 and the 16 do change labels.
- The by-eye labels had one wrong player as well (Studley part 2, label 316); they were corrected by the session that keeps them.
- The correction changes no credit in any match. Four runs were renamed again (copies `squad_tracks.json.before-2060b`).
- **Known and open:** Studley part 2, label 316, 185 to 206 s: the label goes from our 16 to another boy of ours and the 16 stays on him. Nobody else
  is read as 16 just then, so this rule cannot see it.
- The shirt reader took its lessons again and taught itself a new version (`taught-3f974fe6a8e0`): more shirts read right on both unseen parts (693 to 712 and
  658 to 679) but more wrong too (8 to 13 and 7 to 10), so it stayed with the one it had.
