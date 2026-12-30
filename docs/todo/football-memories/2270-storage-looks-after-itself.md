# 2270: storage looks after itself

**Status:** built 30 December 2026. What is live: see HANDOFF.

On the owner's "Build it". Finishes what spec [1390](1390-analysed-runs-keep-analytics.md) did by hand.

## What it does

| Part | Where |
|---|---|
| A players run no longer copies the boxed video, or makes a zip, when its match's first part is from before 19 December | worker `match_build.build_into_child` |
| A finished run loses `bundle.zip`, `annotated.mp4`, `analysis-base/` and `analysis-camera/` | worker `housekeeping.tidy` |
| A failed run keeps its working copies for 14 days | `FAILED_S` |
| A run's clip and the source clip it came from share one place on the disk (APFS clone, both files stay) | `housekeeping.share` |
| Finished runs move to the MacBook two days after their family's last run, one family at a time, by the checked copy of spec 780 | `housekeeping.move` |
| Settings > Advanced shows both Macs; Video Lab warns under 40 GB free | `storage.json`, gateway `/_admin/api/video-nodes/storage`, `MacStorage.tsx` |

All of it runs in the worker when no analysis, player numbers or import is waiting, and never stops the worker if it fails.

## What it can never delete

Owner, 30 December: no training data used for later matches, and no analysed match. Only the four names above are ever deleted, and only inside `<runtime>/jobs/<id>/`. `samples/` (source clips and whole-pitch films, what a match
is analysed again from), `published/`, training folders and labels are not written to; `test_films_training_sets_and_published_matches_are_never_touched` compares every file outside `jobs/` before and after.
A run whose clean clip is missing or short keeps everything, and so does one that asked for its downloads (`store_downloads: true`). Links are not followed.

## Kept as it was

- Runs already on the MacBook are not tidied: they were done by hand, and a file changed there directly makes the gateway answer 409 until its folder is listed from inside the container. Runs are tidied on the mini, before they move.
- Nothing moves when it would leave the MacBook under 40 GB free. The panel says so.
- A run that cannot move (something is there already, the copy differs) stays on the mini and does not hold up the others.

## Test plan

Worker `test_housekeeping.py`, `test_players_run_storage.py`; gateway `test_video_storage.py`; app `MacStorage.test.tsx`. All watched failing first, but the app's: written with the panel.
