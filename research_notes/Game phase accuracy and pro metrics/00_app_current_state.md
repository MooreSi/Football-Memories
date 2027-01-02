# Football Memories: what the app detects and computes today, how accurate it is, and what was tried and dropped (as of 2 January 2027)

Scope: local repo `/Users/simon/Football Memories` (docs, specs, frontend code) and the project auto-memory notes. Nothing was run. Source links are repo-relative file paths (specs live in `docs/todo/football-memories/`, abbreviated `spec NNNN`); memory notes are in `~/.claude/projects/-Users-simon-Football-Memories/memory/`. "Film" below means blind by-eye readings of film cards by the assistant/subagents, not owner labels, unless stated. "Published matches" = the eight analysed Veo matches (48 parts): Leamington, Wolverhampton, Stratford, Studley, Easington, Cropredy, Birmingham Rangers, Sutton United. Most held-out figures are on those eight or on 21 cached Veo team-event matches.

## Q1. Per event type: live / measured only / absent, source, and latest score

### Takeaway
On whole-pitch Veo runs the app now produces its own full event set (the "moments model" v9 plus film judges and trained weights), and since 31 Dec it no longer lets Veo's tags decide anything where its model has read the match. Goals (about 157 of 170 found on unseen matches, 56-57 of Veo's 58 on the eight published) and goal kicks/kick-offs are strong. Shots, corners, passes and the scorer are moderate. Saves, balls won and crosses are rough (about 55-60% right). Throw-ins, fouls and free kicks are weak. Hudl runs have no live moments at all. Tackles, interceptions, carries, pressing, offsides and physical speed are absent, unchecked, or rejected.

### Cited Findings

**Architecture / sources (applies to all kinds)**
- The moments model is trained on Veo's team events and spots kick-off, shot, goal, out of play, goal kick, corner, throw-in, foul, free kick and penalty on whole-pitch Veo panorama runs, sampled at 3 fps. The app maps these to `kick_off, shot, goal, ball_out_of_play, goal_kick, corner, throw, foul, free_kick, penalty`. [spec 900](docs/todo/football-memories/900-match-moments.md); [matchMoments.ts](frontend/src/components/videoLab/matchMoments.ts) `KINDS`
- The live model is v9 (deployed 2 Dec 2026): v8's recipe on 18 matches, 106 windows, 3,602 Veo events, trained 4,000 steps. Pooled unseen 4-min-clip F1 is 0.732 for kind and 0.650 for kind+team. Fold noise is about 0.015. [memory match-moments-model](~/.claude/projects/-Users-simon-Football-Memories/memory/match-moments-model.md); [spec 900](docs/todo/football-memories/900-match-moments.md)
- The app's full list of analytics types: possession, contested_possession, ball_out_of_play, throw, goal_kick, corner, free_kick, defensive/midfield/attacking third entries, penalty_area_entry, pass, cross, chance, on_target, goal, kick_off, shot, foul, penalty, save, ball_won, chance_made, assist. There is no tackle, interception, carry, dribble, clearance, offside or pressing type. Tackle and interception exist only as a `how` field on ball_won (spec 2610). [analyticsTags.ts](frontend/src/components/videoLab/analyticsTags.ts) `ANALYTICS_TYPES`, `WonHow`
- Owner rule (decision 047, spec 2540, 31 Dec 2026): Veo decides no goal or restart where the app's model read the match. A Veo goal is added only where the app itself read both the shot and the answering kick-off. A part no model has read keeps Veo's tags, and a Hudl run keeps the club's Hudl tags. [spec 2540](docs/todo/football-memories/2540-own-stats-lead.md); [decision 047](docs/owner-decisions/047-own-stats-or-veos.md); [rule 90](docs/system/rules/90-kick-off.md)
- What is trained weights and what is still a hand rule (31 Dec 2026):
  - Trained: player and ball detectors, re-ID, pitch calibration, shirt numbers, new kits, moments v9 (goals, shots, fouls, free kicks), goal kicks on film, who shot, referee, people not playing.
  - Still rules: crosses, ball won (since moved to weights), assists/chances made, chances/on target fallback, corners and throw-ins, one-goal join, saves (worker weights), thirds and box entries, possession %. [spec 2520](docs/todo/football-memories/2520-passes-by-trained-weights.md) table "What in Video Lab is a rule and what is trained"
- v9 per kind, on unseen clips from 13 matches (Veo / app / found, F1):

  | Kind | Veo | App | Found | F1 |
  |---|---|---|---|---|
  | Kick-off | 130 | 131 | 120 | 0.92 |
  | Shot | 454 | 406 | 291 | 0.68 |
  | Goal | 105 | 99 | 89 | 0.87 |
  | Out of play | 817 | 754 | 602 | 0.77 |
  | Goal kick | 233 | 229 | 192 | 0.83 |
  | Corner | 145 | 154 | 109 | 0.73 |
  | Throw-in | 157 | 151 | 53 | 0.34 |

  Without throw-ins the six other kinds score 0.77 together. [spec 900](docs/todo/football-memories/900-match-moments.md) lines ~450-460

**Goals**
- Live: v9, plus worker `goal_judge.py`, which settles a goal by the next restart within 75 s; the side is voted by the part's shots, corners and goal kicks (spec 1420, 22 Dec).
  - Unseen 21 matches (170 Veo goals, within 6 s): old rules 144 found / 6 false (F1 0.90); judge 157 / 10 false (0.93).
  - Right side 146 of 159. [spec 1420](docs/todo/football-memories/1420-goals-chances-on-target.md)
- Without Veo, the eight published matches: 56 of Veo's 58 goals, none extra, none on the wrong side. After a `goalSettled.ts` fix, 57. The one still missing (Studley 68:06) is added via `confirmedGoals`. [spec 2540](docs/todo/football-memories/2540-own-stats-lead.md)
- Double counting at part joins (parts overlap by 12 s): `oneGoal.ts` treats two goals within 12 s as one. On a cut sweep of 6,613 joins, doubles went 62 to 0. False goals away from real ones (872 in that sweep) remain a goal-judge fault. [spec 2280](docs/todo/football-memories/2280-a-goal-is-counted-once.md)
- App cut-off: GOAL 0.6 (judged goals are exempt). [matchMoments.ts](frontend/src/components/videoLab/matchMoments.ts)
- Open: 11-13 of 170 goals still missed unseen, and about 10 in 170 false. [spec 1420](docs/todo/football-memories/1420-goals-chances-on-target.md)

