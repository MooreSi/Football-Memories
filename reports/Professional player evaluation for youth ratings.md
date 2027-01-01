# Professional player evaluation, translated to U11 7v7 from one panoramic camera

Researched 1 January 2027. This report builds on [Position aware player match ratings.md](Position%20aware%20player%20match%20ratings.md), the design behind spec 2550 (`frontend/src/lib/matchRating.ts`). That report covered consumer ratings, explanation and shrinkage in depth. This one adds possession-value models and how feasible they are on noisy CV data, defensive and tracking metrics, youth assessment practice and attribution and sample-size limits. It ends with a recommended per-position KPI set and a rating method, including per-event weights.

## 1. Event-based ratings (WhoScored, SofaScore, FotMob, Opta)

All consumer ratings share one skeleton: a fixed baseline, moved up and down by weighted events during the match. None publishes its weights.

- **SofaScore** starts every player at **6.5** on a 3 to 10 scale. It updates about 60 times a match, gives the first rating after 10 minutes, and a 10 comes up about once in 3,000 performances. Named positives include goals, assists, big chances created, last-man tackles, clearances off the line and diving saves. Named negatives include red cards, own goals, errors leading to a goal, missed big chances, unsuccessful dribbles and lost challenges ([SofaScore corporate](https://corporate.sofascore.com/about/rating)). The 2025 rebuild groups actions into shooting, passing, dribbling, defending and goalkeeping, and values "progressive or riskier passes" above safe backward ones ([SofaScore](https://www.sofascore.com/news/sofascore-rating-breakdown-what-goes-into-calculations)). The algorithm is the same for every player "with some smaller exceptions depending on the player position" ([SofaScore help](https://sofascore.helpscoutdocs.com/article/50-sofascore-statistical-ratings-explained)).
- **WhoScored** starts at **6.0**, according to secondary sources ([Footyroom](https://footyroom.co/articles/whoscored-and-sofascore-the-main-resources-for-player-ratings-669e5b1cf6cd5044b86e6193)). In an interview, a co-founder said the weighting depends on position and that the team result plays a part ([Danny Page Q&A](https://medium.com/@dannypage/q-a-about-whoscored-ratings-160eebbbbccf); that page refused automated fetches here, so this comes from a search snippet and the earlier report).
- **FotMob** says it uses more than 300 Opta statistics per player per match, and credits a passer for the quality of the pass whether or not it is converted ([FotMob FAQ](https://fotmob.com/faq), per search snippet). No baseline is published.
- **Opta Player Ratings** (Stats Perform) use 100+ metrics in six subcomponents: shooting, passing, possession, defending, attacking and goalkeeping. Each subcomponent is weighted by the player's position in that match. The scores are turned into z-scores and rescaled to **20 to 100**, not 0 to 10 ([The Analyst](https://theanalyst.com/na/2023/07/introducing-opta-player-ratings-premier-league-star-players-in-2022-23/)). Opta Points is a separate fantasy-style score built from 19 data points ([Stats Perform](https://www.statsperform.com/opta-points/)).

For our purposes the lessons are:

1. An anonymous game sits at the baseline, so doing little is "average", not zero.
2. One-off decisive events (goals, errors, red cards) move the number more than volume does.
3. Position enters through which events count and through comparison with the same role.
4. The vendors admit an attacking bias.

## 2. Possession-value models

| Model | What it values | Inputs | Crediting | Open source |
|---|---|---|---|---|
| **xT**, Karun Singh | Value of each zone on a 16x12 grid: P(shoot) x P(goal) plus P(move) x value of the next zone, solved in 4-5 iterations | Start and end x/y, action type; successful moves only in the basic form | Pass or carry = xT(end) - xT(start). Failed actions are ignored. No defensive side | [Blog](https://karun.in/blog/expected-threat.html); xT in [socceraction](https://socceraction.readthedocs.io/en/latest/documentation/valuing_actions/xT.html) |
| **VAEP**, Decroos et al. | V(state) = P(score in next 10 actions) - P(concede in next 10) | SPADL actions: type, result, body part, start/end x/y, time, previous two actions, score | Action value = ΔP_score - ΔP_concede, so defensive actions earn by lowering P_concede. Two gradient-boosted classifiers | [Paper](https://arxiv.org/abs/1802.07127); [socceraction VAEP](https://socceraction.readthedocs.io/en/latest/documentation/valuing_actions/vaep.html) |
| **OBV**, StatsBomb/Hudl | Separate Goals For and Goals Against models, trained on xG rather than goals | Location, distance and angle to goal, set play or open play, under pressure, body part. Possession history is excluded on purpose | Passes, carries, dribbles, shots, defensive and GK actions. **Receivers get no direct credit** | Proprietary ([Hudl](https://www.hudl.com/blog/introducing-on-ball-value-obv)) |
| **EPV**, Fernández, Bornn, Cervone | Instantaneous expected value of the possession, decomposed into pass, drive and shot components | **Full tracking data** (all 22 players), with neural-net pass surfaces | Any action, including options not taken | Paper only ([arXiv 2011.09426](https://arxiv.org/abs/2011.09426); [Sloan](https://www.sloansportsconference.com/research-papers/decomposing-the-immeasurable-sport-a-deep-learning-expected-possession-value-framework-for-soccer)) |
| **g+**, American Soccer Analysis | Own expected goals on this possession minus the opponent's on their next, a two-possession horizon | XGBoost on x/y, a box flag, action number in the chain, previous action, set-piece flags, possession velocity | Pass value split by xPass: **passer gets xPass% and receiver the rest**. Interruptions (tackles, interceptions, clearances, recoveries) get the value the failed attack lost. Shooters get xG minus the pre-shot value, whatever the result. Players are compared with their position average | [Methodology](https://americansocceranalysis.com/home/2020/5/4/goals-added-deep-dive-methodology) |

**Feasibility with noisy single-camera CV data:**

- **xT is the only one we can use almost as published.** It needs only the zone where a completed pass or carry starts and ends, and it tolerates positional error of a few metres when the grid is coarse. Its weak points are that it ignores failures and has no defensive side. We also cannot fit it on our own data: a handful of matches holds too few shots and goals to learn zone values. The practical route is to take a published grid, map it onto proportional pitch coordinates, coarsen it to about 6x4 zones for a 7v7 pitch and normalise it. The ordering of zones (central and near goal is worth most) transfers. Absolute values do not, because youth conversion rates and pitch sizes differ. Treat this as an assumption to check against our own shot and goal locations.
- **VAEP and g+** need a dependable ordered action stream, with type, result and location for every action, plus a large training set. Sensitivity to data errors is documented. A 2026 paper found 18.8% of K League events logically inconsistent, and showed that cleaning them "significantly improves the robustness" of VAEP ([VERSA, arXiv 2601.21981](https://arxiv.org/abs/2601.21981)). A single-camera youth pipeline that misses and misattributes events at measured rates of 25-45% (see the app's film checks) would feed these models broken sequences. What we can take from them is their **crediting rules**, not the models themselves.
- **OBV** is proprietary and trained on StatsBomb's professional data.
- **EPV** needs tracking of all 22 players of professional quality. Not feasible.

## 3. Defensive evaluation

- **Counting stats** are tackles won, interceptions, ball recoveries, duels won, blocks and clearances. StatsBomb's founding argument was that raw tackles and interceptions mostly measure opportunity, so it introduced **possession-adjusted (PAdj)** versions, which scale them by the opponent's share of possession ([StatsBomb](https://blogarchive.statsbomb.com/articles/soccer/introducing-possession-adjusted-player-stats/); [Wyscout glossary](https://dataglossary.wyscout.com/p_adj/)). Critics note that PAdj can inflate players on low-possession teams ([Ben Griffis](https://northerngoals.substack.com/p/questioning-possession-adjusting)). Hudl later added Defensive Action OBV and a "DefR" metric to cover PAdj's blind spots ([Hudl radars 2023](https://www.hudl.com/blog/new-statsbomb-radars-2023-update); [DefR](https://www.hudl.com/blog/defensive-responsibility-defr-statsbomb)).
- **Pressures** (closing down a ball carrier) are human-coded by StatsBomb, or derived from tracking as the distance to the carrier and the closing speed. From a panoramic camera, a proxy is possible: our player within about 2-3 m of the carrier and approaching. It would be noisy, and it is not recommended for a rating until it has been checked on film.
- **Threat-prevented models** value a tackle or interception by the threat it stopped, not by what happened next. DAxT ranks defenders by role this way ([arXiv 2106.01786](https://arxiv.org/abs/2106.01786)). This is the right idea for "ball won" in our pipeline: weight it by where it happened.
- **Off-ball defending** (positioning, cover, marking) is invisible in event data. Tracking-based **pitch control** (Spearman's physics model, open implementation in [LaurieOnTracking](https://github.com/Friends-of-Tracking-Data-FoTD/LaurieOnTracking)) estimates which team controls each part of the pitch. In principle it credits a defender for space denied. In practice it needs steady positions for all players and calibrated speeds. Our pipeline loses players through crossings and occlusion, so pitch control is for research, not for ratings of children.
- **Team goals against while on the pitch** is crude, but it is the one solid defensive outcome we can measure. Wyscout and FPL both use it for defenders and keepers. Keep its weight small.

## 4. Tracking-data physical and off-ball metrics

Professional providers report total distance, high-speed running and sprints. SkillCorner uses 20-25 km/h for high-speed running and above 25 km/h for sprints, and requires 0.7 s above 20 km/h for a run to count ([SkillCorner](https://skillcorner.com/blog/game-intelligence-off-ball-run-types); [CIES](https://football-observatory.com/IMG/sites/mr/mr88/en/)). SkillCorner also classifies off-ball runs into ten types (run in behind, overlap, underlap, coming short, dropping off, pulling wide, pulling half-space, support, run ahead, cross receiver), and calls a run "dangerous" when its xT reaches 2% or more ([SkillCorner run types PDF](https://skillcorner.com/hubfs/Game%20Intelligence_Off-Ball%20Runs.pdf?hsLang=en)).

For U11s:

- **Absolute speed thresholds are misleading.** In English academies, U9 and U10 squads covered about 178-219 m of high-speed running per hour, against 487-553 m/h for U11-U16. **Earlier maturers covered more distance and more high-speed running** than later maturers ([Bath research portal](https://researchportal.bath.ac.uk/en/publications/maturity-associated-differences-in-match-running-performance-in-e/)). Relative age and maturation bias selection even before puberty ([PMC9857589](https://pmc.ncbi.nlm.nih.gov/articles/PMC9857589)). Distance and top speed therefore partly measure birth month and growth. Leave them out of the rating, as spec 2550 already does. Show them at most as a personal trend against the child's own previous matches.
- **Camera-derived distance is biased.** The earlier report cites an independent study that found commercial CV distance totals out by -21.8% to +24.3% across providers.
- **Off-ball runs** are meaningful in principle: a winger's runs in behind, a striker's movement to receive. In practice they depend on reliable tracking of unoccluded players. A simple, feasible proxy is **receptions in the final third or the box**, which records a run that the ball actually found.
- **Positioning** (average position, heatmap) is useful as context and for spotting position switches. It is not a quality score.

## 5. How youth players are actually assessed

- The **FA Four Corner Model** (technical/tactical, physical, psychological, social) is the English framework. No corner is judged in isolation ([The FA](https://www.thefa.com/learning/coaching/the-fas-4-corner-model)). Academy practice through EPPP measures the physical corner objectively (fitness tests, anthropometry) and judges the technical, tactical and psycho-social corners subjectively. Practitioners rate psychological factors highest ([PMC9611883](https://pmc.ncbi.nlm.nih.gov/articles/pmc9611883)). **A CV rating covers only part of one corner** (technical/tactical outcomes on the ball) and should say so.
- **Results culture is discouraged.** The FA bans publishing results and league tables from U7 to U11 ([The FA](https://www.thefa.com/news/2015/dec/09/fa-reiterates-youth-league-results-position-091215)). U10-U11 play 7v7 with at most 50 minutes per game, according to current England Football guidance ([England Football U10-11](https://www.englandfootball.com/play/youth-football/Youth-Club-Football/U10-11)). Older rules put U11 at 9v9, so the format has to be detected per match, as the app already does.
- **Volumes are small.** England Football counted **37 touches per outfielder** in a 20-minute U9 7v7 game, with the ball in play 55% of the time ([England Football](https://learn.englandfootball.com/articles/resources/2022/Why-you-should-try-7-a-side-football)). An FA study of girls' talent-pathway formats reported about 55 chances to receive per outfielder over 80 minutes of 7v7 ([FA community](https://community.thefa.com/coaching/b/insights-analysis-blogs/posts/returns-from-different-game-formats---talent-development-girls), per search snippet). Over a 50-60 minute game, a busy central player may have about 80-120 touches, but shots, tackles and crosses stay in single digits.
- **Professional scouting uses percentile radars per position.** StatsBomb's radars show each stat as a percentile against players in the same position, with positions given different stat sets ([StatsBomb radars](https://blogarchive.statsbomb.com/articles/soccer/understanding-statsbomb-radars/)). Wyscout's index uses different stat lists per role: centre-backs on defensive duels, loose balls and interceptions; wingers on dribbles, crosses and key passes ([Wyscout](https://dataglossary.wyscout.com/wyscout_index/)).

Position-specific KPIs at youth level, combining the sources:

- **Centre-back:** balls won and interceptions (most in our own half), clearances from the box, accurate passes out from the back, goals against while on.
- **Winger:** successful dribbles, progressive carries, crosses and cut-backs, chances created, receptions in the final third, shots.
- **Striker:** shots and shot quality (zone), goals, receptions in the box, lay-offs and assists, regains in the attacking third (high press).

## 6. Uncertain attribution and minimum counts

- **Professional data** is human-coded, with reported reliability around kappa 0.86-0.92 ([Liu et al. 2013](https://vuir.vu.edu.au/id/eprint/37042), via the earlier report). Vendors do not publish per-stat error rates, and Veo lets users reassign events without stating accuracy.
- **Only counting what is sure** gives undercounts, but unbiased ones within each stat, provided the comparison population comes from the same detector. This is why spec 2550 compares each player with position averages built from the app's own matches.
- **Per-event probability crediting.** If the pipeline emits a calibrated probability that player X made an event, the expected-value way to credit it is p x points. Events below about p = 0.5 are credited to the team. This generalises the per-stat reliability multiplier already in `matchRating.ts`, and it needs calibration against the film checks.
- **Sample size.** For a Poisson count with mean n, the relative standard error is 1/sqrt(n). Resolving a ±20% difference (roughly a 7.0 against a 7.5 game) needs about 25 events; ±30% needs about 11. Rough rules follow:
  - Passes (dozens per game) can be read per match.
  - Balls won, receptions and carries (5-15) can be read per match only as broad bands.
  - Shots, crosses, dribbles, chances and assists (0-5) need **about 3-5 matches** before a per-player rate means anything.
  - Show raw counts for single matches. Show rates and percentiles only after at least 150-200 minutes at the position, a youth equivalent of the professional practice of cutting samples below 900 minutes.

## 7. Recommendation

### 8.1 Keep the spec 2550 framework; change what the points measure

The current design is sound and matches professional practice:

- Position-specific points, in the Opta and Wyscout way.
- A reliability multiplier.
- Comparison against the position and format average, in the g+ way.
- Shrinkage by minutes.
- A 6.5 baseline, in the SofaScore way.
- A 5-10 clamp.

The upgrade is to replace flat per-event points for passes, carries and balls won with **location-valued points (xT-lite)**. This is the main lesson of the possession-value literature, and the only one we can use on our data. It also brings in the three events the pipeline can emit but the rating does not yet use: **carries, interceptions and clearances**.

### 8.2 Zone values

Divide the pitch, in proportional coordinates attacking left to right, into 6 lengthwise bands by 4 widthwise lanes (about 9 x 9 m on a 55 x 37 m 7v7 pitch). Assign each zone a threat value Z from 0 to 1, taken from Karun Singh's published xT grid, averaged into the coarse cells and normalised so the best cell (central, nearest goal) is 1.0. Indicatively:

- Own third: about 0.02
- Middle third: 0.05-0.10
- Attacking third, wide: 0.15-0.25
- Attacking third, central, outside the box: 0.35
- Central box area: 0.6-1.0

Check the grid against our own shot locations before use. Let ΔZ = max(0, Z_end - Z_start).

### 8.3 Per-event points (before the position z-score)

| Event (credited only when the player is sure) | Points | Notes |
|---|---|---|
| Goal | 6 | As now; scorer reliability 0.92 |
| Shot | 0.5 + 3 x Z_shot | Shot value counts whatever the result (g+); replace Z_shot with a zone xG fitted on our own shots once there are about 300 |
| Shot on target (extra) | 0.5 | As now, once checked on film |
| Assist | 4 | As now |
| Chance created (pass leading to a shot) | 1 + 2 x Z_shot | Credits pass quality, not the finish (FotMob) |
| Completed pass | 0.05 + 2 x ΔZ | A safe sideways pass earns about 0.05; a pass from midfield into the box about 1.2 |
| Pass received | 0.03 + 0.5 x Z_reception | The receiver's share (g+); rewards getting open in dangerous areas |
| Carry (at least 5 m with the ball) | 2 x ΔZ | Nothing for carries that do not progress |
| Dribble (beat a player, kept the ball) | 0.5 + 2 x ΔZ | A failed dribble is -0.25, only if the loss is attributed as sure |
| Cross (into the box) | 0.25; completed to a teammate 0.75 | As now, rough (0.54) |
| Ball won / tackle won | 1.0 x M | M = 1.5 in the defensive third, 1.0 in the middle, 1.25 in the attacking third (threat stopped, plus high turnover) |
| Interception | 0.8 x M | Same multiplier |
| Clearance | 0.3; 0.5 from our own box | Small, because about half of clearances are net-positive in g+ |
| Save | 1 + 3 x Z_shot | Harder shots from closer in are worth more |
| Team goal for / against while on | As now (for 0.25-0.5; against -2 GK, -1.5 CB, -1 FB, -0.5 MF, 0 W/ST) | |

Because each player is compared with the position average, these points do not need separate values per position for the location-valued rows. A centre-back's forward pass already moves him further from his own average than a midfielder's. Keep the existing `JOB` lists. Move carries into full-back, midfielder and winger, interceptions and clearances into centre-back and full-back, and dribbles into winger and striker. Each new stat enters at **"Not checked yet" with the ±0.5 cap** until a blind film-card check measures its precision, as the rules already require.

### 8.4 Per-position KPIs to show beside the rating (7v7)

| Position | Headline KPIs (per match count; percentile only after 150+ minutes) |
|---|---|
| Goalkeeper | Saves (zone-weighted), goals against while on, passes completed, distribution into the middle third |
| Centre-back / defender | Balls won + interceptions (defensive-third share), clearances, passes completed and progressive passes, goals against while on |
| Full-back | Balls won, progressive carries, crosses, passes received in the attacking half, goals against while on |
| Midfielder | Passes completed, progressive passes (ΔZ sum), balls won + interceptions, chances created, receptions between the lines (middle-to-attacking third) |
| Winger | Dribbles, progressive carries, crosses, chances created, final-third receptions, shots |
| Striker | Shots and shot value, goals, box receptions, assists, balls won in the attacking third |

Leave distance, top speed and sprints out of the rating and the headline KPIs. Show them only as a child's own trend.

### 8.5 Reliability rules

- Credit the player only when attribution is sure. With calibrated probabilities, credit p x points and send p < 0.5 to the team.
- Single-match view: raw counts plus the rating, with the words "one match" shown.
- Percentile radar: at least 150-200 minutes at the position, compared with the app's own same-position, same-format player-matches, and at least about 30 of those.
- Rating shrinkage: keep HALF_MINUTES = 30.
- Never compare against figures logged outside the app, such as Veo's.

Open for the owner (record in docs/owner-decisions): whether the zone values are borrowed from the published xT grid or held back until our own shot data can fit them. **Safe default: borrow, labelled provisional.**

## Sources not reachable

- The Danny Page WhoScored Q&A (403).
- The KU Leuven Atomic-SPADL blog (404).
- The FA game-format study pages (empty when fetched); their figures above come from search snippets.
