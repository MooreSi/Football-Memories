# 980: The app's analytics on the video: a live call, the club's tag under it, and graphics

**Status:** Shipped 3 December 2026 (app only)
**Sensitive:** no (Video Lab frontend only. No Hudl request, no credential, session or library
change; no worker, gateway or backend change. Hudl's and Veo's tags are the copies the page
already loads.)

## Owner request (3 December 2026)
"In the video lab the app analytics also needs to split out and determine based on team tags which
team did the pass, shot, goal etc. Also in the video player on video lab top right corner add a
pill of what the analytics has determined at that point in the game and dynamically update this as
the game progresses, if there is a veo or hudl tag add another pill underneath so I can compare
what's actually going on. Also add a switch that toggles on/off a graphic overlayed on the video
player of the specific analytic, make the graphic look broadcast grade quality and professional,
use arrows etc. just like as seen on professional football games."

## What is wrong or missing today
- The pitch reader (`analyticsTags.ts`) already gives each pass, chance, restart, entry and
  possession the team of the labelled player on the ball, and the summary and moments list split
  them by team. Measured on real runs (3 December): Sheffield Wednesday 5e5ebc6e 77 of 86 tags
  carry a team (the 9 without are ball out of play and contested, which belong to neither);
  NL v Boldmere 75 of 86. So the split exists wherever people carry team labels.
- Two gaps. A whole-pitch run's match moments take their team from the kit colour you taught as
  ours, and only that: a run where only the opponent's kit is taught shows no team on anything.
  And a tag says who started the action but not who received it or who is on the ball now, so
  nothing can be drawn between the two players.
- Nothing on the video says what the app thinks is happening at the playhead. Comparing the app
  with Hudl or Veo means reading two lists beside the video.
- There is no graphic of an analytic on the video.

## What changes
- **Teams** (`matchMoments.ts`): the model's two kits are mapped to our team and the opponent by
  whichever kit you taught: ours, else the opponent's (the other kit is then ours). With neither
  taught there is still no team. The pitch reader's tags also carry, where it knows them: the
  receiver of a pass or cross and its length, who is on the ball through a possession, the ball's
  speed on a chance, and the zone and direction of a third or penalty area entry.
