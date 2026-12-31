# Analytics start at kick-off

Owner, 13 December 2026: "the analytics should only ever start at kick-off and not pre-match, you
can still keep on screen graphics on the pill as pre-match but no on screen graphics showing
passing etc. until the game starts for either hudl or veo matches".

Before the match's first kick-off:

- the score bug (crests, 0-0, clock reading "Pre-match") stays up on the match pages and in the
  graphics download;
- in Video Lab the App pill stays up and reads "Pre-match"; the club's own Hudl or Veo tag pill
  is unchanged;
- nothing else: no strap, no pass or cross arrow, no shot, restart, zone or goal graphic, and no
  app analytics tag in the Lab's moments, stats or exports. Tags that start before kick-off are
  dropped, not delayed.

Same on Hudl and Veo (rule 80).

## Where kick-off comes from

One place, `frontend/src/lib/broadcast.ts`: `kickOffOf(periods)` is the start of the first period
from `hudlPeriods` (the first KICK OFF tag) or `veoPeriods` (Veo's first half, moved to Veo's own
kick-off event beside it). `preMatch(t, kickOff)` and `fromKickOff(tags, kickOff)` apply it, and
`broadcastCallAt` takes it. A Lab run is a window of the match, so `runKickOff` (videoLab/runKickOff.ts)
subtracts the run's `source_offset_s`.

- **Kick-off unknown** (a Hudl match with no KICK OFF tag, a Veo match with no halves, a run whose
  match is not in this computer's library): nothing is held back. Provisional default; the owner
  can change it.
- Half-time and breaks are not gated: only before the first kick-off.

## What this means for a change

Any new on-video graphic, strap or analytics surface goes through `preMatch` / `fromKickOff` (or
`broadcastCallAt` with the kick-off), with a test that it shows nothing before kick-off.

## The app's own reading leads; Veo only confirms (owner, 31 December 2026)

"Veo is not always accurate and was only originally used for reference, your trained weights and models should now outdo
the Veo stats so rely on your own stats". Where the app's moments model read the run (in the library, every part of the
match), **Veo's tags decide nothing**: no goal, kick-off, throw-in, corner, goal kick or out-of-play is added, moved or
dropped on Veo's word, and every hold below runs on the app's own calls. This overrides "the club's ... else the app's"
in the sections below for those runs. Spec [2540](../../todo/football-memories/2540-own-stats-lead.md).

- **One use is left**: a goal of Veo's the app did not call is added when the app itself read that side's shot within 3 s
  and the other side's kick-off as the very next restart (`confirmedGoals` in `goalSettled.ts`). Both halves are the
  app's; Veo confirms them. Seen on Studley at 68:06. Veo also still says which team a goal seen twice belongs to.
- **Unchanged**: a run or part no model has read keeps Veo's tags, and a Hudl run keeps the club's own Hudl tags (they are
  the club's coding, and no moments model reads Hudl). The first kick-off still comes from the match's halves.
- **The effort that put the ball out** is kept up to 3 s after the app's own out-of-play (2 s after Veo's): the app's came more
  than 2 s before Veo's for 35 of 494 (Cropredy 23:01, a real shot of ours 2.6 s after it).
- **A restart after the next goal says nothing about this one**: Easington's goal at 19:56 was dropped because its kick-off
  was not read and a throw-in came 95 s later, after another goal.

## After a goal (owner, 14 December 2026)

"When a goal is scored the next analytics should be kick-off and not a pass, attacking, defensive
etc." Seen on Cropredy (window 22:09): a pass at 1:56 while the players walked the ball back; Veo's
goal was at 1:44 and its kick-off at 2:12.

From a goal to the kick-off after it the app calls nothing but the goal: no pass, entry, chance,
throw or other restart, and possession is cut out of that time. The restart is called "Kick-off"
for the side that conceded. One place, `components/videoLab/goalRestart.ts` (`clubRestarts`,
`afterGoals`), applied to the Lab's app analytics before the first-kick-off cut, so the video,
moments, stats and exports agree. Same on Hudl and Veo runs (rule 80).

- **Goals**: the club's (Veo's goal event; Hudl's goal clip moved to the ball going in with
  `hudlMomentAt`). Where the club tagged the window its goals decide: the moments model has called
  goals Veo does not have. On a run with no club tags, the app's own goals.
- **Kick-off**: the club's next kick-off, else the app's, else the end of the app's own centre-spot
  stoppage. None within three minutes of the goal: nothing is held back (provisional default).
- A centre-spot restart the club tagged as a kick-off with no goal before it (a half starting) is a
  kick-off, not a goal.
- **The library too** (owner, 14 December 2026: Cropredy still listed passes after the second goal).
  A published match's list was built from each part's saved library version, and part 1's had been
  saved by a Lab tab opened before the rule shipped. `appAnalytics` (lib/appMatch.ts) now applies
  `afterGoals` over the whole match with the record's Veo goals and kick-offs (`matchRestarts`), so
  existing and future matches follow the rule whatever a part's saved version holds.
- When the app's own kick-off call is a moment (up to 4 s) after the club's, the hold runs to it, and
  a pass at the same instant is listed after the kick-off: the kick-off is the first call.

## No kick-off, no goal (owner, 25 December 2026)

"its clear it wasn't a goal based on it not going in the goal and not resetting the game and starting off
with a kick-off, you need to build this logic in". Seen on Norton Lindsey v Studley at 41:58: the app
called a Studley goal, the shot had been saved, and the next restart was a goal kick.

The next restart after a goal is a kick-off by the side that conceded. One place,
`components/videoLab/goalSettled.ts`, applied before the after-goal rule in the Lab and in the library's
`appAnalytics`, where it is judged over the whole match (that part of the match ended 5 s after the shot,
so the part alone could not tell).

