# 1220: One player, whole match: identity across a Veo match for individual stats

**Status:** Built, awaiting the owner's truth check (12 Dec 2026; see "Built" and "Left for the owner")
**Sensitive:** no account or credential surface. Veo reads only, through the app's normal
whole-pitch analysis path. Builds per-child statistics, so who gets named stats is an owner
question ([decision 033](../../owner-decisions/033-whose-player-stats.md)).

Owner, 11 December 2026: can the app on Veo matches "track individual players across the match and
not lose them so we could create individual player stats". Answer given: not yet; this spec.

## What is wrong or missing today
- **A match is several unrelated runs.** One analysis is capped at 600 s, so a match is analysed as
  consecutive windows of at most 10 min, and nothing links a person in one window to the next
  (spec 880 non-goal; spec 930 "Not built yet").
- **Pitch tracks still swap at crossings.** The Kalman pitch tracker (spec 930 Part C) keeps 61% of
  detections in tracks of a minute or more on TFA Lions, but "a pitch track can pass between
  team-mates who cross: right for the team, not proof of the child".
- **Looks do not separate team-mates.** SportsReID: same-person pairs pass the 0.25 join 84% of the
  time, different people in one kit 18%. Appearance alone cannot rejoin a child after a gap.
- **Shirt numbers are not identity evidence.** `shirt_numbers.py` reads per tracklet (median 6 s),
  runs only on the mini, agent benchmark 16/32 on NL and 5/12 on RCW, none wrong; never voted
  over a person or a match.
- **No owner ground truth.** Every identity audit so far is the assistant's.
- So distance, top speed and heat maps are exact in metres but belong to tracks, not children.

## What changes
Built in order; each step is measured on the truth set (step 0) before the next starts.

0. **Truth set.** One whole Veo match on whole-pitch runs (RCW vs Leamington, all windows):
   for every one of our players, the stretches where they are on the pitch, keyed by shirt number,
   from number corrections in the existing Selected person panel. Assistant-labelled first and
   marked as such; the owner checks a sample (provisional default until the owner labels).
1. **Crossing repair (worker, per window).** Where two pitch tracks come within 1.5 m, decide
   "kept" or "swapped" from motion before and after, look (ReID) and kit; when the evidence does
   not clear a margin, cut both tracks there instead of guessing. Output in `identities.json`
   (new optional fields; old readers ignore them).
2. **Numbers voted over a person.** On whole-pitch runs the shirt-number child runs by default.
   Readings are voted over the whole repaired identity with a confidence; one number per team at
   any moment (two people cannot both be our 8 at once).
