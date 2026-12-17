# 1360: Reel Studio in the top bar, with its own footage picker

**Status:** Shipped
**Sensitive:** no. No change to the helper, Hudl requests, credentials or library files.

Owner request (17 December 2026): "add reel studio into the main title bar so its easily
accessible, from the reel studio enable the user to select player, moments, matches or
several of etc. make it a professional setup".

## What is wrong or missing today

- The Reel Studio (`/clips/reel/new`) is reached only from Clips, a match page, Player Lab
  or the Library's quick reels. It is not in the top bar.
- Opened on its own it says "Choose moments first" and offers one player, one kind of moment
  and the last N games (spec 1310). It cannot take several players, several kinds of moment
  or a hand-picked set of matches, and no single moment can be left out.

## What changes

- **Top bar:** a "Reel Studio" pill (clapperboard icon) after Downloaded, linking to
  `/clips/reel/new`. In a hosted copy it is hidden until Hudl or Veo is connected, like
  Downloaded, as a reel needs the helper.
- **Footage picker** (`components/reels/ReelSourcePicker.tsx`, logic in `lib/reelSource.ts`),
  shown when the studio opens with nothing chosen and from a new "Change footage" button:
  1. **Matches**: the Hudl library newest first, with search, season and age-group filters,
     "Last 5", "Select shown" and "Clear". None ticked means every match.
  2. **Players**: every tagged player in those matches, any number.
  3. **Moments**: the kinds of moment in those matches, any number. With no player picked
     they are the match's own codes (Goal, Corner...); none picked means every moment. With
     players picked they are Player Lab's kinds (goals, tackles, saves...), the same moments
     a player reel takes (spec 1310); none picked means each player's own tagged moments.
  4. **Review**: the moments that result, by match, each with a tick box to leave it out.
  - A summary on the side: matches, moments, running time and the reel's suggested name,
    with "Style the reel", which opens the existing studio with that selection.
- Several players or kinds join (a moment is in when it matches any of them); matches,
  players and kinds narrow each other.
- The studio keeps the picker's choices with the selection, so "Change footage" reopens the
  picker as it was; a selection from Clips reopens it with those matches ticked.

## What must NOT change

- The studio's cards, transitions, crest, save-as and the request it sends to the helper
  (`/account/batch` with `items` of `match_id` + `moment_ids` or `codes`).
- Every entry point that opens the studio with a selection (Clips, match pages, Player
  Lab, quick reels, Veo match pages) opens straight into styling as before.
- Veo reels stay one match from a Veo match page: Veo matches do not name players and the
  helper cuts a Veo reel from one match. The picker says so.
- Existing tests pass unmodified, including the top-bar order Library, Stats, Downloaded.

## Non-goals

- Veo matches in the picker; reordering moments; trimming a moment's length.
- `/clips/reel/player` (spec 1310's page) stays as it is.

## Open questions (and the provisional default in use)

- None ticked means every match (so "one player, every game" is one click). Provisional.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| Top bar | a "Reel Studio" link to `/clips/reel/new` | the order test for Library, Stats, Downloaded stays green |
| Matches | two ticked matches send exactly their moments | the third match's moments are absent |
| Players | two players send only their tagged moments, across every match when none ticked | another player's moment and a Goal are absent |
| Kinds | ticking Goal sends only goals | the Corner is absent |
| Review | an unticked moment is left out | the others in its match stay |
| Change footage | the picker reopens with the earlier choices; the new choice replaces the old | the old moments are not sent |

## Real-account check

None needed: nothing new is sent to the helper or Hudl.

## Verification (filled in when shipped)
- [x] suite green: frontend 2,224 tests, typecheck, build (backend untouched). One full run had
  `TournamentSquadChoice.test.tsx` fail once; it passed alone four times and in two later full runs.
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file deleted or overwritten
- [x] real-account check: not needed. Browser check on 5173 against the live helper library
  (read-only, no reel made): 296 matches, 120 players; Lawson Moore + Saves gave 115 moments
  in 27 matches, into the studio and back through "Change footage" as it was.

Built differently from the plan: spec 1310's quick player reel (one player, last N games they
played) stays under the picker on the start screen, as its test asks; players and kinds of
moment show the 16 most used with a search and "All N"; both screens open at the top.
