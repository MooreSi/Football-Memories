# Spec 1090: the clock follows the video's own clock; rail picks play; Team stats tab gone

Owner, 4 December 2026, on the 261129 U11 v Sheffield Wednesday Hudl match page:
"remove team stats as these stats are already in match stats so duplicated"; "Moments - 1876 just
change this to Moments for all games"; "when i click a moment in the moments section it should load
those tagged moments and immediately start playing the moment"; "the app graphical overlay timer
should correspond directly with the built in video timer ... also use the same or similar tags to
identify when the actual kick-off is for a veo match".

## What changed

- Match sections: no Team stats tab (Match stats shows every row it had, and the clickable goals of
  Veo's dot timeline); `HudlTeamStats`, `VeoTeamStats` and `TeamStatsTable` removed. Tab label
  "Moments" with no count.
- Rail: picking a player or code (Hudl) or a highlight / team event type (Veo) filters and plays its
  moments at once, from the first; several picked play together; unpicking the last stops. Follow-up the same day (owner): Hudl's narrow-screen dropdown and the
  chips inside the Veo panel (types, events, All events) play the same way; choosing "All tagged
  moments" stops. 2 page tests, seen red. Then "All highlights" (Veo chip and rail row) plays all of Veo's own
  highlights from the first (1 page test, seen red); then Hudl's "ALL MOMENTS" and the
  dropdown's "All tagged moments" play every tagged moment from the first (1 new page test, seen
  red; the dropdown test's last step changed with the requirement, from "stops" to "plays all").
- Clock: `hudlPeriods` / `veoPeriods` in `lib/broadcast.ts`, used by the screen and by Download
  with graphics. Rules and measurements in the interface domain README.

## Evidence

- Tests first, seen red (18 failing before the code): 8 clock tests, 2 rail-play page tests, tab
  tests. Team stats tests moved to Match stats because the owner removed the tab.
- Real tags (admin library cache, 312 matches, copied read-only and deleted after): the Sheffield
  Wednesday match reads Pre-match at 0, Q1 0:34 at 65.5 s, Break, Q2, HT after Q2, Q3, Q4, FT.
  Hudl's own clock read 00:33 at 1:05 in the owner's screenshot: within a second.
- NOT checked in the browser: opening a match page starts a Hudl or Veo stream through the helper.

## Open

- 24 Hudl matches split into three periods (probably quarters with an END HALF untagged): these
  read 1H-3H. Not guessed further.
