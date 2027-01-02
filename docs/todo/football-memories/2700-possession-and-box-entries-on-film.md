# 2700: possession share and box entries checked on film

**Status:** Draft (2 January 2027)
**Sensitive:** no. Reads film already on disk and the app's own output; no Hudl or Veo request, no credential, no library
file changed.

Owner, 2 Jan 2027: "Write the spec", for rank 1 of `reports/Game phase accuracy and pro metrics.md`.

## What is wrong or missing today

- **Possession %** (spec 1270, tracking method: the ball stays with a team until the other team takes control, nobody
  has it while it is dead) shows in the Lab's analytics table and on the analysed library pages. It has never been
  checked against film. The only outside figure is one Hudl clip: 82/18 against Hudl's 70/30 (decision 028).
- **Box entries** (`penalty_area_entry` in `analyticsTags.ts`) feed the Hudl-style radar and the library stats. They have
  no film figure either.
- Restarts, pressing, sequences and team shape (ranks 2 to 9 of the report) all lean on who has the ball. Without a
  possession yardstick none of them can be judged.

## What changes

A measurement, not a code change. The app changes only if the figures show a fault, and then in a spec of its own.

1. **Possession, frame by frame.** Reuse the random cards from specs 2620 and 2630 (1,680 in `research/possession-2620/eye`,
   twelve frames a third of a second apart, everyone tracked numbered, our kit top left) without redrawing them. Cards
   read out of play in 2620/2630 are skipped. Read blind: for each frame, `ours`, `theirs`, `loose` (nobody has control right now), `dead` (out of play or stopped)
   or `unclear`, plus `sure`. Start with 400 cards, 50 a match over the eight published matches, seeded.
2. **Scoring.** The film holder at a frame is the last team seen in control on that card, carried through `loose`
   frames; frames before the first control on a card are left out. Compare with the live spells (refresh-2440 arm,
   main's frontend) at the frame's time:
   - frames where the app's holder matches film, split by ball visible or not and by our kit or theirs;
   - dead frames the app still gives to a team, and live frames it gives to nobody;
   - per match, the share of film frames each team holds against the app's Possession % for the same match.
3. **Box entries, both ways.**
   - Missed: on the same cards the reader also marks each frame where the ball crosses into a painted penalty area
     (`entry`: team, frame). A film entry is found when an app `penalty_area_entry` of the same team falls in the card
     window (1 s slack).
   - Shown but wrong: 80 random live box entries (10 a match), drawn as blind cards round the entry time, no app label.
     Read blind: does the ball enter the box, which team has it, or is it in the air over it, out of play, or elsewhere.
4. **A second reader** on 100 of the possession cards, to put a number on reader agreement before quoting any figure.
5. Write the figures into the video-analytics domain README and HANDOFF. If possession comes out under about 85% of
   frames right, or box entries under half right, open the fix as a new spec with what the misses have in common.

Tools and reads go in `research/possession-2700`, outside git (film of children), as every earlier card round.

## What must NOT change

- No app behaviour, parameter or shown figure changes in this spec. Every test passes unmodified.
- Spec 2690's reads in `research/won-2690` are not touched or overwritten; this spec writes only its own folder.
- The 2620 cards stay as they are: no redraw, so earlier reads on them stay comparable.
- Cards are read blind: no app label, moment or team call on any card or in the reader's brief.
- Heavy work (card drawing, refresh arms) runs on the MacBook; anything on the mini is `nice -n 20 taskpolicy -b`.

## Non-goals

- Thirds entries: thirds have no painted line, so the eye cannot check them on a cropped card. Left for a spec with a
  whole-pitch card.
- Possession by passes (Opta's figure). The app's is a share of ball-in-play time and its note already says so.
- Hudl runs: no moments and Hudl sides right only 64% of the time. Veo whole-pitch runs only.
- Who had the ball (the player). Team only; players are the pass and ball-won specs' business.
- Changing tackles and interceptions; spec 2690 owns those.

## Open questions (and the provisional default in use)

- Pass mark for possession: 85% of frames, from PathCRF's 92% on professional tracking less the app's noisier picture.
  A judgement; the owner can move it.
- A `loose` ball the app gives to one side is not counted wrong, because the rule holds possession through loose
  balls by design (spec 1270). Reported on its own so the choice stays visible.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| Scorer on the live arm | frames right, by visible and by kit; per-match share against Possession % | The same scorer with the app's teams swapped must drop to about one minus the live figure; with times shifted by 20 s it must fall towards a coin toss |
| Dead-ball check | share of `dead` frames the app gives to a team | Frames read `dead` at a known throw-in or corner in the 2030 set must score as dead |
| Box entries missed | film entries found by a live `penalty_area_entry` within 1 s | An arm with entries moved 10 s later must find almost none |
| Box entries shown | share of live entry cards read as a real entry by that team | Ten cards drawn at random times, not entries, mixed in blind: most must be read as no entry |
| Reader agreement | second reader's frame labels against the first on 100 cards | Both readers' `sure: false` frames reported apart |

## Real-account check

None needed.

## Verification (filled in when shipped)
- [ ] suite green: not run, no code changed (measurement only) | numbers if a fix follows
- [ ] no credential, cookie or token written to the repo, a log or a fixture
- [ ] nothing on Hudl modified; no existing library file deleted or overwritten
- [ ] real-account check: not needed