**Shots and chances**
- Live: v9 shots, judged on film by worker `shot_judge.py`, which crops the goal area and reads it with frozen T-DEED plus pinned weights.
  - Spec 1430 held-out F1: 0.676 to 0.750.
  - Spec 1440 (23 Dec, 30 matches, 940 Veo shots) re-measured 1430 as really 0.709 on 22 matches read later; now 0.761 there. [memory match-moments-model](~/.claude/projects/-Users-simon-Football-Memories/memory/match-moments-model.md); [spec 1430](docs/todo/football-memories/1430-shots-judged-on-the-film.md)
- Team "Chances" are the model's shots (spec 1420). Before that, the pitch reader's "fast ball towards goal" was within 5 s of a Veo shot only 35% of the time, against 71% for the model's shots. [spec 1420](docs/todo/football-memories/1420-goals-chances-on-target.md)
- Shots by end (spec 2680, live 2 Jan 2027, worker 21a6c0c): shots, corners and goal kicks go to the side attacking that end, by the votes of the part's other events.
  - On 21 unseen matches, against Veo: shots 15 put right / 3 made wrong; goal kicks 7 / 1; corners 6 / 0.
  - On the eight published: 6 / 0. [spec 2680](docs/todo/football-memories/2680-a-shot-belongs-to-the-end.md)

**On target**
- Live as an estimate only (`onTargetEstimate.ts`): every goal, plus a share of other shots by what followed (corner 53%, goal kick 14%, else 51%). The shares come from 3,675 chances in 96 Hudl matches.
  - Tested per Hudl match: off by 1.6 a team on a mean of 10.3; within 2 for 77%.
  - Never checked on a Veo match, because Veo does not record on target. [spec 1420](docs/todo/football-memories/1420-goals-chances-on-target.md)
  - Spec 1450 later raised it, since Veo shots are saved more often than Hudl's. [spec 1450](docs/todo/football-memories/1450-saves-and-shots-faced.md)

**Who shot / scorer**
- Live: rules (`shooters.ts`: last of ours on the ball, still-ball rule, goal at the net, goals matched in the picture) plus trained `strikers.npz` weights, with the rule counting 3 (spec 2510), plus `namer.npz` for shots no shirt names (spec 2560).
  - Held out: goals 46 of 50, other shots 81 of 105 (rules alone 42 and 71). [memory who-shot](~/.claude/projects/-Users-simon-Football-Memories/memory/who-shot.md)
- Spec 2670 (2 Jan 2027, nothing shipped): held out, the live system names 129 of 155 of our shots. Of the 26 misses, 4 are opponents' clearances filed as our shots, and strikes 0.75 s or more from the marked time are half wrong. [memory who-shot](~/.claude/projects/-Users-simon-Football-Memories/memory/who-shot.md); [HANDOFF](docs/HANDOFF.md) "2 Jan: who shot, measured again"
- All 45 film-table goals agree with the live `struck_by`/shot track (2 Jan check). The two "misnamed" goals were saved shots and rebounds, named right. [memory who-shot](~/.claude/projects/-Users-simon-Football-Memories/memory/who-shot.md)
- Free-kick shots: of 14 at or just after a free kick, 11 right / 1 wrong / 2 nobody before the fix, 12 / 0 / 2 after (spec 1960). [spec 1960](docs/todo/football-memories/1960-who-took-a-free-kick.md)
- The rating's reliability table quotes goals 0.92 (46 of 50) and shots 0.77 (81 of 105). [matchRating.ts](frontend/src/lib/matchRating.ts) `RELIABILITY`

**Assists and chances made**
- Live rule (`lib/leadUp.ts`): the last pass in the 6 s before a shot or goal, credited when the pass found the shooter (spec 1870).
  - Spec 2430 allowed the pass up to 1.5 s after the shot and counted corners and throw-ins for the team: credited assists 17 to 21 of 51 goals.
  - After the 2520 pass weights, assists fell to 17, of which 12 of 16 were right on film and none plainly wrong (spec 2590).
  - Spec 2590 also made a restart count only after the app's own out-of-play within 35 s, with the ball still for 1 s or more (blind: 2/12 real under 1 s, 9/12 above). [memory assists-rule](~/.claude/projects/-Users-simon-Football-Memories/memory/assists-rule.md)
- Spec 2640 (1 Jan 2027, worker c94ae85, app 8753efd7): worker `holders` (ball at feet in the picture at each shot and goal) lets the page credit the team-mate who played it on. Film: 7 right, 0 wrong, 3 unreadable of 10. Chances credited 54 to 59 over the eight matches; assists unchanged. [memory assists-rule](~/.claude/projects/-Users-simon-Football-Memories/memory/assists-rule.md); [HANDOFF](docs/HANDOFF.md)
- Still lost: 18 goals with no pass seen before the shot, and 12 with a passer or receiver nobody can name. Goals with no lead-up are mostly runs, scrambles and kick-off strikes. [memory assists-rule](~/.claude/projects/-Users-simon-Football-Memories/memory/assists-rule.md)
- Rating reliability: assists and chances are "Not checked yet", counted at 0.5. [matchRating.ts](frontend/src/lib/matchRating.ts)

**Saves and goalkeeper actions**
- Veo logs no saves. Spec 1450 estimates saves on every Veo match from what followed each shot. On analysed matches, spec 1460's worker `save_judge.py` gives each film-judged shot a `saved` chance, giving OUR SAVE / OPPONENT SAVE moments and a Saves card.
  - Held out (597 shots read by eye in 28 matches, plus 182 straight-out shots): 59% of listed saves are saves; the keeper had the ball in 68%; 64% of saves found; a team's count is off by 1.59.
  - Two readers agreed on 61 of 76 (80%). [spec 1460](docs/todo/football-memories/1460-saves-to-watch.md); [spec 1450](docs/todo/football-memories/1450-saves-and-shots-faced.md)
- Spec 2480 (31 Dec): nothing new was tried. The ceiling at this picture size is near human agreement, and most errors are a keeper picking up a loose ball or a block in a crowd. [spec 2480](docs/todo/football-memories/2480-saves-this-round.md)
- Keeper identity:
  - Spec 1260 finds the keeper as the rearmost person with small spread.
  - Spec 1900 (28 Dec) decides which goal is ours by whole halves.
  - Spec 2320 `keeperTag.ts` hands the GK tag on with the ring (54 of 54 on film).
  - Spec 2440 covers their keeper in his goal.
  - No other keeper actions (claims, distribution, sweeping) exist as events. [memory our-goalkeeper](~/.claude/projects/-Users-simon-Football-Memories/memory/our-goalkeeper.md); [memory bystanders-keepers-light](~/.claude/projects/-Users-simon-Football-Memories/memory/bystanders-keepers-light.md); [domain README](docs/system/domains/video-analytics/README.md) "Goalkeepers by position"

