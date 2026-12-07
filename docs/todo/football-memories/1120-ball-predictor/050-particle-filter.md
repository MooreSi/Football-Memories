# 050: Ball particle filter with physics

**Status:** Done (7 Dec 2026; results in PROGRESS.md)
**Depends on:** 010 (rows, poses); evidence inputs from 020-040 are plugged in by 060
**Real-money surface:** no
**Leverage:** rows' camera matrix and cuts; player heights from 010

## Problem

The best path must step through a detection when one is in reach. It has no idea the ball was just
kicked high, so a cone near the landing point wins over "still in the air". Veo's patent tracks with
1,000 to 2,000 particles under free fall and bouncing and treats a spread cloud as low confidence.

## Decision

2,000 particles in the steadied picture. State: ground point (x, y), height z, velocity (vx, vy,
vz), mode. Pixels per metre at a row come from a line fitted per window to player box height against
foot y (players taken as 1.5 m; refit each shot). Modes and motion:
- `roll`: z = 0, speed decays (friction 0.3 to 1.5 m/s^2, per particle).
- `flight`: z > 0, gravity 9.81 m/s^2, drag small; on z <= 0 a bounce (restitution 0.4 to 0.7 per
  particle) or a switch to `roll` when vz is small.
- `held`: attached to a player's feet point plus an offset that drifts; leaves as `roll` or `flight`
  with a kick speed (8 to 30 m/s, launch angle 0 to 45 degrees).
Mode switches have small probabilities each step; a cut resets the cloud around the evidence. The
picture point of a particle is the ground point lifted by z times pixels per metre. Output each row:
weighted mean, spread (pixels and metres), mode shares, and "lost" when the spread passes 6 m.

## Tests first (TDD)

pytest beside the tool, offline, each seen red first:
- Free flight: a ball kicked at 15 m/s, 30 degrees, observed only for its first 3 rows, is predicted
  to land within 2 m of the true landing point (closed-form projectile).
- Roll: a ball observed rolling, then unobserved for 1 s, stays on its line and slows; control: with
  friction 0 it overshoots.
- Held: observations at one player's feet for 2 s give `held` above 0.8.
- A static distractor (cone) 5 m off the flight path with a detector score of 0.6 does not capture
  the cloud while the flight is observed; control: with physics off (random walk) it does.
- Cut: no particle survives a cut without fresh evidence.

## Acceptance

- Tests green; one held-out sequence drawn as a strip (cloud, mean, truth) checked by eye.
