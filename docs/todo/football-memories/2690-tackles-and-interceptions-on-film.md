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

(pending)
