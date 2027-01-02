# Goalkeeping and shooting: detection and measurement from video

Scope: telling a save from a miss or a goal, shot quality (xG, xGOT/PSxG, goals prevented) from one camera, goalkeeper actions and distribution, vendor offerings. Research date 2 Jan 2027. 16 tool calls. Several primary pages (Veo support, Stats Perform xGOT page) returned 403 and could not be read in full; those points are marked.

## How do systems decide a shot was on target and saved?

### Takeaway
No published system found that classifies save vs miss vs goal directly from amateur panoramic video. Published work treats "Shot" and "Goal" as action-spotting classes on broadcast video (SoccerNet ball action spotting, top Team-mAP@1 about 60 across 12 classes), and vendors (Veo, Pixellot, Spiideo) claim automatic shots and goals but publish no save accuracy. The practical route on a small goal mouth is indirect evidence: ball path toward the goal frame, an abrupt ball direction/speed change near the keeper, and, most robustly, the restart that follows.

### Cited Findings
- SoccerNet 2025 team ball action spotting has 12 classes: Pass, Drive, Header, High Pass, Out, Cross, Throw In, Shot, Ball Player Block, Player Successful Tackle, Free Kick, Goal. There is no Save class. Main metric Team-mAP@1 (event within 1 s and correct team). Winner 60.03 Team-mAP@1 (61.56 mAP@1), beating the T-DEED-based baseline by 8.31; second place 56.78 / 63.39. Per-class Shot/Goal figures not found in the summary. — [SoccerNet 2025 Challenges Results, arXiv 2508.19182](https://arxiv.org/abs/2508.19182)
- Action-spotting transfer from Premier League broadcast to other leagues/settings is itself a studied problem (CVsports 2024), i.e. models trained on broadcast do not transfer cleanly. — [Cabado et al., CVPRW 2024](https://openaccess.thecvf.com/content/CVPR2024W/CVsports/papers/Cabado_Beyond_the_Premier_Assessing_Action_Spotting_Transfer_Capability_Across_Diverse_CVPRW_2024_paper.pdf)
- Definitions that a rule-based classifier must reproduce (Spiideo AutoData): shot on target = "between the goal posts and under the bar, resulting in either a save by the goalkeeper or a goal"; off target includes hitting post or bar without a goal; blocked shot credited to a defender who stops it before goal; saved shot = keeper stops it with any body part; goal kick = restart after the attacking team last touched the ball over the goal line. — [Spiideo AutoData definitions](https://support.spiideo.com/en/articles/16760804-definitions-autodata-soccer-advanced)
- Provider edge cases differ: Opta counts shots blocked by a last-line defender as on target; Sofascore says shots blocked by a non-last player are not on target. Save % = saves / shots on target faced. — [Opta definitions via The Analyst](https://theanalyst.com/articles/opta-football-stats-definitions); [Sofascore definitions](https://sofascore.helpscoutdocs.com/article/62-football-statistics-definitions)
- Veo's shot map "automatically tracks every shot taken by both teams" and marks goals; accuracy depends on the user confirming periods and pitch sides first (from search snippet; page returned 403). Veo Analytics 2 lists a "Saves" stat in a goalkeeping group; whether it is automatic or tagged is not stated in what I could read. — [Veo Shot map support page](https://support.veo.com/hc/en-us/articles/11467107392273-About-Shot-map-Veo-Analytics); [Veo Analytics 2 overview](https://support.veo.com/hc/en-us/articles/11873714080657-Veo-Analytics-2-Overview-and-features)

### Inferences
- The restart heuristic follows directly from the Laws and the definitions above: a goal is followed by a kick-off; a shot last touched by the attacker over the goal line is followed by a goal kick (miss, or blocked and not deflected by a defender); a corner means the defending side (keeper or defender) last touched it over the line, so a corner after a shot is strong evidence of a save-parry or a block. A keeper holding the ball (no stoppage, then a throw/punt/kick) is evidence of a catch. This is the most camera-robust signal because it does not need ball height or the goal mouth resolved.
- Remaining ambiguity: shots saved and held with play continuing, shots blocked by a defender and recovered, and shots over the bar vs saved over the bar (both end in a restart, but goal kick vs corner separates them only if the referee gets it right).
- Ball direction change near the keeper is usable only if the ball is tracked through the contact; a blind window near the goal mouth (typical on a panorama) makes "deflected" and "missed" look alike. Combining "ball near keeper at time t" with the next restart is the safer rule.

### Gaps
- No published accuracy for automatic save detection from any amateur camera vendor.
- Per-class SoccerNet results for Shot and Goal not retrieved.
- No paper found that uses the following restart as a label or feature for save classification; it appears to be unpublished practice.

## Goalkeeper pose estimation and action recognition; datasets

### Takeaway
Goalkeeper-specific vision work is small and mostly broadcast or penalty-focused. There is no public dataset labelling catch / parry / dive / block-with-feet / punch from video. Pose on a goalkeeper who is tens of pixels tall in a panorama is unlikely to be reliable; published work uses broadcast close-ups or multi-camera skeletal tracking.

### Cited Findings
- "Learning from the Pros" (2022) extracts 3D body pose of professional keepers from broadcast footage, learns save technique unsupervised, and builds an "expected saves" model to recommend technique per situation. A search snippet says it was trained on 311 shots; I could not read the PDF text to confirm numbers. — [arXiv 2202.12259](https://arxiv.org/abs/2202.12259)
- Reddy and Jeon (2024) used open-source pose estimation on single-camera broadcast footage of 41 penalty-shootout kicks at the 2022 World Cup to flag dive onset; best predictor was the keeper's centroid vertical position; authors call results preliminary. — [Applied Sciences, via DOAJ](https://doaj.org/article/34c5e019f8e549d8b7353a78bb21bca5)
- A student thesis classified dive types (e.g. "Left High Dive") from GPS/tracker data plus training video with random forest, about 0.81 accuracy; sensor-based, not pose. — [Carroll, NCI](https://norma.ncirl.ie/6919/)
- Unsupervised goalkeeper action discovery from Hawk-Eye SkeleTRACK skeletal data across all 51 Euro 2024 matches (unpublished student report). — [SNFC report](https://kauuu.github.io/pdfs/SNFC_Semester_Project_Report.pdf)
- Penalty datasets predicting shot direction from kicker movement exist (kicker-focused, not keeper). — [arXiv 2507.12617](https://arxiv.org/html/2507.12617v1)

### Inferences
- For a Veo-style panorama, keeper actions are better inferred from trajectories than pose: a dive shows as a fast lateral displacement of the keeper box with a drop in box height/aspect change; a claim shows as the ball track ending at the keeper followed by a throw/punt; a parry shows as the ball leaving the keeper fast toward a wide area or out for a corner. Save type labels (catch vs parry) map reasonably to "keeper retains ball" vs "ball leaves keeper", which is observable without pose.
- Punch vs catch on crosses and block-with-feet vs dive need limb detail; expect these to be unreliable at panorama resolution without crops from a zoomed view.

### Gaps
- No public goalkeeper action dataset with catch/parry/punch labels; none for youth.
- No reported ViTPose/RTMPose accuracy on very small players (under ~50 px) in football footage was found in this pass.

## xG without event-provider data; youth/small-goal xG

### Takeaway
Core xG features (distance, angle, shot type/body part, defenders in the shot cone, keeper position) are all obtainable from tracking plus a shot time, except body part and shot type, which a single wide camera reads poorly. Open code exists (KU Leuven soccer_xg, socceraction), trained on professional event data. No published youth or small-goal xG model was found; professional models would need recalibration for smaller goals and pitches.

### Cited Findings
- soccer_xg (KU Leuven) provides feature sets and ML pipelines for xG from SPADL event streams (Opta, Wyscout, StatsBomb); open-play model only, penalties and free kicks need separate models. socceraction implements VAEP/Atomic-VAEP/xT with distance and angle to goal centre as features. — [soccer_xg GitHub](https://github.com/ML-KULeuven/soccer_xg); [socceraction VAEP docs](https://socceraction.readthedocs.io/en/latest/documentation/valuing_actions/vaep.html)
- Spiideo's xG uses shot coordinates (distance and angle), adjusted for body part, shot type and penalties (penalty fixed at 0.76). — [Spiideo AutoData definitions](https://support.spiideo.com/en/articles/16760804-definitions-autodata-soccer-advanced)
- StatsBomb's xG uses freeze-frame goalkeeper location and blocker features (number of blockers in the shooter-to-posts triangle, share of goal face blocked, open-goal flag), newly replaced by soft Gaussian blocker features because hard counts made xG jump when the keeper crossed the triangle edge; comparing models with and without keeper position lets them "value GK positioning explicitly". No log-loss numbers published in the post. — [Hudl StatsBomb, Upgrading expected goals](https://www.hudl.com/blog/upgrading-expected-goals)
- StatsBomb reports the difference between having and not having keeper position is "massive" when the keeper is well out of position (search snippet). — [StatsBomb](https://statsbomb.com/?p=8852)
- Open freeze-frame xG using only shot location and keeper location: OpenGoal's CNN xG on StatsBomb open data. — [OpenGoal xG with CNNs](https://opengoalapp.github.io/xG-with-CNNs)
- Hudl StatsBomb found pooled men's+women's training beat separate gender models; well calibrated across leagues except NWSL; unusual pitch dimensions flagged as a possible cause. — [Hudl, analytics in women's football](https://www.hudl.com/blog/analytics-and-modelling-in-womens-football)
- Known xG bias: standard models confound finishing skill (player/position adjusted xG papers). — [arXiv 2401.09940](https://arxiv.org/pdf/2401.09940); [arXiv 2301.13052](https://arxiv.org/pdf/2301.13052)
- Small-goal youth research measures shooting frequency and technical actions, not xG: goal-format changes alter how often prepubescent players shoot and score. — [PMC5968898](https://pmc.ncbi.nlm.nih.gov/articles/PMC5968898)

### Inferences
- For a tracking-only xG on amateur footage, a minimal feature set is: shot location (distance, angle to goal in metres using the actual goal width), keeper distance from goal line and offset from the shot line, count/soft-weight of outfield players in the shooter-posts triangle, and whether the shot follows a set piece. Body part (header vs foot) could be guessed from ball height only where height is readable.
- Angle must be computed with the real goal width: a 7v7/9v9 goal (commonly 12x6 ft or 16x7 ft in England, vs 24x8 ft) shrinks the visible angle, so professional xG applied to youth will overstate long shots unless angle is recomputed; keeper height relative to goal height also differs. Recalibrating on the app's own labelled youth shots (goals vs not) is required; a professional model is at best a prior.
- With few shots per match, report xG as a season/team aggregate, not per-shot truth.

### Gaps
- No published youth xG model or study measuring conversion rates by distance on youth pitches.
- The KU Leuven gender-transfer paper (Bransen and Davis) was not read.

## xGOT / PSxG and goals prevented from a panorama

### Takeaway
PSxG/xGOT depend mainly on where the ball crosses the goal plane (y and z) plus speed; keeper position is excluded (StatsBomb) or added (newer Opta). From a Veo-style panorama the goal mouth is a few dozen pixels and ball height is ambiguous, so end-location in the goal is not reliably measurable; a coarse proxy (left/centre/right third, low/high) is the most that is plausible, and only if the ball is seen entering.

### Cited Findings
- StatsBomb PSxG: gradient-boosted tree trained only on saved or scored shots; features include end location in the goal mouth (y, z), described as "often the most important factors predicting goal probability", plus trajectory and speed; keeper position deliberately excluded so well-positioned keepers are not penalised; calibrated well. GSAA = PSxG faced minus goals conceded. Results described as descriptive; repeatability of shot-stopping unknown. — [Hudl StatsBomb PSxG](https://www.hudl.com/blog/a-new-way-to-measure-keepers-shot-stopping-post-shot-expected-goals)
- Opta xGOT: post-shot model scoring on-target shots from 0 upward using placement; goals prevented = xGOT conceded from on-target shots faced minus goals conceded. Stats Perform's enhanced xGOT now uses how keeper position influences goal probability (page 403, from search snippet). — [Stats Perform, Introducing xGOT](https://www.statsperform.com/insights/introducing-expected-goals-on-target-xgot/); [Enhancing xGOT](https://www.statsperform.com/insights/enhancing-expected-goals-on-target/)
- FBref added PSxG in January 2020 with StatsBomb data. — [Sports Reference blog](https://www.pro-football-reference.com/blog/index2346.html?p=7337)
- Single-camera 3D ball localisation is an active problem: Yandex (2025) reconstructs 3D ball trajectories from a single broadcast camera in real time on CPU; "Where Is The Ball" (2025) lifts 2D tracks to 3D with an LSTM and notes multiple 3D motions project to the same 2D path; ball-size-based depth fails at football distances; SoccerNet-v3D (2025) gives a monocular 3D ball benchmark using triangulated labels and PnLCalib calibration. — [arXiv 2506.07981](https://arxiv.org/abs/2506.07981v1); [arXiv 2506.05763](https://arxiv.org/abs/2506.05763); [arXiv 2504.10106](https://arxiv.org/html/2504.10106v1)
- Classifying ball-on-goal position from the kicker's shooting action is published (kicker pose as a proxy for placement). — [arXiv 2312.15236](https://arxiv.org/pdf/2312.15236)

### Inferences
- Goals prevented needs PSxG per on-target shot; without end location, a fallback is "xG of on-target shots faced minus goals conceded", which credits keepers for pre-shot difficulty only and is noisy over a youth season.
- Physics constraint (ball leaves the ground at the kick point, follows a parabola with known gravity, ends at the goal plane at a known distance) can pin height better than appearance alone when kick time and goal-plane crossing time are both observed; this is the approach underlying the single-camera 3D papers.

### Gaps
- No evaluation of goal-mouth end-location accuracy from wide or panoramic amateur cameras was found.
- Opta xGOT feature list and accuracy not readable (403).

## Goalkeeper distribution and sweeping metrics coaches use

### Takeaway
Standard pro metrics (FBref/StatsBomb advanced goalkeeping): launches attempted and completion, launch %, average pass length, goal kicks launched % and average length, throws, crosses faced and stopped %, defensive actions outside the penalty area per 90 and their average distance. Most are computable from tracking plus kit identification (keeper touch, ball end point, pass length, whether a teammate received).

### Cited Findings
- FBref advanced goalkeeping groups: Launched (passes over 40 yards) attempted/completed and %, Passes (attempted, throws, launch %, average length), Goal kicks (attempted, launch %, average length), Crosses (faced, stopped, stopped %), Sweeper (defensive actions outside penalty area, per 90, average distance). — [FBref Advanced Goalkeeping table](https://fbref.com/en/comps/13/2017-2018/keepersadv/2017-2018-Ligue-1-Stats); field names also in [EPL 2023 GK export](https://rtelmore.r-universe.dev/ISAR/data/epl_gk_stats_2023/ndjson)
- Opta defines a launch as "a long high ball into space or an area for players to chase". — [Opta event definitions](https://www.statsperform.com/opta-event-definitions/)
- Defensive actions outside the area measure how often a keeper comes off the line to help the team; per-90 recommended. — [Total Goalkeeper Performance, The Sport Journal](https://thesportjournal.org/article/total-goalkeeper-performance-tgp-a-comprehensive-metric-for-evaluating-modern-soccer-goalkeepers/)
- Spiideo AutoData separates goalkeeper punt and throw as distribution events. — [Spiideo AutoData definitions](https://support.spiideo.com/en/articles/16760804-definitions-autodata-soccer-advanced)

### Inferences
- From tracking: keeper touch = ball track meeting the keeper's box; throw vs kick distinguished by keeper release height/speed and whether the ball is already in hand (after a claim); short vs long by landing distance (FBref uses 40 yards for pro; scale to youth pitch length, e.g. beyond the halfway line); completion = next controlling player is a teammate. Goal kicks come free from the restart detector.
- Sweeper action = keeper's position outside the penalty area while contesting the ball; needs a pitch-line calibration, which the panorama gives.
- Crosses claimed = cross event whose ball path ends at the keeper; crosses stopped % = claimed or punched / crosses into the box.

### Gaps
- No youth goalkeeper coaching literature with benchmark values (e.g. typical U11 launch %) was found in this pass.
- FBref's exact threshold for "crosses stopped" was not confirmed.

## What amateur camera vendors offer for goalkeepers and shots

### Takeaway
All vendors advertise automatic shots and goals; saves appear as a stat (Veo) or a highlight tag (Pixellot), and Spiideo's AutoData defines saves, blocks and keeper distribution. None publishes accuracy for saves or shots on target. Veo's GK moment filter is labelled experimental.

### Cited Findings
- Veo: shot map auto-tracks shots for both teams and marks goals, accuracy depends on confirmed periods and pitch sides; Analytics 2 adds a "Saves" stat; Player Moments has a GK filter "currently an experimental feature" whose quality "may vary"; player-level stats for matches recorded after 18 Aug 2026 (snippets; support pages 403). — [Veo Shot map](https://support.veo.com/hc/en-us/articles/11467107392273-About-Shot-map-Veo-Analytics); [Veo Player Moments](https://support.veo.com/hc/en-us/articles/27698176364817); [Veo Analytics 2](https://support.veo.com/hc/en-us/articles/11873714080657-Veo-Analytics-2-Overview-and-features)
- Pixellot: AI extracts positions, possession and events including shots on goal and fouls; highlight reels include saves. — [NVIDIA blog on Pixellot](https://blogs.nvidia.com/blog/pixellot-vision-ai-sports-broadcasting/); [Pixellot soccer](https://www.pixellot.tv/?p=33238)
- Spiideo: AutoData generates events (goals, shots, corners, cards) and physical stats; Perform tagging lists shots on target, blocks; definitions include saved shot, blocked shot, goal kick, punt, throw, save %, and an xG from distance/angle. No detection method or accuracy given. — [Spiideo football analysis](https://www.spiideo.com/sports/football-video-analysis-software/); [Spiideo AutoData definitions](https://support.spiideo.com/en/articles/16760804-definitions-autodata-soccer-advanced)
- Hudl (StatsBomb) publishes pro xG and PSxG methodology, not an amateur-camera save detector in what was found. — [Hudl PSxG](https://www.hudl.com/blog/a-new-way-to-measure-keepers-shot-stopping-post-shot-expected-goals)

### Inferences
- Because no vendor states save accuracy, any in-app save figure should be validated against film by hand before being shown, and labelled as an estimate.

### Gaps
- Trace: nothing found on its goalkeeper or shot features.
- No vendor accuracy statements for saves, shots on target or blocked shots.
