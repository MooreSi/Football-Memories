# Learned (trainable) gap-filling models for ball trajectories, and how to train one for amateur single-camera football

State as of 7 December 2026. These notes build on `research_notes/Amateur ball tracking models and logic/gap_prediction_logic.md`, which already covers ballradar (Kim KDD 2023), TranSPORTmer (ACCV 2024) basics, TrackNetV3 InpaintNet basics, Yandex's mode-based beam filter and MIDAS. Those are only repeated here where a new number or a correction matters. Nothing was downloaded or run. About 17 search and fetch calls were made, so several licence and code checks remain open (see each Gaps section).

## Trajectory inpainting / imputation models (TrackNetV3 InpaintNet, TOTNet, NRTSI, CSDI, BRITS, SAITS, transformer imputers)

### Takeaway
Two kinds of imputer have been applied to balls. The first is image-space inpainters for racket sports (TrackNetV3 InpaintNet, TOTNet). They are small, MIT-licensed and trained by masking spans of good tracks. The second is pitch-space multi-agent imputers (UniTraj, U2Diff, TranSPORTmer, MIDAS) that treat the ball as one more agent. The generic time-series imputers (BRITS, SAITS, CSDI) are packaged under BSD-3 in PyPOTS. None has a published football-ball result, but CSDI is the backbone that the sports diffusion models extend.

