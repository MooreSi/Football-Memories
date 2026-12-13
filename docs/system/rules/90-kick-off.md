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
