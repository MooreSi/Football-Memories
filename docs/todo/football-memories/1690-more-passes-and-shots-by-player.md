# 1690: more passes and shots matched to a player

Owner, 25 December 2026, after Norton Lindsey v Studley credited 22 of 65 passes and 5 of 29 shots: "fix the player
stats so more passes and shots are matched".

## Why moments went unmatched

Counted on the seven published matches:

- **A track that is mostly theirs was thrown away whole.** The tracker can go from their player to ours without the two
  being seen to meet, and the team was decided once for the whole track. Passes and shots lost to that: Easington 27,
  Stratford 20, Studley 9, Birmingham 7, Wolverhampton 3.
- **The link between the follow camera and the whole pitch blinks.** 37 Cropredy passes had none at the very moment,
  nearly all had one within 0.4 s.
- Players the app is not sure of. These are right only about 6 times in 10, so they stay uncredited.
- Shots with no shooter at all (Studley 7, Stratford 6): corners, throws and scrambles. No reliable rule found; left alone.

## What changed

1. Worker `squad_tracks._worn`: the stretches of a track where our kit is worn are kept, at least 3 s long, with a second
   left out where it changes sides. Two such stretches of one track are not joined over the other side's.
2. App `whoFollowed`: when the very moment names nobody for sure, the nearest link within a second does, if it is sure.
3. App `without` (squadNumbers): where another of our numbers is read within 2.5 s and this player's is not read better,
   nobody is credited. Rule 1 alone brought in moments whose shirt plainly said another number.

## Measured

Shirts of newly matched moments read by eye with the app's answer hidden; only moments with a readable number count.
The sheets were not tuned on beforehand, but rule 3 was written after seeing their mistakes, so its 71 of 76 is kind to it.

| | New moments right | Moments already matched, right |
|---|---|---|
| Rules 1 and 2 | 82 of 94 | 29 of 29 |
| All three | 71 of 76 | 29 of 29 |

Three of the five left wrong are one Wolverhampton stretch (8 taken for 7).

Live with spec 1700, whose document has the final Player Stats for the seven matches.