**Corners, goal kicks, throw-ins (restarts)**
- Goal kicks (spec 2030, live for new Veo runs via worker 8b30ac6; all published matches given them 31 Dec in spec 2450): film judge (frozen T-DEED on two views plus a small judge). F1 against Veo went from 0.851 to 0.879 (+0.028, range +0.014 to +0.045). On the published matches: 122 to 130 of Veo's 145 found. [spec 2030](docs/todo/football-memories/2030-restarts-judged-on-film.md)
- Corners: positions / v9 only. The film judge gave 0.748 to 0.752 (range includes zero), so no-go. [spec 2030](docs/todo/football-memories/2030-restarts-judged-on-film.md)
- Throw-ins: v9 F1 0.34 against Veo, but Veo's own list is a weak yardstick; it found only 7 of 23 real ones on a by-eye test set.
  - Live rules found 7 of 23 with 3 wrong. The film judge found 12 of 23 in 19 calls, but a second blind check showed the added calls right no more often than the dropped ones, so no-go. [spec 2030](docs/todo/football-memories/2030-restarts-judged-on-film.md); [memory hudl-kits-and-restarts](~/.claude/projects/-Users-simon-Football-Memories/memory/hudl-kits-and-restarts.md)
- App-only restarts against Veo on the eight published matches (spec 2540):

  | Kind | App | Veo | Same |
  |---|---|---|---|
  | Corners | 129 | 124 | 102 |
  | Goal kicks | 169 | 168 | 157 |
  | Throw-ins | 191 | 117 | 69 |

  [spec 2540](docs/todo/football-memories/2540-own-stats-lead.md)

**Fouls, free kicks, penalties**
- Live from v9 only, with app cut-offs of fouls 0.75 and free kicks 0.85 (spec 1290). Those lifted unseen-clip F1 against Veo from 0.34 to 0.39 for fouls and 0.48 to 0.56 for free kicks. [matchMoments.ts](frontend/src/components/videoLab/matchMoments.ts) comment on `MIN_SCORE`
- At 10 fps the model roughly doubles fouls with no more agreement with Veo (spec 2650); it is tuned on 3 fps. [HANDOFF](docs/HANDOFF.md) "2 Jan: analysing at 5 or 10 frames"
- Penalties: a model kind, but the first training set had 1 penalty (spec 900). No penalty accuracy figure was found. [spec 900](docs/todo/football-memories/900-match-moments.md)

**Kick-offs**
- v9 kick-off F1 0.92 on unseen clips. Kick-off line-ups decide which end each team defends (v5+). `choose_end` got the end right on 175 of 190 unseen clips (the old rule 154). [spec 900](docs/todo/football-memories/900-match-moments.md); [memory match-moments-model](~/.claude/projects/-Users-simon-Football-Memories/memory/match-moments-model.md)
- Rule 90: nothing before the first kick-off counts. Decision 042 (answered yes, 27 Dec) settles a goal with a restart before its kick-off. [rule 90](docs/system/rules/90-kick-off.md); [decision 042](docs/owner-decisions/042-app-goal-with-a-restart-before-its-kick-off.md)

**Offsides**
- Absent from app detection: no analytics type or model kind. The only "offside" in code is a Hudl coach-code stem in player stats (`OFFSIDE`/`OFFSIDES`). [playerStats.ts](frontend/src/lib/playerStats.ts); [analyticsTags.ts](frontend/src/components/videoLab/analyticsTags.ts)

**Possession / whose ball**
- Live as a statistic only (spec 1270, 13 Dec), using the tracking-provider method.
  - Every 0.2 s the team of the nearest player within reach is on the ball.
  - A team holds possession from its first confirmed control to the other team's. Stoppages end spells.
  - Possession % is a share of ball-in-play time. It is not a moment and not drawn.
  - Nothing external checks it, since Veo gives no possession. [spec 1270](docs/todo/football-memories/1270-possession-as-a-statistic.md); [spec 1420](docs/todo/football-memories/1420-goals-chances-on-target.md)
- Ball placement (spec 1300 frames, assistant by-eye truth):
  - The ball is drawn right about 68% of match time, about 70% with the gap filler.
  - The held-ball guess was limited to within 0.5 s of a sighting (spec 2660, live d5e92570): wrong place 22.7% to 15.0%, right 68.2% to 68.7%. [HANDOFF](docs/HANDOFF.md) spec 2660; [memory ball-truth-frames](~/.claude/projects/-Users-simon-Football-Memories/memory/ball-truth-frames.md)
- Spec 2610 reports the ball placed in 86-97% of frames (gap filler included). [spec 2610](docs/todo/football-memories/2610-counts-checked-and-tackles.md)
- On Hudl (decision 028, U11 v Sheffield Wednesday clip): app possession 82/18 against Hudl's 70/30; the two agree on who has the ball at 60% of shared moments. [decision 028](docs/owner-decisions/028-app-tags-against-hudl-tags.md)

**Passes**
- Live: the pitch-map rule's candidates (`analyticsTags.ts`), judged by `passWeights.json` (spec 2520, 31 Dec, c360e402; 5 nets, 58 features, 636 blind labels).
  - Held out: 122 right / 48 wrong (72%), against the rule's 160 / 199 (45%).
  - Shown passes fell about 40% for us and 55-70% for opponents. [spec 2520](docs/todo/football-memories/2520-passes-by-trained-weights.md)
- Plus the picture linker (spec 2630, live 1 Jan 2027, f713ca58): `passLinker.ts` and `passLinkWeights.json` (21 measures, trained on 15,345 possible passes from 1,598 cards).
  - Recall on 1,598 random blind cards (327 of our completed passes): live 114 found, 106 with the passer right, 42% of app passes real. With the linker, held out: 135 / 125 / 42%.
  - So roughly 41% of real passes are found, with about 42% precision inside card windows. [spec 2630](docs/todo/football-memories/2630-passes-linked-in-the-picture.md)
  - Note the two precision figures measure different things: 72% is on a random sample of shown passes, 42% is within card windows. [spec 2520](docs/todo/football-memories/2520-passes-by-trained-weights.md); [spec 2630](docs/todo/football-memories/2630-passes-linked-in-the-picture.md)
