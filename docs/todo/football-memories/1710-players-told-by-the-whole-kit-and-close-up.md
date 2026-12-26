# 1710: players told by their whole kit and by close-up looks

Owner, 26 December 2026, after spec 1700: "You mention studley has issues with shirt numbers but you should also be using
other player attributes hence having the option to tag an outfield player from 2 upwards as well".

So a player keeps an app number (2 upwards) whether or not their shirt can be read, and the reading of shirts must not be what
decides it. This also answers decision 040: the app's own numbers stay, with the shirt number beside them.

## Why players went without a number

Counted on the match video, Studley, over 24,618 clear views of our players:

| | Share |
|---|---|
| Numbered | 74% |
| Looks learnt, but no player given | 12% |
| Their track taken for the other side's | 9% |
| Number dropped or on somebody else | 4% |

- **Sides were told by one colour**, the middle of a chest a few pixels wide on the whole-pitch video. Yellow in shade reads as
  nothing. At Stratford 86 whole tracks of ours, in plain view on the match video, were nobody's.
- **People on the line were taken for ours**: 43 minutes of them at Studley, 50 at Easington. Each held a player's number that the real
  player then could not have.
- **Looks were learnt only from the whole-pitch video**, where hair, sleeves and boots are a few pixels.

## Plan

1. Worker `squad_sides`: whose player a track is, by hair to boots on the match video, learnt from the match itself.
2. Worker: the match video's close-up pictures go into the album looks are learnt from.
3. App: who is left without a number after that, and whether position on the pitch helps.
4. Measure on all seven matches with readings hidden; look at the film; release; run the players again.

## What was built

- Worker `squad_sides`: whole kit, hair to boots, on the match video. A track never judges itself; held out, it agrees with the sure
  tracks 97 to 99.8% of the time in all seven matches. `squad_tracks` uses it over the one colour from above.
- Worker `squad_close`: close-up pictures of the whole person go into the album.
- App `squadAuto`: a group hardly ever on with a player whose number was read on it once is that player, not somebody new.
- App `squadKeep`: the part of a track whose player is surely somewhere else is placed by looks.
- Tried and left out: position on the pitch (no gain as a tie-break), taking the guesses' limits off, joining groups by share of readings.

## Measured before release

Against shirts read by eye on the film and whose kit it is. Live is spec 1700.

| Match | Ours numbered | Wrong player | Passes made + received | Shots |
|---|---|---|---|---|
| Studley | 76 to 84% | 4.9 to 3.6% | 53 to 53 of 127 | 4 to 4 of 29 |
| Stratford | 83 to 92% | 1.2 to 1.6% | 123 to 133 of 228 | 6 to 8 of 22 |
| Easington | 91 to 92% | 3.9 to 3.6% | 408 to 413 of 532 | 28 to 27 of 33 |
| Wolverhampton | 95 to 96% | 1.9 to 1.8% | 288 to 294 of 340 | 18 to 18 of 22 |
| Birmingham | now 94% | 2.4 to 2.0% | 216 to 230 of 269 | 21 to 25 of 28 |
| Leamington | now 97% | 1.1 to 0.8% | 360 to 363 of 384 | 30 to 30 of 39 |
| Cropredy | now 97% | 0.9 to 0.8% | 350 to 355 of 418 | 13 to 12 of 20 |

Several Studley passes lost were on tracks that go through two or three players in seconds: the old credit was luck.

## Live, from the real runs (26 December, 20:45)

| Match | Ours numbered | Wrong player | Passes made | Received | Shots |
|---|---|---|---|---|---|
| Studley | 83% | 2.7% | 25 of 64 | 31 of 64 | 5 of 29 |
| Stratford | 92% | 1.1% | 64 of 114 | 68 of 114 | 9 of 22 |
| Easington | 92% | 3.4% | 210 of 266 | 213 of 266 | 28 of 33 |
| Wolverhampton | 97% | 1.8% | 144 of 170 | 149 of 170 | 18 of 22 |
| Birmingham | 94% | 2.0% | 113 of 134 | 114 of 134 | 25 of 28 |
| Leamington | 97% | 0.8% | 181 of 190 | 182 of 190 | 30 of 39 |
| Cropredy | 97% | 0.8% | 175 of 209 | 177 of 209 | 12 of 20 |

Studley was looked at on a local copy; the others were only measured. A six-part match takes 33 to 47 minutes.
