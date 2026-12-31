# 2550: Match ratings by position

Owner, 31 December 2026: "include a player score correlating their attributes during a game while in player tags
also per game selecting the position that player played during the game so the performance stats out of 10 are
calculated correctly ... a defender wouldn't be expected to score goals but to tackle, defend and take possession
... a forward, striker would be scored on goals scored, assists ... build it in and expose it to admin and Lambro,
also show how the score has been calculated." Then: "use the position they start off with at the first kick off,
while still allowing the user to correct this ... the coach may change a player's position during the game which
can be settled as a question/query in the app for the user to settle." And: "build into the rules whether the game is
5v5, 7v7, 9v9, 11v11 etc by understanding how many players are on each team; if unsure ... add this query into the
app for the user to change ... then mark the player shirt number to their actual position or player name if named."

Research: [reports/Position aware player match ratings.md](../../../reports/Position%20aware%20player%20match%20ratings.md)
(notes in `research_notes/Position aware player match ratings/`). Who sees it: decision
[048](../../owner-decisions/048-who-sees-player-ratings.md), the admin and Lambro (the Player Tags switch).
A calculated, explained rating is not an "invented rating": D-067.

## What was built

- **Positions per match** (gateway `player_positions.py`, `GET/PUT /_portal/api/analysed-matches/{id}/player-positions`,
  Player Tags switch only): each player's stretches from kick-off (`from_s` 0, then match seconds) in six positions
  (goalkeeper, centre-back, full-back, midfielder, winger, striker), and the questions answered (`settled`). One set
  a match, like the names.
- **How many a side** (`guessFormat` in `playerPositions.ts`): the number of ours seen on the pitch together in each
  8-minute stretch of play (the goalkeeper included), the count seen most often. Sure when that count is 5, 7, 9 or
  11 and at least half the stretches show it; otherwise the next format up, and Player Tags asks "How many a side was
  this match?" (5v5, 7v7, 9v9, 11v11, or any size from 3v3 to 11v11). Saved for the match (`format` in
  `player_positions.json`); a chosen size can be changed or handed back to the app's count. A match is rated against
  games of the same size where there are enough at the position (8, or 3 goalkeepers), and against every size
  otherwise; the working says which. Over the eight published matches: 7v7 on seven, and Studley asked (six of ours
  seen together most of the time: one was usually out of shot).
- **Position and name on the video**: in Player Tags each of our numbers on the video carries the player's name where
  one was given and the position he is playing at that moment ("Sam · ST", or "CB"), following the positions chosen
  or answered (`TagCaptions` in `NumberTag.tsx`).
- **Kick-off position** (`frontend/src/lib/playerPositions.ts`): where each of our players stood in the first five
  minutes after the first kick-off, against the rest of the team: how deep between our deepest and most advanced
  outfield player (back 35% defenders, front 15% forwards, the rest midfield) and how wide (full-back, winger).
  Against the team, not the pitch, because on Studley (5-0) every average spot was past halfway. Somebody hardly
  seen in those minutes takes the whole match instead. Shown as "the app's guess" until somebody chooses.
- **Position questions**: "Did the coach move anybody?" in Player Tags, with Watch, "Yes, <position> from <time>" and
  "No, stayed <position>". Asked when a player crosses between defence and the rest of the team for three stretches
  of play in a row (8 minutes each, 4 apart: about 16 minutes). Over the eight published matches that asks 16 times;
  asking about midfield and attack as well asked 22 to 65 times, mostly youth players swapping all game
  (`research/rating-2550/tune.py`). An answer either way is never asked again.
- **The rating** (`frontend/src/lib/matchRating.ts`), the report's design:
  1. points per position for each counted moment (table `POINTS`): goal 6 and assist 4 for everybody; ball won 1.5
     for defenders and midfielders, 1 for forwards; goals let in while on the pitch -2 goalkeeper, -1.5 centre-back,
     -1 full-back, -0.5 midfielder, 0 forwards; saves 2 for the goalkeeper;
  2. times how often the film checks found the stat right (`RELIABILITY`): goals 0.92, shots 0.77, passes 0.72,
     saves 0.6, balls won 0.56, crosses 0.54; assists, chances, on target, received and final third not checked
     on film, counted at 0.5; a rough or unchecked stat moves the rating by half a point at most;
  3. points a minute seen compared with the average for the position over the published matches
     (`ratingBaselines.json`, no names or numbers in it), pulled towards it by minutes seen (30 minutes counts half);
     a position with under 8 games is compared with all outfield players and says so;
  4. 6.5 is an average game; above it one spread is a point, below it half a point; 5 to 10; nobody seen under
     10 minutes is rated. A match in two positions rates each stretch against its own position.
  Distance covered is left out (age and growth more than play).
- **Shown** in Player Tags (each player's kick-off position, changes, rating and "How it was worked out") and as a
  "Match ratings" card in the match's Player Stats, both for Player Tags accounts only. The breakdown's rows add up
  to the rating shown, from 6.5, each with what was counted, what an average player in the position did in the same
  minutes, points each and how sure the film checks are.

## Measured

- Positions questions over the eight published matches (`research/rating-2550/tune.py`): 16 with the rule shipped
  (defence against the rest, three stretches in a row, never a "move" to the same part of the team); 22 to 65 with
  midfield/attack swaps included or two stretches in a row.
- Kick-off positions: one or two strikers a match, two or three centre-backs, one goalkeeper; 63 games of ten minutes or
  more (midfielder 20, centre-back 14, striker 11, goalkeeper 8, winger 7, full-back 3: full-backs are compared with
  all outfield players until there are 8).
- Each game rated against the averages of the other seven matches only (`research/rating-2550/rates.ts`): goalkeepers
  5.9 to 7.4, strikers 6.3 to 9.8, wingers 6.3 to 8.7, centre-backs 6.4 to 8.0, midfielders 6.4 to 8.3. The top ones are
  the goalscorers; a striker without a goal is marked down for it, a centre-back is not.
- Checked in the browser on Studley (real runs, read-only stand-in, nothing saved): the size question, a move
  answered (rating 6.5 to 6.7 with the centre-back stretch, the later question kept), labels on the video by time,
  the working (rows add up, "14 games at the position, all 7v7").

## Not done

- Kick-off positions are not checked on film against what the coach played.
- Assists, chances made, shots on target, passes received and final-third entries have no film check yet: they
  are counted at half and limited. A blind film check of assists and chances matters most (midfielders, wingers).
- The averages come from positions the app guessed. Rebuild `ratingBaselines.json` with `research/rating-2550`
  (`games.ts`, `build.py`) once positions have been chosen in Player Tags, and when the analysis changes (rule 87).
