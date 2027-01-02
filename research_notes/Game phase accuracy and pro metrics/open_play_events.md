# Open-play on-ball and off-ball event detection from video and tracking data

Scope: possession, passes, dribbles/take-ons, carries, duels, tackles, interceptions, clearances, blocks, recoveries, pressing, attacking sequences. Emphasis on what survives noisy single-panoramic-camera amateur youth tracking (ball often lost, identity switches). Research-only; nothing downloaded except two PDFs that WebFetch cached automatically and that could not be parsed.

## 1. Event detection from tracking data: rule-based and learned, with precision/recall

### Takeaway
Rule-based possession-change pipelines (Vidal-Codina et al. 2022) reach >90% precision/recall for passes on clean professional optical tracking, but shots (P 78% / R 53%), crosses and blocked shots are much weaker, and an independent 2024 validation (Bischofberger et al.) says these figures are overestimated: pass F1 falls from 0.92 to 0.71 when event and tracking data are collected independently. The strongest learned approach for noisy or ball-less data is PathCRF (2026), which detects control/kick events from player tracks alone at event F1 75.7% with zero rule violations.

### Cited Findings
**Vidal-Codina, Evans, El Fakir, Billingham (Sports Engineering 2022), "Automatic event detection in football using tracking data"**
- Deterministic decision-tree approach in two stages: a possession model (who has the ball each frame, plus player configurations at stoppages for set pieces) then an event model combining possession changes with the Laws of the Game — [arXiv 2202.00804](https://arxiv.org/abs/2202.00804v3)
- Parameters: possession zone radius 0.5 m (Track160) or 1 m (Tracab, Hawk-Eye); duel zone radius 1 m, duel flagged when at least two opponents are inside it; Savitzky-Golay smoothing of noisy ball x-y (2nd order, 7 frames, about 0.25 s at 25 Hz); possession loss = ball displacement above a threshold with the ball outside the player's zone; possession gain = minimum direction change and minimum speed change of the ball. Numeric thresholds are in Online Resource 1, not the main text — [ar5iv full text](https://ar5iv.arxiv.org/html/2202.00804)
- Events detected: pass, cross, shot on/off target, reception, interception, own goal; GK save/claim/unsuccessful save; out for corner/goal kick/throw-in, foul, goal; set pieces (kick-off, penalty, goal kick, corner, throw-in, free kick as default) — [ar5iv](https://ar5iv.arxiv.org/html/2202.00804)
- Results pooled over >30K open-play instances across three providers and several tournaments: passes >90% precision and recall; shots precision 78%, recall 53%; about 15% of shots missed or credited to another player versus under 6% of passes; about 70% of 254 shot errors were blocked shots labelled as passes; 569 crosses labelled as passes; free kicks worst set-piece class; corners, throw-ins, goal kicks >90% — [ar5iv](https://ar5iv.arxiv.org/html/2202.00804)
- Failure modes listed by the authors: needs ball tracking; cannot infer in-play/dead-ball without a flag or missing ball data; player swaps, occlusions, untracked players; shooter misidentified when several players are near the ball; goals in 2D need the ball z-coordinate — [ar5iv](https://ar5iv.arxiv.org/html/2202.00804)
- No tackles, dribbles, carries or pressures are detected by this pipeline (none in the event list) — [ar5iv](https://ar5iv.arxiv.org/html/2202.00804)

**Bischofberger, Baca, Schikuta (PLOS ONE 2024), "Event detection in football: Improving the reliability of match analysis"**
- Treats event detection as a temporal, hierarchical, imbalanced classification problem and validates rule-based pass and shot detectors on four data sets — [univie eprint](https://eprints.cs.univie.ac.at/8072)
- Pass F-score up to 0.92 when event and positional data are dependent (same provider); 0.71 when independent; shots 0.65 independent; shot-vs-pass classification F 0.83-0.91 (rules) and up to 0.95 (ML); performance "highly dependent on the specifics of the data set"; authors conclude current accuracy is overestimated and that temporal extraction of passes/shots is the main challenge — [univie eprint](https://eprints.cs.univie.ac.at/8072)

**PathCRF (Kim, Lee, Seo, Ko, Yoon, Park, arXiv 2602.12080, 2026): ball-free event detection**
- Each time step selects one edge in a fully connected graph of 22 players plus 4 outside nodes: a self-loop means that player controls the ball, a directed edge means a kick in flight. Events (control, kick, out-of-play) fire whenever the selected edge changes — [arXiv HTML](https://arxiv.org/html/2602.12080)
- Socio-temporal backbone (Ball Radar social module plus a TranSPORTmer temporal module) feeding a CRF with dynamic emission/transition scores; illegal transitions masked (-1e4) and decoded with Viterbi; allowed transitions = continue, controlled kick, reception (control or one-touch), out of play — [arXiv HTML](https://arxiv.org/html/2602.12080)
- Data: Sportec Open DFL, 7 Bundesliga matches (5 train / 1 val / 1 test; 1,831 test events), downsampled to 5 fps. Matching: same type and player within 1 s — [arXiv HTML](https://arxiv.org/html/2602.12080)
- Results (Dynamic Masked CRF): event precision 73.18%, recall 78.37%, F1 75.69%; sender accuracy 80.44%, receiver 82.28%; violation rate 0.00%; frame-level team possession accuracy 92.40%; home possession share 62.64% predicted vs 62.13% truth — [arXiv HTML](https://arxiv.org/html/2602.12080)
- Baselines: regressing a ball and applying Ball Radar heuristics F1 48.39%; non-CRF 65.34% with 2.80% violations; non-CRF plus constrained Viterbi 73.14%; static masked CRF 73.83% (over-produces: 2,135 events vs 1,831 truth). 25 fps raises F1 to 77.21% at 12x training time; a 90-minute match runs in under a minute — [arXiv HTML](https://arxiv.org/html/2602.12080)
- Code: github.com/hyunsungkim-ds/pathcrf — [arXiv HTML](https://arxiv.org/html/2602.12080)

**Event-tracking synchronisation (relevant when using vendor tags as labels)**
- ELASTIC (KAIST) syncs event and tracking data using only tracking-derived features, and also detects pass end frames and receivers (candidate receivers = teammates for successful passes, opponents for failed) — [arXiv 2508.09238](https://arxiv.org/html/2508.09238v1)
- A later ELASTIC paper reports 96.5% accuracy for event starts vs 54.4% (ETSY), 67.1% (Biermann et al.) and 74.8% (DataBallPy) on the authors' own benchmark — [arXiv 2608.30227](https://arxiv.org/pdf/2608.30227) (figure from search snippet; self-reported)
- ETSY (KU Leuven) is rule-based and deliberately leaves an event unmatched rather than risk a wrong frame; reports coverage rather than accuracy for lack of ground truth — [DTAI blog](https://dtai.cs.kuleuven.be/sports/blog/etsy:-a-rule-based-approach-to-event-and-tracking-data-synchronization)
- databallpy: synchronises tracking and event data, computes individual player possession from tracking following Vidal-Codina et al. 2022, team possession from synced events; docs warn that disagreement usually means poor synchronisation or data errors. ELASTIC's authors say Oonk et al. (databallpy) cover passes, shots, tackles and dribbles but do not detect the reception moment — [databallpy docs](https://databallpy.readthedocs.io/en/latest/features/team_and_player_possession.html); [GitHub](https://github.com/alek050/databallpy); [ELASTIC](https://arxiv.org/html/2508.09238v1)

### Inferences
- The gap between 0.92 and 0.71 pass F1 (Bischofberger) is the same gap a project faces when its own tracking is judged against independent human or vendor tags; expect the lower number as a realistic ceiling for rule-based pass detection before counting amateur noise.
- PathCRF's main gain over "estimate the ball then apply rules" (48% to 76% F1) comes from constrained sequence decoding, not the backbone (Ball Radar backbone gave 75.24%). Constrained decoding is the transferable idea for noisy tracking.
- Vidal-Codina's systematic confusions (blocked shot as pass, cross as pass) are the ones to expect and check for first.

### Gaps
- Vidal-Codina numeric thresholds (speed/angle change) are only in the supplementary file; not retrieved.
- Sportlogiq and Stats Perform/ETH internal event-from-tracking methods: no public accuracy figures found.
- Mills et al. (Sports Engineering 2026) evaluates event detection on broadcast-derived vs optical tracking from a 2022 World Cup match, the closest study to degraded tracking, but the PDF was behind bot protection; no figures — [SHU repository](https://shura.shu.ac.uk/37410/1/Mills-AutomaticEventDetection%28VoR%29.pdf)
- No study found on any of these methods applied to amateur, youth or single-fixed-camera tracking.

## 2. Possession attribution: nearest-player heuristics vs learned models, occlusion, pro definitions

### Takeaway
The standard heuristic is a radius gate (0.5-1 m) plus ball speed/direction change; it depends on ball positions. Learned models that infer possession from player movement alone (Ball Radar, PathCRF) get team possession right about 92% of frames without any ball, which is the relevant fallback when the ball is lost. Team possession is far more robust than player possession. Opta splits play into sequences (end at a defensive action, stoppage or shot) nested inside possessions (end only when the opponent gains control).

### Cited Findings
- Heuristic: possession zone 0.5 m or 1 m depending on provider accuracy; ball-player distance at the moment of passing observed under 1 m — [Vidal-Codina, ar5iv](https://ar5iv.arxiv.org/html/2202.00804)
- Ball Radar (Kim et al., KDD 2023): Set Transformer plus hierarchical Bi-LSTM infers ball trajectory from player trajectories, predicting player ball possession as an intermediate step; applications include missing trajectory imputation and semi-automated pass annotation — [arXiv 2306.08206](https://arxiv.org/abs/2306.08206); code with a Ball Possessor Classifier and Ball Trajectory Regressor — [GitHub pientist/ballradar](https://github.com/pientist/ballradar)
- Ball Radar semi-automated pass annotation: about 87% pass detection F1 when only 20% of ground truth is given to the model — [arXiv PDF 2306.08206](https://arxiv.org/pdf/2306.08206) (from search snippet)
- PathCRF authors note earlier inference approaches produce implausible trajectories or unrealistically frequent possession changes because they do not enforce physical constraints — [arXiv 2602.12080](https://arxiv.org/html/2602.12080)
- PathCRF frame-level team possession accuracy 92.40% vs sender/receiver accuracy about 80-82% from player tracks only — [arXiv HTML](https://arxiv.org/html/2602.12080)
- Opta: sequences are passages of play belonging to one team ended by a defensive action, a stoppage or a shot; possessions are one or more consecutive sequences of the same team; e.g. a corner after a saved shot ends the sequence but not the possession; not every event belongs to a sequence — [The Analyst](https://theanalyst.com/articles/possessions-and-sequences-in-football)
- Opta possession percentage is based on passes, not time — [NBC Sports](https://www.nbcsports.com/soccer/news/opta-possession-stat-not-based-on-time-on-number-of-passes)
- A possession chain (as used in StatsBomb's xGChain) is a sequence of events in which the same team has unbroken control; "a range of different ways to define a possession" exist — [Soccermatics](https://soccermatics.readthedocs.io/en/latest/lesson4/xTAction.html)
- Vidal-Codina also notes professional event data itself has missing events, wrong players, or timestamps more than 10 s off — [ar5iv](https://ar5iv.arxiv.org/html/2202.00804)

### Inferences
- For amateur footage, a two-level design looks safest: team possession from a ball-free or ball-optional sequence model (robust), and player possession only where the ball is seen near a player.
- Whether possession % is time-based or pass-based changes the number materially; pick one and label it.

### Gaps
- Official StatsBomb possession definition not retrieved (open-data spec not fetched).
- No published accuracy for nearest-player heuristics under identity switches.

## 3. Dribbles/take-ons, carries and duels from tracking

### Takeaway
No published method was found that detects take-ons or duels directly from raw tracking with reported precision/recall. Research uses event-data take-on labels and links them to tracking. The only tracking-derived duel rule found is Vidal-Codina's "two opponents within 1 m" duel zone. Tackle is the hardest class in video-based spotting too.

### Cited Findings
- Schepers, Robberechts, Van Haaren, Davis (2025): 1,736 TAKE_ON events from event data linked to 3D pose tracking (Champions League 2022/23); attacker balance and attacker-defender orientation alignment predict dribble success — [arXiv 2506.22503](https://arxiv.org/html/2506.22503v1)
- Attacker-Defender model (J1 League 2023 tracking) extracts dribbles and the nearest defender with filtering rules — [arXiv 2512.22596](https://arxiv.org/pdf/2512.22596)
- Duel zone: 1 m radius, at least two opponents inside — [Vidal-Codina, ar5iv](https://ar5iv.arxiv.org/html/2202.00804)
- SoccerNet 2026 player-centric spotting: Tackle was the hardest class for all teams, due to occlusion and rarity; the winner added a tackle-specific exception to protect recall — [SoccerNet 2026 results](https://arxiv.org/html/2607.07320v1)
- databallpy is reported to cover tackles and dribbles from tracking (per ELASTIC authors), accuracy not stated — [ELASTIC](https://arxiv.org/html/2508.09238v1)

### Inferences
- Carries are the easiest of these to derive (same player holds possession while moving a distance); a take-on adds "a defender was goal-side and ends behind"; both depend on stable player identity through the carry, which identity switches break.
- Aerial duels need ball height, unavailable from a single camera on the ground plane; treat them as out of reach unless inferred from video.

### Gaps
- No precision/recall for dribble, carry, tackle, interception, clearance, block or recovery detection from tracking was found.
- No study on aerial duel detection from monocular video.

## 4. Pressing: definitions and feasibility on noisy data

### Takeaway
StatsBomb pressure is a human-coded event: a defender within about 5 yards (up to 10 for goalkeepers) of the player in possession. PPDA is event-based (opponent passes per defensive action in the attacking 60% of the pitch). The tracking equivalent, Pressing Intensity (Bekkers 2025), is open source but has no quantitative validation; it needs player velocities, which noisy tracking corrupts.

### Cited Findings
- StatsBomb pressure: triggered when a player is within a five-yard radius of an opponent in possession; radius varies with the cost of error, max about ten yards (typically goalkeepers); logs players, location and duration — [StatsBomb](https://statsbomb.com/?p=49912); [Let's Talk About Press](https://blogarchive.statsbomb.com/articles/soccer/lets-talk-about-press-baybee/)
- Counter-pressing measured from StatsBomb pressure events — [StatsBomb blog](https://blogarchive.statsbomb.com/articles/soccer/how-statsbomb-data-helps-measure-counter-pressing/)
- PPDA: opponent passes per defensive action (tackles, interceptions, challenges/failed tackles, fouls) in the three-fifths of the pitch nearest the opponent's goal; lower = more intense; does not measure success and is inflated by territorial dominance — [Premier League](https://www.premierleague.com/news/4250153)
- Pressing Intensity (Bekkers, arXiv 2501.04712): time-to-intercept = reaction time + travel at max speed + penalty for velocity pointing away; logistic to intercept probability with sigma 0.45, T 1.5 s; combined pressure = 1 - product(1 - p); active-press speed threshold (example 2 m/s) zeroes slow defenders; infinite-pitch assumption understates pressure near touchlines; no quantitative validation and no comparison to StatsBomb pressures; code in the unravelsports package — [arXiv HTML](https://arxiv.org/html/2501.04712v2)
- Bauer and Anzer (Data Mining and Knowledge Discovery 2021) detect counterpressing as supervised ML on synchronised positional and event data, applied to six Bundesliga seasons — [Springer](https://link.springer.com/article/10.1007/s10618-021-00763-7)
- A related rest-defence model reported accuracy 0.97 but precision 0.73, illustrating how imbalance hides weak precision — [JSSM](https://jssm.org/22-4-707.p_d_f) (from search snippet)

### Inferences
- A StatsBomb-style pressure (distance gate around the ball carrier) needs only positions and a carrier, so it is more robust to noisy velocities than Pressing Intensity; the carrier identity is the fragile input.
- PPDA needs detected defensive actions, which in Section 3 have no validated detector; a ball-free proxy (opponent passes per minute of pressure in the attacking 60%) is an inference, not a published metric.

### Gaps
- Bauer and Anzer counterpressing precision/recall not retrieved.
- Stats Perform "How we measure pressure" page returned 403.

## 5. End-to-end video spotting vs tracking-first pipelines

### Takeaway
On professional broadcast video, the best team-aware ball action spotters reach Team-mAP@1 about 60 (2025) and player-aware Macro F1 about 59 (2026). These models learn broadcast camera work and have no amateur benchmark. Tracking-first pipelines with constrained decoding (PathCRF) reach about 76% event F1 on pro tracking. Neither has published transfer to a fixed panoramic amateur camera.

### Cited Findings
- SoccerNet Team Ball Action Spotting 2025: 12 classes (Pass, Drive, Header, High Pass, Out, Cross, Throw In, Shot, Ball Player Block, Player Successful Tackle, Free Kick, Goal); 77 English Football League games for training, 22 held out; Team-mAP@1 (1 s tolerance, team must match) — [SoccerNet 2025 results](https://arxiv.org/html/2508.19182v1)
- 2025 winner dudek 60.03 (re-implemented T-DEED, single joint team-action head, mirror with label swap, crops, brightness, camera-pan augmentation, pretraining on 500+ matches); 2nd Intellindust 56.78 (post-processing aligns team labels using the previous 4 s); 3rd KIST 56.08; baseline T-DEED 51.72 — [SoccerNet 2025 results](https://arxiv.org/html/2508.19182v1)
- T-DEED won SoccerNet Ball Action Spotting 2024: RegNetY with Gate-Shift Fuse modules, multi-scale encoder-decoder, trained jointly on SoccerNet Ball and SoccerNet with two heads; code github.com/arturxe2/T-DEED — [SoccerNet 2024 results](https://arxiv.org/pdf/2409.10587); [GitHub](https://github.com/arturxe2/T-DEED); [T-DEED paper](https://arxiv.org/html/2404.05392v2)
- SoccerNet 2026 Player-Centric Ball Action Spotting (FOOTPASS dataset): 8 classes (Drive, Pass, Cross, Shot, Header, Throw-in, Tackle, Block), prediction must match class, team and jersey number within +/-12 frames; winner PAVE (FSI/TAHAKOM) Macro F1 58.94 vs baseline 46.41; PAVE = temporal transformer over ROI-aligned X3D player features plus per-player attention over 26 role slots, 4-model ensemble with agreement filtering; authors ask for better handling of tracklet gaps and identity through occlusions — [SoccerNet 2026 results](https://arxiv.org/html/2607.07320v1)
- 2026 Ball Action Anticipation winner FAANTRA-WS 24.08 mAP vs 16.76 baseline — [SoccerNet 2026 results](https://arxiv.org/html/2607.07320v1)
- Game State Reconstruction 2025 (GS-HOTA needs pitch position AND jersey, role and team right): winner KIST-GSR 63.90 (DetA 51.36, AssA 79.55) with YOLO-X, Deep-EIoU plus OSNet ReID, split-and-merge tracklet refinement; baseline 29.01 — [SoccerNet 2025 results](https://arxiv.org/html/2508.19182v1)
- Peral et al. (VISAPP 2025): passes and receptions from video through ball-possessor recognition over per-player tubes; most events within 0.6 s — [SciTePress](https://scitepress.org/PublishedPapers/2025/133177)

### Inferences
- Even pro state-of-the-art game-state reconstruction gets detection right only about half the time under GS-HOTA's full identity requirement, so any event requiring "which player" will inherit large identity error on amateur footage.
- For a fixed panoramic camera, a hybrid is likely best: a video spotter for the moment of a touch (where ball pixels exist), tracking-first constrained decoding for who and which team. This is an inference; no paper tests it on amateur video.

### Gaps
- No amateur/youth or Veo-style panoramic benchmark for ball action spotting found.
- 2024 BAS winning mAP number not retrieved (PDF unreadable).

## 6. Weak supervision and active learning

### Takeaway
Active learning halves to thirds the labelling needed for action spotting; semi-automated annotation with 20% labels gets about 87% pass F1. No paper found that trains on a camera vendor's auto-tags or club-coded clips as weak labels, but sync methods (ELASTIC, ETSY) are the practical route to align such tags to tracking.

### Cited Findings
- Giancola, Cioppa et al. (CVPRW 2023): uncertainty-sampling active learning with NetVLAD++ on SoccerNet-v2 matched full performance with one-third of the data; also tested on headers and passes datasets — [CVF open access](https://openaccess.thecvf.com/content/CVPR2023W/CVSports/html/Giancola_Towards_Active_Learning_for_Action_Spotting_in_Association_Football_Videos_CVPRW_2023_paper.html)
- Ball Radar: about 87% pass F1 with 20% ground truth given — [arXiv 2306.08206](https://arxiv.org/pdf/2306.08206)
- 2025 spotting teams pretrained on the 500-game SoccerNet set (sparser labels) then fine-tuned on the 77 dense games — [SoccerNet 2025 results](https://arxiv.org/html/2508.19182v1)
- ETSY leaves uncertain events unmatched rather than risk wrong frames — [DTAI](https://dtai.cs.kuleuven.be/sports/blog/etsy:-a-rule-based-approach-to-event-and-tracking-data-synchronization)

### Inferences
- Vendor auto-tags make a usable sparse pretraining signal (the SoccerNet pattern), with a small set of dense, owner-checked matches for fine-tuning and evaluation; evaluation must use independently labelled data (Bischofberger's dependency effect).

### Gaps
- No published study on noisy-label training from vendor auto-tags or analyst clips in football.

## 7. Temporal consistency: HMM/CRF/sequence constraints

### Takeaway
Constrained decoding is the best-evidenced fix: masking impossible transitions and decoding with Viterbi removed all grammar violations and raised ball-free event F1 from 65% to 73-76%.

### Cited Findings
- PathCRF: non-CRF 65.34% F1 with 2.80% violations; adding constrained Viterbi to the same model 73.14%; dynamic masked CRF 75.69% with 0.00% violations; dynamic transition scores cut over-detection (precision 73.18% vs 68.57% static) — [arXiv 2602.12080](https://arxiv.org/html/2602.12080)
- 2025 TBAS runner-up used post-processing aligning team labels over the previous 4 s — [SoccerNet 2025 results](https://arxiv.org/html/2508.19182v1)
- 2026 PCBAS winner used agreement filtering across ensemble members to suppress single-model false positives — [SoccerNet 2026 results](https://arxiv.org/html/2607.07320v1)
- Vidal-Codina uses Laws of the Game to sequence events (e.g. set-piece type from the preceding out-of-play) — [ar5iv](https://ar5iv.arxiv.org/html/2202.00804)

### Inferences
- A "pass must end in a reception, interception or out" grammar is directly what PathCRF encodes; applying it after any per-frame detector is cheap and addresses the failure mode of frequent possession flicker under identity switches.

### Gaps
- No HMM-based football event smoothing paper with figures retrieved beyond PathCRF.
