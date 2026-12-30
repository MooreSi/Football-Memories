# 1390: analysed runs keep the analytics and one clean clip, not copies of the video

**Status:** Building (step 1 live 19 Dec 22:00, worker 0fb6c4b and app ed1b982; steps 2-5 open, step 5 needs the owner)
**Sensitive:** no for steps 1-3 (worker run folders and the gateway's run file route; no Hudl
or Veo request, credential or library file). Step 5 deletes run files: owner's yes first, and
`/safe-change` governs it.

Owner, 19 December 2026, after both Macs ran nearly out of disk during the spec 1380 Hudl queue:
"can the analysed games just store the analytics instead of the actual game and the game parts
so it overlays the graphics and the analytics over the streamed version unless the user decides
to download the match?"

Builds on [spec 1190](1190-run-storage-without-duplicates.md) (Draft, 10 Dec), which found the
same copies. This spec takes its items 1-4 and adds the streaming question and today's numbers.

## What is wrong today (measured 19 Dec 2026, 20:30)

The app already draws every graphic live over the clean clip: the analysed-match page and the
Video Lab play `sample.mp4` with the overlay (`analysedRecording.ts`, `VideoLabPage.tsx:394`).
Yet every run stores three other things:

- `annotated.mp4`: the first-pass render with raw boxes burned in (`engine.py` `start_render`).
  Nothing plays it. `VideoLabPage.tsx:395` falls back to it only when a run has no `sample.mp4`.
  It is offered only as "Download raw detections". **Download analysed video** (spec 1070)
  already records the full overlay in the browser.
- `bundle.zip`: an uncompressed zip of the folder, so every file twice. Rebuilt by every stage
  (`engine.py:482`, `team_enrichment.publish`).
- `analysis-base/`: a second copy of the whole run. See "What reads analysis-base" below.

| Where | Runs | Total | bundle.zip | annotated.mp4 | sample.mp4 (all copies) | panorama_view | analytics |
|---|---|---|---|---|---|---|---|
| Mini `runtime/jobs` (all Hudl) | 5 | 21.0 GB | 10.5 | 6.3 | 3.4 | - | 0.8 |
| MacBook share, Veo | 35 | 269.6 GB | 134.8 | 75.0 | 42.8 | 13.2 | 3.8 |
| MacBook share, Hudl | 9 | 44.6 GB | 22.3 | 13.3 | 7.7 | - | 1.3 |

Of the share's 314 GB, `analysis-base/` alone is 134 GB. A Hudl 10-minute window is about
4.2 GB of run plus its 0.34 GB clip in `samples/`; the analytics in it are about 0.16 GB. A Veo
window averages 7.7 GB of run. `samples/` holds 66 GB (85 clips, 43 with a panorama), and
`published/` 13 GB (10 matches).

## Answers, with evidence

### 1. What can become build-on-download, and what reads analysis-base

- **annotated.mp4: drop it.** No reader in the app, the gateway or the worker's later stages
  (`identification_result.py` re-renders it, but no worker mode calls that module). The browser's
  **Download analysed video** covers the want. The gateway lists only the files on disk
  (`job_view` in `gateway/app/api/video_analytics.py`), so the link disappears cleanly.
- **bundle.zip: build it on download.** The gateway serves it only from disk
  (`serve_artifact`, same file). Building it on request is the same uncompressed zip of the
  manifest's files, streamed (step 2). The MacBook node transfer already treats it as optional
  (`node_artifacts.validate_result`, `node_task.result_files`).
- **analysis-base: nothing reads it after a run completes.** It exists only during the job:
  `worker.process_one` renames `result/` to `analysis-base/`, and the camera, whole-pitch and
  review stages read it to write `analysis-camera/` and the new `result/`. After that:
  - the gateway reads only `jobs/<id>/result` (live `/srv/app/api/video_analytics.py` in
    `fm-gateway-gateway-1`, checked 19 Dec; no mention of `analysis-base` or `analysis-camera`);
  - child jobs read their parent's `result/` (`completed_parent`);
  - `archive-runs` copies the whole folder, so the copy goes to the share too (`archive.py` `_move`);
  - the worker HANDOFF uses a failed job's `analysis-base` to re-run a stage and read its
    traceback, and a failed job is re-run only after removing it.
  So it is needed while a job runs and when one fails, not after success.

### 2. Can the clean video be streamed instead of stored?

Not as the only copy. Each reason is enough on its own:

