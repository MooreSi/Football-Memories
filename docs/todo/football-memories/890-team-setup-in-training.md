# 890: Set up teams in the Training tab, one person at a time

**Status:** Shipped (main, admin library; see HANDOFF for the release)
**Sensitive:** no (Video Lab labels only: no credentials, session, Hudl or Veo requests, library files)

## What is missing today
Owner, 29 November 2026 (screenshot of the six look-alike groups): "add set up teams to the
training tab and let me select individual players, referees, sideline people etc. and identify
them. From the selection this will train the model for this match and future matches."

Team setup lives under a run in the Analysis tab. Its only bulk control labels a whole look-alike
group, and groups mix kits (in the screenshot: group 1 a black referee, coats and a dark player;
group 3 yellow and dark), so most stay "Mixed / leave". Labelling individuals means clicking each
one on the video while it plays.

## What changes
The Training tab gets a **Set up teams** panel, above the ball model:
- Pick a finished run with player views (`track_appearance.json`), named as in the ball crops picker.
  A run without them offers the existing "Prepare player grouping".
- Every tracked person as a picture, longest on screen first. Its ring is the lab's current call in
  the video's colours (blue ours, orange opponent, yellow referee, grey none), bold when the label is
  yours. Filters: Needs a label (default: not yours and not decided by kit), Not labelled by you,
  Your labels, Everyone, plus one look-alike group. 60 at a time.
- Select one or many (click, Shift-click a range, Select all shown), then: Our player, Our
  goalkeeper, Opponent player, Opponent goalkeeper, Referee, Sideline (coach, substitute,
  spectator; role `other`), Clear my label. With one selected, the shirt number field.
- The look-alike group controls, collapsed underneath.
- What the labels taught: kits learned (existing `KitsLearned`), counts, and the kits carried to
  future matches.
- Labels save to the run's review (same `useReview`: revision, CSRF): the labels the Analysis tab
  uses. Decisions come from a new `labTeams(RunFiles)` in `decisions.ts`, which `labPredictions`
  (the benchmark exporter) now also uses, so the calls shown are the calls the video shows.
- A pending save is sent when the panel closes (tab or run switch) and a fresh load of that run
  waits for it, so switching to Analysis straight after labelling neither drops nor conflicts.
- The Analysis tab's Set up teams panel links to it with the run chosen (`?tab=training&run=<id>`).

What "train" means, stated in the panel: no network is retrained. Labels teach (1) this run: kit
colours (spec 660) and look-alike examples, re-deciding everyone at once, plus the gateway's
per-revision learned model; (2) other windows of the same match: every kit; (3) later matches whose
title shares the club's name: our team's player and keeper kits (`rememberKits`, unchanged).

## What must NOT change
- Review schema, gateway, worker. Roles stay player / goalkeeper / referee / other.
- `kits.ts`, `teams.ts`, `labTimeline` decisions; `labPredictions` output identical.
- `rememberKits` rules: opponents, referees and sideline people are not carried to other matches;
  "not a player" never claims others by colour.
- Existing tests unmodified, including Workspace group labelling and the Training tab's ball tests.
- No identity across matches from looks; shirt numbers stay per tracked stretch.

## Non-goals
Naming players or a squad list carried across matches; a worker-trained role classifier; video in
the Training tab; carrying referee or sideline kits to other matches (owner decision 021).

## Open questions
None. [Owner decision 021](../../owner-decisions/021-team-setup-carried-to-future-matches.md),
answered 29 Nov: "Keep team kits only"; referee kits and named players do not carry to other matches.

## Test plan
| Test | Asserts | Negative control |
|---|---|---|
| Run picker | lists finished runs with player views; preselects `?run=` | run without views not listed; offers Prepare when chosen run lacks them |
| People order and filters | longest first; Needs a label hides yours and kit-decided | an unlabelled undecided person stays listed |
| Bulk label | two selected + Referee = one save with both, CSRF | unselected person absent from `track_labels` |
| Shift-click | range in shown order selected | person outside the range not selected |
| Clear my label | removes only the selected labels | other labels kept |
| Shirt number | one selected shows it and saves | hidden with two selected |
| `labTeams` | same tracks as `labPredictions` pipeline | (existing exporter tests unchanged) |
| Flush on close | change then unmount sends the save at once | unmount with no change sends none |
| Load waits | a remount's GET starts after the flushed PUT ends | |
| Analysis link | href `?tab=training&run=<id>` | |

## Real-account check
None needed: no Hudl or Veo access. After release, the owner's admin library: open Training, pick a
run, label a few people, check the rings on the Analysis video.

## Found while building
- Real data (RCW v Leamington 90ea45a0, 1269 people): spectators stand still, so ordering by time on
  screen alone filled the first 60 with off-pitch people. People on the pitch now come first.
- The run shared through the link raced the tab click (React Router builds a functional search-param
  update from the last render's params). The shared run is page state; the link only names it.

## Verification (filled in when shipped)
- [x] suite green: frontend 1282 passed (24 new, each red first except the in-flight-save guard,
  which already held on the old code), typecheck, build. Backend, gateway, worker unchanged.
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file deleted or overwritten
- [x] browser: real runs through a read-only harness (saves in memory, POST refused) at 1440 and
  375 px: Shift-click range, bulk label, label then switch to Analysis at once (saved, next revision,
  no conflict), Analysis link back. Not checked on the owner's hosted page.
- [x] real-account check: not needed