3. **Across windows.** (Step 0: windows already overlap by 12 s and that is enough; no plan
   change.) Was: the pre-analysis plan overlaps consecutive windows by 30 s. People are
   linked across a seam by pitch position in the overlap (metres from Veo's calibration), then
   checked by number and look. Half-time has no overlap: linked by number and label only.
   A new derived run, "Match identities" (gateway child job like `read-shirt-numbers`), reads
   every window of the match and writes `match_identities.json`: per person, the stretches
   (window, track, from, to), the evidence for each join, and a confidence.
4. **Naming.** A person is a name only through the owner: a label, or a number the owner ties to a
   player for that match (squad list from the existing player records). Unnamed people stay
   "Our 7" / "Opponent 3" or "unassigned". A join with no number, label or overlap evidence is
   never shown as the same child.
5. **Per-player stats from the match identity.** Minutes on the pitch, distance, top speed,
   sprints (over 5.5 m/s for 1 s, provisional for U11), heat map, average position. Each card says
   how much of the player's time it covers ("based on 82% of 41 min") and is built only from
   confident stretches. Shown on the Veo match page's Player stats section and in Video Lab.
6. **Review in Video Lab.** A per-player strip across the match: assigned stretches, gaps and
   low-confidence joins; clicking one plays it, and a fix (wrong person, split here) saves to the
   review and reruns step 3 only.

## What must NOT change
- One analysis job stays at most 600 s; full-match identity is built over windows, not by larger
  jobs. The 30 s overlap is the only change to the window plan.
- Follow-cam-only runs, Hudl runs, and whole-pitch runs without a "Match identities" run read
  and behave exactly as today. `identities.json` and review fields are only added to; a new review
  key is sent only once set (older gateways refuse unknown keys; `useLabData.body` whitelist).
- No face, voice or gait identification (domain rule). Labels remain the only thing shown as "you".
- Live models, detector and ball path unchanged unless a step wins on the truth set; both Macs
  deployed together; shirt numbers stay on the mini (`models/jersey.json`); batch work at
  background priority on the mini.
- Veo: read only, one window at a time, addresses in memory. No library file deleted or moved.
- Existing tests pass unmodified.

## Non-goals
- Identity across matches or a season; Hudl or follow-cam-only runs; new ReID or number-reader
  training (only if step 1 or 2 misses its target, and then as its own spec).
- Per-player events (passes, shots, tackles by a named child). This spec gives positions and
  movement stats; events per player are a later spec on top of `match_identities.json`.
- Making the whole match analyse automatically after capture (stays an owner-started run).

## Open questions (and the provisional default in use)
1. Whose stats are shown with names: [decision 033](../../owner-decisions/033-whose-player-stats.md).
   Provisional: our team by squad name; opponents by number only, never named.
2. Window overlap: 30 s, costs about 5% more detection per match. Provisional.
3. Sprint threshold for U11: 5.5 m/s held 1 s. Provisional, judged against the truth set.
4. Cost: a 10-minute follow-cam window took ~45 min on one Mac (24 Nov) and whole-pitch runs add
   about three times the detection (spec 880); a full match is ~7 windows plus shirt numbers, an
   overnight job on both Macs. To be measured on the truth-set match. Provisional: acceptable as
   an owner-started run.

## Step 0 findings (11 December 2026, assistant measurements, not owner truth)
- **No new Veo reads needed.** 23 matches already have whole-pitch windows covering the match on
  the mini (`runtime/train-moments-*`, spec 1200), e.g. RCW v NL: six windows, 231-3503 s, each
  ~508 s, and **consecutive windows already overlap by 12 s** (`match.json` `windows`). These
  runs keep `pitch_tracks.json`, `track_links.json`, `detections.jsonl`, `team_assignments.json`,
  but not the follow-cam video, ReID views or shirt numbers (renders are on the MacBook under
  `fm-store/`). Live runs (`runtime/jobs`, 4-5 min) keep everything.
- **Seams link well by position alone.** RCW v NL, pitch tracks alive in the 12 s overlap matched
  one to one by median distance under 1 m: 42/45, 33/39, 45/47, 41/45 (half-time 0/0, as
  expected). So the 30 s overlap is not needed; 12 s is enough (step 3 changed). But the app
  itself has no whole-match run: Video Lab analyses one window the owner picks (pre-analysis scans
  one 600 s window, `preAnalysis.ts`); the full-match windows above came from spec 1200's scratch
  scripts. A "Analyse whole match" action (windows of at most 600 s, 12 s overlap, per Veo half)
  is added to step 3.
- **Team-mates meet often.** Live whole-pitch runs (RCW v Cropredy, RCW v Leamington, RCW v
  Wolves, 4-5 min each): if every close same-team meeting (under 1.5 m) cut a track, 53-68% of
  player time lies in pieces of a minute or more and 5-16% in pieces of three minutes or more.
  So whole-match identity rests on re-joining evidence (numbers, labels) roughly every minute per
  player, or on showing that the tracker keeps people through most meetings.
- **People filter and teams are prerequisites.** "On the pitch and moving" still lets in coaches
  and substitutes in dark coats along the near touchline; a two-colour split of pitch tracks
  mixed them into the teams. The worker writes no team for whole-pitch runs (`team_assignments`
  teams empty; the lab decides teams from kit labels). Step 1 therefore takes team, role and
  sideline per pitch track from the lab's own decisions (`frontend/scripts/export-lab-decisions.mjs`
  on each window), not from a new colour rule.
- **Auditing a meeting by eye works only on the follow-cam.** On the 4096x1128 whole-pitch view a
  far player is ~30 px tall. Follow-cam crops before and after a meeting were available for 50 of
  67 same-team meetings on Leamington; the crops also showed the follow-cam link itself
  sometimes points at the wrong person, so the audit judges the pitch track, not the link.

## Step 1 so far (11 December 2026)
- Worker main 56d6d88 `match_identity.py` (offline, not live): `meetings`, `pieces` (cut at the
  middle of each meeting), `seam_links` (median distance in the overlap), `people` (pieces chained
  across seams), `summary` (overlap counted once). 15 tests, each with its negative control;
  full worker suite green.
- **Cutting at every meeting is too cautious.** Whole matches RCW v NL, TFA, Wolves (six or eight
  windows each, movers only): median person 2-7 s; share of time in people followed 60 s or more
  17-27% with no teams, 20-52% with a rough colour split. Meetings must be settled, not cut.
- **The follow-cam's look settles most meetings.** Four live whole-pitch runs (427 meetings, any
  team): for each meeting, mean SportsReID look of each pitch track's linked follow-cam views 0.5-6 s
  before and after, kept vs swapped by summed cosine distance (margin 0.1): kept 249, swapped 16,
  unsure 51, no follow-cam view 111. So the tracker keeps people through most meetings, and about
  a quarter of meetings have no evidence from the follow-cam.