- **Families.** A published match is watched by other families through the gateway
  (spec 1280). The Veo stream is the owner's helper on the owner's Mac
  (`http://127.0.0.1:8766/veo/stream/<token>`, `veo/_connection.py` `_watch`). It is one stream
  at a time (a new Watch expires the old token; none while a download runs) and goes through the
  owner's Veo session. Other families can neither reach it nor use the owner's account.
- **Veo videos expire.** Veo marks matches `expires-soon` and `expired` (connectors README). The
  stored clip can become the only copy, and CLAUDE.md treats the footage archive as possibly the
  only surviving one.
- **Hudl.** Every replay would be Hudl requests through the one Playwright worker. A 401/403/429
  blocks the account worker, and watching posts telemetry (about 50 `LogData` posts a minute;
  connectors README). The helper's session drops (Stoke windows 3 and 6 stopped on transfer
  errors on 19 Dec; the owner had to reconnect). CLAUDE.md and `HUDL_INTEGRATION.md` keep Hudl
  use to the owner's attested capture, read-only and gentle. Playback that depends on Hudl
  staying up and signed in breaks that.
- **Frames on the server.** Most Lab tools open the run's `sample.mp4` on the Mac: review and
  player views (`appearance`), pitch rebuilds (`camera_tracking`, `veo_pitch`), colour re-reads
  (`team_enrichment`), `refinement`, shirt numbers, ball chains and gap fill, `refit-pitch`,
  missed-ball frames and ball training sets, label sets, and the moments training windows.
  Without the clip each of these would have to fetch it again from Veo or Hudl.

Streaming does help one case: the owner, on their own Mac, watching a Veo match through the
helper. It saves only the one clean clip (about 0.34 GB a Hudl window, 1.2-1.6 GB a Veo window)
and costs everything above. **Keep exactly one clean clip per run.**

### 3. Disk saved per option

New runs, per 10-minute window (clip in `samples/` not counted):

| Option | Hudl run | Veo run | 60-min Hudl match | Hudl deps |
|---|---|---|---|---|
| Today | 4.2 GB | 7.7 GB | 25 GB | none |
| A: no annotated.mp4, no bundle.zip (step 1) | 0.84 GB (-80%) | 1.7 GB (-78%) | 5 GB | none |
| A + clones of the same-disk copies (step 3) | about 0.2 GB | about 0.5 GB | about 1.2 GB | none |
| A + clones + stream the clip, store none | about 0.15 GB | about 0.15 GB | about 0.9 GB | **yes** (and no families, no Lab tools) |

