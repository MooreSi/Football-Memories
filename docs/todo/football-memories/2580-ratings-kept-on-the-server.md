# 2580: Match ratings kept on the server, and shown first on My Player

Owner, 1 January 2027: "Christian's match ratings - this should work out the player ratings for every player for every
match analysed and store this in the database as opposed to populating it every time i click it. also when a match is
reanalysed or updated due to improved weights the player rating should also update automatically. also move the
players match ratings above the players own numbers". Then: "loading the match ratings each time takes too long".

## Why it was slow

Spec 2570's card worked every match out in the browser (the players run, every part's tracking and moments), a few
seconds a match one after another, and only once "Work out ... ratings" was pressed. The slow part is the same one
spec 1890 moved to the server for the own numbers.

## What was built

- The `player-numbers` service (spec 1890) already works each published match out once, with the app's own code, and
  again whenever its key or its code changes. Its answer now also holds `ratings` (`keptRatings` in
  `lib/matchRatings.ts`): for every one of our numbers, the positions (saved in Player Tags, else the kick-off guess),
  whether somebody chose them, the seconds seen, and what was counted for him in each position; plus the match's
  players a side and the open position questions.
- The gateway (`player_numbers._request`) puts the match's saved positions (`player_positions.view`) into what it
  asks for and into the key. So a match is worked out again when:
  - a part is reanalysed or a file it reads changes (analytics, moments, tracking, players run: spec 1890's key),
  - the counting code changes, which is how improved weights reach the page code (the bundle's hash),
  - somebody chooses or answers a position, or sets the players a side, in Player Tags.
  The gateway's round asks for every published match each minute, so this happens without anybody visiting.
- New route `GET /analysed-matches/{id}/players/ratings`, Player Tags accounts only (decision 048). The numbers route
  strips `ratings`, so accounts without the switch never receive them.
- My Player (`RatingsOverGames`) reads the kept ratings and rates each game against the averages (`namedFromKept`,
  microseconds). No button. While a changed match is worked out again the last ratings stay shown. The panel is now
  above the player's own numbers.
- `namedRating` is now `keptRatings` then `namedFromKept`, so the page's rating and the kept one are the same code;
  `matchRatings.test.ts` checks they agree after a JSON round trip.
- `nameKey` moved to `lib/playerKey.ts` so the server bundle can use it without React.

## Measured

- The new bundle run over the 8 published matches' real requests in the live container: 6 to 17 s a match (server
  only, once); the numbers part identical to what was kept for all 8; ratings for 7 to 9 numbers a match, all 7v7,
  0 to 4 questions; 8 to 15 KB a match.

## Not done / said plainly

- Stored in the player-numbers store on the server (`runtime/player-numbers/<match>.json`, beside the numbers), not
  in a Postgres table: that is where the app already keeps worked-out match figures, it needs no migration, and the
  service has no database or network by design. Same effect for the page: read, not worked out.
- The averages (`ratingBaselines.json`) are applied on the page, so a rebuilt averages file changes every rating at
  the next page load without a recount.
- Player Tags' own page and the library's Player Stats card still work the match out in the page: they already load
  the match's players for the video and roster, and a position change there must show at once.
- Not looked at signed in (My Player needs the library backend the read-only stand-in lacks).