- **The assistant cannot audit this by eye reliably.** Crops of the 8 "swapped" and 8 "kept"
  verdicts on Leamington: kept ones mostly show one person each side; swapped ones mostly show
  crowded crops where the follow-cam link points at a neighbour, so they read as link errors, not
  tracker swaps. No swap rate is claimed. The truth set needs the owner, or a review tool that
  shows the pitch track itself (whole-pitch view crop) beside the follow-cam.

## Built (12 December 2026)
Owner, 12 Dec: "keep going until complete and don't ask me any questions". Built end to end;
what only the owner can do is listed under "Left for the owner".

- **Worker** (main d0ed234, live on both Macs): `match_identity.settle` (kept / swapped /
  unknown from the follow-cam look; crowded crops left out) and `people(judge=...)`;
  `match_teams` (lab rules, one two-kit split per match when nothing is taught); `match_numbers`
  (vote over a person, owner number wins, one number per team at a time); `match_stats` (the lab's
  `trackMovement` rules, sprints); `match_build` and the `match-identities` mode (mini only).
- **Gateway** (main 72bdd02, live as `match-ids-72bdd02`): `POST /jobs/{id}/match-identities`;
  `match_identities.json` served; review fields `meeting_checks` and `match_names`.
- **App**: "Analyse whole match" in the Veo picker (windows of at most 600 s, 12 s overlap, one
  after another); shirt numbers on whole-pitch runs; "Build match players"; a players table (time
  followed, coverage, distance, top speed, sprints), a per-player strip of where they were followed,
  "who wore which number" for our players, and the "same player?" checks with the app's agreement.
- **Changed from the plan**: no separate step 0 truth set built by the assistant (its eye audit was
  unreliable, see above); the owner's "same player?" answers in the run are the truth set. Stats show
  in Video Lab only, not yet on the match page's Player stats section. Players come only from numbers
  or the owner's labels; a person with neither is "unassigned".

## Checked on real footage (12 December 2026, assistant, not owner truth)
A scratch copy of RCW v Leamington's whole-pitch window (4 min; no owner run or file touched):
shirt numbers read through the normal child run (14 follow-cam tracks numbered, 15,882 reads),
then a match-identities run, then the panel in the browser through a read-only harness.
- First result: one player. The window's only labels were the two goalkeepers, whose kits taught
  the teams, so 210 of 259 people had no team and numbers could not join anyone. Fixed: keepers do
  not teach a team's kit; one two-kit split per match, named by any labelled player. Now 6 players
  (2 in kit 1, 4 in kit 2), 50 checks listed; meetings 27 kept, 2 swapped, 112 cut.
- First top speed 9.4 m/s for an under-11: a track jumping 9 m sideways to someone else. Fixed (median
  of three positions; a lone fast step between slow ones is a jump, not running). Now 4.9-7.6 m/s.
- Full matches without follow-cam views (training windows of RCW v NL, Wolves): the kit split
  works (two kits per match), every meeting is unknown, so players there rest on numbers alone.

## Left for the owner
1. Run "Analyse whole match" on one Veo match (overnight), read shirt numbers on each window, then
   "Build match players".
2. Answer the 50 "same player?" checks in that run. That is the truth set: the panel reports how
   often the app agreed; the 90% / 2% targets are scored from it.
3. Decision 033 (whose stats get names) is still open; the provisional default is in force.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| Worker: crossing repair, synthetic | two players crossing keep their ids; a swap with clear looks is undone | evidence under the margin cuts both tracks instead of joining |
| Worker: number vote | a person read 8,8,8,3 is 8 with its confidence; no two of our people are 8 at one moment | a single reading gives no number |
| Gateway: Match identities run | queued only when every window of the match is complete; reads their artifacts | a missing or failed window queues nothing |
| Worker: seam link, synthetic overlap | a player in both windows' overlap becomes one person | a player 4 m apart in the overlap does not link |
| Worker: half-time | linked only by number or label | same look, no number: two people |
| Lab: stats | totals from confident stretches only; coverage shown | an unassigned stretch adds nothing to anyone |
| Lab: no new run | page identical to today | - |
| Truth set (real footage) | our players: at least 90% of on-pitch time on the right person, at most 2% on a wrong one; switches per player per half reported; distance within 5% of the truth-assigned distance | the same measures with today's tracks (no repair, no seams) |

## Real-account check
None on Hudl. Veo: the truth-set match is analysed through the helper's normal whole-pitch
`analysis` action, window by window, read only (as specs 880 and 1200).

## Verification (filled in when shipped)
- [ ] suite green: <numbers>
- [ ] no credential, cookie or token written to the repo, a log or a fixture
- [ ] nothing on Hudl or Veo modified; no existing library file deleted or overwritten
- [ ] truth set: who labelled it, and the scores against it
- [ ] real-account check: not needed on Hudl; Veo reads as above
