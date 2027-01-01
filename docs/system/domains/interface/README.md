# Interface

Design authority: [DESIGN.md](../../../design/DESIGN.md), the owner's three
references and spec 100. Existing routes are separate screens, with independent
layouts. The owner's later consistency request (D-014) gives My Player the
same charcoal palette, panel borders and periwinkle accents as the dashboard,
while retaining reference 03's card/charts/feed layout.

`frontend/src/screens.css` scopes CSS variables under AppShell `data-screen`.
Keep imports above other CSS rules. The phone feed restores dark tokens to avoid
inheriting light colours. Main analysis filters use a sticky rail on desktop;
on phones they follow the video/timeline and precede the potentially long list.
Presentation must preserve existing media actions, keyboard labels, filters and
real data. Never invent player ratings or copy people from design references. A rating the app calculates and explains row by row (spec 2550, D-067) is not invented: Player Tags accounts only (decision 048).

Spec 130 supersedes the spec 120 placement: connected Hudl cards belong inside
Library's All matches panel, below offline cards, with shared search, age and
season controls. Preserve the original overview/hero/latest-match grid; no extra
full-width catalogue or row offsets. Remote cards use the same two-column card
footprint, initially 12 with Show more. Helper errors remain visible with Retry
connection; stale saved age selections clear rather than hiding every video.
`/hudl/:id` automatically prepares maximum-quality streaming and exposes
full-match, code/player and individual range download controls.
My Player offers actual tagged-code selection, including archived codes that
were previously kept only as categories. Remote code profiles link directly to
matching videos with their code filter applied.

Spec 140 makes the connected age selector follow actual Hudl team-library
memberships rather than labels in match titles. All three accessible groups are
listed; shared videos match each applicable group and display their memberships.
Keep the shared All matches filters and dashboard placement unchanged.

Spec 150 displays unverified Hudl tag sync as a separate match warning, while
stream/full-video controls continue to work. Show no fabricated moments or
player ranges; zero ranges keep moment export disabled. Completed unsynced-tag
video captures offer Import offline match without promising a populated tag file.

## Library, Clips and memories polish (spec 180)
Shared age/season preferences live in localStorage (nonsecret), notify mounted
screens and persist across app restarts. Validate a stale age only after remote
catalogue success, not against a partly loaded offline list. Library removes its
redundant Team filter and suppresses the empty offline gap when Hudl matches fit.
Hero and Clips default follow both age and season. Specific other matches remain
selectable. A missing scope prevents account-wide automatic tag indexing.

Clips keeps one visible page heading, match picker and analysis workspace.
Imported explorer, filters, queues, saved playlists and reels remain behind an
explicit Saved clips & playlists disclosure when a Hudl match is active; it is
open for imported-only mode. Desktop uses the code rail; mobile uses the compact
selector. Thumbnail poster avoids an empty black player before first Play.

Memories uses one newest-first season/month stream for Hudl/offline cards, six
moment previews with Show all, and twelve matches with Show more. Event filters,
favourites, unwatched and every moment link remain. Right feed caps previews and
links to the whole match. Charts and match-link grids must use min-w-0: ten flex
bars' intrinsic date widths previously expanded the phone grid. Radar text uses
short labels with full accessible descriptions/tooltips. Both screens checked
at 375px with document width exactly 375; desktop checked against references.

## Our side's name comes from the player first (2026-11-12)

Every fixture label and crest for our side uses `useHomeClub()`: the primary
player's "Plays for", else the newest imported team's name without its age
group, else "Home". The Library used only the imported team, so a fresh
install with Hudl matches but nothing imported showed "Home vs. Stoke City"
despite Plays for Aston Villa (owner report). Use the hook, not
`clubName(match.team_name)`, for anything that names our side.

## Opponents from Hudl titles (2026-11-13)

Hudl titles name opponents by nickname ("The Hammers", "Bluebirds", "Magpies"),
short form ("Man City", "QPR"), cut-off name ("Shrewsbury Tow") or with our club
first ("Arsenal v Aston Villa", "Barcelona 3-0 Aston Villa"). `lib/clubs.ts`
(`resolveClub`) maps these to full club names; pass our club to `fixtureParts`
so it can tell which side is the opponent. `TeamBadge` resolves names too, so
an imported match with a nickname still gets a crest. Add a new nickname to
`ALIASES` with a test in `lib/hudlFixture.test.ts`. Ambiguous nicknames
("Blues", "Reds", "Dons", "Dundee") are deliberately left out.

## Match scores (spec 210, 2026-11-12)

`lib/matchScore.ts`: the tagged score is the "Goal" axis of `teamProfile`
(goal kicks are their own code). No goal tags means no score, never 0-0. When
our side cannot be placed (no club name and no other paired codes), a single
unplaced "<side> GOAL" code is ours; two such sides gives no score, because
reading ours as 0 would be wrong. Corrections (`/api/scores`, stored as
`score:<hudl id>` in `preferences`) win everywhere and are labelled
"Corrected"; tag counts say "From tags". Shown on the hero crest pill, the
Latest/Selected panel (in place of "vs") and the match page (with editor; not
in the Clips embed). Owner's data: 139 of 286 matches have goal tags; latest
U10 v Stoke City reads 12-9.

## Match insights (spec 230, 2026-11-13)

- Analytics are pure functions in `frontend/src/lib/insights.ts` over the cached
  Hudl moments: possession (tag lengths), momentum, involvement, journey,
  partnerships, phases. `codeSides` in `matchProfile.ts` decides whose a code is.
- The Library's Match Profile shows possession for the match on screen only (owner, 2026-12-22);
  the total over several matches is in the season report.
- Overlap means "tagged during": wording must never claim he made the action.
- Real tags carry many `END HALF` marks in festival videos (several short games
  in one recording), so the momentum chart can show several half lines.
- Opponents repeat (festivals: 19 Liverpool meetings, many on one day), so
  lists of meetings show dates.
- Code matching for players is case-insensitive (`lib/codes.ts`): a hub created
  as "Pat Example" finds "PAT EXAMPLE" tags.
- Skipping between tiles (Next / N) must move or release keyboard focus: a tile
  button clicked earlier keeps focus, and the next key press makes the browser
  draw its focus ring there, which reads as a second highlighted moment.
- A highlight on a tile inside a scrolling list must be an inset ring
  (`ring-inset`): an outer box-shadow is clipped by the list's overflow box, so
  the outline looked broken on the edge tiles.
- Drawing board (spec 240): toolbar under the match video, above Match insights;
  the surface covers the 16:9 stage box, so marks are relative to that box, not
  to the letterboxed frame. The PNG export letterboxes the frame the same way
  (`containRect`). Before the stream has played, `video.videoWidth` is 0: the
  export uses the poster instead. Stream and poster load with
  `crossOrigin="anonymous"`; without it the canvas would be tainted and the
  export falls back to the drawing alone. Exported marks are one SVG string
  (`drawingSvg`), the overlay renders the same `marks()` in React.
- Notes, continue watching and the alerts snapshot are stored by the backend in
  `preferences` (`/api/notes`, `/api/watching`, `/api/alerts/seen`). Responses
  that are not the expected shape are treated as empty (an existing score test
  stubs every unknown URL with `{accepted: true}`, which caught this).
- Reports are drawn as one SVG with no external images, so the canvas is never
  tainted and "Save image" can make a PNG.
- UI checks without touching Hudl: open the dev app as `app.localhost`, which
  makes it use `/helper` instead of 127.0.0.1:8766, and proxy that to a stand-in
  serving a saved `/library`. Opening the app against the real helper starts the
  app-open check (D-023).
- Player names display re-cased ("Chris Demo") by `displayCode`, applied once
  in `useHudlLibrary`; it relies on the `looksLikePlayer` heuristic, so a name
  with digits or brackets ("THEO (T)") stays as written, and "MCDONALD" becomes
  "Mcdonald". Never compare codes with `===`; use `sameCode`.
- One player under several spellings (spec 1100, 4 December 2026): `displayLibrary` also merges
  close spellings of a player (`lib/playerNames.ts`) into the one tagged in the most matches,
  keeps the tagged code as `moment.spelling`, and registers the spellings with `codes.ts`, so
  `sameCode`/`codeKey` match stored names under any spelling. Two spellings in one match never
  merge; a first name alone ("NAME (T)") joins the one player with that first name. Anything sent back to the helper by code must use `spelling ?? category` (the helper
  matches the code as tagged); prefer moment ids. Player lists use `playerChoices`.

## One team across seasons (owner request 2026-11-13)

- A team is the same players moving up an age group each season: U11 in
  2026/27 = U10 in 2025/26 = U9 in 2024/25. `lib/teams.ts` keys it as
  (season's first year - age) and matches any of a video's age memberships
  (mixed groups like "U9/U10" count for both). Undated videos belong to no team.
- Opponents, the match page's head-to-head and the season report use one team;
  never aggregate across age groups (different players). The choice is kept in
  `fm.opponents.team`; first time it follows a link, then the Library's age
  group, then the age group the primary player is tagged in most this season.
- Report cards embed crests as data URLs (fetched from `/api/team-logo`) so the
  PNG export never hits a tainted canvas; `lib/reportLayout.ts` moves a value
  under its label when both do not fit on one line.

## Veo match page (owner request 2026-11-13)

- A Veo card opens `/veo/:id` (`pages/VeoMatchFullPage`), laid out like a Hudl
  match: highlight-type rail, score, Download full match, player with Next/Previous
  (N/B) and the drawing board, Match insights, highlight tiles. This replaced the
  earlier same-day request that sent Veo cards to the Clip explorer, which still
  lists Veo matches (`VeoMatchView`, embedded).
- Opening the page starts Watch once, like Hudl's stream (one Veo read if the
  helper has no video address in memory). Expired matches start nothing.
