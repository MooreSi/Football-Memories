# 1270: Possession as a statistic, counted the way the professionals count it

**Status:** Built (13 December 2026). Owner request: "possession from analytics shouldn't appear on
screen and nor should it be a selectable moment, figure out the best way to calculate possession
like the professional grade clubs/games do, i believe this is where the ball stays with one team".
**Sensitive:** no. Lab display and arithmetic over runs already imported; no Hudl or Veo request,
no credential, no library file.

## What was wrong

- The pitch reader's possession spells (`analyticsTags.ts`) were tags like any other: the video
  pill called "Possession" whenever nothing else was happening, the graphic ringed the player on
  the ball, and every spell (and every contested spell) was a moment in the list. Possession is a
  share of the match, not an event.
- The "Possession %" row summed only spells of 1 s or more, so a short spell's time was lost.
- A spell ended by a stoppage was stretched to the next spell when the stoppage lasted under
  `pass_max_s` (4 s), so time with the ball out of play counted as possession.

## How the professionals count it (research, 13 December 2026)

- **Opta (Stats Perform), the broadcast figure:** a team's passes over both teams' passes. A proxy
  for time, chosen because event data has no clock. It overrates quick passing teams.
- **Tracking providers (DFL/Bundesliga with Sportec and AWS; Link & Hoernig, PLOS ONE 2017):**
  time. A player has the ball when they are the nearest player and within about 2 m (ball under
  2.5 m high). Team possession "begins the moment [individual possession] for one of the team's
  players begins" and "ends with the first [individual possession] for one of the opposing team's
  players": a pass in flight, a loose ball and a 50-50 stay with the team that last had it.
  "Neither team is assigned ball possession when the ball is not in play."
- **Event providers' possession chains (Opta sequences, StatsBomb):** a possession ends when the
  other team gains control; a deflection or touch without control does not end it.

We have tracking, not passes, so the app uses the tracking method, which is also the owner's
description: the ball stays with one team until the other team takes control of it.

## The rule

1. Every 0.2 s, the team of the nearest player within `reach_m` of the ball is on it (unchanged).
2. A team holds possession from its first confirmed control (`confirm_checks` checks on the ball,
   unchanged: a deflection is not control) until the other team's first confirmed control.
   Unseen, loose and contested ball time stays with the holder.
3. A stoppage (ball seen out, or players standing with the ball dead) ends the spell at its start;
   nobody holds the ball until a team takes control after the restart.
4. Every spell counts, however short. Possession % = each team's held seconds over both teams'
   held seconds, so it is a share of ball-in-play time.

## Where it shows

- Only as "Possession %" in the pitch analytics table (and beside Hudl's own on a Hudl run).
- Not in the video pill, not drawn, not a moment, not counted in moments. Contested spells go the
  same way. Hudl's and Veo's other tags are the club's and are unchanged.
- Follow-up (owner, 13 Dec 2026): Hudl's possession and contested possession tags are off the
  video too (`hudlCallAt` drops them with `isMoment`). They still count in Hudl's Possession %
  and still appear in the moments list in Hudl's words. The broadcast view already left them off.
- Thirds entries are still read from spells of `min_possession_s` or more, as before.

## Not covered

- No ball height: a lofted ball passing over a player within 1.5 m can still give them the ball
  (the paper's 4 m/s^2 kick check is not used; our ball positions are too sparse for it).
- Hudl's possession % on the comparison row is still Hudl's tagged spans; Hudl's taggers decide
  what counts there.
