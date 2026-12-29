# 2130: whose side somebody is on, by their whole look

**Status:** see [HANDOFF](../../HANDOFF.md)
**Sensitive:** no

Owner, 29 December 2026: "keep on fixing anything else that comes up". Looking for rings of ours with no number turned up rings on the wrong people: one in ten at
Easington, most of them on their players, whose red shone orange in the low sun. At Studley our own yellow in the shade was nobody's colour. The players run and the
whole-pitch view are wrong together there, because both go by shirt colour.

## The rule

Worker, `squad_whose.py`, between the leaps (2110) and the crossings (2120):

1. Each match teaches itself. Everybody with a number is ours, read or not: the shirts read are the ones in the sun and say nothing of the shade. Everybody the players
   run says is not ours, with no shirt read, is not.
2. Each picture is judged by lines drawn from other labels, and only where it is plain and he is whole in the picture.
3. It speaks for two seconds either side at most, and only while the shirt reads as it did in the picture.
4. One of ours taken for another is ours and unnamed (0). One nobody could name who looks to be theirs is not ours (-1). A number is never taken away.
5. What looks say goes to the page as `film[].sides`.

App, `filmSides.ts` and `filmPeople.ts`:

- Somebody with no ring who looks to be ours has ours.
- Somebody in their ring has ours only where his number or the whole-pitch view says so too.
- Somebody in our ring who looks not to be ours has theirs if he plays for them, and none if he is a coach, a parent or a referee.
- A match without `sides` is as it was.

## Measured on the seven matches

| | Before | After |
|---|---|---|
| Our rings with no number, Easington | 10.9% | 9.4% |
| Studley | 14.1% | 13.4% |
| Stratford | 5.5% | 4.5% |
| Wolves | 6.1% | 5.7% |
| Leamington | 5.9% | 5.7% |
| Cropredy | 4.7% | 4.6% |
| Birmingham (more of ours have a ring; not all have a number) | 7.1% | 7.4% |

- Numbers: 1,112 looks gain one, 97 lose one. Every scorer is the same. No credit is lost or changes hands; ten are new.
- Five random draws of changes were looked at on film, about 100 each, and the rule changed after each of the first four. In the last: ours to theirs 6 of 6 at Easington, where two thirds of
  them are, and about half elsewhere; ours to nobody 7 of 9; nobody to ours all; theirs to ours 10 of 15; numbers gained all but one.

## Numbers that blinked

A tracker label keeps its claim on a number for 0.4 seconds after it was last seen. When a player got a new label the old one, empty, held his number, and he had none for a
look. Whoever is in view is now asked first (`numbersInPicture`). 2,854 looks gain their number, none loses one and no ring changes. With both rules our rings with no number
are: Easington 8.8%, Studley 12.8%, Stratford 4.1%, Wolves 4.9%, Leamington 4.2%, Cropredy 3.5%, Birmingham 6.7%.

## What did not work

- Judging by the stretch, and filling stretches with no picture from their neighbours: held-out figures said 99.7% right, film said half the changes were wrong. A label goes
  over to somebody else within a second, unseen, and held-out stretches do not show it.
- Taking a number away on looks alone: wrong more often than right in three draws.
- Dropping lessons that look like the other side: changes nothing.
- Naming one of ours by elimination (whom he looks most like of the numbers nobody else has then): 89 to 99% right on read shirts held out, and about 1,240 looks would have gained a number.
  39 were looked at on film: outside Studley most were plainly the wrong boy. Whoever is still unnamed is often a number the match never showed, or a child by the line.

## Left

- At Studley "not ours" is right only about half the time (343 looks).
- About 1,700 looks have one number on two people at once, away from each other. The 28 longest were looked at: the page shows it on the right one 27 times (Stratford,
  second part, 515 to 534 s, is the exception: 14 is shown as 16). Taking the number off the other by looks was tried: about 45 stretches qualify, none can be named, and
  as many numbers are lost as gained, so it was not built.
