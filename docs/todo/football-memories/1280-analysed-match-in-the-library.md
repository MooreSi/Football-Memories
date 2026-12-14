# 1280: a whole match analysed by the app, in the library as a Trial match

**Status:** Built (13 December 2026). Overnight run, owner away: built, deployed and published
without questions (feedback "long tasks: no questions").

Owner, 13 December 2026: "run the full match analysis of Racing Club Warwick vs Easington as a
trial and also have it available in my main library as a new match so there will be two against
Easington, one marked as Trial, ensure the match profile is populated using your analytics, when
clicking Watch Match on the left hand box where it has veo moments also list App Analytics
separately so we can see the difference, also ensure when playing the match from the library that
the on screen graphics are displayed as per the analytics, once all complete make this available
to me and also the other user Lambro".

## What was missing

- Nothing linked a library match to a Video Lab run: the app's analytics (match_moments.json,
  the pitch reader, the Lab's graphics) lived only in the Video Lab.
- No sharing existed between libraries: runs are strictly the owner's, and another family's
  library has no route to the admin's runs or to the admin's Veo account.

## What changes

1. **Analysis.** The whole-match queue (spec 1230) runs the match as six whole-pitch windows over
   Veo's two halves (568-2122 s, 2389-3905 s), ten minutes each with 12 s overlaps.
2. **Gateway (main dcfb979, live as `fm-gateway-gateway:analysed-dcfb979`).** A published record
   `<runtime>/published/<id>.json` names the owner's windows (each with its place in the match and
   which of its two kits is ours), the owner runs whose labels teach the owner's kit, a snapshot of
   the Veo match (halves, events, score) and the people it is shared with. Read-only routes under
   `/_portal/api/analysed-matches` serve the record and, for its windows only, run views, declared
   files and labels (and the kit runs' learned kit model) to the owner and the people named. No
   route writes a record: publishing is an operator step (`app.analysed.publish`).
3. **Library.** A published match is a Veo-shaped entry `analysed-<id>`, marked with its label
   ("Trial") and "App analytics": in the Veo list beside Veo's own Easington card (so there are
   two), in the hero and the latest match, and in a library that does not show Veo (Lambro's) as
   "Analysed matches". Its score, events and team moments are the app's (`lib/appMatch.ts`), so the
   **Match Profile** and match stats read the app's analytics.
4. **Trial page (`/analysed/:id`).** The left box lists **Veo moments** and **App analytics** apart,
   with both scores and an App v Veo count table (amber where they differ), over the minutes the app
   analysed. The video is each window's analysed follow-cam (or whole pitch) inside the Video Lab's
   own workspace, read-only (`Workspace` `viewer`), so the on-screen graphics are exactly the
   Lab's: players, ball, pass arrows, the App and Veo pills and the strap; it carries on from one
   window to the next. Nothing that edits or queues a run is shown, and no label is ever saved.
5. **Veo's own match page.** When the match has a published analysis, its left box adds the App
   analytics list (plays at that moment of the Veo video) and a link to the Trial page.

## Match time from windows (`lib/appMatch.ts`)

A moment at `time_s` in a window is at `offset_s + time_s` in the match. In an overlap each window
keeps its side of the overlap's middle, so nothing is counted twice. Nothing before kick-off
(rule 90). The team: `own_kit_index` 0 keeps the window's "own", 1 swaps, null leaves the team out
(as the Lab does with no kit known).

## What must NOT change

- Veo: reads only, one window at a time through the owner's helper (spec 1230). Nothing deleted.
- The Video Lab for its own runs: the same views, files and saves (`LabBaseContext` absent).
- Other families see nothing unless named in a record; a record can only name the owner's own runs.

## Tests

| Test | Asserts | Negative control |
|---|---|---|
| gateway `tests/admin/test_analysed_matches.py` | strangers see nothing; runs outside the record stay closed; kit runs give only their learned model; a window owned by someone else is never served; nothing writes; malformed records refused | `visible()` always true fails; window check removed fails |
| `lib/appMatch.test.ts` | match time, sides by kit, overlaps once, kick-off, score, Veo-shaped data, team moments, `windowAt` | - |
| `components/analysed/labBase.test.tsx` | files read from the share's base; labels never saved read-only; `matchLink` | base reverted to the lab's fails; read-only guard removed fails |
| `components/analysed/TrialCards.test.tsx` | Trial card, link, app score, "Shared by", hidden when none | - |
| `components/analysed/AppAnalytics.test.tsx` | app list by side with confidence; App v Veo table marks differences | - |

## Not covered / open

- Kits: the Lab decides teams from the kit the owner taught (remembered from other Racing Club
  Warwick runs). Against Easington our kit was not the taught yellow and the worker's "own" side
  swapped between windows; `own_kit_index` was chosen per window from Veo's sides of the same
  moments (clear-cut on all six, PROGRESS). A wrong choice swaps the app's sides on that window.
- The Trial page plays the analysed windows only (both halves from kick-off); the warm-up and
  half-time are not in it.
- Sharing is by record: there is no screen to share or unshare yet. To unshare, edit or remove
  the record (`<runtime>/published/<id>.json`).
