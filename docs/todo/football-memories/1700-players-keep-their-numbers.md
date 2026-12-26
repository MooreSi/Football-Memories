# 1700: players keep their shirt numbers

Owner, 26 December 2026, on Norton Lindsey v Studley: "its done a really bad job of identifying the players but importantly
keeping their shirt numbers when its obvious they haven't changed, build better logic into the analysis and the video
pipeline [...] improve it for all games".

## Why numbers were wrong or changed

- **Light was taken for a player.** In low sun the pictures sorted by sun and shade: the app found 11 outfield players for
  7 places, four of them mixtures, and never found number 17.
- **Few readings.** Shirts were read only on the whole-pitch video, where far players are small: about 4 readings a
  player-minute at Studley, 17 at Cropredy.
- **Guesses flickered.** With nothing read, each piece of a track was guessed on its own.
- **The link from the match video to the pitch jumps** to a neighbour 10 to 22 times a player-minute, a third of those back
  within 3 s, and the number on the video jumped with it.

## What changed

Worker:
1. `squad_close`: shirts are read on the match video too, where they are larger. Only where the link holds a look either
   side and nobody else is within a metre. A second on both videos is one look.

App:
2. `squadLight`: directions in which one shirt number's stretches scatter (light) count for less.
3. `squadAuto`: a group with no number of its own that known players' numbers were read on is nobody new; a number read
   clearly on 5 or more stretches is a player even when the pictures put them with a team-mate.
4. `squadKeep`: a guess never takes a number off a track. It changes once between two players seen, and a track nobody was
   seen on goes to somebody who is not elsewhere.
5. `followNumbers`: on the match video a number changes only when the evidence outweighs a cost, holds up to 4 s through a
   blink, is on one person at a time, and never carries on to somebody of the other side.
6. `squadKeep`, `unlike`: somebody whose pictures over a whole track look like none of the players gets no number. Seen on the
   Studley film: their goalkeeper in green wore one of our numbers in 65 of 560 readings, now 37.

## Measured

Readings of a fifth of the stretches hidden, the app asked who is there (right / wrong, %). The two columns use the same hidden stretches.

| Match | Before | After |
|---|---|---|
| Studley | 52 / 37 | 68 / 12 |
| Stratford | 79 / 8 | 85 / 7 |
| Easington | 89 / 4 | 91 / 4 |
| Cropredy | 96 / 3 | 97 / 1 |
| Wolverhampton | 90 / 4 | 92 / 3 |
| Birmingham | 87 / 6 | 90 / 5 |
| Leamington | 94 / 3 | 95 / 2 |

On the match video, against shirts read off it with over 90% confidence. Those readings now also feed the numbering, so this
is kinder to "after" than the hidden test is.

| Match | Right before / after | Wrong before / after |
|---|---|---|
| Studley | 60 / 74 | 17.7 / 3.3 |
| Stratford | 74 / 81 | 5.8 / 1.0 |
| Easington | 83 / 85 | 5.3 / 3.8 |

Changes of number at Studley: 8.7 a player-minute to about 0.6. A number was on two people at once in 6 to 11% of
moments in every match, and now never is.

Player Stats, moments matched to a player (before is spec 1690's code on its own readings):

| Match | Passes before / after | Shots before / after |
|---|---|---|
| Studley | 26 / 26 of 65 | 3 / 5 of 29 |
| Stratford | 62 of 113 / 63 of 114 | 6 / 6 of 22 |
| Easington | 193 of 267 / 198 of 266 | 28 / 28 of 33 |
| Cropredy | 170 of 208 / 174 of 209 | 13 / 12 of 20 |
| Wolverhampton | 143 of 170 / 141 of 169 | 17 / 18 of 22 |
| Birmingham | 108 of 136 / 110 of 135 | 20 / 22 of 28 |
| Leamington | 176 of 192 / 179 of 193 | 29 / 30 of 39 |

## Live (26 December 2026)

App 5605660 on admin and Lambro's library, worker 8d579cd on both Macs, and the players of all seven matches worked out again
(22 to 33 minutes each, finished 04:54). Both accounts are served the new run of every match; an account it is not shared with gets 404.

On the match video, live runs, against shirts read off it with over 90% confidence:

| Match | Right | Wrong | Changes a player-minute | Our shirts with a number |
|---|---|---|---|---|
| Studley | 75% | 4.1% | 0.66 | 67% |
| Stratford | 81% | 1.0% | 0.23 | 60% |
| Easington | 85% | 3.6% | 0.37 | 82% |
| Cropredy | 83% | 0.9% | 0.21 | 95% |
| Wolverhampton | 94% | 1.8% | 0.38 | 94% |
| Birmingham | 92% | 2.4% | 0.32 | 92% |
| Leamington | 92% | 1.1% | 0.40 | 96% |

No number was on two people at once in any match. Player Stats, moments matched to a player, against what was live before
specs 1690 and 1700:

| Match | Passes before / now | Shots before / now |
|---|---|---|
| Studley | 22 of 65 / 27 of 64 | 5 / 4 of 29 |
| Stratford | 48 / 61 of 114 | 7 / 6 of 22 |
| Easington | 183 / 197 of 266 | 21 / 28 of 33 |
| Cropredy | 157 / 173 of 209 | 15 / 13 of 20 |
| Wolverhampton | 142 / 141 of 170 | 17 / 18 of 22 |
| Birmingham | 105 / 107 of 135 | 19 / 21 of 28 |
| Leamington | 175 / 180 of 193 | 28 / 30 of 39 |

All seven: passes 832 to 886, shots 112 to 120. Three matches lost one or two shots.
The Studley page was looked at for 20 s of play in a local copy on the live data: numbers steady, none twice. Not looked at signed in,
and the other six were measured, not watched.

## Tried and not used

- Holding a number for as long as the person is in the picture: more covered, but on two people at once in 73% of moments and
  on the other side's players. Found only because both were counted.
- One mean look for a whole piece: much worse. Letting a player who is seen elsewhere give up the rest of a track to a
  guess: more changes for little.
- Adding up the pictures the reader rejects: they lean to the right number at Studley, and to the reader's habits elsewhere.

## Limits

- At Studley about a third of our shirts on the video still have no number. Backs in deep shade cannot be read by eye either.
- The low sun colours of Studley still rest on the hand correction of spec 1650.

## Checks

Worker: whole suite, ruff. Each rule of `squad_close` switched off in turn fails its own test. App: 385 files, 2659 tests,
typecheck, build. Two test fixtures gained the new required field `oursAt`; no expectation was changed. Backend untouched, not run.