- **Dropped**: an app goal with no such kick-off within 75 s and another restart within 180 s. Its shot stays.
- **Kept**: a goal the club has too; one with no restart seen after it (the half or the match ended); any
  goal where no kick-off was read at all, since then a missing one says nothing.
- **Added, library only**: a goal of the club's the app missed, when a kick-off followed it.
- Measured on the seven published matches: every real goal was followed by its kick-off within 67 s or by
  the end of the half, and the one false goal by a goal kick. The app's score then equals each match's.

## The kick-off is the very next restart (owner, 27 December 2026)

"A goal is determined by both a ball going into the goal and then the next moment will be a kick-off this is the
absolute identification of a real goal and not just someone kicking the ball into the goal". Seen on Norton Lindsey v
Studley at 42:53 (20:38 on the match clock): the ball had gone out, a player kicked it into the goal, Norton Lindsey
took a goal kick 44 s later, and Veo logged a kick-off 14 s after that.

- That goal was not the app's call. An earlier session wrote it into the match record by hand from stills, and the
  rule above let it stand because a kick-off followed within 75 s. **Never add a goal to a record by hand**: stills do
  not show whether the ball was in play. The record is back to Veo's 5-0.
- **A goal only the club's tags have** (the app's own reading saw none) is added only when the kick-off is the very next
  restart: no goal kick, corner, throw-in, free kick or penalty between the two, by the club's tags or by the app's own
  reading (`kickOffNext` in `goalSettled.ts`). A restart up to 3 s after the goal is the one before it tagged late, and
  one up to 4 s before the kick-off is the kick-off itself read early.
- Measured on the seven published matches: none of the 47 real goals has any restart read between it and its kick-off,
  by Veo or by the app's model; the 42:53 one has the app's goal kick (96% sure). The app's goals equal each match's
  score, from the saved library versions and from the model's raw output.
- **A goal the app called and the club has not** is dropped the same way (owner, 27 December 2026, "Yes" to
  [decision 042](../../owner-decisions/042-app-goal-with-a-restart-before-its-kick-off.md)): a kick-off within 75 s no
  longer keeps it when another restart was read between the two. The test that kept such a goal "however the restarts
  between were read" was changed with the owner's yes. No goal changes on the seven matches, with or without the club's tags.
- **A goal both the app and the club have** still stands whatever was read between: two readings agree.
- **The ball already out of play** could not be made a rule: neither Veo nor the app tagged the ball going out before
  this goal, so there was nothing to read it from.

## A goal is counted once (owner, 30 December 2026)

"Ensure double counting goals doesn't occur as this messes up the stats." Two goals within 12 s are one, whichever part or reader saw them and whichever team each gave it to: real goals are never that
close (the closest of 416 were 18 s apart). One place, `components/videoLab/oneGoal.ts`, used by the library and the Lab. Any new source of goals goes through `oneGoalEach`; `doubledGoals` is the check, logged for
every match and a stop before publishing. Spec [2280](../../todo/football-memories/2280-a-goal-is-counted-once.md).

## Before a throw-in (owner, 14 December 2026)

Same rule as after a goal: from the ball going out to the throw-in the app calls nothing but the
out-of-play and the throw (Cropredy: calls in 4 of Veo's 6 throw-ins' dead balls, Easington 11 of
21, mostly entries and passes while the thrower walked the ball to the line). Possession is cut out
of that time. One place, `components/videoLab/throwRestart.ts` (`clubThrowIns`, `matchThrowIns`,
`afterThrowIns`), applied after `afterGoals` in the Lab and in the library's `appAnalytics`.

- **The club's throw-ins**: from Veo's out-of-play before it (within 45 s, no other club restart
  between; Hudl has no out-of-play tag, so the app's own within 30 s) to the app's throw within 4 s
  of the club's, else the club's, which is then called for the club's side.
- **The app's throws the club did not tag** (Veo tagged 60 out-of-plays on Cropredy but only 6
  throw-ins): from the club's out-of-play, else the app's, within 30 s and with no restart between.
- **No club tags**: the app's own out-of-play and throw, the same 30 s and no-restart limits.
- Out-of-play and throw too far apart, or a restart between: nothing is held (provisional default;
  the app misses some out-of-plays, and a broken pair would swallow real play).
- **Same restart, late**: on Veo's tags, an app throw up to 4 s *after* Veo's is moved to Veo's time
  and the hold ends there, so play after the throw is kept (15 December 2026). On Hudl the clip's
  moment is an estimate, so the app's time stands.
- **The effort that put the ball out**: a shot, chance, effort on target, goal or cross up to 2 s after
  the club's out-of-play is kept (Veo tags the ball going out a moment early: Cropredy 42:28.1 out,
  the app's shot at 42:28.3).

## Before a goal kick or corner (owner, 15 December 2026)

The throw-in hold, the same limits, for goal kicks and corners: from the ball going out to the
restart the app calls nothing but the out-of-play and the restart. Measured on Veo's tags: calls in
the dead ball before Cropredy 8 of 12 goal kicks and 5 of 10 corners, Easington 9 of 11 and 13 of
21 (the keeper fetching the ball, a player walking it to the flag: entries, chances, passes). After:
none, besides the app's own corner a moment before Veo's. `components/videoLab/setPieceRestart.ts`
(`clubSetPieces`, `matchSetPieces`, `afterSetPieces`), sharing `holdBefore` with throw-ins, applied
after `afterThrowIns` in the Lab and the library. Every other restart (throw-ins included) is a stop.

**Free kicks are not held** (provisional): Veo tags the foul when it happens, and with advantage
played what follows is real play. Measured: dead-ball calls before Cropredy 9 of 14 and Easington 5
of 6 free kicks. Needs a look on video before a rule.