- Veo highlights have a type and time but no team (`lib/veoInsights`), so the
  stats count both teams and say so: goals, shots, first goal, busiest 5 minutes,
  per half, a 5-minute bar chart that seeks. No possession or player stats.

## Show Hudl / Show Veo, Veo reels, crest search (owner requests 2026-11-13)

- The Connections switches choose which libraries All matches and the Clip
  explorer list (`connectionShown`); they never remove the Hudl or Veo box.
- Reel Studio takes `{ source: "veo" }` (one match): cards use the Veo team name
  (`useVeoTeam`), never Hudl's; with none set it says so and links to Settings.
- Club crests: "Find the crest on the web" opens a Google image search for
  "<club> FC crest" (side code and age dropped) in a new tab; the dashed box takes
  a pasted (⌘V) or dropped image.

- Veo match page tick boxes (owner request 2026-11-13): ticked highlights drive
  Play Tagged (back to back, `taggedPlaylist`/`advanceTagged`), Download (Hudl's
  `DownloadChoice`: one video or separate files) and Make highlight reel; with none
  ticked, the highlights shown (after the type filter) are used.

- Next/Previous during Play Tagged (Hudl and Veo, owner report 2026-11-17) step within
  the queue and keep it running; they must not call `watch()`, which ends the queue. A
  video `timeupdate` can still report the old position just after a seek, so after a
  queue move the page ignores times until `arrived()` says the video is inside the new
  moment; otherwise Previous would count the earlier moment as already finished.

### Import upload (owner request 2026-11-14)

- The Import page's drop box sends the file with XHR `PUT /api/imports/upload?filename=`
  (raw body, progress shown). The backend writes `<import root>/uploaded/.<hex>.part`,
  then `publish_new` to the cleaned name, or `<stem> (2).<ext>` and so on; it never
  replaces a file. Listed and imported as `uploaded/<name>`; the upload is kept.
- Docker: `/inbox` stays `:ro`; only `${FM_HOST_INBOX}/uploaded` is mounted writable on
  top of it. nginx has its own `location = /api/imports/upload` (50 GB, request
  buffering off) because the general `/api/` limit is 210 MB.
- Show Hudl off with Show Veo on: `LibraryPage` maps Veo matches through
  `veoAsHudl` into the Hudl hero/latest panels; `matchScore` returns Veo's score
  (`source: "veo"`) for them.

### Reel cards: score and team stats (2026-11-15)

- Match card: `score` replaces "VS" when "Show the score" is ticked (default on).
- Stats card (`kind: "stats"`, at most 9 rows) draws on a dark panel with the fixed
  team colours (OURS cyan, THEIRS orange): the themes' accent and ring were the
  same yellow on Kick-off, so the sides could not be told apart.
- The studio preview loops each card with a fade to black; a screenshot can land on
  the black frame. Sample the canvas or take several before calling it broken.

### Reel encoding (spec 840, 2026-11-28)

- `services/reels.py` encodes cards and clips on a thread pool; segment names are fixed first,
  so the concat order never depends on which encode finishes first. Progress is written only
  from the render thread (the SQLite test engine shares one connection across threads).
- Pool size is capped at 3, one per 3 CPUs, and by `/sys/fs/cgroup/memory.max`: hosted
  backends have 1 GiB and a 1080p libx264 encode peaks near 740 MB, so 1080p reels there stay
  one at a time. Capping each ffmpeg's `-threads` measured slower; leave threads to ffmpeg.
- VideoToolbox is not used: in Docker it is unreachable, and natively on the M4 it matched CRF 18
  only at 3x the size with no speed gain (owner decision 019).

### Reel card themes (2026-11-26)

- Themes live in two places: classic ones in `reelCards.ts`, broadcast and game-style
  ones in `reelThemes.ts`; both register in `BACKGROUNDS` and `THEMES` (with a group).
- A theme can bring its own title type (`Palette.headline`, must return the text width
  for the underline), an `overlay` drawn over the finished card (it gets the card kind:
  Cinematic thins its letterbox on the stats card) and a `shadow` for small lines.
- Recording is real time at 30 fps, so per-frame work matters: grain and LED masks use
  plain fillRect loops, no per-frame offscreen canvases.
- Keep themes original: "GTA 6 style" means the look (sunset, palms, poster type), never
  the game's logo, name or font on the card.

## Veo expiry queue (spec 280, 2026-11-16)

- Veo gives no expiry date per match, only `expiration_status`; the panel estimates
  from the title's `YYMMDD` date plus the retention picked (`fm.veo.retentionMonths`,
  12 or 6). "Saved" means a full-match entry in the download index; a moments
  download does not count. A match not expired but with no video is in neither list.

## Goals and keepers (spec 270, 2026-11-16)

- Nothing names a scorer: Hudl player tags overlap a goal 3 to 4 at a time (they mark
  who was involved), and Veo gives no names. Reports never show a guess, only what the
  owner saved.
- Hudl tag timing (measured 2026-11-16 on 154 cached matches): a goal tag is 25 s and
  the ball goes in 20 s in (BALL OUT OF PLAY starts there on 1243 of 1529 goals). Player
  tags are mostly 10 or 15 s and the touch sits a third of the way from the end (best
  match with our possession at 7 of 10 s, 10 of 15 s). The "Likely" scorer is the
  player whose touch is nearest the ball going in (12 s before to 3 s after, touches
  after counted double); most overlap is only the fallback. The most-overlap rule
  picked the build-up player: it agreed with the nearest touch on about half the goals.
- `looksLikePlayer` treats "keeper" as football vocabulary, so a player whose surname is
  Keeper would not be found; test names avoid it.
- Hudl has no save code. Likely saves = the opposition's shots on target less one for each of
  their goals; null (not counted) when the match has no ON TARGET codes at all (150 of 241
  cached matches). Each save and conceded goal goes to the keeper in goal at that time.
- Spec 1030 (2026-12-03, owner: saves looked low): an ON TARGET tag can hold more than one shot.
  The tag is 25 s, but 72 of the opposition's 901 cached run longer by any amount (0.1 to 39 s):
  a second shot was tagged inside the first's window. When such a tag touches a goal, the goal
  tag sits at its tail (34 of 35, never at its start), and the keeper is tagged at its start as
  at a save (17 of 35; save 55%, goal 25%). So a tag more than 1 s over the
  match's usual length (outright most common, 3+ times) holds a first shot at the usual point
  and a last at its end; each goal takes the touching shot nearest its ball going in, the rest
  are saves. Before, every tag touching a goal was dropped whole. Saves on the cache 518 -> 590.
  The keeper's own tag is no save signal: he is tagged at a third of wide shots too.
  The same reading (`lib/shotTags.ts`) counts the On target and Chances rows in `teamProfile`
  (match stats, report bars, library profile): ON TARGET and CHANCE codes count attempts, each
  against its own stem's usual length, every other code its tags. Long CHANCE tags hold two
  attempts too: in the 6 cached matches that tag each player's finishing, 8 of 27 long chance
  tags hold two or three finishing touches, 0 of 117 ordinary ones.
- Keeper inference (spec 400, 2026-11-21) supersedes the original global votes.
  Score active player tags starting 0–30 s before our goal kicks with inverse
  distance from a four-second lead, normalized per kick. Keep all candidates:
  selecting just the closest player loses the keeper when a teammate overlaps.
  Each code name has at most one weight per kick; duplicate kick ids count once.
  Infer independently between END HALF markers, with a within-period change
  penalty (2.5 votes until 2026-11-28, now 1.5: see below). This permits repeated rotations across four periods.
  Exact score ties and spells with fewer than two supporting kicks stay unknown
  (explicit goalkeeper-code evidence can support a single observation).
  Exception (2026-11-27, owner report on a U11 quarters match): a spell is also
  supported when its keeper strictly leads two or more of our kicks anywhere in the
  match. Youth quarters often hold one of our goal kicks each, so the per-period rule
  alone dropped 24 cached matches' keepers that spec 270 had named; this restores 7
  (the rest rest on one kick in the whole match) and fills blank periods in 38 more,
  without changing any spell or conceded goal the per-period rule already assigned.
  Being near a kick without leading it never counts.
- Shot-on-target votes (2026-11-27, owner: the same match's second keeper, never at one of
  our kicks): the one player whose tag starts 11-14 s after an opposition ON TARGET tag starts
  votes as keeper (two or more in the window: no vote). Measured on 197 cached matches whose
  kicks name the keeper, 687 shots: alone in that window the keeper 284 times, another player
  26; the keeper's start peaks at 12-13 s (268 of ~690 tags), any shot length. Effect on the
  cache: 270 unchanged, 21 gain or fill periods, 4 change keeper (each from a player named
  in 1-2 games to a regular keeper named in 12-44), 1 loses a period to a tie (a wrong shot
  vote against one kick), conceded goals with a keeper 772 -> 802 of 1000.
