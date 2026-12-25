# 1620: player numbers and Player Stats for the people a match is shared with

Owner, 24 December 2026, after spec 1600 put them in his own library: "Make it available for Lambro to see in his library".

## What

Somebody an analysed match is shared with sees what the owner sees on that match's library pages: the numbers on the video, the
player beside a moment, and Player Stats. It goes with the match, so it needs no Video Lab access, and unsharing the match closes it.

Shared with Lambro today: Easington, Cropredy, Leamington, Birmingham, Stratford. Wolverhampton was added on 25 December (spec 1630).

## How

- Gateway: `GET /_portal/api/analysed-matches/{id}/players` gives the newest finished match players run over the match's parts and the
  owner's answers about its numbers (`squad`), and `/players/squad_tracks.json` gives its tracks. Read-only; same visibility rule as the match.
- App: library pages read these (`SHARED_FILES` in `components/analysed/matchPlayers.ts`). Player Lab still reads the owner's runs.

## Rules kept

- Numbers only: no names exist in these files, and the run's other labels are not sent (decision 033 stays open).
- Not given: Video Lab, Player Lab's Who did what, or any other run of the owner's.
- The gateway goes live before the app: an old gateway answers 404 and the page keeps its old Player Stats panel.
