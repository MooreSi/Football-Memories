# 1220: One player, whole match: identity across a Veo match for individual stats

**Status:** Draft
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
3. **Across windows.** The pre-analysis plan overlaps consecutive windows by 30 s. People are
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
