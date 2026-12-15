# 034: Player reel "number of games": games played, or games with that moment?

**Status:** open
**Raised by:** spec 1310, 2026-12-15

## The question
When a player reel asks for "goals in the last 5 games", is that the last 5 games the
player played, or the last 5 games in which the player scored?

## Why it matters
"Last 5 games played" can give an empty or short reel when the player had a quiet spell;
"last 5 games with a goal" always fills the reel but can reach far back.

## Provisional default in use
The last N games the player played (tagged in, or credited with a goal), newest first, the
same games Player Lab counts. The panel shows how many moments that finds before the reel is
made.

## What changes if the answer differs
`lib/playerReel.ts` would count only games with at least one of the chosen moments.

ANSWER:
