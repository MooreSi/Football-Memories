# 2600: Match ratings in the gateway's Postgres, all of a player's in one request

Owner, 1 January 2027, after spec 2580 kept the ratings in the player-numbers files: "what would store them in
postgres instead?? just advise first", then, offered the files with one request or a Postgres table: "Postgres table".

## What was built (gateway repo, migration 0014)

- Two tables in the gateway database (`app/models.py`):
  - `match_ratings`: one row a published match: `record_id`, the answer's `key` and `logic` (what it was worked out
    from, and with which counting code), `format` (players a side), `questions` (open position questions),
    `worked_at`.
  - `player_ratings`: one row a player of that match: `player` (our tracker number), `stretches` (positions and
    when), `chosen`, `seconds` seen, `games` (what was counted for him in each position).
  Figures only: no names, titles or footage. The models' docstring records this exception to decision 011.
- `app/match_ratings.py` copies the player-numbers service's answer into the tables, once for each answer: rows whose
  `key` and `logic` match the answer are left alone, a new answer replaces the match's rows (players no longer rated
  go). An answer without ratings, or one that does not read as ratings, leaves the rows as they were. Each part of a
  player is checked where it is there, so the rows give back exactly what the service wrote.
- The service still has no database or network (spec 1890's design). The gateway copies:
  - in the minute round (`player_numbers.tick`, now given the session factory), so every match is in the database
    before anybody visits, and again after it is reanalysed, a position is chosen or the counting code changes;
  - on every ratings read, so a fresh answer shows within seconds.
- Routes, Player Tags accounts only (decision 048):
  - `GET /analysed-matches/ratings?ids=...` (new): every asked match the account can see, `{matches: {id: {current,
    overdue, ratings}}}`; at most 200 ids; matches it cannot see are left out.
  - `GET /analysed-matches/{id}/players/ratings`: the same for one match, now read from the database.
- My Player (`RatingsOverGames`) asks once for all the player's matches instead of once a match, and again every 4 s
  while any is being worked out. A match the answer leaves out says "could not be worked out" instead of waiting.

## Checked

- Gateway: new `tests/admin/test_match_ratings.py` (red first: module missing), spec 2580's tests unchanged and
  passing, migration test (models equal migrations on SQLite), ruff, mypy.
- Postgres 17 (throwaway container): upgrade to 0014, models equal the migrated schema, store then read gives back
  the same ratings, a second answer replaces them, downgrade to 0013.
- Frontend: `PlayerHubNamed.test.tsx`'s ratings test now stubs the one-request address (the per-match address it
  stubbed is no longer asked) and checks only one ratings request is made; a new test for a match left out of the
  answer.

## Live (1 January 2027)

- Gateway `pgratings-eb03886` (override `~/fm-archive-gateway/images-pgratings2.yaml`), migration 0014 applied; all 8
  published matches in `match_ratings`, 63 rows in `player_ratings`; admin library on d02fed99.
- The first deploy (gateway b47c319) stored nothing: its check wanted a player's `chosen` as a dict, as this spec's
  made-up test data had it, while the real answers (and `KeptPlayer`) have true or false. Fixed in gateway eb03886:
  the test data has the real shape, and all 8 live kept files were stored and read back unchanged before deploying.
- d02fed99 brought new counting code: the player-numbers service worked all 8 matches out again and the rows were
  replaced within a minute, with the new `logic`. That is the automatic update path, seen live.
- My Player not looked at signed in; the page code in the admin library calls the new route, which answers 401 to
  nobody signed in.

## Said plainly

- The ratings are in two places: the service's file (where they are worked out) and the tables (what the page reads).
  The round copies each new answer within a minute; a copy that fails is tried again next round.
- Rows of a match that is later unpublished stay in the table; they are never read, because every read goes through
  the published matches the account can see.
- The position averages are still applied on the page, as in spec 2580.
