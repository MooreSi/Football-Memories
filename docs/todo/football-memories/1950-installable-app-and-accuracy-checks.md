# 1950: the app installs to a phone's home screen; accuracy checks

Owner, 28 December 2026: "build all" (see 1920).

- Web manifest, icons and Apple tags. The hosted site is behind a sign-in, so the manifest is asked for with the cookie. No service worker:
  nothing is kept offline, and an old copy of the app can never be served.
- Phone notifications are not part of this.
- Checks: numbers on people who are not ours at RCW v Stratford (found in spec 1810), and crosses and balls won against what the film shows.

## What the checks found (28 December 2026)

- **RCW v Stratford (`a45d2c47`):** 240 people drawn at random from everybody the app gives a number, looked at one by one, twice, because
  the match got a new players run (6fba380e) at 11:13 that day, between the two looks.
  - The run before: no coach, referee or spectator; about 6 opponents.
  - **The run in use now:** about 4 wrong, or 2 in 100: one opponent, one spectator given 6, our goalkeeper given 4, one adult at the edge of
    the picture given the goalkeeper tag. Far fewer than spec 1810 found, but **not none**. Nothing was changed.
- **Crosses (24 of the 48 live ones of our side) and balls won (18 of 377):** looked at as four stills each. Most crosses are a ball
  played from wide towards the goal; a few start too centrally to say. Four stills cannot settle whether a ball was won, and at least two
  were a goalkeeper gathering it. **So there is no accuracy figure for either, and none may be quoted.** No analysed match has been tagged
  by hand for them. What it needs: one match with its crosses and balls won tagged by a person, then a count against it.
- Until then both stay "counted by the app, unconfirmed" on My Player.

## State

Install part live on the admin library 28 December 2026 (b49574e1): manifest, crest icons, Apple tags, a hint under Settings > Connections on a phone. Not tried on a real
phone.