Existing runs (step 5, owner's yes):

| Remove | Mini (5 runs) | Share (44 runs) |
|---|---|---|
| `bundle.zip` in `result/` | 5.5 GB | 90.0 GB |
| `analysis-base/` (and `analysis-camera/`) of complete runs | 10.1 GB | 134.2 GB |
| `annotated.mp4` in `result/` (needs a manifest rewrite, see below) | 3.2 GB | 46.4 GB |
| **All three** | **18.7 of 21.0 GB** | **270.7 of 314.2 GB** |

**Recommended:** A + clones for new runs, then the existing-run clean-up. Most of the saving,
no Hudl dependency, and nothing the app shows today changes. Streaming stays the owner's
Watch button, not storage.

## What changes (steps)

1. **Built (worker, app): new runs keep no annotated.mp4 or bundle.zip.** `engine.analyse` takes
   `store_downloads` (default `True`, so every other caller is unchanged). `process_one` passes
   `store_downloads=request.get("store_downloads") is True`, so a new run keeps neither file
   unless its request asks. With `False` it starts no render process (no H.264 encode, no box
   drawing) and writes no bundle, and `summary.json` carries `"store_downloads": false`. Every
   later stage inherits that summary, and `publish` then writes no bundle either (camera, review,
   whole-pitch, split merge, remote job, refinement, shirt numbers...). The app's "where it ran"
   panel drops its "Video render" row for such runs (`placement.ts`).
2. **Gateway: build `bundle.zip` on request.** `GET .../files/bundle.zip` for a run without one
   streams `ZIP_STORED` of the manifest's files plus `manifest.json`. Old runs' stored zips are
   served as before. Until then a new run shows no bundle download.
3. **Worker: clone, don't copy, on the same disk** (spec 1190 item 1). `clone_or_copy` with an
   APFS `clonefile` and a byte-copy fallback, used by `inherit` and the `sample.mp4` copy in
   `engine.py`. The run's `sample.mp4`, the `analysis-base` copies and every stage's inherited
   files then cost no extra space on the mini. Archived runs become full copies on the share (SMB).
4. **Optional: a "keep the raw detections" option** that sets `store_downloads: true` on a request.
   No button until the owner asks for one.
5. **Owner's yes needed: clean up existing runs.** A `worker slim-runs RUNTIME [--apply]` tool,
   dry run by default, for complete runs only and never while a job runs (as `archive-runs`):
   removes `result/bundle.zip` and `analysis-base/`, `analysis-camera/`. Removing
   `annotated.mp4` must also drop it from `result/manifest.json`, because `inherit` checks every
   manifest file's hash and a child job on that run would otherwise fail. That rewrite keeps
   `manifest.json.before-slim` beside it, as `refit-pitch` does. It runs on the mini's runtime
   and on the share. Not built, not run.

## What must NOT change

- Every analytics file of a new run, byte for byte (test: same detections, tracks, observations
  and team stats with and without `store_downloads`).
- The clean `sample.mp4` and its hash checks; `samples/` clips; published `match.mp4` files.
- `analyse` and `publish` defaults: callers that pass nothing (training, match build, old tests)
  behave as before. Existing worker tests pass unmodified.
- Old runs keep serving their `annotated.mp4` and `bundle.zip`.
- A failed job keeps its `analysis-base` for debugging.
- Worker code reaches both Macs together (Split and Remote compare the code digest).

## Non-goals

- Deleting anything from existing runs (step 5 is the owner's call).
- Streaming footage from Veo or Hudl for playback or Lab tools.
- Changing `samples/` or the published matches, or the library on the NAS.

## Open questions (and the provisional default in use)

- **Clean up existing runs (step 5)?** Default: no, list only. Owner decides, per place (mini,
  share) and per file kind.
- **Is a stored bundle.zip wanted at all?** Default: built on request (step 2); none stored.
- **Raw detections video?** Default: gone for new runs; the browser's analysed video replaces it.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| `test_a_run_that_does_not_store_downloads_keeps_analytics_and_clip_only` | no annotated.mp4 or bundle.zip, manifest without them, `store_downloads: false`, same analytics bytes and clean clip as a default run | the default run in the same test still writes both |
| `test_publish_follows_the_run_s_choice` | `publish` writes no bundle for `false`, one for `true` and for an old summary | (the three cases) |
| `test_a_later_stage_inherits_no_downloads` | a real colour re-read from such a run writes no bundle | red before the change |
| `test_a_split_run_merges_without_downloads_on_either_side` | real review step plus merge: no bundle on either side | red before the change |
| `test_the_worker_asks_for_no_stored_downloads_unless_the_request_does` | `process_one` asks for none by default; only `store_downloads: true` asks | `"yes"` is not true |
| `placement.test.ts` (app) | no "Video render" row for a run with `store_downloads: false` | other runs keep the row |

## Real-account check

None needed. Nothing is fetched from Hudl or Veo.

## Verification (filled in when shipped)
- [x] suite green: worker about 928 passed, ruff, format, project check; app backend 1,188
  (SQLite; Postgres not run, no backend change), ruff, mypy; frontend 2,238, typecheck, build
  (one unnamed failure in the first of four full runs, three clean)
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file or run file deleted or overwritten
- [ ] real-account check: not needed
- [x] step 5, 30 December 2026, on the owner's yes ("so long as no current training data is deleted ... and also no app analysed matches are deleted"):
  `bundle.zip` and `annotated.mp4` out of 8 players runs on the mini (31.7 GB) and 34 runs on the share (118.3 GB), manifests rewritten with
  `manifest.json.before-slim` kept; `analysis-base/` of the failed run f329750e (4.1 GB); three replaced players runs (7143186c, 8de88ce2,
  f7d33d82) removed, their results and labels kept in `research/storage-1390/replaced-runs` and `kept-learning/`; 12 published clips in
  `samples/` share their disk space with the run's copy; test copies in `research/kicks-1960/rt`, `keeper-shots` and `kitlabels-2040/model`
  (now a link to the live model). Kept because training uses them: `shots-1440/tail` and `film`, all of `samples/`, `hudl-runtime`.
  Compared before and after: nothing else in either `jobs/`, `samples/`, `published/`, label or training folder changed; seven matches, 273 files served.
  For some minutes 29 archived parts answered "not ready" (domain README, "What a run keeps on disk").
- [ ] still open: steps 2 and 3, and the players runs that go on copying the zip and the boxed video from older parts
- [x] deployed to both Macs (code digest da1ff6ad... on both, local and remote ready), and a new run measured on disk: 1.19 GB for a 10-minute Hudl window in local mode (was 4.2 GB), no annotated.mp4 or bundle.zip
