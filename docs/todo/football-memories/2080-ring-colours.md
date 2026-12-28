# 2080: the ring's colour on the wrong people

**Status:** live 28 December 2026 (737d0673); state in [HANDOFF](../../HANDOFF.md)
**Sensitive:** no

Owner, 28 December 2026: "Yes and ensure this correction builds into the model for other games" (after: spectators with our blue
ring at Racing Club Warwick v Stratford, and one of ours with their orange one at 61:26).

## Why the rings were wrong

A ring goes by shirt colour. Our white shirt in the shade reads dark blue, which is also the colour of a parent's coat, so about
18,700 looks at Stratford had our ring on somebody who is not ours. The old rule for the sideline asked for a metre outside the line;
parents stand nearer than that, often on it.

## The rules (app, so every whole-pitch Veo match has them, new ones included)

1. **People who stand by the lines** (`standingByPitch`, `identityLayer.ts`): on the line or beyond it, within 1.2 m of one place for 12 seconds.
   They are "Not a player". It goes by the person, not the tracker's number, which passes from a parent to a player.
2. **Two views against the shirt** (`withSides` in `filmSides.ts`, `ringsWith` in `filmPeople.ts`): where the players run and the whole-pitch view
   both say somebody is ours, their ring becomes ours. Where both say he is not, ours becomes theirs if that is the ring he mostly has, else none
   (a referee, a coach). Neither view is enough alone.
3. **What keeps our ring:** the whole-pitch view being on one of ours at that very moment, or a shirt that is plainly ours (`plainlyOurs`, `kits.ts`).
   Only a strong colour can be plain: never white, nor yellow in low sun.
4. **Numbers:** somebody turned to ours whom the players run cannot name shows a linked number only when it is sure. Of the unsure ones read by eye,
   0 of 20 were right; of the sure ones, 11 of 16.

What the owner says of somebody stands above all of it, and so does a shirt read on him.

## Measured on the seven matches

| | Before | After |
|---|---|---|
| Stratford, looks with our ring and no number | 20,536 | 2,438 |
| Stratford 61:26, our player | orange | blue |
| Goals with a scorer, all seven | 44 | the same 44 |
| Studley, numbers read by eye | 12,410 right, 48 wrong | 12,421 right, 56 wrong |

The Studley row was rescored on 28 December after one by-eye label (`40fd` 316) was found to run on over two other boys; it read 12,459/59 and
12,470/67 before.

Judged on film by the assistant, not the owner, on 264 single looks drawn at random after the rules were settled:

- **Our ring taken by rule 2:** about 92 in 100 right, weighted by match; 29 of 30 at Stratford. Worst at Birmingham Rangers, where our huddle at
  the touchline lost some rings (657 looks lost ours in the match, some of them rightly).
- **Taken by rule 1:** parents, coaches and substitutes. Substitutes in our kit lose the ring too, which is meant.
- **Turned to ours:** right at Stratford (14 of 14) and nearly always at Studley. In the other five it is a few dozen looks a match, and about half were wrong.

Possession moves by 1.3 points at Stratford (38.4% to 39.7%) and by 0.3 at most elsewhere; events by a few in a thousand. The saved statistics were not
redone for that: a part takes the new figures the next time it is opened in Video Lab.

## What did not work

- Judging a stand-still by the tracker's number took the ring off nine real players.
- A plain shirt judged over a whole stretch saved almost none of ours: the tracker's number had been on somebody else for most of it.

## Not covered

- Referee rings are left alone. Both views have our own player under one for 410 looks at Studley and a handful elsewhere, and a parent sometimes has one.
- Hudl matches have no whole-pitch tracks, so rules 1 and 2 have nothing to go by there.
- These are rules, not trained weights: nothing was retrained.
