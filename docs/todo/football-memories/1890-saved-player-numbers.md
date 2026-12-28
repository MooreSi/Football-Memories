# 1890: a match's player numbers are worked out once and kept on the server

Owner, 28 December 2026: "why does clicking on my player in lambros account take so long to load?", then "Build it".

**Why it was slow (traced on a real visit):** the page was up in 2 s, then spent 55 s working out who did what in seven matches, one after
another, in the browser. About 50 s of that is `numberPlayers` (3 to 12 s a match). Nothing was kept, so every visit did it again, and
each visit read 164 MB of tracking files.

## What it becomes

- **`player-numbers` service** (gateway stack, this app's backend image, no network): runs the app's own counting code (`matchPlayers`),
  bundled from the frontend into `backend/app/player_numbers/numbers.mjs`, on the Node that Playwright already brings. No new dependency.
- **Gateway:** keeps a request a match in `<runtime>/player-numbers/wanted/`, with a key made of everything the counts depend on (record,
  players run, answers, each part's analytics and tracks). The service answers beside it. A new round every minute, and on every read.
- **`GET /_portal/api/analysed-matches/<id>/players/numbers`**: each number's minutes and counts, for whoever can see the match. No names:
  the page joins them to the names, so a changed name shows at once and nothing is worked out again.
- **My Player** reads that. While a match is being worked out again the last numbers stay up. If the gateway is older, or the service has
  not answered in three minutes, the page works it out itself as before.

Not changed: a match's Player Stats, the sidebar and Reel Studio still work it out in the browser, because they need every moment.

## Rules

- The bundle must match the source: `src/server/bundle.test.ts` fails until `npm run build:numbers` is run and its result committed.
- A new bundle makes every match be worked out again (the service compares the bundle's hash).

## State

Live 28 December 2026: gateway 0fa069f (override `~/fm-archive-gateway/images-numbers.yaml`), the `player-numbers` container, admin library
on d676f3f. Families update themselves.

- Lambro's own page in a browser, through a read-only stand-in on the mini: the seven matches were up at 5.2 s, no tracking read. With the
  saved numbers blocked the same page took 49.5 s, and all 7 rows by every count were the same. The seven saved answers read in 0.3 s; the
  rest is the page's other requests, slower through the stand-in than live (2 s in the traced visit).
- Counting: 4 to 12 s a match in the container, 140 MB at most when looked at. The seven answers are 12 KB.
- Go back: recreate the gateway with `images-reader.yaml` and stop `fm-gateway-player-numbers-1`; the page then counts by itself.
- Not looked at signed in as Lambro.