- **Live call** (`liveCalls.ts`, `LiveAnalytics.tsx`): top right of the video (follow-cam and
  whole pitch), a pill reading the app's call at the playhead: team, then what ("Our team ·
  Pass"). One call at a time: the most telling tag in force (a goal over a shot over a restart
  over a pass over an entry over out of play over possession). A pass stays up 1.2 s after it
  arrives, a single-moment tag for 3 s (a goal 6 s). "No call" when nothing is in force. The
  pills show on any run that has analytics or club tags (a Hudl run the pitch reader gave
  nothing on still says "No call" over Hudl's tag).
- **The club's tag under it**: a second pill only while a Hudl tag (a run made from a Hudl match)
  or a Veo tag is in force at the playhead, in Hudl's or Veo's own words and team. Hudl's tags
  last as long as Hudl recorded them (its event tags are 15 to 30 s clips with a lead-in); a Veo
  event from 1 s before to 4 s after its time. When several club tags are in force, the one of
  the kind the app is calling is shown (like for like), else the most telling; "+n" counts the
  others. On the whole-pitch view the picture is about 3.6 wide to 1 high, so the pills sit in a
  bar above it (the club's beside the app's) and not over it.
- **Graphics switch** ("Analytics graphics", in the playback bar, on by default): draws the
  called analytic on the follow-cam video, in the team's colour:
  - pass or cross: an arrow lying on the pitch from the passer to the receiver, growing as the
    ball travels, rings under both, the length in metres beside it;
  - possession: a ring under the player on the ball and a pointer over their head;
  - chance, on target: an arrow from the shooter to the ball; the speed is on the strap;
  - restarts: a ring under the taker;
  - third and penalty area entries: the zone shaded on the pitch with chevrons the way the team
    attacks, where the pitch is placed;
  - everything but possession, contested and passes also gets a lower-third strap (team, call,
    detail). On the whole-pitch view, and for match moments (which name no player), the strap is
    the graphic.
  Players are followed live from the boxes at the playhead, so the graphic stays on them as the
  camera moves. Nothing is drawn for a player who is not in the picture.

## What must NOT change
- Which tags the pitch reader gives, their ids, times, types and teams: only new optional fields.
  Scores against Hudl (`scripts/score-analytics-tags.mjs`) must be unchanged.
- Hudl's and Veo's tags are shown as recorded: never edited, approved or mixed into the app's.
- The analysed video export, the moments list, the summary table, the pitch map.
- No existing test edited.

## Non-goals
- Making the app's tags agree with Hudl's (spec 960 left that open; the pills make the
  disagreement visible, they do not reduce it).
- Graphics in the analysed video export.
- A team for ball out of play or contested possession: they belong to neither team, as in Hudl.
- Player names on the graphics.

## Open questions (and the provisional default in use)
- Whether the graphics should start on or off. Default: on, so the switch is seen working.
- Whether the strap is wanted as well as the pill. Default: strap only with the graphics on.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| `liveCalls.test.ts` | the top call by rank; windows and linger; Hudl span and Veo point windows; team and wording | nothing in force gives no call; a tag outside its window is not called |
| `analyticsTags.detail.test.ts` | pass carries receiver and metres; possession carries who is on the ball; entry carries zone and direction | tags without the detail have none; ids unchanged |
| `matchMoments.kits.test.ts` | opponent kit alone maps both teams | no kit: no team |
| `analyticsGraphic.test.ts` | arrow starts at the passer, ends at the receiver, grows with time, lies flat; zone projects through the pitch placement and is cut at the camera; rings follow the player on the ball | no receiver in the picture: no arrow; no pitch placement: no zone |
| `LiveAnalytics.test.tsx` | pills at a time; reference pill only when a tag is in force; switch off removes the graphic and strap, pills stay; whole-pitch view keeps the pills off the picture | |
| `LiveAnalyticsPage.test.tsx` | on the page: the pill follows the playhead on a real page render; the Hudl pill shows Hudl's team; the switch works; match moments take teams from the opponent's kit alone | no kit taught: no team |

## Real-account check
None needed.

## What was found on real runs (3 December 2026, read-only harness)
- U11 v Sheffield Wednesday 5e5ebc6e (Hudl footage, follow-cam): over the first two minutes the
  pill moves through out of play, throw-in, possession, third entries, pass, chance and
  contested, each with its graphic. First attempt had three faults seen only on footage, all
  fixed: the pass length sat on top of the arrow; an entry's chevrons were sized in metres and
  placed at the zone's middle, which on this camera is off the picture or metres from the lens
  (huge, distorted); the arrow was too thin to read at 800 px.
- 21543618 (Veo, follow-cam): app and Veo pills together. They disagree in places, which is the
  point: at 89 s the app calls our throw-in while Veo has the opponent's.
- 17153ec3 (Veo, whole pitch): match moments with teams, Veo's tag under them, strap and goal
  halo in the follow-cam view. In the whole-pitch view two stacked pills hid half of the
  picture, so that view got the bar.
- Wolves 1e923280 (Hudl): the pitch reader gives no tags, so "No call" over Hudl's own tag
  (Chance, Goal kick, Throw, On target, Foul, Goal) as the playhead moves.
- Scores unchanged: `score-analytics-tags.mjs --veo --json` on 21543618 and 17153ec3 is byte for
  byte the same with main's code and with this change.

## Not done, not checked
- The Sheffield Wednesday run's Hudl pill on real data: its Hudl tags are not in the helper's
  cache on this Mac (only the Wolves match is) and the helper's `/library` refused the request
  (403), which was not worked around. Covered by the page test on synthetic tags.
- Phone widths. The pills never go below 11 px type; on a phone-width player they take a larger
  share of the picture.
- A cross, a restart with its ring, an on-target shot and a penalty area zone were seen only in
  tests: no checked run had one inside the windows looked at.
- Graphics are not in the analysed video export (non-goal).

## Verification
- [x] suite green: frontend 1,576 passed (250 files), typecheck, build; backend untouched, 948
  passed on SQLite, ruff, format and mypy clean. The Postgres run and alembic check were not
  run (no backend change; nothing serves 55432).
- [x] tests first, seen failing: 59 new across six files; no existing test edited
- [x] no credential, cookie or token written to the repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file deleted or overwritten
- [x] real-account check: not needed
