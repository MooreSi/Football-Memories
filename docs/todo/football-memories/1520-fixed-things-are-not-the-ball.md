# 1520: Things that never move are not the match ball

**Status:** Trial done 24 December 2026: passes its rule on three fresh matches. **Live the same day** (app 3c4f208), the six published matches refreshed.
**Sensitive:** no. Offline scoring and the Lab's ball choice in a separate checkout. No Hudl or Veo request, no library file touched.

Owner: "Start the trial" (choose the match ball better, with today's ball model).

## What is wrong today
Spec 1510's 144 judged moments hold 94 of today's own choices with a clear verdict: 69 right, 25 wrong (15 not a ball, 10 a spare).
Veo's camera only turns, so its geometry gives every sighting a direction in the still world, signs above the ground included.
Counting how long each direction shows a "ball" over a part separates them: 13 of the 25 wrong choices lie on a spot that shows
one for 40 s or more at other times and in 12% or more of the time it is in view (the round fence sign: 105 of 117). One of
the 69 right choices does (a real ball beside a cone).

The rules miss these because a chain hops from the ball to the sign, so the chain "moved"; and the whole-pitch spare check reads
places on the ground within 3 m, and sees neither signs nor most cones.

## What changes (whole-pitch Veo runs only)
Before chains are read, a sighting is dropped when **all** hold:
1. its direction (within 10 view pixels, about 0.4 m at 50 m) shows a sighting in 20 or more separate 2-second slots more than
   20 s away from it;
2. those slots are 12% or more of the slots in which that direction is in the picture;
3. the sighting before or after it on its own chain is on the same spot, so a ball rolling past a cone is kept.

Dropping them, not marking them, also stops the sign's clear score vouching for faint sightings on the same chain.

## Must not change
Runs without Veo's geometry, and every run while the option is off (the default). A ball waiting for a set piece: rule 1 asks for
40 s at other times on the same 0.4 m.

## The judging rule (written before any new path was built)
- **Fresh matches only:** Birmingham (6 parts), Wolverhampton City (up to 7) and Stratford. The three matches the limits were read
  from are reported, not judged on.
- Every searched moment where the two paths differ is sorted: apart, only today's, only the new one. Up to 24 random moments a kind
  a match, 2 s or more apart, judged from pictures with the versions hidden (match ball, not a ball, spare, cannot tell), weighted
  back, 95% range by resampling whole 20-second blocks where there are several moments in one.
- **Worth taking on:** wrong down with its range clear of zero; right not down by more than a tenth of the wrong it removes; no
  match worse on both.
- Judged by the assistant, not the owner.

## Result (24 December 2026): passes
Fresh matches: Birmingham 6 parts, Wolverhampton City 7, Stratford 6 (166 minutes, 74,492 searched moments). 128 moments judged with the
versions hidden (up to 20 a kind a match, not the 24 allowed; 22 looked at again larger, 0.8 s either side, before the key was opened).

| On the judged moments where the paths differ | Match ball | Spare ball | Not a ball | Cannot tell |
|---|---|---|---|---|
| Today's path (89 shown) | 8 | 51 | 28 | 2 |
| New path (81 shown) | **48** | 25 | 4 | 4 |

| Per 100 searched moments, weighted back | Right | Wrong |
|---|---|---|
| Birmingham | +0.26 (-0.51 to +0.99) | **-3.65** (-4.37 to -2.87) |
| Wolverhampton City | 0.00 (-0.29 to +0.23) | **-1.46** (-1.68 to -1.17) |
| Stratford (12 moments only) | +0.06 | **-0.34** (-0.39 to -0.17) |
| All | +0.10 (-0.17 to +0.35) | **-1.82** (-2.07 to -1.54) |

- About 1.1 seconds less of a wrong ball in every minute, 2.2 on Birmingham. Most of what goes is spare balls by the bags, cones, the
  fence sign and goal wheels. The ball is shown a little less often: 67.8% to 64.4%, 61.9% to 60.5%, 49.8% to 49.5%.
- On the first three matches (where the limits were read, so not a test) 14 of 25 known wrong choices go and 2 of 69 right ones change.
- **What it costs:** 8 of the judged moments were right before and not now. One was a ball on the corner spot beside a corner cone; two
  moved to a spare ball. A set-piece spot marked by a cone is the known weak place.
- **What it does not touch:** boots and socks, and spare balls that get moved about. 29 of the new path's 81 were still wrong.
- **Limits:** judged by the assistant, not the owner. Whole-pitch Veo runs only. Effects on tags, possession and moments not measured.

Checks: 10 tests, seven parts of the rule each broken in turn and each seen red; frontend suite, typecheck and build pass; with the option
off the 17 earlier paths are byte-identical. Backend untouched, its suites not run. Tools, pictures and paths:
`~/Football-Memories-Workspace/research/ball-1520` (not in git: footage of children). `lab-ball-path.mjs --fixed` runs it.

## Wired in and compared on whole matches (24 December 2026)
`playedChains` (ballFixed.ts) feeds the page's ball, so tags, possession and what is drawn follow, and through the saved library
version the match's stats (`appAnalytics`) do too: no second place to wire. `DROP_FIXED = false` ships.

**Method:** the real page (`Workspace background`) over all 36 saved parts, save caught in memory. With the switch off it reproduces
every stored library version exactly (tags and possession, 36 of 36), so every difference below is the rule's.

| Six whole matches | Off | On |
|---|---|---|
| Score, saves, and every shot, goal, restart, foul and ball out | same | same |
| Passes | 1,679 | 1,721 (67 go, 109 new) |
| Entries (three thirds and the box) | 1,822 | 1,825 (132 go, 135 new) |
| Our possession, Wolverhampton City | 66.5% | 65.0% |
| Our possession, the other five | | within 0.1 of a point |

- **Are the changed tags better?** 72 judged with the version hidden (36 that go, 36 that are new; G only if the marker was on the match
  ball in all three frames). Go: 16 right, 14 wrong, 6 cannot tell. New: 19 right, 8 wrong, 9 cannot tell. The right way, but not
  settled: the gain in right ones is +8 points of 100 with a range of -14 to +31.
- **The Wolverhampton change is right:** one 20-second spell (part e77bce5b, 2:10 to 2:31) moves from us to them. Their keeper is
  holding the ball for much of it.
- 16 of the 36 dropped tags were on the match ball. A dropped tag is not always a mistake put right.
- In a browser on Stratford (part 4, 6:10): the marker is on the match ball, not the spare by the bags. The rule takes 22 ms there.
  The other matches were not opened in a browser: their files are on the MacBook share.

Checks: page test seen red before the wiring; frontend 2,447 tests, typecheck and build pass. Backend untouched, its suites not run.
Tools: `research/ball-1520/page` (the page harness and the browser copy) and `tools/tags.py`, `tagsheets.py`, `tagscore.py`.

## Live (24 December 2026)
Owner: "Yes" to putting it live and refreshing the six matches.
- `DROP_FIXED = true`, app 3c4f208, admin library moved; families take it in their own update round. The live page's script was read
  and calls the rule switched on.
- All 36 published parts' library versions replaced by those worked out with the rule on (29 differ), after checking that none had been
  saved or relabelled since the comparison. The gateway returns the new ones, 36 of 36. `library_analytics.before-1520.json` beside each.
- `RULES_SINCE` was **not** moved, unlike planned: every part was refreshed directly, so none is stale, and moving it would have meant
  changing a test that has nothing to do with this.
- Checks: frontend 2,448 tests, typecheck, build; backend 1,178 tests, ruff, mypy. The Postgres run was skipped (no backend change).
- Not looked at signed in on the live site.

**To undo:** `DROP_FIXED = false`, release, and copy each `*.before-1520.json` back over `library_analytics.json`.
A Lab tab left open from before the release still runs the old rule and can save an old version: reload it.
