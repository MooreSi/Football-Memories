# 1750: a number stays on the person in view, and numbers on the 2D map

Owner, 27 December 2026, about Norton Lindsey v Studley:

- "you keep on losing the player numbers even when they remain in shot clearly ... shirt number 5 loses the shirt identification
  when remaining in view close to the camera and many players you're unsure of when its obvious, review other models, weights and
  software/tools to improve the accuracy significantly"
- "shirt number 5, changes to 4, 6, 3, 12 etc. all while still being in view clearly - something has gone wrong with your analysis"
- "add shirt numbers to the 2d map as well"

## What was wrong

The number on a person in the match video was looked up through the whole-pitch track that person is linked to at that moment.
The link is worked out sample by sample and wanders between neighbours. The person in the picture does not change.

One case, part 1, the player in shirt 5 (person 354 of the match video, one unbroken person 240 px tall from 0:27 to 0:56):

| Time | Linked whole-pitch track | What it did to the number |
|---|---|---|
| 0:27 to 0:33 | 52, shirt 5 | right |
| 0:33 to 0:38 | 64, 72, 76, 75: none of them ours | number gone, for five seconds, in plain view |
| 0:38 to 0:50 | 81, shirt 5 | right |
| 0:50 on | 82, shirt 17 | changed to another player |

His shirt was read as 5 on the match video at 0:34 to 0:37, and those readings were thrown away, because the worker kept a reading
only when the linked track was one of ours. A second fault made it worse: a number goes on one person at a time, and a person who
had it through a wrong link could keep it from the person whose own shirt had been read forty times.

The tracker itself was not the fault. Our players near the camera are followed as one person for 22 seconds at the median and
98.7% of sure readings on a person agree with each other (1 mixed person in 93).

The badge is also not the shirt number: it is the app's own number (keeper 1, then 2 upwards in shirt order, owner decision 040).
At Studley shirt 5 carries 3, so a right answer reads as a wrong one. Video Lab's switch "Shirt numbers" shows the shirt instead and
the library follows it on that browser.

## What was reviewed

Two surveys, kept in `~/Football-Memories-Workspace/research/ident-1720`.

| Tried or read | Result |
|---|---|
| Tracking every second frame (15 a second) instead of three a second: our tracker, ByteTrack, BoT-SORT (boxmot 26.0.0) | Median time on one person 22 s to 24 s (ours) and 35 s (ByteTrack); agreement the same. Costs about 70 minutes a match. Not needed for this fault; a later step |
| How the winners of the SoccerNet game-state challenge decide identity | Keep each person's track pure, vote the number per track from the legible readings, one number a person, hard rule that two people in view are never the same player. Adopted, in the app |
| PARSeq (scene-text reader) as it comes, on our torso pictures | Useless untrained: agrees with our reader on 25 of 351, reads "1" for most. Needs training on our own pictures |
| Koshkina and Elder's pipeline (legibility, pose crop, PARSeq, track vote), small vision-language models as labellers | Not run: licences (non-commercial) or speed on Apple silicon. Their rules were used: legible readings only, a second digit is lost more often than invented |
| SAM-family video trackers, GTA-Link | Not run: too slow here, or a fix for a fault we do not have |

## Plan and what was built

1. Worker `squad_close`: every shirt in our colours read surely on the match video is kept for the person in the picture, linked or
   not (`film` in `squad_tracks.json`: window, follow, t, number, p). The votes for whole-pitch pieces are unchanged.
2. App `followNumbers`: those readings count for that person directly; somebody whose own shirt was read at least twice is ours
   whatever the link says and keeps the number for as long as they are in view; 7 and 17 (or 6 and 16) read on one person are the
   two-digit number when a quarter of the readings say so; where two people claim a number, the one whose own shirt was read has it.
3. App `whoOnFilm`: a pass or shot is credited to the player whose own shirt was read on that person, and nobody else in the picture
   is that player then.
4. App `mapNumbers` and `PitchMap`: our players' numbers on the 2D map (library page, Veo page, Video Lab), the same number the
   video shows for anybody in the picture, the track's own number for everybody else. It follows the Tags / Shirt numbers / Off switch.
5. Run the players again for all seven published matches.

A match whose players run has no `film` shows what it showed before.

## Measured

Yardstick: shirts read by eye from torso pictures of our near players, part 1 (48 people, 784 moments) and part 4 (30 people, 622
moments). Part 4 was labelled before anything was tried on it and nothing was tuned on it.

Over each labelled person's whole time in view (the owner's complaint):

| | Part 1 before | Part 1 after | Part 4 before | Part 4 after |
|---|---|---|---|---|
| Right number | 85% | 93% | 85% | 90% |
| of which drawn as sure | 74% | 85% | 74% | 85% |
| No number | 9% | 3% | 10% | 4% |
| Wrong number | 5% | 5% | 5% | 6% |

Only at moments between two readings of the labelled shirt (stricter about who is in the picture, kinder to any rule that uses
readings):

| | Part 1 before | Part 1 after | Part 4 before | Part 4 after |
|---|---|---|---|---|
| Right number | 91.6% | 99.5% | 89.7% | 96.6% |
| Wrong number | 1.1% | 0.0% | 1.0% | 1.1% |
| Number lost, times a player-minute | 2.3 | 0.7 | 1.2 | 0.0 |

The player in shirt 5 from 0:27 to 0:56 of part 1: one number throughout, drawn as sure, where it was blank for five seconds and then
another player's. The wrong numbers left are the reader's: 6 for 16 and 7 for 17, both ways.

Player Stats at Studley follows the video's numbers. The match's players worked out again on worker 10ce2cb (run a8ee1e75, 4,867
readings kept on 663 people over six parts) score the same as the replay above. With a known player, before to after: goals 0 to 1 of 5,
shots 5 to 7 of 29, on target 2 to 4 of 11, passes 25 of 65 to 29 of 66, received 32 to 38 of 66, into the final third 6 to 10 of 34,
ball won 4 to 2 of 7. The two "ball won" that went were both shirt 9's, each on a person the pitch link called 9 while another person
in the picture was the one read as 9 (one of them was read as 4 twenty-two times). Other single credits were not checked by eye.

Known and left: where the reader reads two people as one number and nothing says otherwise (7 and 17 mostly), the one read more often
has it for as long as both are in view, even at a moment when the other is the one being read. Favouring readings within 2, 4 or 10
seconds was measured and moved nothing by more than 0.3 of a point on either part, so it was not taken on. Part 4 was looked at five
times in all while settling these rules, so it is no longer a clean held-out part.

Costs: 23 ms a part to work out, 0.02 ms a moment of the map; about a minute more a part in the worker.

## Not done

- The shirt reader still mixes 6 with 16 and 7 with 17, and reads nothing on about four legible backs in ten. A stronger reader
  needs pictures labelled by eye: training on "same person, same number" teaches the child's look, not digits (spec 1570).
- Tracking at 15 samples a second.
- The owner's "12" was not found: no player 12 exists in this match's numbers (tags run 1 to 8, shirts 4, 5, 6, 7, 9, 16, 17).
