# 2570: Ratings over all games on My Player

Owner, 31 December 2026, after spec 2550: "Yes, add ratings over all games to My Player".

## What was built

- `RatingsOverGames` on My Player, below the player's own numbers, for accounts with the Player Tags switch only
  (decision 048). For every analysed match where a number carries the player's name (the same matches as "own
  numbers", names carried between matches included), the rating Player Tags gives that match (spec 2550): his
  positions saved or answered there, else the kick-off guess, and the match's size a side.
- Average and best of the games rated; a game where he was seen under ten minutes is listed and not averaged. Each
  game opens its working, and a game with an open position question links to Player Tags to settle it.
- `namedRating` (`lib/matchRatings.ts`): a name on two of the app's numbers in one match is one player for it, the
  stretches of both rated together; on one number it is exactly Player Tags' rating.
- Worked out only when "Work out ... ratings" is pressed: each match takes a few seconds, and the matches take turns
  (`inTurn`), as the own numbers do.

## Measured

- On the real data (`research/rating-2550/named.ts`): Christian is named in two published matches, 4501 (number 4,
  centre-back by the kick-off guess, 51 minutes, 6.8) and Studley 575d (number 5, winger, 48 minutes, 6.3). The card
  shows an average of 6.6 over two games. Both positions are the app's guess.

## Not done

- The page was not looked at in the browser with a signed-in account: My Player needs the library backend, which the
  read-only stand-in does not serve. The card's behaviour is covered by `RatingsOverGames.test.tsx` and the numbers
  above come from the same code.
- No chart over time yet; a list newest first.