- Context votes (2026-11-27, owner: "you can correlate which goalkeeper is on the pitch by cross
  referencing other ... tagged moments"): per period, each player's tags are scored by the team
  codes they overlap (`CONTEXT_WEIGHTS`, log ratio keeper vs outfield over 510 kick/shot-named
  periods, 8511 keeper and 49752 outfield tags; kicks, shots and goals excluded). Keepers sit in
  the opposition's chances, penalty-area entries, corners and crosses, and almost never in ours.
  The top player votes when score and lead both reach 0.5: held out by match halves, right 261,
  wrong 12. A context vote supports a spell alone. Effect: 240 same, 50 gain or fill, 6 change
  keeper (5 from a player named in 1-3 games to a regular keeper; 1 a mid-period change in a
  long period with a missing END HALF), 0 lose; conceded goals with a keeper 802 -> 921 of 1000.
  About 1 ms a match. If team codes change names (codeSides stems), the weights stop matching.
- Mid-period changes and goal votes (2026-11-28, owner: "correlating the metadata better").
  Change penalty 2.5 -> 1.5: two kicks in a row by another player are a change, one is not
  (at 2.5 three were needed, so U10 Wolves (A) Pitch 2's 86:55 change to Henry was missed and
  his three goals went to Zachary; also U12 Ipswich, Birmingham, U10 Liverpool). Any value
  from 2 up keeps those missed or blanks them as ties. Opposition GOAL tags with no touching
  ON TARGET tag (686 of 1000 cached) now vote for the one player starting 11-15.5 s in: keeper
  449, other 15. The keeper's tag starts 11-12 s in (2026 tagging) or exactly 15 s (2025); 11-14
  s caught an outfield player in the 2025 games and cost 2 matches their keeper. Effect vs live
  f97aa7e: 19 matches change, 0 lose a keeper, conceded goals with a keeper 921 -> 962 of 1000,
  9 goals change keeper (Wolves and U11 Walsall checked right; 2015s Man United (Pitch 1) Q4
  Freddie -> Lewis is unclear in the tags). Odd kicks inside a spell 17 -> 11 of 1228.
  Not used yet: in 2025 tagging the kicker's tag starts 0-2 s after our goal kick, outside the
  kick candidates (which must start before it).
- 261108 U11 v Stoke (A) (owner 2026-11-28: "Lawson conceded 3 and Henry 2"): the tags give 4
  and 1. Lawson leads all four Q3 kicks and is tagged at its goals; Henry has no tag from 48:24
  to 77:16. Left as the tags say; a wrong goal is fixed with the panel's Keeper beaten.
  A closing END HALF whose window ends with the recording opens no new period.
  Otherwise empty periods remain gaps; do not extend the previous keeper.
- Conceded goals use estimated ball-in time, not the padded clip start. An owner
  assignment wins, then a matching inferred spell; only a single confirmed keeper
  can be used without timing. Multiple names never imply that the first conceded
  every unresolved goal. Unknown goals and inferred saves retain an unnamed row.
  The edit form says Keeper not assigned. Shared spells also feed outfield stats
  and estimated minutes; no age, season or roster is hard-coded.
- Local cached-metadata audit: 229 nonempty matches, 180 with named spells; 281 of
  965 conceded goals unassigned. These are coverage counts, not measured accuracy.
  The owner reference now yields the two owner-named keepers alternating across
  four periods. Real rosters, cached payloads and names remain outside Git.
- Veo goal ids are `t-<own|opponent>-goal-<ms>`, the same as its team moments, so an
  owner's scorer stays attached across refreshes.

## Game-state timeline (spec 290, 2026-11-16)

- The match-page strip ("How the score went") and the Match recap (spec 310) were
  removed at the owner's request on 2026-11-16; the season report lines remain.

- Goals come from `matchGoals` (spec 270), so owner edits count; an owner-added goal
  has no time, which makes that match incomplete for game state by design.
- Hudl's tagged score and `goals.ts` can disagree (a single unplaced "<club> GOAL"
  code with no club set): such a match shows "no score" and is left out.

## Match page tabs (spec 320, 2026-11-16)

- `components/match/MatchSections` lays out both match pages under the video: the
  momentum bars as "Match timeline" (compact, with playhead), the summary strip
  (`lib/matchSummary.ts`), then tabs. Inactive tab panels stay mounted and are hidden by
  the `hidden` class, not the `hidden` attribute: a Goals and keepers edit survives a tab
  switch. jsdom loads no CSS, so tests see every panel; tests of the tabs themselves
  check `aria-selected` and the `hidden` class.
- The timeline's chart is labelled "Match timeline" and Insights keeps "Momentum chart",
  so tests that look the chart up by name find one each.
- Team stats left the tabs on 4 December 2026 (owner: Match stats already shows every one of
  its numbers); `TeamStatsTable` went with it. The Moments tab carries no count.
- "Goals and saves by period" (owner request 9 December 2026) replaced "Attempts by spell"
  beside the attempts chart in Match stats. Periods are the momentum chart's breaks: Hudl's END
  HALF tags (`matchPeriods` in `lib/goals.ts`; a final END HALF that ends with the recording
  closes the game and opens no period), Veo's `halves`. Four periods are labelled quarters, two
  halves (`periodName` in `lib/matchStats.ts`, also used by the Veo page headers; three
  periods still read 1st half, 2nd half, Extra time 1). Hudl matches now pass their periods to
  Match stats too. "Half by half" was removed (owner, same day: it repeated the goals); the
  attempts chart marks a four-quarter game's breaks Q2, Q3, Q4 (HT for halves) and the stronger
  period note says "Stronger quarter".
  Saves are each keeper's: the other side's ON TARGET tags that were not its goals
  (`saveTimesBySide`, the Goals panel's rule; per-period sums equal the keepers' totals on
  Northampton 6 Dec). Since spec 1450 (22 Dec, owner) a Veo match's saves
  are an estimate from what followed each shot and say so; "not counted" is left for a match with no
  shots logged. This replaces the 9 Dec rule (saves only where the source has them).
- "Where the game was played" (owner request 8 December 2026, Hudl matches only): a card in
  Match stats, after Key match stats, from `lib/territory.ts`. Hudl's third-entry tags name the
  side with the ball and the third from that side's view, so OPPOSITION ATTACKING and <us>
  DEFENSIVE both mean our third. Time runs from one entry to the next, capped at 30 s, and stops
  at END HALF. Thirds only: the middle third straddles halfway, so it never claims halves. A lean
  is called at 8 points or more between the two end thirds. Over 190 cached matches (8 Dec) the
  average was 32 / 37 / 31; single matches run from about 20% to 50% at either end. Not checked
  against the video. Bib/colour training codes are neutral, so those matches show no card.
  The shareable match report draws the same figures under Key match stats (`territorySection`
  in `components/report/MatchReportSections.tsx`); the verdict wording lives in
  `territoryVerdict` so page and report agree. Season reports and Veo matches have none.
  Measured 8 Dec over 197 matches with goals or chances (Spearman against goal difference):
  chances 0.68, on target 0.69, attacking third entries 0.52, territory 0.51, box entries 0.49,
  corners 0.34, possession 0.26. Territory and attacking third entries rank alike (0.85).
  Owner decision 8 Dec: Territory replaced Corner as Hudl radar point 6 (`lib/radarAxes.ts`,
  Library and match report): ours = % of time in their third, theirs = % in ours. No third
  entries: Goal fills the slot. Corner can still appear through the top-up for clubs that code
  differently.
- Match report lookup (owner report 8 Dec): `/report/match/:id` looks in Hudl, then Veo,
  whichever are shown. Before, a Veo match's report said "This match is not cached" unless
  Hudl was hidden (only "Veo only" searched the Veo library). Season reports unchanged.
- Futsal Festival (1 Nov 2026, U10) Hudl games: tagged lightly (chance, on target, goal, free
  kick, kick off, DEF IN FINAL 3RD; no possession, no third or box entries), on this Mac and
  admin alike. Their radar is Chance, On target, Goal only since spec 1160; before, busiest
  codes added Kick off and Attacking free kick.
- `FM_API_PROXY=http://127.0.0.1:8765` (launch entry `frontend-live-api`) runs the dev
  server against the running app's API, to check a layout on real data. Opening a match
  page there starts that match's stream, as in the app.

## Dropdowns and the hosted account button (2026-11-19)

- Chrome drew its own grey arrow and light list on `select.field`; Safari did not. Every
  `select.field` now draws the app's chevron (`appearance: none`), and `:root` declares
  `color-scheme: dark` so the opened list is dark in every browser.
- A hosted family now signs straight into their library (gateway change), so the header has
  a round account button (`HostedAccountLink`, hosted builds only) back to the gateway's
  account page for password, two-step sign-in and sign out.
- 2026-11-19: the gateway's admin account has its own library. In a hosted build the header
  asks the gateway's `/_portal/api/me` (same origin) and shows an **Admin** button
  (`HostedAdminLink`, shield icon, label hidden on phones) to the admin only; it opens
  `/_portal/admin`. The admin API checks the role itself, so the button is not the guard.

## Match player stats (spec 350, 2026-11-21)

- Player stats sits between Goals and keepers and Insights in `MatchSections`.
  `lib/playerStats.ts` counts each own-team event once per player when its time
  overlaps an outfield player tag. It does not identify the passer/shooter.
- A missing own-team event code produces null (dash), not zero. No possession or
  player tag is interpreted as a pass. Veo has no named player stats in our cache.
- Keeper spells partition player-tag windows so events while in goal are excluded;
  a keeper who later plays outfield keeps their outfield involvement. Owner-named
  keepers without timed spells are excluded for the match. Existing inference is
  unchanged, including its uncertainty.
- Stats use responsive cards (six columns on wide screens, three on phones),
  search/sort and inline clip review. Match goals are memoized so video time updates
  do not recalculate the player comparison.

### Goals and offsides (spec 360, 2026-11-21)

