# 2560: who shot, by trained weights where no shirt says so

Owner, 31 December 2026: "build the three film-read scorers into the weights". Spec 2540 left three of our 51 goals
named only by an answer stored after watching the film (`struck_shirt`). Anything stored is lost when a part is analysed
again, and teaches nothing for the next match.

## Why the weights of spec 2070 could not name them

`strikers.npz` picks which person struck the ball. At Sutton 593.7 and Studley 256.3 it already picked the right boy; what
was missing was his name. At Studley 121.3 the kick is right under the camera, in neither picture, so there was nobody
to pick.

## What was built

`namer.py` and `namer.npz` in the worker (66 KB, pinned by hash, plain numpy). Two small networks, five of each averaged,
score every number read in the match, and "nobody":

- **named**: who a person is, by his looks beside everybody whose shirt was read, what the same tracker's number was just
  before and after, who is in view elsewhere, and who was last seen where. Number, looks and movement together.
- **unseen**: who struck a ball that came from under the camera with nobody in sight: who was last with it there, who
  came back from there, and how little the striker weights could tell between those in view.

They run at the end of `squad_people.add_people`, so every match analysed from Video Lab gets them, and so does
`cli film-people` for finished runs (8 to 21 seconds a match, no film read). They write `film[].shooters`: rows of time,
tracker's number (-1 for the unseen kicker), shirt, chance, and the bar (`sure`, 0.85).

The page (`namedAtShot`) asks them last: after the page's own sure answer, a stored shirt and `carriedToShot`. A player
whose own shirt is on somebody else in view then is never named; the network alone made too little of that.

## Taught and measured

Taught by hiding what is known: 4,256 people with their own shirt kept from the network, 745 kicks with the kicker and the
ball hidden, 182 shots whose shooter was known, and the three goals. Each match was scored by networks that never saw it.

| | Named | Right |
|---|---|---|
| Known shooters, shirt hidden, at 0.85 (182) | 164 | 162 |
| Everybody with a read shirt, at 0.9 (17,024 questions) | 13,244 | 98.3% |
| Hidden kickers, at 0.8 (1,490) | 970 | 928 |

Known shots wrongly called unseen at 0.9: 1 of 182 before the rule that the ball must have been lost under the camera.

**The three goals, stored answers taken out:**

| Goal | Shirt | Never having seen that match | With it taught |
|---|---|---|---|
| Studley (`46b5` 256.3) | 5 | 5, 0.87: named without help, just over the bar | 0.91 |
| Studley (`1477` 121.3) | 6 | 16, 0.45: not named; 6 only once taught | 0.94 |
| Sutton (`8615` 593.7) | 8 | 16, 0.56: not named; 8 only once taught | 0.96 |

So 5 is something the weights worked out. 6 and 8 they know because they were shown them: another goal like those two would
be left blank rather than named wrong, not found.

## What changed on the eight matches

Real page code, the worker's real step, stored answers taken out: every score the same, all 51 scorers the same, nobody
blank, no other moment moved. Five more shots (none a goal) have a player:

| Shot | Shirt | Film |
|---|---|---|
| `6086` 228.7 | 14 | right: he swings, and "14" is read half a second later |
| `40fd` 558.3 | 5 | fits: hair, leggings and boots |
| `5ea9` 120.0 | 5 | fits: hair and leggings |
| `8f30` 182.7 | 5 | dark; fits as far as it can be seen |
| `8615` 223.7 | 7 | not settled: his number is never clear |

An earlier version named two shots wrongly (`cb5c` 15.7 as 8, `1c18` 56.3 as 16) and called a seen kick unseen (`267b`
67.3, plainly struck in view). Film sheets read before the answers were looked at found the first two. What the
network now knows: a number seen elsewhere within about a second, how long the two were in view together, how sure the striker weights were. All three are
left alone now.

## Limits

- The rows go with the shot times in `match_moments.json`. After the moments of a finished part are changed, run
  `cli film-people` for its players run.
- Wolverhampton `eb86` 536 and Studley `40fd` 181 stay blank: the weights are sure, but the page has that number on somebody
  else at that moment.
- `struck_shirt` still works, for a shirt read by eye. None is stored now.
