# Spec 2620: how many of our passes the app finds on film, and why it misses the rest

Owner, 1 Jan 2027: "Do this task here: Pass detection as one possession sequence" (the follow-up named in spec 2610,
where the app credited 20-30% of the passes a person logged for the owner's player). Goal: find more real passes
without adding false ones, measured on film, live only if it wins.

**Correction (spec 2630, same day):** on 1,598 cards the live rule finds about a third of our passes (114 of 327), not
one in six; the 161 cards here look unrepresentative. The trained linker below was built in spec 2630.

**State:** measured, not shipped. Nothing in the app changed. The rule the app uses is still the best shippable one;
the way forward is a trained model, which needs more film reading first (see the end).

## How it was measured

240 random four-second moments of the four games the person logged (Stratford, Easington, Cropredy, Leamington), 60
a game, seeded, each drawn as a card of twelve frames a third of a second apart, cropped round the ball, everybody
tracked boxed and numbered, our kit top left. Read blind, one card at a time: every pass that starts on the card,
passer, receiver, team, outcome. No app output on the cards. 161 cards were in play (10.7 minutes of play).

- Film shows 37 completed passes by our team (3.5 a minute, about the person's log's rate) and 13 by the other team.
- A film pass counts as found when an app pass of the same team starts within 1 s and names the same passer or
  receiver. The app's own passes inside the card windows with no film pass near them are counted too (a precision
  check on the same moments).

## What the app does now

| | Film passes found | App passes in the windows, not on film |
|---|---|---|
| Live (rule + trained pass judge) | 5 of 34 (15%) | 11 of 16 |
| Rule candidates before the judge | 11 of 34 | 21 of 32 |

That matches the counts in spec 2610: about one real pass in six is found, and about two in three shown are not passes.

## Why the misses happen

1. **Who has the ball is decided too coarsely.** The app puts the ball and every player on the pitch map and gives the
   ball to whoever is within 1.5 m. Players are detected three times a second and projected from the picture, so
   positions are metres out at times. For only 17 of 47 film passes (both teams) is the passer seen with the ball
   and then the receiver.
2. **Thresholds do not help** (passes from 3 m, reach 2.5 m, confirm in 2 checks, team by a 3 s majority, no
   stoppages: 7 to 15 of 34 candidates, always with more false ones). Confirms spec 2610.
3. **Team labels** of the passer or receiver are mostly right (56 of 68 of our people): 5 wrong, 7 unlabelled.
4. **The picture is much better than the pitch map.** Ball at a player's feet, measured in that player's heights:

   | Who has the ball from | Passer and receiver both seen with it |
   |---|---|
   | Pitch map (now) | 17 of 47 |
   | Picture, detections 3 a second | 20 of 47 |
   | Picture, full detector 10 a second (tried on the card moments) | 31 of 47 |
   | Picture, ball 10 a second, players from existing tracks | 27 of 47 |
   | **Picture, the existing ball chains (7.5 a second) + existing tracks** | **27 of 47** |

   So no new detection is needed: the ball chains the app already loads, with the player boxes, see most of the gain.
5. **Joining holders into passes is the wall.** With the picture holders, the best hand rule (holds of two samples or
   more, the ball bending or changing speed at a touch, people joined through `track_links.json`) finds 8 of 37 with
   5 of 10 false: better than live on these cards, but over whole matches it finds half as many passes as the app
   does now, so shown counts would drop. Not shipped. Kicks found from the ball's own path were worse (chains end at
   kicks). Of the passes where both players are seen with the ball, the links break evenly three ways: a one-sample
   touch (a one-touch pass really is one moment), someone else seen with the ball in between (ball in the air over
   them), and team labels.

## Next (a task of its own)

A trained linker over the picture evidence: each pair of picture holders within 3 s, with the ball's path, sizes,
speeds, bends and team labels as features, judged by weights learned from film. It needs a few hundred read passes;
one round of 240 cards gives about 50, so about six more rounds (reading costs most). Research tools and the read
cards: `research/possession-2620` (outside git: children on film). `picpass.py` is the best rule; `densecheck.py` and
`chaincheck.py` give the table above; `score.py ARM` scores any refresh-2440 arm on the cards.
