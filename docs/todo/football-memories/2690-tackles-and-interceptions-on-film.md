# Spec 2690: tackles and interceptions checked on film

Owner, 2 Jan 2027: "check tackles and interceptions on film". Spec 2610 split every ball won into a tackle (taken at
close quarters) or an interception (the loser played it at least `pass_min_m` and stood at least `tackle_m` from the
winner) and showed both in Player Stats, unchecked. Against a person's log they came out low for the owner's player.

## How it is measured

- Live code: every published part rebuilt from main's frontend on the MacBook (`refresh-2440` harness, arm `live2690`).
- **Are the shown ones right?** A random sample of live balls won, split by tackle and interception, drawn as blind
  cards (eight moments from 3 s before to 2 s after, winner and loser boxed 1 and 2 in random order, our kit top left,
  no app label). Read blind: is there a change of team, who won it, who lost it, and on film was it a tackle, an
  interception, a loose ball, a block or a keeper's take.
- **How many are missed?** Random in-play four-second cards from spec 2620 (every tracked player numbered), read blind
  for every change of possession and its kind. A film change is found when a live ball won of the same team falls in
  the card's window (1 s slack).

Tools: `research/won-2690` (outside git: film of children).

## Live balls won

310 on the 48 published parts: 224 tackles, 86 interceptions. In 24 the winner and the loser are the same tracked
person (one track labelled with both teams in turn), which the rule files as a tackle (`apart` is 0).

## How many are missed (random cards)

200 random in-play cards from the eight matches (25 each, 12.9 minutes of play), read blind: 84 changes of possession
with a team named (42 read as tackles, 18 interceptions, 11 loose balls, 3 keepers, 10 unclear). Nearly all were read
`sure: false` (small, far, camera cuts), so this is a rate, not a list of certain events.

| | Film changes | Found by a live ball won |
|---|---|---|
| All | 84 | 12 (14%) |
| Tackles | 42 | 8 |
| Interceptions | 18 | 2 |
| Ours won | 39 | 7 |
| Theirs won | 45 | 5 |

- Where the 72 misses go: 67 have no candidate at all (the possession spells never change team near the moment), 5
  were candidates the trained judge dropped, none cut by `min_possession_s`. Thresholds and the judge are not the loss:
  the ball-to-player step on the pitch map is, the same wall spec 2620 found for passes.
- Of the 21 live balls won inside these windows, 9 match no change on film.
- When both agree it is a change, the kind mostly agrees (film tackle: app tackle 7, interception 1).

## Are the shown ones right (cards of live balls won)

All 86 live interceptions and 70 random tackles (seed 2690), read blind (`READ.md`). A claim is right when the reader
sees a change won by the app's team. "No change" includes 6 cards one reader could not judge at all.

| | Cards | Right team won it | Winner named right | Loser named right | Won the other way | No change seen |
|---|---|---|---|---|---|---|
| Tackles | 70 | 42 (60%) | 40 | 33 | 6 | 22 |
| Interceptions | 86 | 50 (58%) | 43 | 31 | 5 | 31 |
| Read sure only | 21 | 16 (76%) | 16 | 14 | 0 | 5 |

The same rate as balls won in specs 2530 and 2661 (56%, 53%): splitting them changed nothing about which are real.

Tackle or interception, on the right ones:

| App says | Film: tackle | Film: interception | Film: loose ball | Keeper | Unclear |
|---|---|---|---|---|---|
| Tackle (42) | 26 | 6 | 6 | 1 | 3 |
| Interception (50) | 9 | 29 | 8 | 0 | 4 |

So the kind is right about two times in three when the ball won is real. Overall about 37% of shown tackles are real
tackles and about 34% of shown interceptions are real interceptions. Of the 24 balls won where one track is both
winner and loser, 6 were on cards: 3 right team, the loser never right (there is only one box).

## Verdict

- The counts are low mainly because most changes of possession are never seen (about 1 in 7 found), not because the
  rule or judge throws them away. Of those shown, about 6 in 10 are real and the winner is mostly the right person.
  Shown counts come to about a quarter of the changes on film, close to the 20-30% the person's log suggested.
- The tackle or interception split is right about two times in three on real ones; a loose ball shows as either.
- Nothing changed in the app. The rating does not use them. Player Stats' notes still say "not checked on film yet";
  rewording them is left to the owner.
- The fix is the same as for passes: who has the ball from the picture (spec 2630's holders) rather than the pitch
  map, so the possession spells change team where the film does. Candidates from picture holders were not tried here.

Reader caveat: recall cards were read almost all `sure: false` (2 of 84 sure); shown cards 21 of 156 sure, and the sure
ones came out better (76%). The rates are rough; the shape (few found, about 6 in 10 shown real) is clear.
