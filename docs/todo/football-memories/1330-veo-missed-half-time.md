# 1330: Veo missed half-time: find it and put the second half right

**Status:** Done (15 December 2026).
**Sensitive:** none. Reads only what the helper already cached from Veo. No Veo or Hudl request,
no library file changed.

Owner, 15 December 2026: "add automatic detection for Veo missing half-time".

## The problem (found in spec 1320)

In 261213 NL vs Birmingham Rangers, Veo marked every team event `period` 1 and listed only the
second half. Veo's own/opponent follows attacking direction, so when it misses the break its sides
flip there: the first half was right and the second the wrong way round. Veo showed 2-3; the real
result was 0-5 (checked on video, owner decision 035). Every place that reads Veo's team events
(the Veo match pages, team moments, reels, the analysis runs' `veo_tags.json`, Trial records) took
the wrong sides.

## The rule

The laws: the team that did not take the first kick-off takes the second half's. Veo's own data
shows it in all 13 cached matches where it can be checked (both halves marked, the second half
opening with a kick-off that follows no goal). NL vs Birmingham Rangers is the only match where both
opening kick-offs went to the same side.

A match is flagged when all of these hold:
1. No team event is marked period 2 or later (Veo never saw a break).
2. The longest gap between consecutive team events is at least 120 s (the break; real matches:
   159-563 s; in-play gaps are under a minute).
3. The match's first kick-off is before the gap, and a kick-off is among the first three events after
   it, with no goal in the 180 s before that kick-off (after a goal the team that conceded restarts).
4. Both kick-offs are given to the same side.

## The fix

Where Veo's matches are read (`VeoConnection.library()`), so cached matches are covered too:
- Every team event from the end of the gap on changes side.
- Score, key stats and totals are counted again from the corrected events (in every cached match
  Veo's score, stats and totals equal its own event counts, `missed_shots` = shots - goals).
- The item keeps what Veo showed (`veo_score`) and says what was done (`veo_sides_fixed`, with
  `from_s`). An item that already has `veo_sides_fixed` is never changed again.
- Provisional: the first half is taken as right (the one known case; owner decision 036).

## What must NOT change
- Every other cached match reads exactly as before (checked against all 23 with team events).
- The library file on disk is not rewritten by reading it.
- Existing tests.

## Revision, 16 December 2026: which half

The owner reported the NL goalkeeper's goal kick at 0:47 shown as Birmingham Rangers'. NL wore
yellow and blue (orange keeper), so Veo's first half was the wrong one and the real result 5-0. The
rule now trusts the half Veo lists when `halves` holds a single span starting within 60 s of the
first event after the break, and turns the first half round; otherwise it turns the second half as
before. `veo_sides_fixed` gains `half`; the Veo page says "before it" or "after it", the Trial line
"first half" or "second half". Tests written first and seen red: two in
`test_veo_half_time.py` (now 12), two in `veoNote.test.ts`. Over the real cache: still one match
flagged, now 5-0, equal to the corrected Trial record. The section below is the 15 Dec state.

## Results

- `app/connectors/veo/_half_time.py` (`fix_missed_half_time`), applied by `VeoConnection.library()`;
  Refresh and the other internal writers read `_stored()`, so `library.json` stays as Veo gave it.
- Over the real cache (294 matches, 23 with team events): one match flagged, NL vs Birmingham
  Rangers, from 2210.2 s. Its corrected events, stats and totals equal the hand-corrected Trial
  copy of spec 1320; score 0-5, `veo_score` 2-3.
- The Veo match page says why its score differs: "Veo missed half-time and had the teams the wrong
  way round after it; Veo showed 2-3." (`veoFixNote`).
- Tests: `tests/connectors/test_veo_half_time.py` (10, written first, red before the module) and
  `VeoPageHalfTime.test.tsx` (red without the page change).
- Not covered: a match where Veo marks the periods but still gets a half wrong; a match with no
  kick-off event after the break (nothing to compare, left alone).