### Cited Findings
- TrackNetV3's InpaintNet: sequence length 16, mask ratio 0.3 during training. Repair masks come from analysing the predicted trajectory. MIT licence. Overall accuracy 97.51% against 94.98% for TrackNetV2, with InpaintNet's own share not isolated. — [qaz812345/TrackNetV3](https://github.com/qaz812345/TrackNetV3)
- TOTNet: MIT licence. It trains on 5-frame windows (`--num_frames 5`). In the ablation, 3, 5, 7 and 9 frames were tested and more than 5 did not help. Occlusion augmentation is a single probability (`--occluded_prob 0.1`). The loss is visibility-weighted, with weights [1, 2, 2, 3] for visibility levels 0 to 3. Datasets: TTA (table tennis, research use only behind an access agreement), tennis and badminton. — [AugustRushG/TOTNet](https://github.com/AugustRushG/TOTNet)
- TOTNet results on TTA: RMSE fell from 37.30 to 7.19 px, and accuracy on fully occluded frames rose from 0.63 to 0.80. — [arXiv 2508.09650](https://arxiv.org/html/2508.09650v1)
- PyPOTS (BSD-3) ships SAITS, BRITS and CSDI, among others, as imputation models, installable from PyPI and conda-forge. — [PyPOTS on PyPI](https://pypi.org/project/pypots)
- UniTraj / Sports-Traj (Xu and Fu): one model for forecasting, imputation and spatial-temporal recovery in multi-agent sports. The repo releases code, checkpoints (`best_ade_epoch.pth`) and raw plus preprocessed datasets. It is under the Apache License 2.0 according to the README. The soccer data is SoccerTrack (top-view scenarios only). — [colorfulfuture/UniTraj-pytorch](https://github.com/colorfulfuture/UniTraj-pytorch); [arXiv 2405.17680](https://arxiv.org/pdf/2405.17680)
- The Soccer-U benchmark (from SoccerTrack v2) has 9,882 training and 2,448 test sequences of 50 frames, each with 22 players and the ball. Basketball-U has 93,490 / 11,543 sequences with 10 players and the ball. Football-U (NFL) has 10,762 / 2,624. — [arXiv 2605.10717](https://arxiv.org/html/2605.10717)
- In U2Diff's TPAMI follow-up, CSDI appears as the "w/o TM" (without temporal-mixing) ablation. The sports diffusion line is therefore effectively CSDI plus multi-agent mixing. Completion baselines were Mean, Median, Linear Fit, LSTM, Transformer, MAT, NAOMI, INAM, SSSD, GC-VRNN and UniTraj. — [arXiv 2605.10717](https://arxiv.org/html/2605.10717)
- MIDAS (ECML-PKDD 2025) is a Set Transformer imputer for players that jointly predicts position, velocity and acceleration. The repo shows no LICENSE file and no released weights. — [gkswns95/MIDAS](https://github.com/gkswns95/midas); [arXiv 2408.10878](https://arxiv.org/html/2408.10878v4)
- YO-CSA-T adopts the inpainting idea as a masked 2D trajectory compensation branch. — [arXiv 2501.06472](https://arxiv.org/pdf/2501.06472)

### Inferences
- For our worker, the cheapest learned gap model is a TrackNetV3-style InpaintNet over pitch (or compensated image) coordinates. Train on our own good tracks with random span masks. MIT code exists to copy from, and the model is tiny (a 1D sequence network over 16 steps). At about 8 Hz, 16 steps is about 2 s. A longer window (32 to 64 steps) would cover the gaps that matter, so the window length is a hyperparameter to tune, not to copy.
- TOTNet's finding that more than 5 frames did not help concerns detection from pixels, not gap filling. It does not argue against longer windows for an imputer over coordinates.
- PyPOTS gives a BSD-3 harness for running SAITS, BRITS and CSDI baselines on our own (x, y, mask) sequences with almost no code. That makes it a quick way to see whether any learned imputer beats our rule-based fill before building a custom model.

### Gaps
- NRTSI (non-recurrent time-series imputation, evaluated on basketball and football trajectories in its paper) was not checked: no code URL, licence or numbers were fetched.
- The upstream licences of the original BRITS, SAITS and CSDI repos were not checked, only the PyPOTS wrapper's BSD-3.
- No published ball-only result for BRITS, SAITS or CSDI was found.
- The text of UniTraj's LICENSE.txt was not read (only the README's Apache 2.0 claim). Licences of the redistributed datasets (Stats Perform basketball, NFL Big Data Bowl, SoccerTrack) are separate and may restrict use.

## Physics-informed learning (PINNs, neural ODEs, differentiable physics, physics plus learned correction, KalmanNet, learned motion models)

### Takeaway
For balls, the published "physics-guided" trackers are mostly hand-built kinematics with a learned detector, not learned dynamics. arXiv 2510.20126 is one such case. The genuinely hybrid model-plus-network work is KalmanNet (an RNN learns the Kalman gain over known dynamics), but no football or ball application was found. The strongest evidence for physics in learning comes from synthetic-to-real training in table tennis (next section), not from PINN-style losses.

### Cited Findings
- arXiv 2510.20126 (physics-guided racquetball tracking): YOLOv8 detection on a ZED 2i stereo RGB-D camera, plus a hand-built free-flight model with gravity and a collision response (coefficient of restitution 0.95). On a missing detection or NaN depth, the physics prediction is substituted. Detections far from the prediction are rejected as outliers. Only the detector is learned. Data: 12 sequences of about 5 min each (over 80,000 frames), with 10,000 frames annotated. No masking and no synthetic data. — [arXiv 2510.20126](https://arxiv.org/html/2510.20126v1)
- Its ADE is 63 to 73% lower than DeepOCSORT, the best Kalman tracker, and 68 to 90% lower than StrongSORT. The abstract says "up to 70%", which does not fully match the body. No code is linked. Dataset release depends on IRB approval. The paper is CC BY 4.0. — [arXiv 2510.20126](https://arxiv.org/html/2510.20126v1)
- KalmanNet (Revach, Shlezinger et al., IEEE TSP 2022) keeps the Kalman filter's structure and replaces the gain computation with a recurrent network trained from data. It is meant for partially known or nonlinear dynamics. Its authors report better robustness to model mismatch than EKF, UKF and particle filters in their experiments. — [arXiv 2107.10043](https://arxiv.org/abs/2107.10043)
- MIDAS enforces physical plausibility by predicting position, velocity and acceleration together and accumulating derivatives (a soft kinematic constraint rather than a PINN loss). It argues that diffusion imputers are costly and data-hungry. — [arXiv 2408.10878](https://arxiv.org/html/2408.10878v4)
- TT3D (table tennis) is not learned. It fits physics to find the bounce state that minimises reprojection error, and was validated against 200 Hz multi-camera 3D ground truth. — [arXiv 2504.10035](https://arxiv.org/html/2504.10035v2)

### Inferences
- The pattern that transfers to us is "physics prior plus learned residual". Run our existing rolling and friction model or straight-line fill, then train a small network to predict the correction from the physics fill to the true track, on masked spans of good tracks. This needs far less data than learning the dynamics from scratch, and degrades to the physics fill when the network is unsure. This is our design inference, not a published football result.
- KalmanNet-style learned gains could adapt process noise per state (rolling, airborne, possessed). But at 8 Hz with a single homography, the dominant error is airborne-projection ambiguity, which no Kalman gain fixes. Expect small gains.

### Gaps
- No PINN, neural ODE or differentiable-physics model applied to football ball tracking with reported results was found.
- No KalmanNet repo or licence was verified (the search returned only the paper).
- No learned-motion-model particle filter for balls was found within budget.

## Multi-agent context models that infer the ball from players (ballradar, TranSPORTmer, Peral et al., U2Diff, MoFlow, UniTraj)

### Takeaway
The Capellera / Peral group (IRI-UPC with Kognia) dominates 2024 to 2026. TranSPORTmer (ACCV 2024), then U2Diff (CVPR 2025, diffusion with per-state uncertainty), then a heteroscedastic U2Diff (TPAMI, arXiv 2605.10717, May 2026), then Peral et al. (WACV 2026), which adds player image crops and cuts ball ADE to 1.17 m on pro data. None of these releases code or weights as far as was found. The only open, permissively licensed multi-agent completion model with weights is UniTraj (Apache 2.0).

### Cited Findings
- Peral, Capellera et al., "Multi-Modal Soccer Scene Analysis with Masked Pre-Training" (WACV 2026, arXiv 2512.19528). A transformer that predicts ball trajectory, ball state and possessor from player pitch trajectories, player team type and per-player image crops. The crops pass through a ResNet pretrained on an auxiliary ball-action task. The architecture is a coarse then a fine encoder with temporal and social set-attention. — [arXiv 2512.19528](https://arxiv.org/html/2512.19528); [WACV 2026](https://openaccess.thecvf.com/content/WACV2026/papers/Peral_Multi-Modal_Soccer_Scene_Analysis_with_Masked_Pre-Training_WACV_2026_paper.pdf)
- Data: 283 proprietary top-European-league matches (2022-23), 60-frame sequences at 6.25 Hz (9.6 s), split 43,397 / 3,968 / 3,347 train / val / test. Out-of-play sequences are excluded. — [arXiv 2512.19528](https://arxiv.org/html/2512.19528)
- CropDrop pre-training masks the visual features of randomly selected players across all frames (ratio 0.5). Masking trajectories or player types instead hurt performance. — [arXiv 2512.19528](https://arxiv.org/html/2512.19528)
- Ball ADE / max error (m), no ball observations at inference:

  | Model | ADE (m) | Max error (m) | Ball state | Possessor |
  |---|---|---|---|---|
  | ballradar | 1.86 | 7.02 | not reported | 78.1% |
  | TranSPORTmer | 1.72 | 6.56 | 79.8% | 83.8% |
  | Peral et al. | 1.17 | 4.77 | 85.9% | 89.6% |

  Remaining errors cluster at sequence ends where the ball is between two players. No code or weights are linked. — [arXiv 2512.19528](https://arxiv.org/html/2512.19528)
- The ballradar and TranSPORTmer ADEs in Peral et al. (1.86 and 1.72 m) are much lower than in the TranSPORTmer paper itself (3.89 and 2.71 m), so the evaluation protocols evidently differ between papers. Do not compare across papers. — [arXiv 2512.19528](https://arxiv.org/html/2512.19528) vs [arXiv 2410.17785v2](https://arxiv.org/html/2410.17785v2)
- U2Diff (Capellera, Rubio, Ferraz, Agudo, CVPR 2025, arXiv 2503.18589). A diffusion model for trajectory completion (forecasting, imputation, unseen agents) with state-wise uncertainty from a negative-log-likelihood loss on the predicted noise. A Rank Neural Network estimates an error probability per generated mode. Evaluated on NBA, Basketball-U, Football-U and Soccer-U. — [arXiv 2503.18589](https://arxiv.org/abs/2503.18589v2); [CVPR 2025 poster](https://cvpr.thecvf.com/virtual/2025/poster/32755)
- Heteroscedastic follow-up (TPAMI, arXiv 2605.10717, May 2026) adds a bivariate NLL loss ("U2Diffine") and a faster U2Diff baseline. On Soccer-U (pixel units), minADE20 is 52.89 for U2Diffine, 53.93 for U2Diff and 94.59 for UniTraj. U2Diffine NLL is about -3.60, with an accuracy rate of 97.0% (the share of true states inside the predicted uncertainty). Sampling time per mode for 128 scenes x 20 modes on an RTX A6000 on Soccer-U is 14 ms for U2Diff against 59 ms for U2Diffine. Training was 100 epochs. Ball errors are not reported separately, and no code release is mentioned. — [arXiv 2605.10717](https://arxiv.org/html/2605.10717)
- MoFlow (one-step flow matching for trajectory forecasting) appears as an NBA forecasting baseline in the U2Diff TPAMI paper. No ball-imputation use was found. — [arXiv 2605.10717](https://arxiv.org/html/2605.10717)
- PathCRF (Kim, arXiv 2602.12080) extends the ballradar line to ball-free event detection via possession-path inference from player trajectories. — [arXiv 2602.12080](https://arxiv.org/pdf/2602.12080)
- "Training-Free Off-Screen Player Imputation for Broadcast-Based Spatial Football Analytics" (arXiv 2607.11548, 2026) targets players outside the broadcast view, online, and compares against MIDAS and TranSPORTmer. — [arXiv 2607.11548](https://arxiv.org/pdf/2607.11548)
- An older framing of the panning-camera problem: out-of-frame players are masked with the camera view cone (arXiv 2106.04219). — [arXiv 2106.04219](https://arxiv.org/pdf/2106.04219)

### Inferences
- The Peral result suggests that what players look like (crops) carries ball information beyond their positions, for example a player striking or receiving. Our worker already has player crops and detections, so a crop-aware context model is plausible, but it would have to be trained from scratch: no weights are public.
- All these models assume all 22 players are visible in pitch coordinates. Hudl and Veo amateur footage shows a subset, often without a homography. The view-cone masking idea (2106.04219) is how to train for that: mask players outside the estimated field of view during training.
- Only UniTraj gives us a licensed starting checkpoint (Apache 2.0, SoccerTrack-derived soccer weights). Its Soccer-U minADE is almost twice U2Diff's, so it is a baseline, not the target.

### Gaps
- No public code or weights were found for TranSPORTmer, U2Diff, its TPAMI follow-up, or Peral et al. GitHub was not searched directly for each.
- ballradar licence: still no LICENSE file (see the earlier notes).
- No result on amateur or youth football for any of these models.
- MoFlow's own paper, code and licence were not fetched.

## Training a gap model from your own tracks (span masking, gap-length curriculum, synthetic physics data, sim-to-real, data needs)

### Takeaway
Every learned gap model surveyed is trained by masking observed data. Span lengths vary: TrackNetV3 masks about 30% of 16-step windows, ballradar masks 80% of ball frames in half the batches, and CropDrop masks 50% of players. The clearest sim-to-real evidence is table tennis. Kienzle et al. trained only on 50,000 MuJoCo trajectories and reached 92% spin accuracy on real broadcast, but only with augmentations that mimic real failure modes (74% without). A curriculum on gap length was not found in any ball paper.

### Cited Findings
- Kienzle et al., arXiv 2504.19863 (CVPRW 2025). A transformer over 2D ball pixel coordinates plus 13 table keypoints per frame (no raw video, no calibration) predicts 3D trajectory and spin. Trained only on synthetic data: 50,000 valid MuJoCo trajectories (70/10/20 split), with sampled initial position, velocity and spin and varied camera parameters. — [arXiv 2504.19863](https://arxiv.org/html/2504.19863)
- Its augmentations: motion blur (sampling from a virtual 500 Hz timeline), a sudden trajectory end with 50% probability, and Gaussian keypoint noise (sigma 2 px). On 50 real WTTF trajectories (1,197 frames, 50 Hz): spin accuracy 92.0%, macro F1 0.917, 2D reprojection error 0.19% of the image diagonal. Without augmentation, accuracy was 74.0%. — [arXiv 2504.19863](https://arxiv.org/html/2504.19863)
- Kienzle et al. state that synthetic trajectories, real annotations, weights and training code are public at kiedani.github.io/CVPRW2025. No software licence is stated in the paper. — [arXiv 2504.19863](https://arxiv.org/html/2504.19863)
- "Uplifting Table Tennis" (arXiv 2511.20250) uses a 2D-to-3D uplifting network trained only on synthetic data, with 140,000 synthetic trajectories. — [arXiv 2511.20250](https://arxiv.org/html/2511.20250v1)
- TT4D (arXiv 2605.01234) generates about 3 million synthetic points in MuJoCo for monocular 4D table tennis reconstruction. — [arXiv 2605.01234](https://arxiv.org/pdf/2605.01234)
- ballradar trained imputation by masking 80% of ball values in half the batches. At 80% masked it reached 1.31 m PE. — [ar5iv 2306.08206](https://ar5iv.labs.arxiv.org/html/2306.08206) (via earlier notes)
- Data sizes for comparison:

  | Model | Training data |
  |---|---|
  | Peral et al. | 43k sequences of 9.6 s from 283 matches |
  | Soccer-U | 9.9k sequences of 50 frames |
  | ballradar | about 270k frames from 12 matches |
  | racquetball detector (2510.20126) | 10k annotated frames |
  | Kienzle | 50k synthetic trajectories |

  — [arXiv 2512.19528](https://arxiv.org/html/2512.19528); [arXiv 2605.10717](https://arxiv.org/html/2605.10717); [ar5iv 2306.08206](https://ar5iv.labs.arxiv.org/html/2306.08206); [arXiv 2510.20126](https://arxiv.org/html/2510.20126v1); [arXiv 2504.19863](https://arxiv.org/html/2504.19863)

### Inferences
- A recipe that fits our data:
  - Positives: harvest high-confidence ball spans from finished runs (the Lab's accepted tracks).
  - Masking: cut random spans of 1 to N steps, sampling N from our real gap-length histogram rather than uniformly, so training matches deployment.
  - Synthetic pretraining: simulate rolling with friction, bounces, passes between simulated player positions and lofted balls projected through our homography. Randomise friction, drag, restitution, pitch scale, frame rate (6 to 10 Hz) and detection noise.
  - Fine-tuning: fine-tune on real spans.
  - Augmentation: apply the "sudden end" and keypoint-noise augmentations that mattered in table tennis.
- Kienzle's 74% to 92% jump implies that augmentations mimicking our real failure modes may matter more than model choice: false detections on cones, panning jitter, and a ball lost behind a player.
- Scale: tens of thousands of short sequences seem to be the working size for transformer and diffusion models. A few hundred of our runs, each with dozens of good spans, plus unlimited synthetic data, plausibly reaches that order. This is an estimate, not a sourced figure.

### Gaps
- No football-specific sim-to-real gap-filling result was found.
- No ball paper using a gap-length curriculum was found.
- No paper reports how gap-fill accuracy scales with the number of real training sequences (a learning curve).

## Uncertainty output (mixture density, diffusion samples, particle sets) and how it is scored

### Takeaway
In sports, the uncertainty-aware state of the art is diffusion with per-state variance and a learned per-mode error ranker (U2Diff and its TPAMI version), scored with minADE_K / minFDE_K over 20 samples, NLL, and a coverage-style "AccRate". Deterministic ball models (ballradar, TranSPORTmer, Peral) report only ADE and max error.

### Cited Findings
- U2Diff predicts state-wise uncertainty via an NLL loss on the predicted noise and maps latent uncertainty to real-space states. A RankNN gives each of K sampled modes an error probability. — [arXiv 2503.18589](https://arxiv.org/abs/2503.18589v2)
- TPAMI version metrics on Soccer-U:
  - minADE20 and minSADE20 (scene-level best of 20)
  - NLL (about -3.60 for U2Diffine)
  - AccRate (97.0%, minimum over modes 98.3% as reported)
  - Spearman correlation between predicted uncertainty and actual error (median 0.40 for average uncertainty, 0.79 for RankNN error probability)

  — [arXiv 2605.10717](https://arxiv.org/html/2605.10717)
- ballradar, TranSPORTmer and Peral report mean position error (ADE) and max error in metres, plus possession and ball-state accuracy. — [arXiv 2512.19528](https://arxiv.org/html/2512.19528)
- The racquetball tracker reports ADE and Average Mahalanobis Distance (a covariance-aware score), not FDE. — [arXiv 2510.20126](https://arxiv.org/html/2510.20126v1)

### Inferences
- For our viewer, the RankNN finding is the useful one: a learned "how wrong is this fill" score correlated with true error at 0.79, much better than raw predicted variance (0.40). A cheap analogue is to train a small classifier to predict whether a fill will be within X m, and hide fills it rejects ("draw nothing" rather than a wrong line).
- Scoring for our gate: report ADE plus coverage (the share of true positions inside the drawn uncertainty region) on held-out masked spans, plus the share of fills hidden. That rewards abstaining when unsure.

### Gaps
- No ball-specific mixture-density or particle-set learned model with reported coverage was found.

## Public datasets with ball tracks for pretraining (SoccerNet, SoccerTrack v2, Metrica, SkillCorner, DFL Bundesliga, ISSIA-CNR, TeamTrack)

### Takeaway
For pitch-coordinate ball tracks, the cleanest licence is the DFL/IDSSE Bundesliga set: 7 matches, players and ball at 25 fps, CC BY 4.0. SkillCorner open data (10 A-League matches, 10 fps, broadcast-derived, repo labelled MIT) is closest to our partial-visibility situation. Metrica (3 games) has no formal licence. SoccerNet-Tracking has image-space ball boxes at 25 fps, but SoccerNet data is partly NDA-gated. SoccerTrack v2 gives events, not per-frame ball positions.

### Cited Findings
- IDSSE / DFL (Bassek, Rein, Weber, Memmert, Scientific Data 12:195, 2025). 7 matches (2 Bundesliga, 5 2. Bundesliga, 2022/23) with synchronised event data and x-y positions of players and ball. 25 fps according to the Hugging Face card (not confirmed in the paper text read). CC BY 4.0. On Figshare (DOI 10.6084/m9.figshare.28196177), loadable with kloppy. Tracking is from TRACAB according to the card. — [PMC 11787359](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11787359/); [HF idsse-data](https://huggingface.co/datasets/pysport/idsse-data/blob/main/README.md)
- SkillCorner opendata: 10 A-League 2024/25 matches of broadcast tracking at 10 fps, with ball data. Players carry an `is_detected` flag (on screen or extrapolated), and no ball flag is documented. The repo shows an MIT licence, but it is unclear whether that covers the data. SkillCorner asks to be credited. — [SkillCorner/opendata](https://github.com/SkillCorner/opendata)
- Metrica sample data: 3 games, synchronised tracking and events. No formal licence, only "be responsible" and "acknowledge the source". ballradar used Games 1 and 2 at 25 Hz, downsampled to 10 Hz. — [metrica-sports/sample-data](https://github.com/metrica-sports/sample-data); [ar5iv 2306.08206](https://ar5iv.labs.arxiv.org/html/2306.08206)
- SoccerNet-Tracking: 200 clips of 30 s plus one full half, from 12 Swiss Super League 2019 games. Main-camera broadcast video with boxes at 25 fps, including the ball (297 tracklets, 215,156 boxes). Keyframes are annotated manually and interpolated between. — [arXiv 2204.06918](https://arxiv.org/pdf/2204.06918)
- The SoccerNet SDK requires an NDA password for challenge videos and for `spotting-ball-2023`. The tracking set's gating and licence text were not confirmed. — [SoccerNet on PyPI](https://pypi.org/project/SoccerNet)
- SoccerTrack v2 (arXiv 2508.01802): 10 full-length panoramic 4K university matches (BePro cameras). Labels are game state (2D pitch coordinates, IDs, roles, teams) plus 12-class ball action spotting with event timestamps. No per-frame ball track was found in the descriptions. Licence not found. Yet U2Diff's Soccer-U benchmark built from it lists "22 players plus the ball", so some ball positions must exist. — [arXiv 2508.01802](https://arxiv.org/html/2508.01802v1); [arXiv 2605.10717](https://arxiv.org/html/2605.10717)
- The original SoccerTrack (CVPRW 2022) used an 8K fisheye plus drone video with GNSS. UniTraj's soccer data is its top-view subset. — [CVPRW 2022](https://openaccess.thecvf.com/content/CVPR2022W/CVSports/papers/Scott_SoccerTrack_A_Dataset_and_Tracking_Algorithm_for_Soccer_With_Fish-Eye_CVPRW_2022_paper.pdf); [UniTraj-pytorch](https://github.com/colorfulfuture/UniTraj-pytorch)

### Inferences
- For a private app:
  - Pretraining (licence and quality): IDSSE CC BY 4.0 at 25 fps, downsampled to our rate.
  - Partial-visibility fine-tuning: SkillCorner, licence to be confirmed.
  - Image-space ball inpainting: SoccerNet-Tracking, subject to its NDA or terms.
- All of these are professional; speeds and pitch sizes differ from youth football. Synthetic data plus our own spans remain necessary.

### Gaps
- Licences not verified: ISSIA-CNR and TeamTrack (not searched within budget), the text of the SoccerNet-Tracking licence or NDA, the SoccerTrack v2 licence, and whether SkillCorner's MIT covers the data.
- Whether the IDSSE ball data includes z (height) was not confirmed.
