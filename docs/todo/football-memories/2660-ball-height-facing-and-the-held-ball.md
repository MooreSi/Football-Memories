# 2660: Ball height, facing, kicks, crosses, the held ball, Hudl gaps and ball round A

Owner, 2 Jan 2027: "do all of them and don't stop to ask me any questions". The list came from spec 2630's
close: which way a player faces, how high the ball is, the "ball stays with its player" guess, kicks, trained
crosses, the gap filler on Hudl, and ball round A (spec 2460). Research tools in `research/possession-2620`
(`READH.md`, `hfeat.py`, `hmodel.py`, `hlink.py`, `alink.py`), `research/facing-2660` and
`research/fm-eval/t1300` (outside git: film of children).

## Film read for this spec

360 in-play cards from the spec 2620/2630 set (all eight matches, 240 with a pass), read blind again with
`READH.md`: for each of the 12 moments, ball on the ground, in the air, in hands or not seen, whether the detector's
circle is on the real ball, and every touch (strike or control) with which way the player faced. 4,320 moments:
ball seen on the ground 3,128, in the air 163, in hands 9. The detector's circle was on something else on 648.

## Shipped: the held ball only near a real sighting

`ballCarrier.ts` carries an unseen ball with the player beside it. On the 360 spec 1300 frames read by eye it was
right 21 times and wrong 82: right mostly in gaps under a second, and wrong a second or more from a sighting
(the player had passed it on). `carryBall` now takes a reach, and the Lab passes `CARRY_REACH_S` (0.5 s): the ball is
carried only that close to a real sighting at either end. The default without a reach is unchanged, so the
older tests still describe unlimited carrying.

| Share of match time (weighted, spec 1300 frames) | Right | Wrong place | Not drawn | Drawn, no ball |
|---|---|---|---|---|
| Live (no reach) | 68.2% | 22.7% | 3.5% | 3.6% |
| Carrying off | 69.0% | 13.8% | 11.6% | 2.4% |
| **Reach 0.5 s (shipped)** | 68.7% | 15.0% | 10.7% | 2.6% |

Downstream on all 48 published parts: passes on the 1,598 film cards unchanged (133 of 327 found, passer right
125, 43% real); no goal changed; possession moves a few seconds a part (mean -2.1 s, at most 19 s); fewer third
and box entries (about 40 fewer across 48 parts), a handful of balls won and crosses swapped. One shot (`be26` at 92 s)
changed its player; the film is too far away to say which is right.

## Measured, not shipped

- **Ball height.** A grounded ball's size at its picture height comes from the people's box heights by their
  feet in the same frame; a ball in the air looks bigger and sits above the feet of whoever it overlaps. A small
  judge held out by match: area under the curve 0.83; at a high cut 74% right but only 21% of air moments found.
  As pass linker measures (height over the passer's and receiver's feet, size between them) it found no more passes
  (held out: 129 against 134 at -2.0, 104 against 101 at -1.5, share real a little lower). On the 56 crosses read
  in spec 2530 the right and wrong ones look the same height (1.40 against 1.33 of a grounded ball).
- **Facing.** The worker's person pose model (`yolo26n-pose`) on upscaled crops of 150 touching players (median 84 px
  tall) found shoulders on 143, but its facing agreed with the reads only 44% (56% on the 27 sure ones), no better than
  always saying side-on. The reads themselves were mostly unsure. Not put in the worker.
- **Kicks.** Ball speed after against before, and the turn, at the passer and the receiver: held out the linker found
  the same passes (134, 101, 73 at the three cuts) with a slightly lower share real. The live speed measures already
  carry it.
- **Crosses.** Still the rule: 56 crosses in eight matches is too few for weights (spec 2530), and height does not tell
  right from wrong.
- **Gap filler on Hudl.** On the 77 Hudl stretches read in spec 1300 no simple measure separates the match ball from
  cones and spares (the best, 15 sightings or more, 16 of 25). It stays off for Hudl.
- **Ball round A** (spec 2460's better-placed ball, read from the kept `ball_chains.after-2460.json` copies, nothing
  live touched): with today's weights, passes on the 1,598 cards 135 found against 133, passer right 126 against
  125, share real 41% against 43%; every other count moves (hundreds of entries and balls won across 48 parts); no
  goal changed, six shots moved.

## Round A, retried

With the pass linker retrained on round A's picture (same code, round A chains only, held out by match on the
1,598 cards):

| Linker cut | Live ball: found, real | Round A ball: found, real |
|---|---|---|
| -2.0 | 134, 114 of 278 (41%) | 143, 127 of 291 (44%) |
| -1.5 | 101, 88 of 186 (47%) | 111, 100 of 213 (47%) |
| -1.0 | 74, 66 of 114 (58%) | 73, 66 of 132 (50%) |

The pitch-map rule alone finds the same 114 on either ball. So round A is worth about ten more film passes once
the linker learns it, at the cuts below the live one. Still held back: balls won move by about 200 each way
across 48 parts with weights taught on the old ball and not yet checked on film with round A, six shots change
player, and new matches need the worker's detector swapped too. To take it on: retrain `passLinkWeights.json` on
round A picture rows (`PICARM=<round A arm> ship.py`), read balls won and the changed shots on film, then
`ball-2460/tools/swap.py` forward on every part and the worker's `detector.json` (backups stay as
`*.after-2460.json` and v2).

## Round A, checked on film (2 January 2027)

The owner asked to check round A. Arm `a2661`: the current app with `passLinkWeights.json` retrained on round A picture
rows (`PICARM=da2660 ship.py -1.0`, 17,142 candidates), round A chains (`CHAINS=after-2460`), all 48 parts. Control
`new2660` (live) and the same weights at looser cuts on both balls (`a2662`, `a2663`, `l2662`, `l2663`).

| Linker cut | Live ball: found, real | Round A: found, real |
|---|---|---|
| -1.0 (live) | 133, 103 of 240 (43%) | 132, 101 of 239 (42%) |
| -1.5 | 141, 107 of 263 (41%) | 146, 112 of 273 (41%) |
| -2.0 | 155, 118 of 316 (37%) | 157, 121 of 325 (37%) |

These are in-sample for both balls (weights taught on all cards), so the held-out gain of about ten does not survive end
to end. Balls won: 225 kept, 133 only with round A, 85 only live. 122 blind cards (up to 8 of each per match,
`research/roundA-2661`): added 34 of 64 the claimed team winning the ball (53%), gone 29 of 58 (50%); only 12 reads
sure (added 4 of 6, gone 5 of 6). So round A shows about 48 more balls won at the same rate, roughly half of them real.
Six shots change player and no goal: the one sure card (267b at 207 s) has live right, a player running through and
shooting, and round A naming a team-mate 20 m away; four unsure reads lean round A, one unclear.

Not taken on: no pass gain, balls won no more accurate, and a clear shot error. Live chains, fill and the worker's
`detector.json` stay; nothing live was touched.

## Live, 2 January 2027

- App d5e92570 on all ten libraries (updater 10:22Z); 8765 rebuilt; player-numbers and crests restarted on it.
- Rule 87: 47 of 48 parts written (backups `library_analytics.before-2660.json`); a fresh diff is empty. Rating
  averages (`ratingBaselines.json`) not rebuilt: about 40 fewer entries across 48 parts.
