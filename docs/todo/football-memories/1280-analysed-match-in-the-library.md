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

## Revision 2 (owner, 14 December 2026): the library is the final version

Owner, after playing the Trial match from the library: the Video Lab is where a match is analysed
and edited, the library is the final version. In the library: one continuous game (no window
tabs), follow-cam only (no follow-cam / whole-pitch choice), the score bug and the Lab's graphics
on the players, no App/Veo call pills, every app analytic listed as a Hudl match lists its tags, a
poster, a Match Profile with Hudl's metrics from the analytics, a "Share match report" link and
recent moments from the analytics. In the Lab: the match appears so players, teams and the
boundary can be edited, and those edits reach the library without analysing again.

- **One video.** `match.mp4`, `poster.jpg` and `timeline.json` are built beside the record
  (`<runtime>/published/<id>/`): the windows' follow-cams (`sample.mp4`) from kick-off, each overlap
  cut at its middle, half-time left out (Easington: 3070 s, 1080p H.264, 2.7 GB). `timeline.json`
  maps video time to match time and to the run playing (`lib/appMatch.ts`: `segmentAtVideo`,
  `videoAtMatch`, `matchAtVideo`, `shiftOf`). Gateway: `GET .../analysed-matches/{id}/media/{name}`.
- **The Lab's graphics on it.** The library page renders the Lab's `Workspace` in a bare mode
  (`viewer.bare`: `LabVideo` on the whole-match video, `shift` = video time of the run's 0, no call
  pills, no tools) for the run whose stretch is playing; the `<video>` element stays mounted as
  the run changes. The library's own `BroadcastOverlay` draws the score bug and strap.
- **Library versions.** Every published window keeps `jobs/<id>/library_analytics.json`: the
  moments the Lab shows for the run (with the owner's labels, kits, pitch and boundary edits) and
  each team's time on the ball. The owner's Lab saves it whenever what it shows changes
  (`useLibraryVersionSave`, after the run's files have loaded and been still for 2.5 s); the line
  under "Analysis results" says whether it is up to date. Gateway: `PUT/GET
  /_portal/api/video-analytics/jobs/{id}/library-analytics` (owner; 409 if the source changed, 422
  out of range), `GET .../analysed-matches/{id}/jobs/{job}/library-analytics` (shared, read-only).
  A window with no version falls back to its match moments, sides from the record.
- **Kits in a published window** come from the record's Veo-checked `own_kit_index`
  (`windowKits`: each kit's prototype from the players' own colour readings near `kits_ab`), not
  the remembered Racing Club Warwick yellow.
- **Library data.** `appAnalytics` merges the versions in match time (each overlap once, nothing
  before kick-off); `appHudlMoments` codes them as Hudl tags (`<our club> CHANCE`, `OPP ON TARGET`,
  plus each window's possession time) so the profile, recent moments and report read them as they
  read Hudl's; `listedMoments` leaves the possession totals out of lists and counts.
- **Lab entry.** The run picker lists the match once ("Matches in the library") with a part
  switcher; its parts are not repeated under "Analysis runs".

| Test | Asserts | Negative control |
|---|---|---|
| gateway `tests/admin/test_analysed_media.py` | media for owner and named person (Range), stranger 404; the owner saves a version and the share reads it; no CSRF 403, stale source 409, bad team/time/extra key 422, a named person cannot write | seen red before the routes |
| `lib/appMatchFinal.test.ts` | timeline mapping (half-time gap, before/after), versions in match time, fallback to match moments with the record's sides, overlaps once and kick-off, Hudl codes feed `teamProfile` and possession, lists leave possession totals out | `videoAtMatch` returning null before a stretch fails |
| `components/analysed/libraryVersion.test.ts` | moments kept and possession as seconds; ids/evidence/distances fit the server; a moment before the run's start left out; `windowKits` follows `own_kit_index` | sides swapped in `windowKits` fails; possession kept as a moment fails; the before-start test seen red first |

Found while generating the versions: one model moment sat 0.37 s before its run's start (a goal
rule looking back), and the server rightly refused the whole version; such moments are left out.
Not checked in the real Lab (needs the owner's sign-in): the six versions were saved by the same
`Workspace` code through the read-only harness, which applies the gateway's checks to the PUT.
