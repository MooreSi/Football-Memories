# 1230: Whole-match analysis runs on the server

Status: Built (12 December 2026)

## Why

Owner, 12 Dec 2026: "I told the app to analyse a whole game and it only looks like it's analysed
part of the game", then "build the server-side queue". Spec 1220's queue lived in the browser
(`localStorage`); the page started each window and imported it. A closed tab or a locked phone
stopped the match after one window (Cropredy: window 1 of 6 on 12 Dec).

## What

The gateway holds the queue and drives it, one step every 10 s, in a daemon thread like
`match_watch` (the gateway runs one process):

- `POST /_portal/api/video-analytics/whole-match` `{match_id, title, windows}`: the windows are
  the page's `wholeMatchPlan` (at most 40, each 30-600.1 s). Needs CSRF and the Veo permission.
  One active queue per person (409 otherwise).
- `GET .../whole-match`: the person's latest queue (active or finished), or `null`.
- `POST .../whole-match/stop`: finish the current window, start no more.
- Stored as `<runtime>/whole-match/<user id>.json`, written atomically.

Each step, oldest queue first; only the first active queue may start a window:
1. `waiting`: worker idle (no queued/running job, no import in progress) and the person's helper
   idle -> `POST http://<their web>/helper/veo/action {action: analysis, match_id, start_s,
   duration_s, panorama: true}` -> `preparing`.
2. `preparing`: helper `GET /helper/veo/account`; busy -> wait; `error` -> queue `error` with the
   helper's message; `done` for this match with a ticket not imported before -> the same import
   as `POST /veo-jobs` (`import_ticket`) -> `analysing`.
3. `analysing`: the run's `status.json`; once it is no longer queued/running, the next window
   (or `done`, or `stopped` after a stop). A failed window is noted and the match carries on.

A helper that cannot be reached (library stopped) is waited for, never an error.

## Safety

Same Veo reads as the page made: one window at a time, read-only, through the person's own
helper; nothing new is sent to Veo, no credential passes through the gateway. Nothing is
deleted. The single-window "Analyse selected match" path is unchanged.

## Page

"Analyse whole match" posts the plan; progress and "Stop after this window" come from the
server. The old `localStorage` queue key is removed on load so no page drives a match twice.

## Tests

Gateway `tests/admin/test_video_analytics_whole_match.py` (fake helper, fake worker states);
app `VeoAnalysisPicker.test.tsx`.
