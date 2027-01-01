# Spec 2630: passes the pitch map misses, found in the picture

Owner, 1 Jan 2027: after spec 2620, asked "Shall I run the six film-reading rounds and train the linker?": "Yes". Goal:
more of our real passes credited, no more false ones, measured on film held out by match; live only if it wins.

**State:** live 1 Jan 2027 (app f713ca58). Refreshed: 47 of 48 published parts (the 48th had nothing to add), backups
`library_analytics.before-2630.json`. Adds passes; changes nothing else the app shows.

## Film read

1,440 more random four-second moments (seed 2621), 180 from each of the eight published matches, only where the app
itself sees play going on, read blind like spec 2620 (twelve frames a card, everybody boxed and numbered). With the 240
of spec 2620: 1,598 cards, 327 of our completed passes on film.

**Correction to spec 2620.** On these cards the live rule finds 114 of 327 (35%), 42% of its passes real; on the
round-two cards of the same four logged games it finds 70 of 165 (42%). Spec 2620's 5 of 34 came from 161 cards
checked only by the reader for play, which looks unrepresentative: the live rule finds about a third of our passes, not
one in six.

## What was built

`frontend/src/components/videoLab/passLinker.ts`, weights `passLinkWeights.json` (5 small nets, 21 measures, trained on
15,345 possible passes from every card).

1. Each ball sighting the video saw (not held, carried, or whole-pitch only) is given to the person whose feet it is
   at, within 1.2 heights of their box; boxes are moved in a straight line between samples (people 3 a second, ball
   7.5; `picture().boxesNear` in decisions.ts).
2. A time somebody has it is a run of their sightings; a possible pass is one run to the next of somebody else, up to
   3 s and three people later. Team only when both ends are the app's own team for that person then (a referee or
   someone not playing has none).
3. The weights judge each; the best go first, each run giving and taking one pass; cut -1.0.
4. Added to the live rule's passes only where that team has none within 1 s, and never while play is stopped or within
   1 s of a restart (one corner was counted again as a pass 0.09 s after it without that).

## Measured (held out by match: every match scored by weights that never saw it)

| | Our film passes found (of 327) | Passer right | App passes in the card windows | Real |
|---|---|---|---|---|
| Live | 114 | 106 | 205 | 42% |
| Live + picture passes (held out) | 135 | 125 | 243 | 42% |
| The app's real output (cards also trained on) | 133 | 125 | 237 | 43% |

- Linker alone at cut -2.0 found 20 more film passes than live (90% range over resampled cards +4 to +36), the same
  share real. A stronger model (gradient boosting) and passer-only labels were no better: the measures, not the model,
  are the limit.
- 196 of 327 film passes have a possible pass with both people right; the judge keeps about 133 at live's precision.
- Whole matches, our passes: 159 to 191, 125 to 143, 37 to 47, 109 to 144, 74 to 92, 85 to 98, 116 to 127, 33 to 45
  (both teams: 226 passes added across 47 parts). Goals, possession and every other moment unchanged.
- Lead-ups (chances and assists): 90 unchanged; six shots gain a pass before them (chances, no goals); three goals
  change their last pass, checked on film: Leamington 1:25 and 9:22 now credit the player who laid it off or cut it
  back to the scorer (before: nobody, the pass did not reach the scorer), Stratford 4:57 credits nobody either way.

## Not done

- One-touch passes and the ball in the air over someone still break links. More film does not help the judge; better
  measures would (who is facing where, the ball's height).
- Numbers on a published match change only when it is refreshed (rule 87): see HANDOFF.

Research (outside git, children on film): `research/possession-2620`: `pick2.py` cards, `linker2.py` candidates and
measures, `train.py` / `bymatch.py` / `boot.py` / `union.py` measuring, `ship.py CUT` weights, `appscore.py ARM` any
refresh-2440 arm on the cards, `goalcards.py` the changed goals.