- Against an outside stats service (a person's log; spec 2610), shirt 4's passes:

  | Match | App | Logged attempts |
  |---|---|---|
  | Stratford | 10 | 48 |
  | Easington | 18 | 54 |
  | Cropredy | 23 | 84 |
  | Leamington | 11 | 45 |

  - Identity is not the main loss: 66 of 74 Stratford team passes are credited to a shirt.
  - Missing passes are ones the candidate rule never proposes, or proposes between the wrong two tracks. [spec 2610](docs/todo/football-memories/2610-counts-checked-and-tackles.md)
- Order-of-play naming (spec 2050): the same person takes a pass and plays the next within 8 s. On film 17 of 19 places it applies were the same boy, 1 wrong. [spec 2050](docs/todo/football-memories/2050-who-had-the-ball-in-order.md)
- Pass accuracy is not built: intercepted passes were 2-9 a match, so it would read about 100%, against the log's 81-93%. [spec 2610](docs/todo/football-memories/2610-counts-checked-and-tackles.md)

**Crosses**
- Live rule (spec 1870): struck from the wing into the box, 2 s and 10 m or more, met or unmet. Spec 2470 drops far-wing starts, because the camera stands by the y=0 touchline.
  - Crosses 78 to 55; right among decided 65% to 82%. This is in-sample (all 78 judged), so the next new match is the first fair test.
- Spec 2530 blind cards: 30 right of 56 (54%).
- The held-out weights did better (22 right / 11 wrong against 30 / 25), but were not deployed: 56 examples is too few for 41 inputs. [spec 2470](docs/todo/football-memories/2470-crosses-from-the-far-wing.md); [spec 2530](docs/todo/football-memories/2530-crosses-and-balls-won-by-weights.md)
- The memory note (28 Dec) says never quote accuracy for crosses or balls won. That predates the 2470/2530 film checks; the rating now quotes 0.54. [memory veo-users-improvements](~/.claude/projects/-Users-simon-Football-Memories/memory/veo-users-improvements.md); [matchRating.ts](frontend/src/lib/matchRating.ts)

**Balls won / tackles / interceptions**
- Live: the rule (one team's possession spell ends the other's with no stoppage between), judged by `wonWeights.json` (spec 2530, live in faa88214).
  - Held out: 83 right / 65 wrong (56%), against the rule's 147 / 212 (41%).
  - Live balls won fell from 847 to 317. About half the real ones are lost too.
  - Most wrong ones are no change of possession at all (stoppage, goal kick, same team keeps it). [spec 2530](docs/todo/football-memories/2530-crosses-and-balls-won-by-weights.md)
- Spec 2470: about 6 in 10 right on 80 random close crops (30 right, 21 wrong, 29 unsure). [spec 2470](docs/todo/football-memories/2470-crosses-from-the-far-wing.md)
- Tackles and interceptions (spec 2610, 1 Jan 2027): a geometric split of ball_won by `how`.
  - Tackle: taken at close quarters. Interception: the loser played it at least `pass_min_m` and stood at least `tackle_m` from the winner.
  - Shown in Player Stats. Not checked on film.
  - Shirt 4 on four games, against the log: tackles 3/1/4/1 (log 7/5/7/4), interceptions 1/0/2/0 (log 1/5/8/4). [spec 2610](docs/todo/football-memories/2610-counts-checked-and-tackles.md)

**Dribbling / carries, clearances, defending actions, duels, pressing**
- Not detected on app film. Spec 1630 lists "Tackles, dribbles, duels, ratings" as not detected (tackles since split from balls won). [spec 1630](docs/todo/football-memories/1630-player-stats-with-goals-names-and-graphics.md)
- Hudl coach codes only:
  - Player stats map Hudl labels for fouls won/conceded, successful dribbles, possession lost, offsides, regains, defensive and attacking 1v1s.
  - Spec 830 added "Dribbling & RWTB", "Defensive action", "Receiving", "Ball protection and turning" and "Finishing".
  - Spec 810 added phase involvement: the share of a player's clips overlapping the coach's PRESSING, TRANSITION DEF/ATT, POFTB and QCC phase clips. [playerStats.ts](frontend/src/lib/playerStats.ts); [spec 810](docs/todo/football-memories/810-phase-involvement.md); [spec 830](docs/todo/football-memories/830-repeated-action-labels.md)
- Clearances: no event. Spec 2680 tried to drop clearances filed as shots and gave up: it loses more real shots than it removes. [spec 2680](docs/todo/football-memories/2680-a-shot-belongs-to-the-end.md)

**Thirds and box entries**
- Live rule (ball-place geometry), each carrying who took the ball there. 884 had nobody at spec 1870. No film accuracy figure was found.
- On a Hudl clip (decision 028): 17 against Hudl's 14, mostly at different times. [spec 1870](docs/todo/football-memories/1870-assists-balls-won-and-players-in-the-sidebar.md); [decision 028](docs/owner-decisions/028-app-tags-against-hudl-tags.md)

**Player identity and numbers**
- The shirt reader teaches itself per match (spec 1880). New kits are learnt with Qwen3.5-4B first labels (spec 2040): sealed test 75 right, 1 wrong of 83. The averaged reader has been live since 30 Dec.
- Numbers go by the person (spec 1860), with label cuts at handovers, leaps and crossings (2060/2110/2120/2250). On 126 random numbered moments on film, 2 were plainly wrong (29 Dec).
- With the kit read: 91% of our outfield looks numbered, 97% in the first 30 s.
- Decision 045: no numbers until a shirt is read. [memory numbers-by-person](~/.claude/projects/-Users-simon-Football-Memories/memory/numbers-by-person.md); [memory new-kit-learning](~/.claude/projects/-Users-simon-Football-Memories/memory/new-kit-learning.md); [memory kit-colour-is-not-the-kit](~/.claude/projects/-Users-simon-Football-Memories/memory/kit-colour-is-not-the-kit.md)
- Studley by eye (spec 1870): right and sure 77.4% to 84.3%, wrong and sure 0.5-0.6%.
- Spec 1810 (app `followNumbers.ts`): Studley 93.8% to 97.3% right; RCW v Stratford part 3 98.4% right, 0 wrong. [spec 1870](docs/todo/football-memories/1870-assists-balls-won-and-players-in-the-sidebar.md); [memory shirt-reader-from-match-video](~/.claude/projects/-Users-simon-Football-Memories/memory/shirt-reader-from-match-video.md)
- About 1 in 8 opponents' passes, shots and balls won are taken as ours (126 of 1,046). [spec 1870](docs/todo/football-memories/1870-assists-balls-won-and-players-in-the-sidebar.md)
- Owner principle (29 Dec): identity is number, looks and movement together, never the shirt number alone. [memory identity-three-things](~/.claude/projects/-Users-simon-Football-Memories/memory/identity-three-things.md) (index line)

**Team sides / rings**
- Live app and worker rules:
  - Kit learning, with keepers and officials excluded.
  - `squad_whose`/`filmSides` by the whole look (2130).
  - Ring rules: white in shade (2080), bystander weights (2140: Studley's "over nine reds" 27.7% to 1.2%), behind-goal waiters (2300, 71 of 72 on film), one ring per player at crossings (2330, 46 of 48).
- Remaining weak spot: Studley "not ours" is a coin toss in low sun. [memory whose-side](~/.claude/projects/-Users-simon-Football-Memories/memory/whose-side.md); [memory bystanders-keepers-light](~/.claude/projects/-Users-simon-Football-Memories/memory/bystanders-keepers-light.md); [memory ring-colours](~/.claude/projects/-Users-simon-Football-Memories/memory/ring-colours.md)
- Hudl kit finder by brightness (spec 2020): team right 40% to 64% of agreed moments. It has no live effect, because moments do not run on Hudl. [spec 2020](docs/todo/football-memories/2020-hudl-kits-by-brightness.md)

**Referee**
- Live trained weights (`refereeModel.ts`, spec 2090): held out, found 91% (old rule 69%), wrong 38 in 2,176. [memory referee-weights](~/.claude/projects/-Users-simon-Football-Memories/memory/referee-weights.md)
- Spec 2490: the referee is missing while visible in only about 1-3% of looks. [memory weakest-figures-round-2470](~/.claude/projects/-Users-simon-Football-Memories/memory/weakest-figures-round-2470.md)

**Match ratings by position**
- Live (spec 2550, 31 Dec; 2570 over all games; 2580 stored by the player-numbers service; 2600 copied to gateway Postgres). Visible only to admin and Lambro (decision 048).
- How the rating is worked out:
  1. Points per position for each counted moment (goal 6; assist 4; ball won 1.5 for defenders/midfielders, 1 for forwards; goals against -2 GK to 0 forwards; saves 2 for the GK).
  2. Times a reliability share from film checks (goals 0.92, shots 0.77, passes 0.72, saves 0.6, balls won 0.56, crosses 0.54; unchecked stats 0.5).
  3. Compared with position averages from the eight published matches, shrunk by minutes.
  4. 6.5 is average; clamped 5 to 10.
- Distance covered is left out.
- The format (5v5/7v7/...) is guessed from players seen together: 7v7 on seven matches, Studley asked. Kick-off positions are not checked on film.
- Tackles and interceptions are not in the rating (spec 2610 says to check them on film first). [spec 2550](docs/todo/football-memories/2550-match-ratings-by-position.md); [matchRating.ts](frontend/src/lib/matchRating.ts); [memory match-ratings-by-position](~/.claude/projects/-Users-simon-Football-Memories/memory/match-ratings-by-position.md)

**Physical metrics, heat maps, positional graphics**
- Live in library Player Stats (spec 1630): metres a minute (because nobody is followed all match), heat map, shot map, pass network, minutes.
- Top speed and sprints are rejected: 24-32 km/h for under-11s is tracking slip. Spec 1220 had first seen a 9.4 m/s jump, fixed to 4.9-7.6 m/s.
- The spec 1220 Video Lab players table has distance, top speed and sprints (5.5 m/s held 1 s, provisional) but is not on the match page. [spec 1630](docs/todo/football-memories/1630-player-stats-with-goals-names-and-graphics.md); [spec 1220](docs/todo/football-memories/1220-whole-match-player-identity.md)
- Decision 023 (open): whether the owner's corner corrections replace Veo's calibration for metres, distance and speed. [decision 023](docs/owner-decisions/023-veo-corrections-replace-veo-metres.md)

**Hudl runs (all kinds)**
- No live moments model on Hudl; the card says why (rule 80).
  - Spec 1380/2020 joint model, three whole Hudl matches: kind F1 0.38, team F1 0.24. Half of the moments called agree with Hudl's codings, and 3 in 10 coded moments are found.
- Every Hudl file in the library is a highlights reel (94 videos, none a whole match), so more data needs streaming. Decision 046 is open. [spec 2500](docs/todo/football-memories/2500-hudl-moments-this-round.md); [spec 2020](docs/todo/football-memories/2020-hudl-kits-by-brightness.md); [decision 046](docs/owner-decisions/046-more-whole-hudl-matches-for-hudl-moments.md)
- Hudl matches show the club's codings (goals, chances, on target, corners, throws, goal kicks, free kicks, fouls, possession, phases, player action labels) as the record. [rule 85](docs/system/rules/85-hudl-teaches-moments.md); [playerStats.ts](frontend/src/lib/playerStats.ts)

### Inferences
- Rough ranking of reliability today, best to worst:
  1. Goals and scorer; kick-offs; goal kicks (F1 about 0.85-0.93).
  2. Corners; out of play; shots; scorer on shots (about 0.73-0.83).
  3. Pass precision (72% on a shown-pass sample, but recall about 40%).
  4. Saves, balls won, crosses (54-60%).
  5. Free kicks, fouls, throw-ins (F1 0.34-0.56 against Veo, and Veo is itself weak for throw-ins).
  6. Tackles, interceptions, assists, chances made, thirds entries, possession %: not validated on film or against any truth.
- Per-player counts are low mostly because candidate generation misses real passes and gates multiply, not because identity is wrong.
- Most figures are measured on 8 to 30 matches from one club's fixtures, with assistant/subagent film readings as truth. Confidence intervals are wide, and in-sample figures (crosses 82%, published-match goal counts) flatter.

### Gaps
- No figure was found for penalty detection accuracy, thirds/box entries on Veo film, possession % against any truth, assists/chances on film beyond the spec 2590 12 of 16, or tackles/interceptions on film.
- The worker's own code (a separate repo, `~/Football-Video-Coordinator-730` and similar) was not read. Worker-side claims (`goal_judge`, `shot_judge`, `save_judge`, `restart_judge`, `strikers`, `namer`) rest on specs and memory notes.
- Whether Player Stats shows tackles and interceptions to every viewer or only Player Tags accounts was not confirmed in code.

## Q2. What each relevant spec concluded, and what was rejected and why (do not recommend again)

### Takeaway
A long list of ideas has already been measured and dropped. Across them the pattern is the same: wins on frames or held-out cards often did not survive end-to-end film checks. The levers left are more whole matches with labels, new measures (strike time from film, closer pictures), or sequence-level possession models, not thresholds, frame rate or off-the-shelf detectors.

### Cited Findings

**Moments model**
- Nothing beat v9:
  - Spec 1200: extra team-event matches, wider ball sightings, ball carry (0.711/0.632), highlight-only matches.
  - Spec 1280: whole Easington.
  - Spec 1290: whole-Cropredy retrain.
  - Spec 1320: 21st match.
  - Also tried: six randomised copies, hidden 128, 10,000 steps, weight decay, dropout, partner-support decode.
  - Training on Veo's ends scored worse (0.712/0.603).
  - The only lever named is more team-event matches. [memory match-moments-model](~/.claude/projects/-Users-simon-Football-Memories/memory/match-moments-model.md)
- A separate shot detector: F1 0.672 against the live 0.676, not kept (spec 1420). Fine-tuning T-DEED on about 300 shots was worse, and position/ball features added nothing (spec 1430). [spec 1420](docs/todo/football-memories/1420-goals-chances-on-target.md); [memory match-moments-model](~/.claude/projects/-Users-simon-Football-Memories/memory/match-moments-model.md)
- Goal weights retrained (spec 2540): best of nine variants 159 found / 9 false against the live 157 / 10. Variants that found Studley's goal added false ones. [spec 2540](docs/todo/football-memories/2540-own-stats-lead.md)
- Weights for whose goal at a join (spec 2280): 0 of 62 held out, because there are only 3 separate goals. Retry from about 20 goals. [spec 2280](docs/todo/football-memories/2280-a-goal-is-counted-once.md)

**Restarts and shots**
- Corners and throw-ins on film (spec 2030): no-go (reasons under Q1). [spec 2030](docs/todo/football-memories/2030-restarts-judged-on-film.md)
- Shot naming (spec 2670): other rule/network blends, a strike time from ball-chain points (too sparse at 3 fps), eight networks and the rule at the network's strike time were all no better (121-129 of 155). The next lever is more matches or a strike time read from the film. [memory who-shot](~/.claude/projects/-Users-simon-Football-Memories/memory/who-shot.md)
- Dropping clearances by who struck it (spec 2680): it loses more real shots than it removes. Do not retry without a new signal. [spec 2680](docs/todo/football-memories/2680-a-shot-belongs-to-the-end.md)
- Scorer (spec 2540):
  - Shirt reader 15 times a second round each shot: wrong reads.
  - Looks over the whole-pitch link: unprovable.
  - Picture holders cannot name a scorer: of 13 goals where somebody else held the ball, 8 showed the named scorer, 5 unclear, 0 anyone else. [spec 2540](docs/todo/football-memories/2540-own-stats-lead.md); [memory who-shot](~/.claude/projects/-Users-simon-Football-Memories/memory/who-shot.md)
- Never credit a passer just because nothing says the receiver was somebody else: one of five such goals was wrong on film (spec 2430). [memory assists-rule](~/.claude/projects/-Users-simon-Football-Memories/memory/assists-rule.md)

**Saves**
- Training T-DEED's temporal half on about 600 labels, UniSoccer and V-JEPA 2 all added nothing (spec 1450/1460). Listing only the surest barely helps (69% for the top 100). [spec 1450](docs/todo/football-memories/1450-saves-and-shots-faced.md); [spec 1460](docs/todo/football-memories/1460-saves-to-watch.md)

**Passes**
- Thresholds (passes from 3 m, reach 2.5 m, confirm in 2 checks, etc.) and soft/probabilistic counting do not help (specs 2610, 2620). The sum of probabilities matched the shown count (69 against 75). [spec 2610](docs/todo/football-memories/2610-counts-checked-and-tackles.md); [spec 2620](docs/todo/football-memories/2620-passes-on-film.md)
- The hand picture rule found half as many passes over whole matches (spec 2620).
- Gradient boosting and passer-only labels were no better than the linker nets. More film cards no longer help: "the measures, not the model, are the limit" (spec 2630). [spec 2630](docs/todo/football-memories/2630-passes-linked-in-the-picture.md)
- Refusing passes because the ball marker jumps was tried and dropped (spec 1530/1540). [memory who-did-what](~/.claude/projects/-Users-simon-Football-Memories/memory/who-did-what.md)
- Order-of-play / whole-sequence model for a different person (spec 2050): the data says nothing there (44 agree / 59 differ), so none was built. [spec 2050](docs/todo/football-memories/2050-who-had-the-ball-in-order.md)

**Ball**
- Ball height from picture size (judge AUC 0.83, but no help to passes or crosses), facing from `yolo26n-pose` (44% agreement, players about 84 px), a kick measure, cross weights (56 too few) and a Hudl gap filler were all measured and dropped (spec 2660). [memory held-ball-and-ball-measures](~/.claude/projects/-Users-simon-Football-Memories/memory/held-ball-and-ball-measures.md)
- Ball detector round A / ball-v3a (spec 2460): better ball placement (+4.7/100 on blind whole paths), but held back. Passes got worse on 72 cards; end to end 132 against 133 passes; balls won the same rate. Settled: do not propose again without a new reason. [memory held-ball-and-ball-measures](~/.claude/projects/-Users-simon-Football-Memories/memory/held-ball-and-ball-measures.md); [memory weakest-figures-round-2470](~/.claude/projects/-Users-simon-Football-Memories/memory/weakest-figures-round-2470.md)
- Outside ball models (spec 1510): gegen-detector (RF-DETR) won on frames, but its whole paths had 11 more wrong per 100. Not deployed. reco-yolo26s-football: no use. [memory outside-ball-models](~/.claude/projects/-Users-simon-Football-Memories/memory/outside-ball-models.md)
- Earlier ball trials: 2x zoom (more balls, no better tags), a motion ball model and zoomed panorama tiles (spec 1000), dropping static boxes (loses set-piece balls). [domain README](docs/system/domains/video-analytics/README.md) "Pitch analytics tags", "Ball trials"
- Frame rate (spec 2650): 5 and 10 fps gave no ball gain. 10 fps doubled fouls and took twice the time. Keep 3 fps; do not suggest higher rates as a ball fix. [memory frame-rate-trial](~/.claude/projects/-Users-simon-Football-Memories/memory/frame-rate-trial.md)

**Identity and sides**
- Naming a blank player by elimination (about 12 of 22 right) was dropped. So was holding a "not ours" look for a whole stretch, and hiding a pitch-link number that looks contradict (link right 15 of 20, looks 3). Moving a number change to the crossing was dropped too. [memory bystanders-keepers-light](~/.claude/projects/-Users-simon-Football-Memories/memory/bystanders-keepers-light.md); [memory whose-side](~/.claude/projects/-Users-simon-Football-Memories/memory/whose-side.md); [memory six-or-sixteen](~/.claude/projects/-Users-simon-Football-Memories/memory/six-or-sixteen.md); [memory numbers-by-person](~/.claude/projects/-Users-simon-Football-Memories/memory/numbers-by-person.md)
- Set aside for attribution (spec 1870): FOOTPASS/TAAD (weights not open), PARSeq jersey weights (non-commercial licence), SAM 3 and DINOv3 (no gain on small people for the time they take). [spec 1870](docs/todo/football-memories/1870-assists-balls-won-and-players-in-the-sidebar.md)

**Player stats and outside models**
- Top speed and sprints were rejected. Distance is excluded from ratings. [spec 1630](docs/todo/football-memories/1630-player-stats-with-goals-names-and-graphics.md); [spec 2550](docs/todo/football-memories/2550-match-ratings-by-position.md)
- No vertical export or music for reels (owner declined; never suggest again). [memory MEMORY.md index](~/.claude/projects/-Users-simon-Football-Memories/memory/MEMORY.md)
- The existing report "Football analytics accuracy tools" recommends leaving these alone:
  - WASB ball as downloaded; TrackNetV5, TOTNet, BlurBall.
  - Tackle/block spotting (the 2026 winner scored 0.12 and 0.35).
  - LLM-as-referee (47%); whistle detection.
  - Professional xG/xT/VAEP values at U11 9v9.
  - Moving to Core AI, or updating PnLCalib. [reports/Football analytics accuracy tools.md](reports/Football%20analytics%20accuracy%20tools.md)
- Of that report's "do first" items, most are since done:
  - Ball test frames: labelled by the assistant.
  - Hudl teams by brightness: spec 2020.
  - Restarts judged on the picture: spec 2030.
  - Credit from the whole sequence: partly, in specs 2050/2630/2640. [reports/Football analytics accuracy tools.md](reports/Football%20analytics%20accuracy%20tools.md)

**Still-open recommendations from prior reports**
- "Event attribution": decode possession as one legal sequence (PathCRF-style); name tracklets once with a probability over people; count with probabilities; learn from a human log; foot/body cues. [reports/Event attribution from amateur video.md](reports/Event%20attribution%20from%20amateur%20video.md)
- "Professional player evaluation": keep the 2550 framework, but value passes, carries and balls won by zone (xT-lite), and add carries, interceptions and clearances. [reports/Professional player evaluation for youth ratings.md](reports/Professional%20player%20evaluation%20for%20youth%20ratings.md)
- Spec 2610 "Next" lists the same four: a sequence possessor model taught from random blind cards, probabilistic track naming, zone-valued rating, and film-checking tackles and interceptions. [spec 2610](docs/todo/football-memories/2610-counts-checked-and-tackles.md)

### Inferences
- The counting approach was already tested on passes and did not help (spec 2610: the sum of probabilities is about equal to the shown count). So the report's "count with probabilities" should not be re-proposed as a pass fix on its own. It may still matter for multi-gate credits (pass, passer and receiver all required).
- A recurring methodological lesson: judge end-to-end on random blind film, not on frame scores, held-out candidate sets or counts. Several "wins" reversed (round A, gegen, whose-side 99.7% against film half, the 2620 pass recall).

### Gaps
- Spec 2670's own file was not read in full; its content here comes from the memory note and HANDOFF.
- Specs 2460 and 2490 were not read in full.

## Q3. Open owner decisions about metrics

### Takeaway
The metric-relevant open decisions are 046 (stream more whole Hudl matches to teach Hudl moments), 033 (whose individual stats carry names), 023 (whose calibration sets metres, distance and speed), 044 (hide the ball marker instead of guessing), 030 (gap-fill cost), 036 (which half Veo had right when it misses half-time) and 017 (re-read Hudl tags for full action counts). Recently answered: 047 (own stats lead), 048 (ratings visible to admin and Lambro), 045 (no numbers until a shirt is read), 042, and 022/025/027 (training matches).

### Cited Findings
- 046 (open, 31 Dec): may the admin helper stream about ten more whole U11 Hudl matches, read-only, to teach moments on Hudl? Until answered, nothing is read and moments stay off on Hudl. [decision 046](docs/owner-decisions/046-more-whole-hudl-matches-for-hudl-moments.md)
- 033 (open, 11 Dec): for whom do per-player stats carry a name (own child, whole team, ...)? [decision 033](docs/owner-decisions/033-whose-player-stats.md)
- 023 (open): do the owner's confirmed corners replace Veo's calibration for positions, distance and speed? [decision 023](docs/owner-decisions/023-veo-corrections-replace-veo-metres.md)
- 044 (open, 28 Dec): no marker instead of a usually-wrong guess?
  - On fresh film the guesses were 6 right and 37 wrong of 44. On 335 frames, showing nothing cuts wrong place from 21% to 13%.
  - Passes, shots and credits would not change. [decision 044](docs/owner-decisions/044-no-ball-shown-instead-of-a-guess.md)
- 030 (open): keep the gap-fill guess at about a fifth more analysis time. [decision 030](docs/owner-decisions/030-ball-gap-fill-cost.md)
- 036 (open, provisional default in use): which half's sides to trust when Veo misses half-time. [decision 036](docs/owner-decisions/036-which-half-veo-had-right.md)
- 017 (open): re-read all 296 Hudl matches' tags for full action counts. Before spec 830 each action was stored once per clip (Ipswich: 274 Passing labels, 59 counted). [decision 017](docs/owner-decisions/017-reread-tags-for-action-counts.md)
- 027 (answered 10 Dec) and memory: after Hudl's restriction on automated traffic (D-064), no new bulk Veo reads on the older yes. The default is no further Veo reads, which limits more Veo training matches. [memory match-moments-model](~/.claude/projects/-Users-simon-Football-Memories/memory/match-moments-model.md); [decision 027](docs/owner-decisions/027-more-veo-matches-beyond-the-cache.md)
- 047 (answered 31 Dec): rely on the app's own stats. 048 (answered 31 Dec): ratings for admin and Lambro with the working shown. [decision 047](docs/owner-decisions/047-own-stats-or-veos.md); [decision 048](docs/owner-decisions/048-who-sees-player-ratings.md)

### Inferences
- The two largest data levers (more whole Veo matches with team events, and whole Hudl matches) are both gated by owner decisions (027's effective default, and 046). A report recommending "more labelled matches" should name these decisions.

### Gaps
- Not every decision file (001-021) was read. The ones listed were chosen by title as metric-relevant.

## Q4. Data assets for training and evaluation

### Takeaway
The app has substantial but narrow evaluation assets:
- Veo team events for about 21 cached matches, Veo shots/goals for about 30-57 matches.
- 296 cached Hudl matches of club codings, but only highlight reels as video, plus 3-4 whole Hudl matches analysed.
- About 4,000+ blind film cards across passes, touches, shots, saves and restarts.
- 360 ball truth frames, referee/bystander/shirt labels, and one outside human log for four games.
Nearly all by-eye truth is assistant/subagent readings, not owner labels.

### Cited Findings

**Veo**
- Team events: 18 training matches / 106 windows / 3,602 events for v9; 21 cached team-event matches in all, none left unseen after Birmingham Rangers (spec 1320). [memory match-moments-model](~/.claude/projects/-Users-simon-Football-Memories/memory/match-moments-model.md)
- Shots: 940 Veo shots on 30 matches (spec 1440). Highlight-only matches can teach shots: "shot on goal" highlights equal SHOT events, but 29 of 36 have no whole-pitch video. [memory match-moments-model](~/.claude/projects/-Users-simon-Football-Memories/memory/match-moments-model.md)
- Goals: 57 Veo matches / 416 goals, used for goal spacing (spec 2280). [spec 2280](docs/todo/football-memories/2280-a-goal-is-counted-once.md)

**Hudl**
- Codings for 296 cached matches: on-target shares from 3,675 chances in 96 matches; save shares from 2,700 shots in 82 matches; phase clips and player action labels.
- Whole analysed Hudl matches: Stoke, Cardiff, Manchester City (West Brom's pitch fits wrong). The library's 94 Hudl videos are all highlight reels. [spec 1420](docs/todo/football-memories/1420-goals-chances-on-target.md); [spec 1450](docs/todo/football-memories/1450-saves-and-shots-faced.md); [spec 2020](docs/todo/football-memories/2020-hudl-kits-by-brightness.md); [spec 2500](docs/todo/football-memories/2500-hudl-moments-this-round.md); [memory match-moments-model](~/.claude/projects/-Users-simon-Football-Memories/memory/match-moments-model.md)

**Blind film cards (research folders outside git, because they show children)**

| Cards | Spec | Folder |
|---|---|---|
| 640 pass cards (74/80 two-reader agreement) | 2520 | `research/passes-2520` |
| 1,598 random four-second cards, 327 of our passes | 2620/2630 | `research/possession-2620` |
| 360 height/touch reads | 2660 | `research/possession-2620` |
| 456 cross / ball-won cards (59/76 agreement) | 2530 | `research/touch-2530` |
| 78 crosses and 80 balls won | 2470 | `research/credits-2470` |
| 334 shot cards | 2680 | `research/shotside-2680` |
| 597 shot clips for saves (61/76 agreement) | 1450/1460 | `research/saves-1450` |
| 104 + 42 restart moments | 2030 | `research/restarts-2030` |
| 122 round-A balls-won cards | 2661 | `research/roundA-2661` |

[spec 2520](docs/todo/football-memories/2520-passes-by-trained-weights.md); [spec 2630](docs/todo/football-memories/2630-passes-linked-in-the-picture.md); [spec 2530](docs/todo/football-memories/2530-crosses-and-balls-won-by-weights.md); [spec 2470](docs/todo/football-memories/2470-crosses-from-the-far-wing.md); [spec 2680](docs/todo/football-memories/2680-a-shot-belongs-to-the-end.md); [spec 1460](docs/todo/football-memories/1460-saves-to-watch.md); [spec 2030](docs/todo/football-memories/2030-restarts-judged-on-film.md); [HANDOFF](docs/HANDOFF.md)

**Other truth sets**
- Ball: 360 "Ball check (spec 1300)" frames with assistant by-eye answers (testing only, never training; 0 owner labels as of 23 Dec); 335 labelled frames cited in decision 044. [memory ball-truth-frames](~/.claude/projects/-Users-simon-Football-Memories/memory/ball-truth-frames.md); [memory outside-ball-models](~/.claude/projects/-Users-simon-Football-Memories/memory/outside-ball-models.md)
- Identity:
  - Referee labels (`research/referee-2090`) and bystander / not-playing labels (2140/2260).
  - Shirt by-eye truth per track (`research/ident-1720/reader/truth`) and the sealed new-kit exam (83 pictures).
  - Who-shot labels (`research/scorer-model`, `research/namer-2560`).
  - Joined-goal readings kept per match in `player-numbers/<match>.json` for future weights. [memory referee-weights](~/.claude/projects/-Users-simon-Football-Memories/memory/referee-weights.md); [memory shirt-reader-from-match-video](~/.claude/projects/-Users-simon-Football-Memories/memory/shirt-reader-from-match-video.md); [memory new-kit-learning](~/.claude/projects/-Users-simon-Football-Memories/memory/new-kit-learning.md); [memory who-shot](~/.claude/projects/-Users-simon-Football-Memories/memory/who-shot.md); [spec 2280](docs/todo/football-memories/2280-a-goal-is-counted-once.md)
- Outside human log: an outside stats service's person-logged events for four shared games (Stratford, Easington, Cropredy, Leamington), kept in `research/counts-2610/truth.json`, never in git. Its definitions are unpublished and its figures are not always consistent, so it is a yardstick for scale, not truth. [spec 2610](docs/todo/football-memories/2610-counts-checked-and-tackles.md)
- Owner labels:
  - Owner "same player?" answers in spec 1220 runs (50 checks) and owner kit/keeper labels in the Lab.
  - Owner answers on positions and format in Player Tags (spec 2550).
  - There is nowhere in Video Lab to mark who shot, so the weights do not teach themselves from owner input. [spec 1220](docs/todo/football-memories/1220-whole-match-player-identity.md); [memory who-shot](~/.claude/projects/-Users-simon-Football-Memories/memory/who-shot.md)

### Inferences
- The asset base is broad in kinds but thin in matches: 8 published analysed matches for most player-level checks, about 21-30 for event-level ones. Several specs (crosses, one-goal weights, Hudl moments) explicitly stopped for lack of examples, not lack of method.
- No analysed match is fully hand-tagged by a person for all events. The outside log covers only four games, at summary-count level.

### Gaps
- Exact current counts of referee, bystander and shirt label sets were not gathered.
- Whether the 360 ball frames have since gained owner labels is unknown: the last note says 0 as of 23 Dec.
