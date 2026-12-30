# 2270: storage looks after itself

**Status:** live since 17:44, 30 December 2026: worker 4a920f9 on both Macs, gateway storage-54916a9, app 16f1d1f8.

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

## First round, 30 December

26 runs tidied (4.7 GB of working copies), 19 moved to the MacBook in eight minutes. All 1,236 files of the 54 runs there hash as their manifests say; the eight published matches open. Free: mini 165 GiB, MacBook about 159 GiB before the move.
The two Birmingham Rangers parts whose `veo_tags.json` was corrected on 16 December now list that file as it is (`manifest.before-2270.json` beside them).

Rollback: worker 668f76d (MacBook backup `src.668f76d`), gateway override `images-publish.yaml`. Deploy script: `~/Football-Memories-Workspace/research/storage-1390/deploy.sh OLD NEW`.