- Goals are the exception to overlap counts: reuse the scorer in `matchGoals`,
  counting confirmed assignments and visibly marking likely guesses. Unassigned
  goals are excluded, rather than credited to all involved players. A goal added
  without a time counts but its clip entry says Time not recorded and cannot seek.
- Offsides match our OFFSIDE/OFFSIDES tags using the existing outfield overlap
  windows; an opposition offside is excluded. Eight metrics use four columns on
  desktop and two on phones.

### Full player actions and playing time (spec 370, 2026-11-21)

- Player comparisons prefer `moment.actions` linked to the same player over
  team-event overlap for each available metric; never add both sources. Every
  direct-action event counts once for that player, not overlapping teammates.
  The clips panel names its source; direct count cells say Player action.
- Seventeen stats are grouped into Attacking, Defending, Possession & discipline.
  Stats shown filters the same group across players; All stats remains the default.
  Missing labels stay unrecorded. Goals keep the existing scorer logic.
- Minutes played is an explicit user-confirmed number, never clip lengths or a
  first/last-tag estimate. `/api/player-minutes` stores a match-specific map in
  preferences using a hashed key that fits its 80-character column; names are
  canonicalized. Values survive backup/restart, accept zero and can be cleared.
  Query cache updates both the row and minutes sort immediately after saving.

### Estimated minutes (spec 380, owner request 2026-11-21)

- Supersedes spec 370’s confirmed-only display: timed player tags now supply an
  explicitly approximate fallback. Use first/last estimated touches per END HALF
  period; subtract union of known keeper spells. No inferred substitutions or
  extrapolation to period edges. A single distinct touch cannot estimate minutes.
- Sparse tags can underestimate unobserved edges or overestimate absences; without
  END HALF markers breaks may be counted. This is stated in each estimated row.
  Confirmed preferences (including zero) win; clearing restores the fallback.
- The comparison sort uses the same confirmed/estimated value shown in each row.

### Action profile presentation (spec 410, 2026-11-21)

- Owner selected Action profile mockup 2. Identity/minutes sidebar stacks above bars
  on phones. Positive counts get horizontal bars, zeros get selectable text, missing
  values remain dashes inside Sources and unrecorded stats.
- Every bar uses one maximum across all players and the selected metric group,
  independent of search/sort, so equal counts have equal lengths. These are counts,
  not performance ratings. Each bar has an accessible meter and a labelled clip button.
- Source descriptions distinguish attached player actions from team-tag overlap.
  Likely goals remain marked. Minutes have a compact correction control and an
  expandable estimate explanation; stored and estimated values are unchanged.

### Administrative tags are not players (spec 420, 2026-11-21)

- `looksLikePlayer` is shared by name display, Library counts, insights, clip sorting
  and goal/player-stat inference. Two/three plain words alone accept administrative
  labels. Local cache audit (230 nonempty matches, 406 categories) found Period Start,
  Analyst Clip(s), Analysts Focus, Coach Clip, Physical Focus, Yellow Set Piece and
  Bib Set Piece. All now fail the shared predicate via explicit phrase patterns.
- Goal inference already had an extra analyst/coach/focus exclusion; other consumers
  did not. Central filtering fixes those too. Keep exact phrase semantics rather
  than globally banning words such as Start that may be real surnames.
- Defensive variants include Period End, plural coach clips, technical/tactical focus
  and other one-word set-piece prefixes. The label remains a tag; only its treatment
  as a player changes. This remains a heuristic over free-text codes, not a roster.

### Player records (spec 430, 2026-11-21)

- My Player's Records and streaks now displays football totals, replacing the four
  moment-volume records. `footballRecords` uses cached match goals/keepers and
  `playerStats`, including saved corrections and direct-action priority. Source labels
  distinguish likely scorers, estimated keepers and team overlap from player actions.
- Profile GK/Goalkeeper/Keeper selects keeper stats; with no explicit position,
  named keeper evidence selects them. An explicit outfield position wins.
- Keeper shots faced and save percentage use the same subset with known saves,
  never the larger conceded sample; card notes show match coverage. A zero-shot
  sample has no percentage. Imported per-match moment counts carry no action stats.
- Saved-assignment loading failures replace totals with an error so uncorrected
  guesses are never silently presented as the owner's saved records.

### Season performance story (spec 440, 2026-11-21)

- Season story replaces monthly moment picks with separate Goalkeeping and Outfield
  totals. Spec 450 supersedes mixed-role display: explicit profile position shows
  only that role. Whole-season count bars share a scale
  within each role; the keeper percentage ring has its own 0–100% scale. No ratings.
- `seasonStories` groups dated matches July–June, newest first. Undated data uses a
  valid served season label, otherwise Unclassified (last). Only the player's tags
  or saved scorer/keeper assignments create a season. Duplicate source ids count once.
- The hub passes imported `p.per_match` separately from the cached library; passing the
  combined moments series would count cached matches twice. Imported moment volumes
  do not establish actions and their missing breakdown is explained.
- Shared preparation/aggregation in `playerRecords` keeps season and all-time source
  attribution consistent. Explicit position chooses one role even if source tags
  resemble the other; unset position falls back to named keeper evidence.
- Outfield groups display twenty categories. Def/Att 1v1 means recorded encounters,
  never wins; generic fouls do not imply won/conceded or sum those overlapping categories.
  Missing metrics have no bar; recorded zeros do. Summary text uses available football
  totals, labels likely/involvement estimates and omits moment-volume performance claims.

### Position-specific player performance (spec 450, 2026-11-21)

- `playerPerformance` shares named assignments/action totals between season stories,
  career milestones and the My Player portion of match/season reports. ReportPage
  reads the primary profile position through `usePrimaryPlayerName`; correction data
  is reused rather than guessed again. Reports wait for the primary profile/goals,
  and leave My Player stats out with an error if saved goals cannot be loaded.
  A failed primary-profile read also leaves the team report usable instead of
  waiting forever for a successful profile.
- Keeper extras: games played, penalties stopped, clean sheets, best saves, saves/game
  and conceded/game. Save averages use only recorded-save samples. Clean sheets
  require a known score matching goal entries and a confirmed sole keeper; unknown,
  split or inferred-only keeper coverage cannot establish a full-match clean sheet.
- Penalty outcomes need explicit named actions. The outfield penalty metric has no
  team-overlap fallback. Generic penalty/miss codes never imply a save or named scorer.
- Milestones are role-specific career totals and next positive count thresholds;
  conceded and best-in-match totals have no progress target. Unknown stays a dash.
  Imported appearances contribute games but no action counts. No team-goal overlap
  is called a player's first goal. Old moment/age/season badge machinery is removed.
- On the pitch during and Attacks he was in sections are removed; journey/partnership
  content remains. The crest sits inside the positioned photo wrapper, overlapping
  its top left with z-20; browser hit testing confirms it paints above the photo.
- Report source/coverage notes are wrapped under player rows and included in SVG/PNG
  height, so saved/printed reports retain uncertainty without clipping. Team report
  content is unchanged. Games played means recorded appearances, not verified minutes.

### Team phase involvement (spec 810, 2026-11-27)

