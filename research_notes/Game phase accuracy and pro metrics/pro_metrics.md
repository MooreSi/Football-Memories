# Pro metrics and frameworks, and which survive noisy amateur/youth tracking

Scope note: 21 tool calls (searches plus fetches). Two primary pages returned 404 (KU Leuven's xT vs VAEP blog post and Karun Singh's original xT post), so some xT/VAEP details rest on secondary sources. Items marked "[domain knowledge, unverified here]" come from general knowledge of the field and were not checked against a source in this session. Treat them as leads, not facts.

## 1. Possession-value models (xT, VAEP, OBV, EPV, g+): data needs and feasibility with approximate events

### Takeaway
xT needs only ball start and end locations for passes and carries plus shot outcomes, so it is the most feasible with approximate events. VAEP and g+ need a typed, located event stream with action context. OBV is proprietary and trained on Hudl StatsBomb's own xG. EPV and pitch control need full tracking of all 22 players and are the least robust to missing players and identity switches.

### Cited Findings
- There are two data families for valuing actions: event stream data and optical tracking data. Event data is more limited but far more widely available. — [KU Leuven xT vs VAEP paper (Lirias)](https://lirias.kuleuven.be/retrieve/558069)
- **xT** values game states only by the ball's location. It is typically built on limited event data and ignores context such as pressure. — [Lirias paper](https://lirias.kuleuven.be/retrieve/558069); [Hudl: possession value models explained](https://www.hudl.com/blog/possession-value-models-explained)
- xT divides the pitch into zones valued by how likely a goal is from each, and credits passes and carries for moving the ball between zones. It values no defensive actions and no shots. — [Hudl](https://www.hudl.com/blog/possession-value-models-explained)
- xT is built from per-zone move probability, shot probability and shot conversion rate. It can be framed as a Markov chain and solved as a linear system. — [metricgate](https://metricgate.com/docs/expected-threat-xt-soccer/); [Soccermatics Markov chain lesson](https://soccermatics.readthedocs.io/en/main/gallery/lesson4/plot_MarkovChain.html)
- Date conflict: Hudl's explainer says Singh introduced xT in 2018, but a 2021 paper cites Singh's post as 2019. — [Hudl](https://www.hudl.com/blog/possession-value-models-explained); [arXiv 2104.03252](https://arxiv.org/pdf/2104.03252)
- **VAEP** is action-based. It values a broader set of actions and uses action and game context, with a gradient-boosted classifier. Its features include the three preceding actions, which is shown to introduce team-strength bias into player ratings. — [Lirias paper](https://lirias.kuleuven.be/retrieve/558069)
- **EPV** estimates the probability of scoring or conceding the next goal from a given moment. It is usually built on tracking data, and one implementation combines several neural-network sub-models. — [Overmeer et al., EPV benchmark (arXiv 2502.02565)](https://arxiv.org/html/2502.02565v1)
- **OBV** (StatsBomb, 2021) values all actions, including defensive and goalkeeping actions. — [Lirias paper](https://lirias.kuleuven.be/retrieve/558069)
- OBV is trained on Hudl StatsBomb xG and has separate Goals For and Goals Against components, so losing the ball carries a cost. It deliberately leaves out possession-history features because they correlate with team strength. Its exact details are commercial and not published. — [Hudl](https://www.hudl.com/blog/possession-value-models-explained); [Lirias](https://lirias.kuleuven.be/retrieve/558069)
- **Stats Perform PV** (2019) estimates the chance that the possessing team scores in the next 10 seconds. It is trained on goals rather than xG, which raises variance and class imbalance, and it ignores the chance of conceding. — [Hudl](https://www.hudl.com/blog/possession-value-models-explained)
- **g+** (American Soccer Analysis) uses professional event-stream data and a representation similar to Atomic-SPADL, which separates an action from its result. A regression model predicts the xG of the possession. Features cover the two prior actions plus possession-level information, and a pass's credit is split between passer and receiver by expected completion. Predicting possession xG gives about ten times more non-zero training examples than predicting goals, which probably means less data is needed. KU Leuven flags a leakage risk if the xG model and the estimators share training data. — [KU Leuven DTAI on g+](https://dtai.cs.kuleuven.be/sports/blog/our-thoughts-on-american-soccer-analysis'-g+-metric)
- Goals are rare: about 2.7 goals arise from the roughly 2000 actions in a match. The models are rarely compared directly, and feature choice has a large effect on performance. — [Lirias](https://lirias.kuleuven.be/retrieve/558069)

### Inferences
- For this app, xT is the realistic first possession-value model. It needs only the start and end zones of passes and carries, which the app already half-produces (passes, crosses, the pitch map). A coarse grid tolerates position error of several metres.
- Training xT on the app's own matches hits the sparsity problem above, because there are few goals per match. Two options follow: use a published pro xT grid (check its licence first), or train on shot xG rather than goals, as OBV and g+ do.
- VAEP and g+ need action types and success flags. The app's passes (which judge about 72% right on film per memory notes) would feed errors straight into player credit. VAEP's team-strength bias matters even more in youth leagues with large gaps between teams.
- EPV and pitch control need every player's position, velocity and team at all times. With missing players off-camera and identity switches, they are the least reliable. Team labels matter more than identities here, so they may be possible if rings and team assignment are good, but not for player credit.

### Gaps
- Original xT post (grid size, reportedly 12x8, and training data) not retrieved (404). Not confirmed.
- No source found on any possession-value model validated on amateur or youth data.

## 2. Team metrics: definitions, data needs, robustness

### Takeaway
Many team metrics use only event types and locations with team labels (PPDA, field tilt, final-third and box entries, progressive passes). Others need team-level positions rather than identities (compactness, width, length, line height). Both groups suit noisy tracking far better than individual counts. Packing, line-breaking passes and pitch control need all opponents located at the moment of the pass.

### Cited Findings
- **PPDA**: passes the opponent is allowed before the team makes a defensive action (tackle, interception, foul), counted in attacking areas. It indicates pressing intensity. — [Stats Perform: how we measure pressure](https://www.statsperform.com/resource/how-we-measure-pressure/); [StatsBomb](https://statsbomb.com/?p=49912)
- PPDA's main limitation is that territorial dominance alone can make it low. — [Premier League: PPDA explained](https://www.premierleague.com/news/4250153)
- **Field tilt**: a team's final-third passes divided by both teams' final-third passes. Territory partly confounds PPDA. — [Stats Perform](https://www.statsperform.com/resource/how-we-measure-pressure/)
- **Counterpressing**: StatsBomb counts pressures applied within 5 s of a turnover. A counterpressure regain is a turnover won back within 5 s of a player counterpressing. In an early Premier League sample, 0.47 of open-play possessions came under pressure within 5 s, but teams regained the ball within 5 s only about 2.5 times per game. These are dated launch-era figures. — [StatsBomb blog archive: counter-pressing](https://blogarchive.statsbomb.com/articles/soccer/how-statsbomb-data-helps-measure-counter-pressing/)
- A tracking-based "pressing intensity" metric exists as an alternative to event-based pressure tagging. — [arXiv 2501.04712](https://arxiv.org/html/2501.04712v1)
- **Progressive pass** (FBref/Opta, per a secondary source): a completed pass that moves the ball at least 10 yards closer to the opponent's goal than its furthest point in the last six passes, or any completed pass into the penalty area. **Progressive carry**: similar, and carries ending in the defending half do not count. In 2023 FBref changed progression to be measured against the opponent's goal line, which raised counts. Definitions differ between sources. — [Sports Reference blog 2023](https://www.sports-reference.com/blog/2023/02/fbref-progressive-carries-back-on-fbref-and-tweak-to-dribble-take-ons/); [Statsultra](https://statsultra.com/?p=5112)
- **Shot-creating actions (SCA)**: the two last offensive actions before a shot, which can be live-ball passes, dead-ball passes, successful dribbles, shots leading to another shot, or being fouled. Goal-creating actions are the same for shots that are goals. — [Statsultra/FBref summary](https://statsultra.com/?p=5112); [FBref advanced stats blog 2020](https://www.sports-reference.com/blog/2020/04/goal-creation-possession-passing-and-more-advanced-stats-on-fbref/trackback/)
- **Packing** (Impect, Reinartz and Hegeler): counts opponents bypassed between the ball and the goal by a pass or dribble. Passer and receiver each get credit for the opponents bypassed. Counting only defenders bypassed raised the correlation with results to 0.6 (Reinartz). At Euro 2016, the team with more defenders bypassed won 34 of 51 games, drew 14 and lost 3. Sources are 2016 to 2018. — [ESPN](https://www.espn.com/soccer/story/_/id/37452677/stefan-reinartz-new-metric-packing-helps-us-understand-effective-passing); [basicthinking](https://basicthinking.de/blog/2017/07/17/stefan-reinartz-impect)
- There is an open-source approximation of packing. — [Football-packing docs](https://samirak93.github.io/Football-packing/docs/html/misc/disclaimer.html)
- **Pitch control** (Spearman): the Potential Pitch Control Field gives the probability that each player controls the ball at every location. It underpins Off-Ball Scoring Opportunity (OBSO, Sloan 2018 "Beyond Expected Goals"), which credits off-ball movement. Sources disagree on whether the data was 58 matches of Hudl tracking or event data, and on the introduction date (2016 Opta Forum, 2017, or 2018). — [SMGT432 lecture slides](https://saberpowers.github.io/teaching/smgt432/lecture/tracking/slides.pdf); [OBSO paper](https://salabufmg.github.io/assets/pdf/papers/obso.pdf); [Dop thesis](https://staff.science.uva.nl/a.visser/education/masterProjects/Thesis_Ramon_Dop_MsDS.pdf)
- **Team shape**: the team centroid is the mean x and y of the players. Surface area describes the team's playing space and the stretch index its dispersion. — [Systematic review, PMC7084353](https://pmc.ncbi.nlm.nih.gov/articles/PMC7084353/)
- In youth play, the stretch index is greater in older age categories (13 to 18, small effect). Older players show higher area per team and stretch index. Length-to-width ratio and centroid distance are useful tactical measures in youth small-sided games. The opposing formation changes surface area and stretch index in 7-a-side. — [PMC12127938](https://pmc.ncbi.nlm.nih.gov/articles/PMC12127938); [Hanze: length, width and centroid distance in youth football](https://research.hanze.nl/en/publications/length-width-and-centroid-distance-as-measures-of-teams-tactical-/); [PLOS One 0295787](https://dx.doi.org/10.1371/journal.pone.0295787)

### Inferences
- **Most robust to a missing ball and identity switches** are team aggregates: centroid, width, length, surface area, defensive line height (the deepest outfield player, or the mean of the back line), the distance between the teams' centroids, and territory (the share of time the ball or the play is in each third). A team median changes little when one player is mislabelled or missing for a few seconds. They need team labels (rings), not shirt numbers.
- **Moderately robust** are event-based team counts with coarse locations: field tilt, final-third entries, box entries, possession share, and PPDA. They need possession changes and pass locations. Errors in individual passes average out over a match, but a wrong possession team directly biases them. High turnovers and regains within 5 s need accurate turnover times and locations, and a missing ball breaks them.
- **Fragile** are packing, line-breaking passes and pitch control or OBSO. They need all opponents located at the moment of the pass, and off-camera players undercount bypassed opponents. Individual player credit in SCA or xA inherits errors in passer and receiver identity.
- xA / expected assists [domain knowledge, unverified here]: the xG of the shot a pass led to, credited to the passer. It is feasible once shots have xG and the last pass is linked, which is close to the app's existing "chances".
- Pass networks [domain knowledge, unverified here]: average positions plus pass counts between player pairs. They need identities, so they suit team or role nodes better than individual shirts under identity switches.

### Gaps
- Impect's current exact packing rules (which "lines" count, how pass success is judged) were not found in a recent primary source.
- No source quantifies how each team metric degrades with missing players or ID switches. The robustness ranking above is inferred.

## 3. Physical metrics from tracking, youth thresholds, single-camera accuracy

### Takeaway
Total distance agrees reasonably across systems. High-speed distance, sprints and accelerations carry large errors even for professional systems, and broadcast or single-view systems can be off by more than 20% even on total distance. Youth needs age-adjusted thresholds, which are much lower than the senior ~5.5 m/s HSR line. For a single panoramic amateur camera, report total distance and possibly top-speed bands with caution, and treat sprint counts as rough.

### Cited Findings
- Senior bands commonly used: running about 4 to 5.5 m/s, HSR 5.5 to 7 m/s, sprint above 7 m/s. Adult cutoffs undercount high-speed efforts in young players. — [Search summary of youth threshold literature, incl. Harkness-Armstrong et al.](https://repository.essex.ac.uk/33411/)
- Youth (elite female U14/U16) thresholds: HSR ≥3.00 m/s, VHSR ≥4.83 m/s, sprint ≥5.76 m/s. Age group and position influenced the thresholds, and youth thresholds produced greater high-speed distances than senior ones (moderate to large effects). Harkness-Armstrong, Till, Datson and Emmonds, *Science and Medicine in Football* 2022, 6(5):581-588. — [Essex repository](https://repository.essex.ac.uk/33411/)
- Other approaches: zones from each age group's mean 10 m flying speed, or individual thresholds from maximal aerobic speed, anaerobic speed reserve and maximal sprint speed. A vendor suggests percentages of each player's own max speed (commercial source, less rigorous). — [MMU repository](https://e-space.mmu.ac.uk/633654); [STATSports case study](https://statsports.com/article/monitoring-high-speed-running-demands-in-youth-soccer-players-absolute-or-individualised-thresholds-a-case-study)
- SkillCorner (broadcast tracking) defines HSR as 20 to 25 km/h held for at least 0.7 s, and sprint as above 25 km/h held for at least 0.7 s. Other providers use >19.8 or >21 km/h, so thresholds must match before comparing. — [SkillCorner blog](https://landing.skillcorner.com/articles/how-do-physical-outputs-change-throughout-the-world-cup); [Football Observatory](https://football-observatory.com/IMG/sites/mr/mr68/en/); [arXiv 2204.02313](https://arxiv.org/pdf/2204.02313.pdf)
- Broadcast AI tracking against TRACAB Gen5 (2026 study, three providers, World Cup 2022 match): position RMSE 1.68 to 16.39 m, speed RMSE 0.34 to 2.38 m/s, total distance bias -21.8% to +24.3% across providers. Broadcast cameras do not keep full-field coverage. — [Journal of Sports Analytics 2026](https://journals.sagepub.com/doi/10.1177/22150218261445834); [arXiv 2508.19477](https://arxiv.org/pdf/2508.19477v1)
- TRACAB Gen4 (single-view camera architecture) against Gen5: low-speed distance differed by -19.41 ± 13.24%, high-speed distance by 8.94 ± 9.49%. — [PMC7064167](https://pmc.ncbi.nlm.nih.gov/articles/PMC7064167)
- GPS against multi-camera video in official matches: CV below 5% for total distance, distance per minute, average and max speed, walking and jogging. CV 9 to 15% for running, intense running and sprinting. — [PMC6687125](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6687125/)
- Against a motion-capture reference, every technology deviated by more than 40% on high-speed distance. Comparing across technologies needs caution. — [Linke et al., PMC6056042](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6056042)
- Mediacoach (video-based, LaLiga) validation exists. — [PMC6806213](https://pmc.ncbi.nlm.nih.gov/articles/PMC6806213/)

### Inferences
- The app runs at 3 fps (per project notes). At that rate, speed from position differences is noisy, and 0.7 s minimum-duration sprint rules cover only 2 to 3 samples. Accelerations (second differences) will be dominated by noise. Smoothing (for example a Kalman filter) and duration rules are essential.
- Identity switches split or merge distance between players. Per-player distance is only as good as the track-to-person link. Team total distance is more robust.
- For youth, use thresholds relative to the age group or the player's own peak (for example an HSR line near 3 to 4 m/s for U11 to U14) rather than senior 5.5 m/s. Label the values as estimates.
- Recommended display: total distance (with an error caveat), minutes at high intensity in bands, and top speed as a band rather than a precise km/h figure.

### Gaps
- No direct validation found for single amateur panoramic cameras (Veo-type) against GPS.
- No published thresholds found for boys U9 to U12 in this session.
- The SkillCorner participation in the 2026 validation study was not confirmed.

## 4. Role and position detection from tracking

### Takeaway
The standard method is Bialkowski et al. (2014): assign each player a unique role each frame or window, with roles learned from the data, giving formation and role labels that let players be compared by role rather than by shirt. SoccerCPD (2022) adds detection of formation and role changes.

### Cited Findings
- Bialkowski et al., ICDM 2014, analysed a full season of professional tracking (about 400 million data points). It uses a role-based representation that updates each player's role at every frame, with roles learned through minimum-entropy data partitioning, to detect and visualise formations. — [Caltech record](https://authors.library.caltech.edu/79274/); [Disney Research](https://la.disneyresearch.com/publication/large-scale-analysis-of-soccer-matches-using-spatiotemporal-tracking-data/)
- SoccerCPD (Kim et al., 2022) notes that Bialkowski assumes a constant formation and adds change-point detection for formation and role changes. — [arXiv 2206.10926](https://web3.arxiv.org/pdf/2206.10926v1)

### Inferences
- Role assignment fits this app's noisy tracking well. It assigns roles to whoever is present in each window (via the Hungarian algorithm on team-relative positions [domain knowledge, unverified here]), so it needs no stable identity. It makes "per role" stats possible even when shirt numbers are missing, and can feed the existing ratings by position.
- For 7v7 and 9v9 youth formats, the role templates must be learned per format. Half-pitch youth games (see project notes) need coordinates in the pitch that was actually used.

### Gaps
- Not checked: any application of role assignment to youth small-sided formats or to partial tracking (players off-camera).

## 5. Scouting frameworks and platform displays

### Takeaway
Youth scouting in England is organised around the FA Four Corner Model (technical, tactical, physical, psychological/social). FIFA publishes a four-corner profile template and an in/out of possession variant. Club templates are bespoke. Data platforms show per-90, possession-adjusted metrics as percentiles against positional peers on radars.

### Cited Findings
- The FA Four Corner Model is a framework for coaching children and youth players to develop all-round abilities. Its corners are technical/tactical, physical, psychological and social. — [The FA](https://www.thefa.com/bootroom/resources/coaching/the-fas-4-corner-model); [Analyisport](https://analyisport.com/?p=4449)
- FIFA's Talent Identification Guide Module 2 offers a player profile template in four corners (technical, tactical, physical, psychosocial) and an in/out of possession alternative. FIFA stresses that there is no one-size-fits-all template. — [FIFA TDS Module 2](https://fifatrainingcentre.com/media/native/community-area-document/talent-identification-guide-module-2-four-corner-model-edit.pdf); [FIFA TI guide](https://www.fifatrainingcentre.com/media/native/resources/fifa-tds-talent-identification-guide.pdf)
- Clubs generally use a tried-and-tested bespoke template with set criteria. — [Scouta: creating scout reports that work](https://scouta.substack.com/p/creating-scout-reports-that-work)
- Example commercial scout report: a detailed skills assessment with the four-corner breakdown at the end. — [PlayerScout sample](https://playerscout.co.uk/wp-content/uploads/2020/09/PlayerScout_Scoutreportexample.pdf)
- StatsBomb radars: all metrics per 90, defensive metrics possession-adjusted, and preloaded templates for five outfield positions (centre back, full back, midfielder, AM/winger, striker). Percentiles come from positional populations in the big-5 leagues over several seasons and are updated roughly yearly. — [Understanding StatsBomb Radars](https://blogarchive.statsbomb.com/articles/soccer/understanding-statsbomb-radars/); [What is a radar?](https://statsbomb.com/?p=57434); [Hudl 2023 radar update](https://www.hudl.com/blog/new-statsbomb-radars-2023-update)
- Minimum minutes: no StatsBomb cutoff was found. DataMB uses 1000 league minutes by season's end. — [DataMB guide](https://datamb.football/guide)
- Hudl StatsBomb has launched physical metrics. — [Hudl blog](https://www.hudl.com/blog/hudl-statsbomb-physical-metrics-launch)
- In scouting and opposition reports, keywords structure the report. — [PFSA](https://thepfsa.co.uk/opposition-scouting-using-keywords-in-your-report/)

### Inferences
- The app's data maps mainly to the technical corner (passes, shots, crosses) and the physical corner (distance, speed). Tactical can be partly covered by positions, role heatmaps, line height and off-ball distance to team shape. Psychological/social cannot be measured from tracking. It fits the Four Corner structure to leave that to a coach's notes.
- Percentiles against positional peers need a peer population. For one family's library this means percentiles against the player's own history, or against the same team's players in the same role, not league-wide.
- Per-90 rates with small minutes are unstable. Per-match youth figures need shrinkage or a minimum-minutes rule.

### Gaps
- No public FA-branded or EPPP scouting template found. The EPPP performance clock and Academy Player Development documentation were not retrieved this session.

## 6. What youth coaches find useful from video; development vs results

### Takeaway
The literature is mostly elite-academy English youth football. It supports delayed, selective, coach-led video feedback. It gives little evidence that particular numeric metrics drive development, and none found for grassroots specifically.

### Cited Findings
- Groom, Cushion and Nelson (2011) built a grounded theory from 14 English youth coaches with more than 3 years' use of video performance analysis. — [Hull repository](https://hull-repository.worktribe.com/output/462608); [Groom thesis 2012](https://dspace.lboro.ac.uk/2134/13020)
- Most players preferred a delay of 24 to 48 hours before video feedback (Wright et al. 2016). — [UCLan](https://clok.uclan.ac.uk/15896/1/Wright%20et%20al%20(2016).pdf)
- Elite youth players' and coaches' views of the psychological factors in video feedback ("no place to hide"). — [Loughborough](https://repository.lboro.ac.uk/articles/No_place_to_hide_Football_players_and_coaches_perceptions_of_the_psychological_factors_influencing_video_feedback/9621413/files/17269163.pdf)
- Coach behaviour during video feedback in junior elite settings was studied through observation of 22 sessions plus stimulated recall. — [UCLan 33855](https://clok.uclan.ac.uk/33855/1/33855%20authors-Video%20feedback-Coach%20behaviour-June%20%2720.pdf)
- A longitudinal youth-coach programme changed coaches' knowledge of post-match video feedback, with gaps between desired and actual delivery. — [Raya-Castellano et al. 2021](https://researchonline.ljmu.ac.uk/id/eprint/15492/1/Raya-Castellano%20et%20al.%2C%202021.pdf)

### Inferences
- For a family memories app, the most defensible "development" outputs are clips of the player's own actions by phase (in possession, out of possession, transitions), involvement counts such as touches and time near the ball, and trends over the season. They are better than win-linked outcome metrics or ratings that invite comparison.
- The 24 to 48 h delay preference supports post-match summaries rather than real-time figures.

### Gaps
- No grassroots-specific studies found on which metrics coaches value. No evidence found linking any specific metric to long-term youth development.

## 7. Catalogue by game phase with feasibility for this app

### Takeaway
Ranked by robustness to missing ball and identity switches: team shape and territory (high), then team event aggregates (medium), then individual event credits and possession value (medium-low), then packing, pitch control and per-player high-speed metrics (low).

### Cited Findings
- Definitions and sources for each item are cited in sections 1 to 5 above.

### Inferences
Format: metric | data | noise robustness | youth fit. "Have" = the app already has something close (per the task brief).

**In possession / build-up**
- Possession % (time or pass share) | events with team | medium-high | good
- Field tilt | pass locations and team | medium-high | good
- Progressive passes and carries (10 yd / last six passes rule) | pass and carry start and end | medium | good, but the yard rules need scaling to small pitches
- Final-third entries, box entries | ball path and team | medium | good
- Pass network (by role) | passes plus identity or role | low by shirt, medium by role | good with role nodes
- Packing / line-breaking passes | all opponents' positions at the pass | low | limited value in 7v7
- xT added per player | pass and carry zones | medium for team, low-medium per player | good, and interpretable

**Chance creation**
- xG (implied by shots; have shots) | shot location, body part, pressure | medium | good
- xA / key passes (have chances and assists) | last pass linked to shot xG | medium-low | good
- Shot-creating actions | two actions before a shot | low-medium (identity) | fine
- OBSO / space creation | full tracking plus pitch control | low | research only

**Out of possession / defending**
- PPDA | opponent passes and defensive actions in a zone | medium | good, needs a zone rule for the pitch size
- Defensive line height | back-line positions per frame | high | good
- Compactness (length, width, surface area, stretch index) | team positions | high | good, and validated in youth SSG research
- Balls won (have) | possession change plus player | medium | good
- Pressures / pressing intensity | distance and closing speed to carrier | medium (team), low (player) | good

**Transitions**
- High turnovers (regains within about 40 m of the opponent's goal [domain knowledge, unverified here]) | regain location and team | medium | good
- Counterpressing regains within 5 s | turnover time, pressure, regain | medium-low (needs a continuous ball) | good, coach-relevant
- Time to shot / box after a regain | event timing | medium | good

**Set pieces**
- Corners and free kicks by outcome (shot within N s) | restart detection plus shots | medium (the app already detects goal kicks; corners and throw-ins are lost per notes) | good

**Goalkeeping**
- Saves (have, estimate) | shots on target plus outcome | medium-low | good
- Goals prevented (post-shot xG minus goals) [domain knowledge, unverified here] | shot end location | low (needs placement) | limited
- Keeper sweeping distance and starting position | keeper track | medium if the GK identity holds | good

**Physical**
- Total distance | tracks | medium for team, lower per player (ID switches) | good, with youth caveats
- HSR and sprint distance or counts | smoothed speed plus age thresholds | low (at 3 fps, and even pro systems can be off by more than 40%) | show as bands only
- Accelerations | second derivative of position | very low at 3 fps | not advised
- Top speed | peak smoothed speed | low-medium | as a band

### Gaps
- None of these feasibility ratings were measured on this app's data. They are inferences from the cited validation studies and the app's known faults (missing ball, identity switches, 3 fps).
