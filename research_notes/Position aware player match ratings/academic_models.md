# Academic and industry action-value models (VAEP, xT, OBV, g+, plus-minus/RAPM) and how they treat positions

Research date: 2026-12-31. Sources were fetched where possible. Where a fetch only reached an abstract, this is said in the text.

## How does each model value an action, and what data does it need?

### Takeaway
All the leading models (VAEP, OBV, g+) value an action as the change in a game-state value. That value is P(score soon) minus P(concede soon), and the models learn it from event data with x/y start and end locations. xT is the exception. It is a lookup table over a pitch grid that values only ball progression (successful passes and carries), using start and end zones. Plus-minus/RAPM needs no action locations at all: only who was on the pitch, and outcomes per stint or per possession.

### Cited Findings
**VAEP (Decroos, Bransen, Van Haaren, Davis; arXiv Feb 2018, KDD 2019)**
- The paper presents a framework that values any on-ball action by its effect on the game outcome, taking context into account. Summing action values gives each player's offensive and defensive contribution. The paper's examples are scouting and playing-style work on the 2016/17 and 2017/18 European top leagues. Published at KDD 2019, DOI 10.1145/3292500.3330758. [arXiv 1802.07127](https://arxiv.org/abs/1802.07127)
- Game state value V(S_i) = P_score(S_i) - P_concede(S_i). These are the probabilities that the team in possession scores, or concedes, within the next k actions (10 in the description). A state is the last 3 actions. [socceraction docs](https://socceraction.readthedocs.io/en/latest/documentation/valuing_actions/vaep.html)
- Action value: V_VAEP(a_i) = ΔP_score - ΔP_concede, where each Δ is the change from S_{i-1} to S_i. An action that lowers the chance of conceding (for example an interception) gets positive value through the subtracted term. [socceraction docs](https://socceraction.readthedocs.io/en/latest/documentation/valuing_actions/vaep.html)
- Features: action type, result, body part, time, start and end x/y, distance and angle to goal, time and space deltas between consecutive actions, and the score. There are two gradient-boosted binary classifiers, one for scoring and one for conceding. Events are converted to the SPADL format first. [socceraction docs](https://socceraction.readthedocs.io/en/latest/documentation/valuing_actions/vaep.html)
- Atomic-SPADL splits a pass into the pass and its receipt, so the receiver gets credit. KU Leuven say this reduces how much shots dominate VAEP rankings and makes ratings more stable. [search summary of KU Leuven DTAI blog; not fetched directly](https://dtai.cs.kuleuven.be/sports/blog/exploring-how-vaep-values-actions)

**Expected Threat, xT (Karun Singh blog; analyses 2017/18 PL, about Dec 2018, no date on the post)**
- The pitch is a 16x12 grid (192 zones). xT(z) = s_z * g_z + m_z * Σ T(z→z') xT(z'), where s is P(shoot), g is P(goal given a shot), m is P(move), and T is the move-transition matrix. It is solved iteratively from 0, and 4 to 5 iterations are enough. After n iterations, the value is the probability of scoring within n actions. [Karun Singh](https://karun.in/blog/expected-threat.html)
- Only successful passes and dribbles are credited: the value is xT(end) - xT(start). The model is path-independent and has no conceding side. Singh notes that unsuccessful moves could be added at the cost of extra complexity. [Karun Singh](https://karun.in/blog/expected-threat.html)
- KU Leuven call xT a "ball-progression model" that values only zone-to-zone moves (passes, dribbles, crosses). VAEP's continuous game state lets it value tackles, interceptions and recoveries. [Van Roy et al., AAAI-20 Workshop on AI in Team Sports, via DTAI blog summary](https://dtai.cs.kuleuven.be/sports/blog/valuing-on-the-ball-actions-in-soccer-a-critical-comparison-of-xt-and-vaep); [full text PDF](https://lirias.kuleuven.be/retrieve/558069)
- StatsBomb's own comparison says xT is trained only on goals scored and ignores the change in the chance of conceding. [search summary of Hudl StatsBomb xT explainer](https://statsbomb.com/?p=101117)

**On-Ball Value, OBV (StatsBomb/Hudl, 16 Sep 2021)**
- OBV is a possession-state value model with two separate models, Goals For and Goals Against. It is trained on StatsBomb xG rather than raw goals, which reduces variance and class imbalance. [Hudl StatsBomb](https://www.hudl.com/blog/introducing-on-ball-value-obv)
- Features: x/y, distance and angle to goal, set play or open play, whether the action was under pressure, and body part. Possession history is deliberately left out, so team strength does not leak into the value. [Hudl StatsBomb](https://www.hudl.com/blog/introducing-on-ball-value-obv)
- OBV values passes, carries, dribbles, shots, defensive actions, and goalkeeper saves, claims, sweeping and distribution. Pass receivers get no direct credit: their value shows up in their next action. [Hudl StatsBomb](https://www.hudl.com/blog/introducing-on-ball-value-obv)

**Goals Added, g+ (American Soccer Analysis; launched Apr/May 2020)**
- Touches fall into six groups: shooting, receiving, passing, dribbling, interrupting (tackles, interceptions, blocks, clearances, recoveries, contested headers) and fouling. [ASA](https://www.americansocceranalysis.com/what-are-goals-added)
- The model is XGBoost. Possession value is the xG for the rest of the possession minus the opponent's xG on their next possession, so it covers two possessions. An action's g+ is the change in that value. Features: x/y, a penalty-box flag, the action's number in the chain, the prior action type, long ball/cross/through-ball/header flags, restart type with the number of actions since the restart, and vertical and horizontal possession velocity. [ASA deep dive, 4 May 2020](https://americansocceranalysis.com/home/2020/5/4/goals-added-deep-dive-methodology)
- A completed pass is split by xPass: the passer gets xPass% of the value and the receiver gets the rest. For a failed pass, the passer bears the xPass% share of the loss. A shooter gets the shot's xG minus the pre-shot value, whatever the result (no credit for finishing). Penalty takers get 0, and the player who wins the penalty gets 0.10. [ASA deep dive](https://americansocceranalysis.com/home/2020/5/4/goals-added-deep-dive-methodology)
- KU Leuven's comparison: g+ regresses on xG while VAEP classifies goal-in-next-10. g+ uses 2 prior actions plus possession features, VAEP uses 3. In 2019 MLS passing (players with 900+ minutes), 8 of the top 10 were the same in both. [DTAI blog, 15 May 2020](https://dtai.cs.kuleuven.be/sports/blog/our-thoughts-on-american-soccer-analysis'-g+-metric)

**Plus-minus / RAPM**
- Kharrat, López Peña and McHale adapted APM to football. Goal difference is too sparse a target, so they introduced xG plus-minus (xGPM) and expected-points plus-minus (xPPM). The working paper was on arXiv June 2017 and published in EJOR 283(2):726-736, 2020. [arXiv 1706.04943](https://ar5iv.arxiv.org/html/1706.04943); [EconPapers](https://econpapers.repec.org/RePEc:eee:ejores:v:283:y:2020:i:2:p:726-736)
- Hvattum (2020), "Offensive and defensive plus-minus player ratings for soccer", splits the rating into an attacking and a defending part (seen in the search listing only, not read). [HiMolde](https://himolde.brage.unit.no/himolde-xmlui/handle/11250/3031900)
- Bajons and Hornik (arXiv 2407.17832, Aug 2024) model RAPM over possession sequences. The response is whether the possession ends in a goal (1.3% do). Each player gets two columns: direct on-ball involvement, and on-field status (+1 attacking, -1 defending). They compare ridge, group lasso, exclusive lasso and generalized lasso. The data are La Liga 2017/18 from the public Figshare event data: 53,233 possessions and 556 players. [arXiv 2407.17832](https://arxiv.org/html/2407.17832v2)

### Inferences
- VAEP, g+ and OBV are the same idea. They differ in the target (goal-in-k vs. xG over 2 possessions vs. xG), in how credit is shared (receiver or not), and in features (pressure flag, possession history). Any of them needs x/y on every action.
- xT needs only start and end zones, and its credit is limited to successful progression. It is the cheapest model, but it has no defensive side.

### Gaps
- The OBV white paper (model class, horizon) was not reached. Only the blog was read.
- The VAEP paper PDF could not be parsed here, so its exact per-90 rating rule and minutes threshold are not confirmed from the paper itself.

## How do the models treat defenders and goalkeepers, and what fixes exist?

### Takeaway
On-ball models credit defenders only for on-ball defensive events. Those events get value from the drop in the chance of conceding. Off-ball defending (positioning, marking, pressing that makes no event) is invisible without tracking data. The fixes so far are counterfactual "what did it prevent" models (DAxT), splitting the conceding side out (OBV's Goals Against model), plus-minus terms for being on the pitch, and comparing players with the average at their own position.

### Cited Findings
- g+ credits a defensive action with the possession value that the failed attacking action lost. Example: a tackle that takes the value from about +0.005 to 0 earns +0.005. Clearances earn value even without a turnover (example +0.010). [ASA deep dive](https://americansocceranalysis.com/home/2020/5/4/goals-added-deep-dive-methodology)
- The g+ deep dive gives no specific goalkeeper method, only that keeper and centre-back distribution could be judged later. A separate "Goals Added for Goalkeepers" article exists but was not read. [ASA deep dive](https://americansocceranalysis.com/home/2020/5/4/goals-added-deep-dive-methodology); [ASA](https://www.americansocceranalysis.com/what-are-goals-added)
- OBV includes goalkeeping actions (saves, claims, sweeping, distribution) and defensive actions. Its separate Goals Against model is there to split attacking and defending contributions. StatsBomb say off-ball movement is "very challenging to quantify with event-level data". [Hudl StatsBomb](https://www.hudl.com/blog/introducing-on-ball-value-obv)
- DAxT (Merhej, Beal, Matthews, Ramchurn; KDD 2021, DOI 10.1145/3447548.3467090) argues that defensive actions mostly stop things from happening, so models that value what follows an action (xG, xT, VAEP, EPV) undervalue them. It values tackles and interceptions by the threat they stopped. A neural net takes the xT and x/y of the 2 previous successful moving actions and predicts the xT of the next event. Clearances are not valued directly. Their xT is used as a feature instead. [arXiv 2106.01786](https://ar5iv.labs.arxiv.org/html/2106.01786)
- DAxT defender score: interception value, tackle value and clearance xT are each scaled 0-100, then Sc = ((IV + TV + CxT)/3 + PxT)/4. Players are ranked separately as CB, FB and DM. Inclusion needed more than 100 interceptions and more than 50 tackles. The data were 760 PL matches (2017/18 and 2018/19, StatsBomb). Test MAE was 0.016 against 0.0267 for a predict-zero baseline. The correlation between predicted and actual values was weak (r = 0.0985). The defender score correlated with market value at r = 0.533. The authors say counterattacks are undervalued and that off-ball defending needs tracking data. [arXiv 2106.01786](https://ar5iv.labs.arxiv.org/html/2106.01786)
- In possession RAPM, the on-field (off-ball) term loads higher for defenders and the involvement term higher for attackers. This gives defenders credit without any events. [arXiv 2407.17832](https://arxiv.org/html/2407.17832v2)
- Raw g+ favours strikers. A failed pass records no intended target, so a forward is never penalised for failing to get open, while receiving in the box earns a lot. [ASA, Jan 2021](https://www.americansocceranalysis.com/home/2021/1/4/mvp-positions-and-the-problem-with-usage-in-soccer)

### Inferences
- If a model has only a scoring side (xT), or rewards receiving, its raw totals rank attackers above defenders by construction. Comparing across positions needs either a conceding side or a positional baseline.
- Goalkeeper value in event models comes mostly from shot-stopping (xG faced against goals conceded) and distribution. None of the sources read gives a full keeper action-value method.

### Gaps
- Not covered: StatsBomb's goalkeeper OBV details, ASA's goalkeeper g+ article, and newer tracking-based defensive models (for example EPV-based defending, or "DEFCON"-style models). No primary source was fetched for them.

## How are action values turned into per-match or per-90 scores, and compared across positions?

### Takeaway
The common practice is to sum action values, then quote per-90 (OBV, VAEP) or per-96 (ASA) rates. Positions are compared by ranking within a position group (OBV, DAxT) or by subtracting the average at the player's position, weighted by the share of minutes played there (g+ "above average"). The position label matters a great deal. Nobody in the sources uses z-scores formally, but within-position ranking is the standard.

### Cited Findings
- OBV is shown per 90. It can be split by event type, filtered by position to compare players in the same role, or summed for the team. [Hudl StatsBomb](https://www.hudl.com/blog/introducing-on-ball-value-obv)
- g+ "above average" compares each player with an average value for their position, weighted by how the player's minutes are spread across positions. [ASA deep dive](https://americansocceranalysis.com/home/2020/5/4/goals-added-deep-dive-methodology); ASA's launch ranked players by total g+ against the average player at their position. [search summary, ASA roundtable](https://americansocceranalysis.com/home/2020/5/13/goals-added-recap-and-roundtable)
- ASA groups positions as FB, CB, DM, CM, AM, W and ST, taken from the listed formation. Pozuelo was labelled a striker in a 4-4-1-1, so he ranked 223rd above average (+0.08 a season) despite leading MLS in key passes (68) and passes into the box (82). ASA proposed value-based usage measures ("g+ burden", share of the team's burden) and efficiency against usage. [ASA, 4 Jan 2021](https://www.americansocceranalysis.com/home/2021/1/4/mvp-positions-and-the-problem-with-usage-in-soccer)
- ASA's earlier Points Above Replacement set replacement level from MLS players on base salaries of $67,000 or less. For leagues without salary data, it used the average of the bottom three teams. [search summary, ASA 2019](https://www.americansocceranalysis.com/home/2019/1/11/points-above-replacement)
- DAxT ranks within CB, FB and DM using per-action averages and volume thresholds, not per 90. Normalising for team possession is left as future work. [arXiv 2106.01786](https://ar5iv.labs.arxiv.org/html/2106.01786)
- RAPM group lasso shrinks players towards a position group (FW, MF, DF, GK, separately for involvement and on-field terms). Ridge and group-lasso ratings correlate at 0.7 or more within positions. [arXiv 2407.17832](https://arxiv.org/html/2407.17832v2)

### Inferences
- Rating a player per match across positions comes down to: per-90 value minus the mean for the player's role, divided by that role's spread (or shown as a percentile within the role). Role labels should come from where the player actually played in that match, not the listed formation. This avoids the Pozuelo failure.
- Team possession share distorts volume stats for defenders (more defending when the team has less of the ball). DAxT names this as future work. Possession-adjusted defensive counts are the usual industry fix, but no source for that was fetched.

### Gaps
- No primary source was found for possession-adjusted defensive metrics, or for formal z-score or percentile methods (for example StatsBomb radars or FBref percentiles).

## What data quality and sample size do the models need? Is there evidence on sensitivity to event errors?

### Takeaway
There is little direct evidence. Goals are rare, so models are trained on xG targets (OBV, g+, xGPM) to cut variance. Season-level samples (about 900 minutes or more) are the usual threshold for comparisons. One match is a very noisy sample. Human-coded Opta data show high inter-operator reliability. No study found measures how VAEP or xT respond to event-data errors.

### Cited Findings
- OBV trains on xG rather than goals to reduce variance and class imbalance. [Hudl StatsBomb](https://www.hudl.com/blog/introducing-on-ball-value-obv)
- In plus-minus, goal difference is too sparse a target. xG and expected-points targets work better. [Kharrat et al.](https://ar5iv.arxiv.org/html/1706.04943) Only 1.3% of possessions end in a goal. [Bajons and Hornik](https://arxiv.org/html/2407.17832v2)
- g+ team-season figures correlate 0.93 with xG. Middle-third g+ difference over the first 17 games correlated 0.39 with goal difference in the next 17 (147 team-seasons). That is not significantly better than xG's 0.33. Finishing regresses strongly from year to year, so shooters get no credit for finishing. [ASA deep dive](https://americansocceranalysis.com/home/2020/5/4/goals-added-deep-dive-methodology)
- The KU Leuven/ASA comparison used players with 900+ minutes. [DTAI blog](https://dtai.cs.kuleuven.be/sports/blog/our-thoughts-on-american-soccer-analysis'-g+-metric) A practitioner post also uses a 900-minute threshold. It notes that year-to-year correlations assume stable ability, which understates reliability. [X and Football, Substack; secondary](https://xandfootball.substack.com/p/whats-the-impact-of-team-specific)
- Franks et al. propose "stability" (same thing measured across seasons) and "discrimination" (separates players within a season) as meta-metrics for any player metric. [arXiv 1609.09830](https://www.arxiv.org/pdf/1609.09830)
- The handball VAEP adaptation reports within-season r of at least 0.98 and cross-season r of at least 0.96. The authors credit the much higher action volume in handball than in football, and found that normalising by playing time improved stability. This suggests football VAEP is noisier. [arXiv 2608.12926, search summary](https://arxiv.org/pdf/2608.12926)
- Opta inter-operator reliability (Liu, Hopkins, Gómez, Molinuevo 2013, IJPAS 13(3):803-821): two operator teams coded one La Liga match. Goalkeeper actions had kappa 0.92 and 0.86. Outfield player actions had ICC 0.88 to 1.00. [VU repository](https://vuir.vu.edu.au/id/eprint/37042); [Frontiers 2019 citing it](https://www.frontiersin.org/articles/10.3389/fpsyg.2019.01339/full)
- Bajons and Hornik used one season and gave no analysis of how much data stability needs. [arXiv 2407.17832](https://arxiv.org/html/2407.17832v2)

### Inferences
- A one-match rating from sparse events will be dominated by noise. Shrinking it towards the role mean (as in RAPM ridge or group lasso) or using a long-run prior is the principled fix.
- Automatically detected events have far larger error rates than trained human coders (ICC 0.88 or more). Any per-event value inherits those errors directly. Counting fewer, more reliable event types is safer than a full possession-value model.

### Gaps
- No study was found on how errors in event type, location or player attribution move VAEP, xT, OBV or g+ outputs.
- No published minimum minutes for stable per-90 VAEP or OBV was confirmed from a primary source.

## Which ideas transfer to sparse, automatically detected events without accurate x/y?

### Takeaway
The parts that transfer are the framework, not the trained models. Value an event by the change in P(score) minus P(concede). Use xG-style expected targets rather than goals. Credit a shot with its xG, not the result. Split pass credit between passer and receiver. Value a ball won by the threat it stopped. Compare each player with the average at their role, by minutes. All of these work with coarse zones (an xT-style grid) or even fixed values per event type. Full VAEP, OBV or g+ need an x/y and a type for every action, which sparse detection does not provide.

### Cited Findings
- xT needs only the start and end zone of a move. Grid resolution can be lowered to fit the data available. [Karun Singh](https://karun.in/blog/expected-threat.html)
- g+ gives fixed values to some events (a won penalty is 0.10, penalty taker gets 0) and credits shots with xG only, independent of the result. [ASA deep dive](https://americansocceranalysis.com/home/2020/5/4/goals-added-deep-dive-methodology)
- DAxT values a ball won by the predicted threat of what the opponent was doing just before it, from the previous 2 actions. [arXiv 2106.01786](https://ar5iv.labs.arxiv.org/html/2106.01786)
- Plus-minus needs only who was on the pitch and outcomes. The possession version adds on-ball involvement flags. [arXiv 2407.17832](https://arxiv.org/html/2407.17832v2); [Kharrat et al.](https://ar5iv.arxiv.org/html/1706.04943)
- Positional baselines weighted by minutes, and careful position labels. [ASA deep dive](https://americansocceranalysis.com/home/2020/5/4/goals-added-deep-dive-methodology); [ASA 2021](https://www.americansocceranalysis.com/home/2021/1/4/mvp-positions-and-the-problem-with-usage-in-soccer)

### Inferences
- A practical scheme for goals, shots, passes, balls won, crosses and saves:
  - shot: its xG, or a fixed per-zone value if no xG is available
  - goal: no bonus beyond the shot value, following g+
  - assist and chance: a share of the shot's xG
  - pass and cross: an xT difference on a coarse grid (third of the pitch × channel) if rough zones are known, otherwise a small constant
  - ball won: a zone-based threat stopped, or a constant weighted by pitch third
  - save: xG faced minus goals conceded
- Then per-90 per role, minus the role mean (or a within-role percentile), shrunk towards the mean for low minutes.
- Plus-minus is not viable for a few youth matches: there are too few goals and stints.
- Off-ball defenders and goalkeepers will stay under-measured. Show their ratings with lower confidence, or against their own role only.

### Gaps
- No source validates any of these simplified schemes on automatically detected, low-precision event data. Every model above was built on professional human-coded data (Opta, StatsBomb, Wyscout). The transfer is an inference, not a tested result.