- `lib/phaseInvolvement.ts`: share of a player's (outfield) clips that sit at least half inside
  the union of a team-phase code: PRESSING, TRANSITION DEF, TRANSITION ATT, POFTB, QCC. Phases the
  match never tagged are left out, not shown as 0%. Copy says the team was in that phase; it is
  not an action by the player. POFTB/QCC are not expanded (the coach's meaning).
- Learned from the cache (308 matches): phase codes are padded clips (median 20 s, 1.6-89 s);
  player clips median 15 s. Any-overlap would count nearly every neighbouring clip, hence half.
- Player clips do not mark the touch: at a clip's start the team has the ball 22% of the time,
  12 s in 56%. Inferring "pass kept / lost" from possession timing would be off by seconds.
- Individual action labels in the cache carry no outcome (passes 1,328, def 1v1 917, att 1v1 216,
  crosses 114, regains 82). The capture keeps an allowlist only, so whether Hudl offers outcome
  labels is unknown until a raw label count is taken (needs a Hudl fetch).

## Admin player lab (spec 470, 2026-11-23)

`/player-lab` is a hosted-admin presentation experiment (spec 480 separates it from
My Player; legacy `/player/lab` redirects). `PlayerLabAccess` checks
`/_portal/api/me` for role admin AND stage full; local builds and failed/partial
checks deny access. Only then is the feature chunk mounted. The separate main-navigation tab
uses the same guard. It grants no new API/data privilege and never reads another
user's library. Admin headers wrap when the private tab is present; ordinary-user navigation is unchanged.
My Player retains the original hub/chooser; the preview never shares its active state.

`playerLab.ts` reuses goals/player attribution without changing existing stats.
Trend windows require ten consecutive dated appearances with one direct source;
recorded position changes and overlap/estimated/likely evidence suppress comparison.
Rates aggregate numerator/denominator, never average percentages. Teammate comparisons
need three shared fixtures, identical explicit positions, confirmed lab minutes and
consistent direct sources; counts normalize to 30 minutes, without ability judgments.
Outfield touch-span minutes are never displayed as keeper playing time. Aggregate
keeper save totals have no invented per-save timestamps.

`playerLabBook.ts` validates browser notebooks and preserves missing versus zero.
Storage is scoped to the verified admin email, never includes gateway response or
CSRF data, and is explicitly separate from authoritative app edits/server backups.
Import merges stable records; notebook/PNG export is user-triggered. Percentages
need paired outcomes. No external AI service, tracker or fabricated rating is used.

Lower is better for goals conceded, fouls conceded, possession lost and offsides
(`lowerIsBetter` in `playerLabTrends.ts`, 2026-12-04; the last two at the owner's request): their personal best and the chart's Best are the
fewest recorded (a recorded zero counts), and the last-five trend is green only when
the number falls. Before this a keeper's "best" was their heaviest defeat.

### New layout preview: `/player-lab/next` (owner request, 4 December 2026)

An admin-only second Player Lab so the owner can compare layouts before choosing what goes
live. `allowedLabIdentity(me, hosted, "player_lab_next")` needs role admin and stage full; a
user granted `labs.player_lab` (or any `labs` entry) does NOT get it. The current lab shows a
"Try the new layout" link only to the admin; the new page links back with "Current layout".
The main-nav Player Lab tab dropped `end`, so it stays active on both.
Same data, notebook (localStorage key) and components as `/player-lab`; only the layout differs:
compact header (career milestone: clean sheets, else saves, for keepers; goals for outfield),
four filters, tabs Overview | Matches | Development | Season, one "About this data" note.
`playerLabLayout.ts`: metric groups (outfield Attacking / Possession / Defending covering every
outfield metric once; keepers Goalkeeping / On the ball, no attacking or dribbling numbers);
the opening group follows the position wording, falling back to the first group with records.
Per-match role: `inGoal` = keeper position or a keeper record for that match; `roleRows` gives
keeper numbers from games in goal and outfield numbers from the rest (all games if none).
Headline tiles say "includes team-tag involvement" / "includes estimates" when the total does.
Code duplication with `PlayerLabPage.tsx` (selection, import, film picks) is deliberate while
both exist; whichever layout the owner keeps absorbs the other.


## Tournament groups (spec 490, 2026-11-23)

Library-only TournamentProvider scopes multi-selection and card filters. Checkbox
footers sit outside match links, so selection never starts playback. The floating
batch action stays reachable while scrolling; saving opens the chosen group/team.
Tournament data uses `/api/tournaments`, stored per library as `tournament:<hash>`
preferences and included in existing database backups. Keys are `local:<id>`,
`hudl:<id>` and `veo:<id>`; never join source IDs without a namespace.

Each game has one entered team per tournament, with independent membership in other
tournaments. Team names are labels for the entered squad, not source-side score
orientation. Stats panels cover the whole tournament/team, explicitly independent
of card search/age/season. Results reuse existing corrections/tags/Veo scores;
unavailable/untagged games stay in coverage but cannot fabricate a draw. Imported
member tags are read from local metadata in batches of four. Only tournament member
matches run score aggregation, avoiding a full tag-library scan on every checkbox
change. Tournament filtering reads every matching imported page before filtering,
so memberships beyond page one remain reachable. Synthetic desktop and 375px layouts
reviewed against reference 01 and the supplied match-card screenshot.


## Automatic tournament classification (spec 500, 2026-11-23)

Spec 500 supersedes manual-first discovery. `AutomaticTournaments` posts a minimal
snapshot of already-cached Hudl/Veo metadata to `/api/tournaments/detect` when its
semantic signature changes. Imported metadata/explicit player relations are read by
the backend directly, independent of UI pagination. Wait for home-team/club queries
to settle; never request a source refresh, stream or additional tags for detection.
Memoize Hudl roster extraction by catalogue identity to avoid rescanning every tag
on checkbox changes. New player evidence changes the query key. Manual mutations
cancel outstanding detection and invalidate it after saving; cancelled responses
cannot overwrite manual UI state or leave an older tournament GET in flight.

`services/tournament_detection.py` scopes by date, normalized club and age, separates
named event segments, and treats at least three distinct games against multiple
opponents as reviewable match days (D-049).
Duplicate views/half labels do not turn one fixture into a tournament. Explicit home
squad labels (including away fixtures) win. Otherwise rosters need >=4 unique player
tags, >=3 shared names and Jaccard overlap >=0.6 against every roster in a cluster.
Broad bridge/ambiguous tags stay unassigned. Provisional Squad numbers reuse previous
labels/reserve existing numbers when new games arrive. These are heuristics, not
confirmed squads or a measured probability. Veo action labels supply no player names.

`TournamentOut.automatic` records per-entry explanation/confidence/known club; raw
rosters stay out of preferences. Manual entries have no automatic metadata. Namespaced
`tournament-override:` preferences remember manual assignments/removals, preventing
resurrection or reclassification. Corrections may seed comparable rosters within the
same automatic event. PATCH rename persists `name_corrected`; moving automatic entries
to a refined scope carries corrected names and deletes only obsolete emptied automatic
groups. Never erase memberships missing from a partial snapshot. Discard unknown-club
snapshots for already known-club entries: browser cancellation alone cannot prevent a
request already executing on the server. PostgreSQL advisory transaction locking also
serializes first-group creation, which ordinary row locks cannot protect in an empty
library. All records remain in existing preference backups with no schema migration.

Cards expose Auto / Auto · Review, Why grouped? and Correct. The stats panel supports
whole-tournament rename and whole-squad correction. Single-game correction, seeded
roster label, rename and reload were reviewed against reference 01/the supplied card
image in an isolated production-build browser with real temporary tournament APIs and
synthetic helper metadata, at 1440 and 375px without horizontal overflow.

### Owner clarification: weekend pairs, scoped choices and footers (2026-11-23)
D-049 supersedes the original spec-500 threshold: unnamed events need >=3 distinct
fixture/round identities against >=2 opponents. Normalize 5v5/7v7/9v9/11v11 variants;
source duplicates and halves do not supply extra games. Named events still qualify.
Complete snapshots withdraw obsolete automatic memberships only; partial evidence,
manual memberships and owner-renamed tournaments survive. A rename confirms the event.

`TournamentTools.eligibleKeys` scopes dropdown choices by actual member metadata for
selected age/season. Query all imported pages independently of search; reset a selected
tournament only after scope loading settles. Whole-tournament stats still cover all its
games. Card-level Rename works without selecting a tournament filter. The unlayered
`.match-collection input {width:100%}` rule previously overrode checkbox utilities and
caused Safari overflow; it now excludes checkbox/radio inputs. Dedicated footer classes
fix checkbox dimensions to 16px and wrap actions/text without clipping.

### Age aliases, pitch qualifiers and popup selection (spec 510)
Canonicalize title ages before scoping: U11, U11s, U 11s and Under-11 denote one age.
Oct26's U11s Liverpool pitch recordings were split from U11 numbered games before this
repair. Canonicalize fixture identities too. Pitch/field/court numbers identify recording
context rather than opponents; three pitches against the same opponent cannot prove a
tournament. Preserve the D-049 three-game/multiple-opponent test and manual decisions.

A click may land on a dialog backdrop after a text-selection drag begins in an input.
`Overlay` tracks pointer-down origin and only dismisses intentional backdrop clicks.
This applies to every shared popup, with cancel/Escape behavior retained. Tournament
rename changes one shared event name across every membership/squad, never match titles;
the dialog states that scope. Layout alternatives remain previews pending owner choice.

### Released grouped Library and squad review (spec 530)
All matches is browse-only: card-level tournament actions are hidden through a scoped
context and leaving the tournament view clears selected games. Tournament view retains
per-game/batch correction; no misleading + Add tournament navigation. Entered home team
is a dropdown of this event's assigned squads plus Create new squad, with a separate
name field for creation. Team unassigned is a review bucket, excluded from squad counts
and choices. Actual home club drives crest identity, never a provisional squad number.
Three shared player labels alone cannot make otherwise separate rosters ambiguous: also
require coverage of at least half the smaller roster. Complete-link similarity remains
strict; broad recordings containing both cohorts stay unassigned. The Liverpool pitch
recordings contain 17 tagged players covering both squads; owner leaves both for review.


### Tournament reports (spec 540)
The expanded event has Tournament report; inside a squad it becomes Squad report.
`/report/tournament/:id?team=...` reads full shared membership, independent of Library
filters, and uses the existing source-side scores/corrections. Imported member metadata
loads in batches of four with partial failures retained as unavailable games. Hidden or
unavailable source games remain in coverage, never become 0-0. Team unassigned is listed
separately and excluded from aggregate/squad results, clean sheets and score coverage.
The report includes W/D/L, GF/GA/GD, clean sheets, win rate over scored games, per-squad
breakdowns and every linked result with score source. It makes no standings/winner claim.
The existing embedded-crest SVG/PNG pipeline is reused; tournament titles/subtitles wrap.
Print/PDF uses separate text rows with break-inside:avoid, so a page cannot cut through
SVG lettering. Scoped print styles clear the app's 100vh minimum to avoid a blank page.

Video Lab private admin review keeps immutable inference artifacts separate from
revisioned admin labels. Only explicit interval review supplies action-background
negatives; unlabelled time stays unknown. A model suggestion needs explicit
confirmation; source hashes, clip-relative times and track intervals bound every
review. Conflicting/stale identities are rejected. Sample button duration follows
the catalogue (up to600s); long player labels wrap at375px.

## Video Lab: pitch lines on the video, Hudl tags beside the app's (spec 950, 3 December 2026)

- "Edit pitch on video" (runs placed through atlas poses; not whole-pitch Veo runs) shrinks the
  video and draws five lines, each with two dots (`PitchLineLayer`, role `slider`, arrow keys
  nudge, Shift for a bigger step). Lines out of view are listed with "Bring into view". The panel
  under the video says what is placed, saves ("Save pitch here"), restarts or cancels.
- Every drag is worked out from the state when the dot was picked up, so a drag never drifts. A
  dot always follows the pointer: when laying the line through its other dot would fold the
  pitch, the line slides instead.
- Opening at a moment with no mark of its own starts from the nearest line mark's lines, and the
  panel lists them as placed. That is deliberate: saving there keeps what was right and changes
  only what was moved.
- A run from a Hudl match: the moments list has a "Hudl tags" source filter, the summary table
  shows Hudl and App columns per team, and a note says why when Hudl's tags cannot be read (no
  match id on the run, helper not answering, match not in this computer's library, no tags
  stored yet). Hudl's tags have no approve or reject controls: they are the club's record.
- The reference image rule did not apply (no screen was restyled); the editor uses the existing
  panel, button and overlay styles.


Colour themes (owner request 2026-12-03): Settings > Themes offers System, Dark (the
original, default), Light, Midnight, Pitch and Graphite. The choice is saved to the account
(`/api/settings/theme`, preference key `theme`, one per library) so it follows every device;
`lib/theme.ts` caches it in localStorage (`fm.theme`) and sets `data-theme` on `<html>`, and an
inline script in `index.html` applies the cached one before the first paint. On load and when
a tab becomes visible the app syncs from the account, which wins; a device that chose a theme
before the account kept one uploads it. The theme list is duplicated in
`backend/app/services/app_settings.py` THEMES: add a theme in both. `src/themes.css` holds every theme
rule and has no rules for Dark, so the reference screens are unchanged. Gotchas:
`.app-surface` and the analysis screen redefine the tokens, so theme tokens are declared on
`:root[data-theme=x] .app-surface` too. Components draw dividers, tracks and hover fills as
`bg-white/N` / `border-white/N`; the Light theme remaps those classes to translucent ink,
so a new alpha step (e.g. `bg-white/40`) needs a line there. `lib/theme.test.ts` checks WCAG
AA contrast for each theme's text tokens; add new themes there by adding a tokens block
with its marker comment.

## Moments play on; rotate to full screen (owner request 2026-12-03)

- A clicked moment on a Hudl or Veo match page starts tagged playback from it through the moments
  after it (ticked ones if it is ticked, else those shown). Next/Previous then move within that
  queue as with Play Tagged.
- Turning a phone sideways while a video plays asks for full screen inside the orientation change
  event (`useRotateFullscreen`). A matchMedia change callback is not inside that event, so it
  would need a tap; listen on `screen.orientation` (`orientationchange` on older iPhone Safari).
  iPhone Safari cannot put an element full screen: only `video.webkitEnterFullscreen()`.
  Owner confirmed it works on their iPhone (2026-12-03).

Broadcast graphics on a match (owner requests 2026-12-03): a Hudl or Veo match page shows a
compact score bug top right (top left is where Hudl burns its own score into the video): the two
club crests (`TeamBadge` size "em"), the score at the playhead and the clock. Low on the left,
just above the video's controls, the tagged moment on a strap. "Match graphics" beside Screenshot
turns both on and off (localStorage `fm.matchGraphics`). Logic in `lib/broadcast.ts`, drawing in
`components/match/BroadcastOverlay.tsx`; the strap is Video Lab's `Strap` (spec 980) with the
club names. Screenshot draws the same graphics (`broadcastSvg`) over the frame, with the crests
copied from the page as data URLs (an SVG drawn as a picture cannot fetch them). "Full screen"
(and F) puts the player with its graphics full screen; turning a phone sideways does the same
(`useRotateFullscreen` with a `fill` fallback); where the page cannot go full screen (iPhone) or
the browser never answers (seen in an embedded pane), the player fills the window instead. The
video's own full-screen button is hidden (`controlsList="nofullscreen"`; iPhone Safari ignores
that, and its own player shows no graphics). Gotchas: Hudl event tags are fixed clips with a
lead-in, so each moment is moved to when it happens (`LEAD_S` in broadcast.ts, measured on the
owner's cached tags, 296 matches: restarts at the end of the out-of-play span inside the clip,
throw 5 s, corner and free kick 7, goal kick 5, kick-off 2; goal, chance, on target 20; cross 10;
foul 14; offside 10; box entry 12) and shown for 6 s (a goal 8). Possession, contested and
out-of-play spans stay off the strap. Goals the owner added without a time are left out of the
running score, with an amber dot when the timed goals do not add up. Overlay colours are fixed
hex, not ink tokens (the Light theme turns `ink-950` pale). The strap clears the controls at
4.5 rem from the bottom: Chrome's time and timeline rows reach about that.

