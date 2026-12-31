# 2450: Every published match brought up to spec 2440 (rule 87)

**Status:** done 31 December 2026. First refresh under [rule 87](../../system/rules/87-improvements-reach-every-match.md).

## What was behind

Each published part's saved library version (`jobs/<id>/library_analytics.json`: the moments and possession the library, match profile and My Player read) is made by the page's code and only changes when saved again.
41 of the 48 parts were last saved on 28 December (19:10 and 21:51), Sutton United's six on 30 December at 20:05. The ring, team and people fixes since then (specs 2080 to 2440) had reached the page but not those saved versions.

The other layers were already current:
- **Worker player files:** all seven older matches were renamed with `film-people` through spec 2200 (30 Dec, 14:11 to 14:30; `squad_tracks.json.before-*` beside each). Sutton United's players run is newer than every worker change. Spec 2200's reader is not rebuilt into finished matches (measured no better on film), and spec 2030's goal kicks had never been read on film in the seven older matches: done the same day, below.
- **My Player counts:** the live `player-numbers` container runs the committed `numbers.mjs` (same SHA-256).
- **AI Commentary:** keyed by score and highlights, neither of which moved.

## How it was checked

`~/Football-Memories-Workspace/research/refresh-2440` (`go.sh <arm> <commit>`: that commit's frontend on the MacBook, the real Video Lab page hidden over each part, nothing saved; `diff.py`, `write.py`, `table.py`).
- **Control:** Studley part `40fd77aa` on 7639c504, the code it was saved with, came out the same as its saved file (only `null` against missing fields, and `1` against `1.0`).
- **Today's code** (1f8d603b, frontend equal to 73531088 live): 39 parts differ, Sutton United's six and three others do not. Goals unchanged in every part. One shot credit moves (Cropredy part `085afd6a`, 1:57): tracker label 145 to 144, both shirt 8 read on them, so the same player.
  The rest are passes, balls won, crosses and entries regrouped by the ring fixes: 134 passes new and 110 gone, 65 balls won new and 51 gone.

## Refreshed: 8 of 8 published matches

39 parts written at 10:08 with `library_analytics.before-r87.json` kept beside each; a second diff found all 48 equal to today's code. The counting service did all seven changed matches again within two minutes,
every score equal to Veo's (Easington 10-2, Cropredy 4-0, Studley 5-0, Wolverhampton 3-2, Stratford 5-0, Birmingham 5-0, Leamington 16-1). Sutton United needed nothing.
Families with these matches read the same files. Not looked at on film: whether the regrouped passes are better. Not looked at signed in on the live page.

Saved parts' moments, summed before parts are joined (so goals here count a goal both parts saw twice):

| Match | passes | balls won | crosses | box entries | shots | goals | our possession |
|---|---|---|---|---|---|---|---|
| Racing Club Warwick vs. Easington sports | 328 to 331 | 93 to 99 | 5 to 6 | 45 to 46 | 45 | 14 | 75.0% |
| Racing Club Warwick vs. Cropredy | 334 to 333 | 134 to 133 | 9 | 37 | 25 | 4 | 60.0% to 59.5% |
| Norton Lindsey vs Studley | 163 to 161 | 114 to 120 | 8 to 7 | 44 to 43 | 46 | 5 | 41.6% to 42.3% |
| Racing Club Warwick vs. Wolverhampton city | 245 to 256 | 95 to 97 | 6 | 55 to 52 | 45 | 5 | 65.0% |
| RCW vs Stratford Town | 293 to 299 | 136 to 140 | 6 | 33 to 32 | 34 | 6 | 41.9% to 42.8% |
| NL vs Birmingham Rangers | 229 | 85 to 86 | 14 to 15 | 53 to 55 | 51 | 5 | 53.0% |
| RCW vs Leamington | 273 to 280 | 104 to 100 | 16 to 17 | 45 to 41 | 42 | 17 | 64.2% to 64.6% |
| Norton Lindsey vs Sutton United Tigers | 167 | 71 | 12 | 38 | 39 | 6 | 46.0% |

To put one part back: copy its `library_analytics.before-r87.json` over `library_analytics.json`.

## Goal kicks read on the film (spec 2030), 31 December 2026

The seven older matches' 42 parts had their goal kicks from positions only (spec 2030 went live for new runs). Each part's moments were spotted again on the mini with the live worker
(1b9b629, \`match_moments.spot\` as \`add_moments\` calls it, model v9, \`action-spotter.json\`, judge weights \`cf23bf2d\`), at low priority, about 5 to 10 minutes a part (\`spot.py\`, \`spotall.sh\`).
- **Only goal kicks were taken** (\`mwrite.py\`): every other moment was checked identical first. The one thing that drifted is the shooter candidates' scores (spec 2070 wrote them with its research weights; the top candidate is the same), and those stay as they were.
  \`match_moments.json\`, \`summary.json\` and \`manifest.json\` written at 13:45, each with a \`*.before-2030.json\` copy beside it.
- **Against Veo's own goal kicks** (within 3 s, as the spec measured; overlaps between parts count twice):

| Match | Veo's | Before | After |
|---|---|---|---|
| Racing Club Warwick vs. Easing (6 parts) | 11 | 10 in 10 calls (0.95) | 10 in 10 calls (0.95) |
| Racing Club Warwick vs. Cropre (6 parts) | 12 | 11 in 16 calls (0.79) | 11 in 13 calls (0.88) |
| Norton Lindsey vs Studley (6 parts) | 21 | 18 in 27 calls (0.75) | 20 in 29 calls (0.80) |
| Racing Club Warwick vs. Wolver (7 parts) | 35 | 32 in 35 calls (0.91) | 32 in 34 calls (0.93) |
| RCW vs Stratford Town (6 parts) | 17 | 12 in 13 calls (0.80) | 16 in 16 calls (0.94) |
| NL vs Birmingham Rangers (6 parts) | 29 | 26 in 26 calls (0.95) | 28 in 28 calls (0.98) |
| RCW vs Leamington (5 parts) | 20 | 13 in 16 calls (0.72) | 13 in 15 calls (0.74) |

  In all: old found 122 of 145 in 143 calls, F1 about 0.847; new found 130 of 145 in 145 calls, F1 about 0.897. Better or the same in every match. **Partly in-sample:** Easington, Cropredy, Stratford and Birmingham were among the goal-kick judge's 23 training matches, and they gained the most. On the three it never saw: Studley 18 to 20 of 21, Wolverhampton 32 of 35 with one fewer wrong call, Leamington 13 of 20 with one fewer wrong call; a small win, like the spec's 0.851 to 0.879 on unseen matches.
- **Saved library versions** rebuilt again with the page's code: 29 parts changed (\`library_analytics.before-2030.json\` beside each). Besides goal kicks: possession in 5 parts by a fraction, a few passes,
  one opponent shot added at Cropredy (part \`085afd6a\`, 6:51, already in the moments at 68%; the doubtful goal kick after it had hidden it; Veo has the shot at 6:51.8) and one opponent foul gone (part \`9b39defb\`, 8:27; Veo has none there).
  Goals unchanged. Counts done again; every score equal to Veo's. Corners and throw-ins are not read on film (spec 2030: no win).

## The regrouped passes on film, 31 December 2026

The rule 87 rebuild moved 175 passes (\`passdiff.py\`, compared without ids): 60 only in time, 23 with another passer, receiver or team, 58 new, 34 gone. All 23 changed, 18 new and 14 gone were cut as
contact sheets (\`cards.py\`, seed 2450, boxes on the claimed people, the ball ringed) and read by eye before the key was opened (\`eye/judged.jsonl\`, scored by \`passscore.py\`). A claim counts as right
only if the passer is seen playing it, the receiver is seen getting it, and both wear the claimed team's kit. One card was too small to read. One reader; 22 of the 54 reads marked unsure.

| Kind | Read | Right before | Right after |
|---|---|---|---|
| Changed | 22 | 4 (passer right 8) | 7 (passer right 13) |
| New | 18 | | 4 (passer right 6) |
| Gone | 14 | 4 | |

- **The changed ones got better** (4 to 7 right, passer 8 to 13), and **the removed ones were mostly wrong** (10 of 14). **The new ones are mostly wrong** (14 of 18): a label on a substitute or an
  adult by the bags, a pass between a player and an opponent, or a dribble taken for a pass.
- Scaled to all 175, right passes go up by about six and wrong ones by about eighteen, so the refresh is not a clear win for passes. It was kept: the passes follow the rings, which were
  checked on film in specs 2080 to 2440, and taking passes back one by one would be correcting by hand.
- The passes these changes touched are the hard ones, about a quarter right either way; this says nothing about passes the refresh left alone. The pass rule is the weak part, not the refresh.
