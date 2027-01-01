# Spec 2610: per-player counts checked against a person's log, tackles and interceptions

Owner, 1 Jan 2027: the rating breakdown's counts (one pass for the owner's player) "don't fill me with confidence that you're
correctly tagging the moment to the players". Review an outside stats service the owner uses, which has many of the same games, research
externally how to improve weights, training and identification, and how professional teams evaluate a player; build it in.

## The outside log

A UK grassroots subscription. Its events are logged by a person (its "Commentator App", an analyst tier), not read from
the video. Its definitions are unpublished and its own figures are not always consistent (Leamington: 3 goals from
"1 of 3 shots on target"). It is a yardstick for scale, not truth. Read 1 Jan signed in as the owner; figures kept in
`research/counts-2610/truth.json` (never in git: a child's name and stats).

## What the comparison showed

The screenshot the owner sent is Studley (Norton Lindsey), not in the outside log. On the four games both have
(Stratford, Easington, Cropredy, Leamington), shirt 4 is the owner's player:

| | Stratford | Easington | Cropredy | Leamington |
|---|---|---|---|---|
| Goals (app / log) | 2 / 2 | 0 / 0 | 0 / 0 | 3 / 3 |
| Shots | 5 / 5 | 2 / 4 | 2 / 1 | 10 / 3 |
| Passes (log: attempted) | 10 / 48 | 18 / 54 | 23 / 84 | 11 / 45 |
| Balls won (log: tackles + interceptions) | 4 / 8 | 1 / 10 | 6 / 15 | 1 / 8 |

- **Identity is not the main loss.** Stratford: the team shows 74 passes and 66 are credited to a shirt.
- **The ball is placed 86-97% of frames** (gap filler included), so seeing the ball is not the limit either.
- **The rule finds about as many possible passes as the log has** (184 for our team in Stratford, the log about 185), but fewer
  than half are real passes on film (spec 2520: 160 of 359), and the trained judge keeps about 70.
- **Soft counting does not help**: the sum of the judge's probabilities equals the shown count within a few (69 vs 75).
- **Settings do not help**: passes from 3 m, the ball held 1 s, reach 2 m each moved shirt 4 by 0-3 passes.

So the missing passes are real passes the candidate rule never proposes, or proposes between the wrong two tracks.
Closing that needs new learning on film (below), not a threshold.

## Built here

- `analyticsTags`: every ball won says `how` (tackle: taken at close quarters; interception: the loser played it at least
  `pass_min_m` and stood at least `tackle_m` from the winner) and `from_track_id`. Kept by `libraryVersion`, `appAnalytics`
  and the gateway (`LibraryTag.how`, `from_track_id`).
- `creditPlayers`: `tackles` and `interceptions` (a split of `won`). Player Stats lists Tackles, Interceptions, Shot
  accuracy and Shots scored (shares only with five or more shots). My Player's kept counts are unchanged.
- Not built: pass accuracy. Our passes the other team intercepted came to 2-9 a match for the whole team, so it would
  read about 100% (the log: 81-93%).
- On the four games, shirt 4 tackles 3 / 1 / 4 / 1 (log 7 / 5 / 7 / 4), interceptions 1 / 0 / 2 / 0 (log 1 / 5 / 8 / 4).
  Neither is checked on film yet; both say so.

## Next (its own work, weeks)

From `reports/Event attribution from amateur video.md` and `reports/Professional player evaluation for youth ratings.md`:

1. Who had the ball as one sequence (possessor before and after, PathCRF-style), so a pass counts when the ball is
   unseen between the two; teach it from blind film cards sampled at random, not only from the rule's candidates, so
   misses are measured.
2. Name each track once with a probability over people (one place at a time, at most seven of ours).
3. Value passes, carries and balls won by pitch zone (xT-lite) in the rating, provisional, capped until checked.
4. Check tackles and interceptions on blind film cards before the rating uses them.

## Research

`research/counts-2610`: `arm.sh` (HEAD plus one change, every part of the four games on the MacBook),
`games.ts`/`score.sh` (shirt 4 and team against `truth.json`), `bundle.sh`.