The score bug's clock (spec 1090, owner 2026-12-04) runs with the clock burned into the video:
from each period's kick-off, not from the start of the file. Hudl: `hudlPeriods` takes the first
kick-off tag (any code ending KICK OFF), then the first kick-off after each END HALF; a period ends
5 s into its END HALF clip (the last possession ends there on 201 of 568 periods) and with no END
HALF runs to the end. The kick-off tag's own time matched Hudl's burned clock on the owner's
Sheffield Wednesday match (00:33 at 1:05, tag at 31.2 s); possession tags start 2 s later. PERIOD
START tags are not kick-offs (30 s early on that match). Veo: `veoPeriods` starts each of Veo's
halves at its KICK OFF event within 5 s before / 15 s after (Veo's timeframes are whole seconds).
Labels: "1H"/"2H" for halves, "Q1"-"Q4" for quarters, only the clock for one period; "HT" at the
middle break, else "Break". On 312 cached Hudl matches: 106 four periods, 34 two, 24 three (likely
quarters with an END HALF missing; these read "1H".."3H"), 66 one, 80 no kick-off tag (video time).
Rail picks (a player, a code, a Veo type) play their moments at once, from the first.

Download with graphics (spec 1050, owner 2026-12-04): beside Match graphics, once the full match
is downloaded. `lib/graphicsExport.ts` samples the graphics every 0.25 s and draws each distinct
one once (`broadcastPieces`, the same code as the screen): score bug without its clock, the clock
(its slab held at the widest label so the bug never moves; one small image per second), the strap,
saved drawings. The helper (`connectors/graphics_export.py`, `POST /graphics/export`) overlays the
layers with ffmpeg on the downloaded file, audio copied, and indexes the result as a `reel`.
Measured on the real NL v Boldmere Veo match: 3,217 images, 13.3 MB, drawn in 21.5 s in Chrome;
rendering ran about 14x real time on the M4 (1080p25 test pattern). The proxies cap helper
uploads at 40 MB (`client_max_body_size` in both nginx configs); the page refuses above 38 MB.
Score bug names: `fixtureHome` uses the title's first side when no club is set (or the setting
is not in the title), so "NL v ..." shows Norton Lindsey, not "Us".

### Match Profile radar points (spec 1160, 2026-12-08)

- The radar does not take the busiest codes: throw-ins (~38 tags a Hudl match) and the midfield
  and defensive third entries out-count everything telling. `lib/radarAxes.ts` holds the order
  per source; a point a match has none of is left off, and fewer than three points falls back to bars.
- Veo `fouls` and `free_kicks` mirror each other across sides, and `missed_shots` is attempts
  minus goals, so only one of each pair goes on the radar.
- Hudl codes "ASTON VILLA FREE KICK" and "OPPOSITION SET PIECE" never pair (different stems).

### Match report card (2026-12-08)

- The match card's sections are drawn in `components/report/MatchReportSections.tsx`; each returns
  where it ends so `ReportCard` stacks them. Text widths come from `textWidth` estimates, so long
  labels (GOALS CONCEDED) shrink to fit their tile; check a rendered PNG after layout changes
  (render `ReportCard` to static markup in jsdom, then `qlmanage -t` on the SVG).
- Team goalkeeping adds every keeper in `MatchGoals`; goals conceded count the opposition's goals
  in that list, not a corrected score.
- One place works out a match's goalkeeping: `lib/keeping.ts` `keepingOf` (spec 1450), both teams, for the
  report, Goals & Keepers, Match stats, the summary strip and the season. Add a new screen from it,
  not from the keepers' rows. The card is left out unless both keepers' saves are known.
- Goals & Keepers on a match the app analysed (the Veo page with its analysis, and the analysed page) names our
  scorers from the app's own player credits (`appScorers`, owner 1 Jan 2027): the same goal credits as Player Stats,
  called as the rail calls a player, matched to each of Veo's goals within 20 s, shown as Likely. Nothing is named
  when the app knows who is who less than `ENOUGH` of the time. The owner's saved scorer still wins.
- `Keeper.estimated` marks a save count nobody gave: the edit box stays empty for it, so saving a
  keeper's name never stores a guess as the owner's count.
- `SavesCard` (spec 1460) lists saves only where something says which shot was saved: the film reading on analysed
  matches (`MatchSaves.film`) or Hudl's on-target tags. A plain estimate has a count and no list.
- SAVE tags are made when an analysed match opens (`withFilmSaves`) from each part's `match_moments.json`; library
  versions never hold them, so an old version needs no re-save.

## Veo match with app analytics (owner request 14 December 2026)

- When the app published an analysis of a Veo match (`useTrialMatches`, hosted only), the Veo page's
  Match stats, summary strip and momentum come from the app's analytics read as Hudl tags
  (`lib/appMatchStats.ts`), not from Veo's team events. The analytics have no END HALF tag: the
  momentum breaks at Veo's half-time.
- Since 22 December 2026 (spec 1410) the momentum bar takes chances and goals from Veo's events, a goal
  counting as a chance too, and entries from the app (`withVeoAttempts`). Match stats stay the app's.
