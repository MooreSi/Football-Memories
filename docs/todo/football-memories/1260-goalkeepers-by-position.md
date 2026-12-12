# 1260: Goalkeepers by position: at most two, one at each goal

**Status:** Built (12 December 2026). Owner request: "there can only be a maximum of 2 goalkeepers
on the field and their movement would be around the goal area, while sometimes walking or running
out, build in the intelligence so they are not mixed up with the outfield players".
**Sensitive:** no. Worker analysis and the Lab's display of runs already imported; no Hudl or Veo
request, no credential, no library file.

## What was wrong

- A keeper wears neither team's kit. On whole-pitch runs the worker's `match_teams` gave a pitch
  track a team by kit colour only, so a keeper had no team, or the nearest outfield kit's team (a
  dark keeper next to a navy team), and a loud keeper kit could pull the two-kit split
  (domain README: "a keeper in a loud colour can take the second kit").
- `match_identity.meetings` treats two tracks with no known team as possible team-mates, so a
  keeper with no team was cut and chained with outfield players at every goalmouth meeting.
- The Lab's whole-pitch view and 2D pitch show a pitch track's team from its follow-cam person or
  its kit colour. Nothing used where a person stands, and nothing stopped a third or fourth
  "goalkeeper" when a dark coat or a referee matched a keeper's taught kit.

## The rule (same constants in the worker and the Lab)

Pitch metres, x from one goal line along the length, y across the width. Per window:

1. **Goal area.** A sample is in a goal area when it is within `ZONE_DEPTH` = 22% of the length
   from a goal line and within `ZONE_HALF_WIDTH` = 30% of the width either side of the middle
   (a 105 x 68 m penalty area is 16% deep and 59% wide; the extra depth allows a keeper off
   their line).
2. **A keeper candidate** is a track, not sideline, followed for at least `MIN_S` = 20 s, at
   most `PAST_HALF` = 5% beyond halfway, and either at least `ZONE_SHARE` = 70% of its samples
   in one goal area (so runs out are allowed) or the rearmost person at that end on 70% of the
   moments with `REAR_CROWD` = 6+ people on the pitch, keeping an x spread (std) under
   `SPREAD` = 8% of the length. The second route was added after the real-window check: youth
   games are played inside bigger pitches, so the goal can stand metres in from the painted line
   (one window's keeper stood a median 14 m out on a 68 m pitch, rearmost 100% of the time).
3. **Kit.** When team kits are known, a candidate whose colour clearly is a team's outfield kit
   is an outfield player (a centre back standing in the box at a corner), not a keeper.
4. **One per goal at a time.** Candidates at the same end are taken best first (labelled samples
   x3 plus samples in the area, for position candidates share x samples); one that overlaps an accepted keeper at that end by more than
   `OVERLAP_S` = 3 s is not a keeper. So at most two keepers at any moment, one at each end, and a
   keeper split into several tracks by the tracker is still one keeper.
5. **Pieces.** A shorter track (at least `PIECE_S` = 3 s) that is at least 90% in an end's area,
   does not overlap that end's keeper, and whose colour is within `KIT_REACH` of that keeper's
   colour joins the keeper (the tracker splits a keeper in a goalmouth crowd).
6. **The owner wins.** A follow-cam label of goalkeeper makes the linked track a keeper (with the
   label's team) when it covers at least 5% of the track's follow-cam links and 9 samples; a label
   of player or referee makes it not a keeper only on over half the links. Follow-cam links stray
   (real window: a keeper label reached the far goal's keeper through 1 of 404 links), and a team
   labelled at both goals keeps the goal with more labelled samples.
7. **Team.** From the owner's keeper label; else the other team of the other goal's labelled
   keeper; else the team that defends that end: at each moment
   with at least two outfield players of each team placed, the team whose outfield players stand
   nearer that goal line on average gets a vote, and it needs 60% of at least 30 votes.
8. **Not mixed with outfield players.** In the worker a keeper's team key is its own
   (`goalkeeper:<team or end>`), so a keeper never meets an outfield player or the other keeper in
   `meetings` and is never cut or chained through one; the kit split leaves out the candidates'
   colours; within a window, the people made of one goal's keeper tracks of one team are one
   person (a keeper the tracker split). Not across windows: a keeper can change at half time. In the Lab a keeper track shows as GK of its team; another track claiming goalkeeper
   (by kit or look-alike, never your label) while both ends have a keeper is shown with no team.

## Built

- Worker main 4b07265 `match_keepers.py` (rules 1-7), used by `match_build.build`: kit split
  without keeper candidates, keeper team keys in meetings, keeper people joined within a window,
  `role`/`end` on people, `role`/`keeper_s` on players, `keepers` per window in
  `match_identities.json`. Still version 1: the fields are additive and the app's reader checks
  `version === 1`.
- App `frontend/src/components/videoLab/keepers.ts` (same rule and constants): `pitchKeepers`
  and `keeperView`, used by the whole-pitch view's `infoAt` in `VideoLabPage.tsx` (the
  whole-pitch video and the 2D pitch); basis "keeper" reads "(goalkeeper by position)". The
  players panel adds " · GK" (`playerLabel`).
- Tests first in both (worker `tests/test_match_keepers.py` and 3 in `test_match_build.py`; app
  `keepers.test.ts` and one `playerLabel` case). Each test file was also checked against broken
  constants (no one-per-goal limit, no rearmost route): the matching tests failed.

## Checked on real footage (read-only, 12 December 2026)

Eight live whole-pitch windows (`~/Football Video Analytics/runtime/jobs`, nothing written there):
- Every window: exactly one keeper per goal at any moment, the keeper followed for most of the
  window (several 100%), split keepers 2 tracks at most.
- Every owner keeper label agrees with the rule's team (5 windows). The unlabelled windows give
  their keepers the defending kit, which matches the labelled windows of the same match by colour.
- A whole-window `match_build` makes each keeper one unbroken person (012b0233: 599.9 of 600 s).
- The app's `pitchKeepers` and the worker's `keepers` give the same tracks, ends and teams on 7
  windows (taught kits only, as the Lab has them).
- The black-kit keeper in 7be8e377 sits within kit reach of the dark team's kit: found only
  through the owner's label there.

## Limitations

- A keeper is judged per pitch track over a whole window. A track the tracker hands from the keeper
  to a striker in a goalmouth scramble keeps one verdict.
- A keeper who spends over 30% of a window outside the area (a sweeper keeper on a small pitch, a
  keeper taking every free kick) is not found by position; the owner's label still works.
- The defending-end vote needs two outfield teams told apart by kit; with none it leaves the
  keeper's team unknown (still a keeper, still kept apart).
- Not measured on real footage yet beyond the scratch check below; no held-out accuracy claimed.