- The analysed (Trial) match page, which the library's Watch match opens, has the same stats,
  momentum and 2D switch; there the 2D pitch follows the joined match video (`AppPitch` `playing`).
- The "2D" switch (after Match graphics) draws the part of the match at the playhead on the Lab's
  2D pitch, read-only (`AppPitch`, Workspace viewer `pitch`). Run time is Veo time less the part's
  `offset_s`; `PitchMap` `shift` makes its markers follow the Veo video's frames.
- "Match graphics" on the analysed page (owner, 22 December 2026) switches the graphics on the
  players: off draws no rings, ball or moment graphic, and the score bug and strap stay (also in Screenshot).
  Remembered as `fm.playerGraphics`, apart from the Hudl and Veo pages' `fm.matchGraphics`: there the
  score and strap are the only graphics, so that switch still hides them.
- Gotcha: `hudlTeamStats` keyed throw-ins on the stem "THROW" only; "THROW IN" (the app, some Hudl
  codings) was dropped. Both count now.

## Veo in Reel Studio and Stats (spec 1850, 27 December 2026)

- `lib/reelTeams.ts` reads both teams from the match name and holds what was typed over them; cards, crests and the running order all go
  through it. `lib/trialFootage.ts` turns an analysed match into footage whose moments are sent as `clips` of its Veo match.
- A hosted library may have Veo and not Hudl: anything a Veo reel needs must be under `/helper/veo/`, because the gateway asks for the
  Hudl permission on every other helper route.
- `lib/trialStats.ts` gives an analysed game's stats to the Stats page in the shape Hudl's take.

### Games, players and moments of a Veo reel (spec 2100, 29 December 2026)

- `ReelSourcePicker` shows Veo's matches in a drop-down made of `<details>`: it takes several, so it stays open until Done, Escape or a click
  elsewhere. The Matches panel is `relative z-20`, or the panels after it paint over the open list. Hudl keeps its plain list.
- Players (`lib/veoSource.ts`) are those of the picked games the app analysed, and picking the plain Veo match offers its analysis too. A
  name joins that player's games whatever the shirt; an unnamed shirt belongs to one game (`<match>#<player>`) and goes when that game does.
- Working a match out takes seconds of the page's thread, so nothing is worked out until a game is picked, and one at a time (`inTurn`).
- "Everything they did" leaves out passes received (the passer's moment). Only moments `trialFootage` lists are counted, because only those
  can be cut.

## Player reel and reel transitions (spec 1310, owner request 2026-12-15)

- `/clips/reel/player` and the empty Reel Studio show `PlayerReelPicker`: player, moment
  (`lib/playerReel.ts` over Player Lab's `labRows`, plus "All their tagged moments" and Saves) and
  number of games (the player's last N games played, owner decision 034). Saves are the
  opposition's shots on target the goals module counts as saves, in the keeper's spells (or all
  of them when the owner named the one keeper); a tag holding two saves plays once.
- The Reel Studio's Transitions panel: Broadcast stinger, Replay flash, Dip to black, Slide,
  Straight cut. The choice is remembered in `localStorage` (`fm.reel.transition`), Straight cut
  until one is picked.
- Since spec 2100 the stinger is one PNG drawn by `lib/reelStinger.ts` (plate, crest and name, streak of light), not a recording: a recording
  made in real time drops frames. Its sizes and movement are written twice, there and in `reel_transitions.py` (`ART_*`): change both.
- The plate takes the crest's colour. White words sit on it, so a glaring crest colour (yellow) becomes the accent and the darker one the plate.
- Many crests are pictures on a white square, some with a watermark in one corner: `plainBackground` trims them on to a disc.
- A card fades from and to black only where no transition joins it (`CardSpec.joined`).
- `lib/transitionPreview.ts` draws every style as the helper moves it, without the motion blur.

## Numbered players ask nothing (spec 1550, 24 December 2026)

The panel says the app numbers players itself; checking unsure moments is optional and not the primary button. A player with no shirt
read is "Shirt not read (5 on the video)" in Player Lab: "Player 5" beside "Shirt 5" would read as one child.

## Who did what in Player Lab (spec 1540, 24 December 2026)

`components/player/WhoDidWhat.tsx`, on both Player Lab pages. Uses the Video Lab's files, so it is hidden without Video
Lab access. Shirt numbers only (decision 033 open). `/analysed/:id?t=` opens a match at a moment, in match seconds.

## AI Commentary (spec 1560, 24 December 2026)

Last tab of `MatchSections`. `lib/commentaryFacts.ts` builds what is sent from the same functions as the other tabs; a change to a team
or player label there must be added to the lists in `backend/app/services/commentary_facts.py` (a backend test reads the page's labels).
A Veo match and its analysed page share one commentary (kept under the analysed match's id). A goal's own shot, and a saved shot, are
told once. A period with nothing in it is left out: it is untagged, not quiet. The app's players-by-number (Who did what) are not
used: their numbers are the app's own, not the shirts'.

`lib/commentaryInput.ts` (spec 1590) is the one place that says what each kind of match sends; the three pages and
`useCommentaryKeeper` (mounted in `AppShell`, writes missing ones by itself) both use it. The keeper waits until the family's teams,
goals and scores have loaded, because those change the text, and passes over matches with no highlights.
Hudl matches often lack a kick-off tag for some period; `clockOf` in `commentaryFacts.ts` then uses the Match Stats periods, or every later
moment would read "FT".

## The Claude key field (spec 1580, 24 December 2026)

`CommentaryKeySettings` in Settings > Advanced, hosted admin only. It knows only `available` and `saved`; the key is never sent back to
the page. A gateway without the route or the file leaves the section out.

## Large libraries freeze the page, not the server (25 December 2026)

"The app times out when I change page" with every request answering 200 is the page's own thread being busy. In the web container's log it
shows as a gap: even the 1.5 s account polls stop, then everything arrives at once or the page is reloaded. The admin library holds 298,092
tags under a few hundred codes, so work per tag is what counts.

- `plainKey` and `looksLikePlayer` read each code once and remember it. Do not normalise a tag's text any other way inside a loop.
- `footballRecordData` keeps each match's reading for a player and club, until the match, the saved answers or the spellings
  (`codesVersion`) change. `playerStats` takes `only` for one player; use it for anything over the whole library.
- `readLibrary` compares a digest and does not unpack a library that has not changed. Under 1 MB it unpacks at once: a digest there made
  the Library show its fallback match first. On plain http (a phone on the home network) there is no digest, so it always unpacks.
- To check: serve a build against a read-only copy of a real library and record `longtask` entries. Test fixtures are far too small to show it.
- Not changed: the library is still downloaded whole (about 5 MB compressed) every 15 seconds by each open tab.

## My Player without Hudl (spec 1670, 25 December 2026)

- No Hudl in the library (`!connectionShown("hudl")`) means no tag can name a player, so `/player` shows `AddPlayerForm` instead of the tag
  picker and the import hint. The form goes after the players already there.
- Only Veo (`veoOnly()` in `lib/connections.ts`, the Stats page's rule) switches the hub to `lib/veoPlayer.ts`: the club's Veo fixtures as
  team games, results and moments. Veo does not say whose moment it is. Anything put on that hub must be worded as the team's, and a panel
  that only Hudl codes can fill is left out there, not shown empty.
- The club is the player's "Plays for" when the Veo list films it, else the Veo team, else the club filmed most. "Plays for" is also given
  to the title reader as a known club, or titles that write the club as initials ("RJ vs Town") belong to nobody when no Veo team is saved.
- The Veo hooks sit in `VeoHub`, so a hub with Hudl shown never asks for the Veo list.
- At 1024 px wide the top bar's update badge and bell run past the edge and the whole page scrolls sideways (seen while checking this;
  not caused by it, not fixed).

## My Player's own numbers from analysed matches (spec 1680, 25 December 2026)

- The app never names a player. A number in an analysed match is My Player's only when somebody typed My Player's name for it in that
  match's Player Stats (or the match's owner shows that name, spec 1640). `sameName` matches the whole name, any case or spacing: a first
  name alone is not a match, because two players can share one. The naming box offers the name as My Player writes it for that reason.
- `NamedInMatches` reads every analysed match's names first (small requests) and works out the players only for matches that carry the
  name. That work is the match page's own query (`libraryPlayersQuery`, same cache key), run one match at a time: each takes seconds of the
  page's thread, and seven at once would freeze it.
- Twelve numbers do not fit a table on a phone or on a 1024 px pane. Each match is a card whose cells take their label from `data-label`
  (CSS `before:`), with table roles kept for a screen reader; since spec 1840 the counts are bars in three groups.
- To look at hosted pages on real analysed matches without signing in: a read-only stand-in serving `runtime/published/*.json`, the part
  runs' files, `/players` (newest `squad_tracks.json` run for the match) and the cached Veo list from `data/.veo-account/library.json`,
  with a throwaway Vite config inside `frontend/` that defines `VITE_FM_HOSTED` and proxies `/_portal` and `/helper` to it. The local
  helper on 8766 refuses a page that is not on 5173 or 8765, so read its cache file, do not dress the request up.

### The full page for a Veo player (spec 1920, 28 December 2026)

- The panels read `moments` in the server's kept numbers (`savedNumbers`), made by the same code as the counts. A kept file from before has
  none: the panels wait. A new `numbers.mjs` makes the service count every match again by itself (hosting README).
- Saves are right about 6 times in 10, so a save enters Best bits or a saves reel only once watched and ticked (`saves-checked`).
- "Only Veo" here is `useVeoOnly()`, the saved logins, never `veoOnly()`, the permissions: a family can have both ticked and use one.

### Veo in the alerts bell (spec 1930, 28 December 2026)

- The first look records matches and analyses as seen, but not the expiry warnings: those are true whenever they are first shown. A warning
  is read per stage (`<match>:60`, `<match>:30`), so the second comes back once.
- The bell's Hudl half and Veo half are independent: either may be missing, and the bell shows when one is ready.
- Expiry lives in the bell only. The owner took the list of unsaved matches off the Downloaded page (20 November 2026).

### The Library's player card (spec 1910, 28 December 2026)

- `YourPlayerCard` adds Hudl's tags, imported matches and the analysed matches (`useNamedNumbers(name, true)`: only what the server has
  worked out). A moment is counted once by `momentsIn`; do not add `received` or `onTarget`, they are other moments seen again.
- Crests (28 December 2026): the saved teams, else `foundClubs`, the teams of the analysed matches the player is named in, which My Player reads too;
  never a guess. The card is about 238 px wide inside, so two crests side by side broke "Christian" in two: two stand in a column, three or
  four take a row under the count. More than one uses `TeamBadge` discs, so crests of different shapes are one size.
- Names must be looked at again too, for every analysed match: a new match's carried names appear only after its players run.
- Anything imported by `api/analysedMatches.ts` or `lib/namedPlayer.ts` can end up in the server's counting bundle. A React hook there
  changes the bundle, and then every match is counted again for nothing.

## A player's teams (spec 1840, 27 December 2026)

- One Veo account can film twenty clubs over five seasons, so "the club filmed most" says nothing about the player. `VeoHub` uses the saved
  teams (`playerClubs`), then the teams of analysed matches that carry the player's name, then the Veo team, and only then a guess, which
  is taken from the newest season and labelled. `veoTeamsOf` never puts another club in place of a chosen one Veo has not filmed.
- An analysed match's team comes from its title (`teamOfMatch`); Veo's own team field is sometimes wrong.
- `finalScore` is the corrected score (under the analysed page's id or the Veo match's), else Veo's in the published record, else the app's
  count. `data/.veo-account/library.json` is the list as Veo sent it: a missed half-time (spec 1330) is put right only when the helper
  serves it, so a stand-in that reads the file shows 13 December v Birmingham Rangers as 2-3. It was 5-0.
- A cell in `OwnMatchRow` holds its number alone; the label is CSS from `data-label` and the bar has no text. Bars of a group share one
  scale over all the player's matches.
- Club boxes when editing draw no live crest: every keystroke would be a crest lookup.

## Veo only is decided by the saved logins (spec 1730, 27 December 2026)

- On a hosted library `connectionShown("hudl")` only says the Hudl permission box was ticked. A family can tick both boxes and sign in to
  Veo alone (Lambro's library did). Pages that pick between their Hudl and Veo versions use `useVeoOnly` (`lib/useVeoOnly.ts`), which also
  reads the helper's `configured` for both services and, only when Hudl has no login, whether the Hudl library is empty.
- The show/hide switches are the account's (spec 1790): `/api/settings/hidden-connections`, read before the first draw (`main.tsx`). Every hosted
  library is on one address, so anything in localStorage is shared by all the accounts signed in on that browser: keep an account's choice on
  the server. Stats passes `evenHidden`, so a library with only Veo fills whatever the switch says (spec 1770); other readers obey the switch.
- `useHudlStatus`, `useHudlLibrary` and `useVeoStatus` take `on`: a reader that passes false asks nothing. `useVeoOnly` asks only where both
  are shown, and reads the Hudl library only where no Hudl login is saved, because a signed-in library's can be tens of megabytes.
- The pages wait on `pending` with a spinner. A status query that is disabled or paused is not "pending": only `fetchStatus === "fetching"`
  counts, or a library whose helper is switched off would wait for ever.
- The Library page and anything that shows the Hudl connection panel still use `connectionShown`, or such a library could never sign in.
- To see whether a hosted library has a login saved without reading it: the capture container's sealed store holds `Hudl.sealed` and
  `Veo.sealed`; list the file names only. The helper's `/account` refuses a caller that is not the library's own page.
- The player card's own numbers (`own` on `PlayerCard`) are passed only on the Veo hub. Each label stays on one line: a wrapped label
  stretches all three rows of the grid.

## Player Tags (spec 1720, 27 December 2026)

- `/player-tags` is the Video Lab's `Workspace` in `tagger` mode over a published match's share routes (`LabBaseContext` read-only),
  for the admin as well: the page never touches `/_portal/api/video-analytics`. Access is `me.player_tags`, not one of `me.labs`.
- The numbers come from `useSharedSquad` (the match's `players/squad` route, with its revision) and are handed to `useSquadNumbers` as
  `match`. With `match` given the hook looks for no run and opens none; a part the numbers were not worked out from has no numbers.
- A save invalidates `["match-players"]`, which is what the match page, Player Stats and My Player read.
- A text input with a `list` has the role combobox, not textbox: tests find the name boxes by label.
- To look at it without signing in: the stand-in described under "My Player's own numbers", plus `player_tags: true` in `/me`, the
  part runs' `review`, and `players/squad` (GET, and PUT kept in memory with the revision check). A mark is
  `{job_id, track, time_s, player}`; check the body the page sends against the gateway's `SquadAnswers` model.

### A match is one game there (spec 1850, 27 December 2026)

- A match is still several runs, each with its own film and `Workspace`. The page mounts the one showing, and the next as `background` for
  the last 30 seconds, so the join is quick. `PartStart.sameView` moves without switching to the whole pitch or scrolling.
- State that must outlive a run goes through `useKept` (`components/playerTags/kept.ts`), held by the page. Plain `useState` in anything drawn
  inside `Workspace` is lost at every join.
- The runs overlap by about 12 seconds; play goes on from the end of one at the same match time in the next. `MatchBar` replaces the browser's
  own controls, which only know one film. No text on this page may say "part".
- `useSquadNumbers` opens the next run with a question only after working out its questions as that run will: opening on the present run's
  list could bounce between two runs for ever.

## One set of names a match (spec 1760, 27 December 2026)

- `lib/matchPlayerNames.ts`: the gateway's set is what shows (`shared: true`); the library's own copy only when the gateway cannot be
  read. A save writes the library first, then sends only what changed (`names`, `remove`). Names only the library has go up as
  `offer: true`, which the gateway takes only where nobody named that number and nobody took a name from it.
- The gateway's PUT adds to the set; it does not replace it. A test stand-in that replaces will make every reload offer names again.
- Hook tests need `waitFor` after `refetch()`: the result is not redrawn when the promise settles.
- A test that starts a reel must wait for its batch post before it ends, or the reel goes on into the next test and its requests land
  there (`ReelCrest.test.tsx` failed that way whenever the machine was busy; fixed in spec 1780).

## Names carried between matches (spec 1780, 27 December 2026)

- The gateway decides what carries; the app only shows it. `MatchNames.names` holds typed and carried names alike; `carried` says which
  are carried and from what title ("" when this account cannot open that match). Anything that must be sure of a name checks `carried`.
- A library's own name for a carried shirt is still offered, because nobody typed one in the match.
- `useSaveMatchNames` answers with the matches where a corrected name's old one still stands; saving again with `was` changes those too.

Spec 1830, the same day: the gateway compares what the two players look like. `alike` on a match's names lists the carried ones that also look
the same; `doubted` holds names not filled in because this player looks different, and both name panels ask. A name is never moved to
another shirt by looks. The page never gets the looks themselves.

## Positions, size of game and ratings (spec 2550, 31 December 2026)

- Player Tags accounts only (decision 048). Positions, answered questions and how many a side are one set a match on
  the gateway (`player_positions.json`, `GET/PUT .../player-positions`), keyed like the names (`nameKey`).
- Nothing is worked out until "Positions and ratings" is opened: it needs the library's count of who did what, which
  takes seconds for a whole match (`PlayerTagsPage.test.tsx` pins it).
- A stretch's `from_s` is in the record's time, the same as `seek` and the pitch map, not time since kick-off.
- How many a side comes from our players seen together; a sub coming on makes a stretch look one bigger and a player
  out of shot one smaller, so the most common count decides and an unsteady one is asked.
- Numbers on the video carry name and position through the `TagCaptions` context in `NumberTag.tsx`; Video Lab gives
  none, so its numbers are unchanged.
- `ratingBaselines.json` holds counts, minutes, position and size only. Rebuild with `research/rating-2550`
  (`games.ts` on the mini, `build.py`) after analysis changes (rule 87) and once positions have been chosen.
- Spec 2580 (1 Jan 2027): My Player's ratings are read, not worked out. The player-numbers service keeps each match's
  rating working (`keptRatings`) beside its numbers; the saved positions are in its request and key, so reanalysis, new
  counting code and a position change all redo it. `GET .../players/ratings` is Player Tags only and the numbers route
  strips `ratings`. The averages are applied on the page (`namedFromKept`). Anything added to `keptRatings`' imports
  lands in the server bundle: keep React out (`nameKey` lives in `lib/playerKey.ts` for that reason).
- Spec 2600 (1 Jan 2027): the gateway copies each answer's ratings into its Postgres (`match_ratings`,
  `player_ratings`, gateway `app/match_ratings.py`), and the ratings routes read the tables, never the file. A row
  set is replaced only when the answer's `key` or `logic` changes. My Player asks `GET /analysed-matches/ratings?ids=`
  once for all its matches (at most 200); a match left out of the answer shows "could not be worked out".
