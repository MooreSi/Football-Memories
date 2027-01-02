# Restarts, stoppages, set pieces and fouls: automatic detection from match video

Scope note: about 20 searches and fetches. Several primary PDFs could not be read (arXiv survey 2410.01304 came back as binary with no text tool on this machine; the Sheffield Hallam "Mills, Automatic Event Detection" paper is behind bot protection). Those are listed under Gaps and not used as evidence.

## 1. Which cues work best for ball-out-of-play and restart detection (ball vs lines, formations, ball stillness, run-up, keeper placing ball)?

### Takeaway
The strongest published evidence for restart typing comes from tracking data, not pixels: a deterministic decision tree over ball position, possession and player configuration during dead-ball intervals reaches over 90% detection for most event types. Free kicks are the hardest class, because they have no fixed location pattern, so rule systems fall back to calling them "free kick" when corner, throw-in and goal-kick patterns fail.

### Cited Findings
- Vidal-Codina et al. (arXiv 2202.00804, v3 Aug 2022, older work) use a deterministic decision tree in two steps: (1) who possesses the ball in each frame, plus player configurations during ball-out-of-play intervals; (2) possession changes combined with the laws of the game to label in-game events and set pieces. They report "+90%" detection rate in most event categories against manual annotation, across several tournaments and tracking providers. The abstract gives no per-event precision or recall. — [arXiv 2202.00804](https://arxiv.org/abs/2202.00804v3)
- In the same method, free kicks are the default when no corner, throw-in or goal-kick pattern matches. Known confusions: free kicks near the corner mark labelled as corners, and free kicks near the touchlines labelled as throw-ins (search summary of the paper's text). — [arXiv 2202.00804](https://arxiv.org/pdf/2202.00804v3)
- SoccerCPD (formation and role change-point detection from tracking) and a related patent use a role "switch rate": during set pieces players leave their formation roles, and a switch rate of about 0.9 or higher flags a set piece without labelled data. — [SoccerCPD arXiv 2206.10926](https://arxiv.org/pdf/2206.10926); [US patent 12236681](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12236681)
- An MIT thesis proposes learning-based set-piece classification from tracking data and reports it "shows promise" separating corners, free kicks and throw-ins (no figures in the search summary). — [MIT DSpace 1721.1/156805](https://dspace.mit.edu/handle/1721.1/156805)
- An Aalborg University master's thesis classifies corner kicks into six types from 2,132 corner situations at 25 fps using eight features, scored by F1 (this is corner sub-typing, not detection). — [AAU, Classifying Corner Kicks in Football](https://projekter.aau.dk/projekter/files/715590408/Classifying_Corner_Kicks_in_Football.pdf)
- A 2026 Sports Engineering paper notes set pieces are hard to detect automatically because of player visibility, ball tracking errors and subjective event definitions (search summary only). — [Springer s12283-022-00381-6 link as returned](https://link.springer.com/doi/10.1007/s12283-022-00381-6)

### Inferences
- For a fixed panoramic camera, the Vidal-Codina design maps directly onto a game-state pipeline: once ball and players are on pitch coordinates, "ball last seen outside a line + which side touched it last + where play restarts" gives corner vs goal kick vs throw-in with plain rules. The remaining hard case is the free kick, which needs a stoppage cue (see section 4) rather than a location cue.
- Cues that are cheap and robust at low resolution: ball stationary for 1 s or more at a restart spot; ball position at restart relative to the corner arc, six-yard box or touchline; crowd of players in the box (role switch or density in the penalty area) for corners and attacking free kicks; all players' speeds collapsing (dead ball). The keeper placing the ball and the taker's run-up are plausible but no paper found measures them.
- Known failure: free kicks near a corner or touchline get mistyped; a taker-side check (throw-in = ball above head height / player at the line; corner = ball inside the arc) would separate them.

### Gaps
- No per-event precision/recall for the tracking-data rule system was available from the abstract.
- No paper found that measures "goalkeeper placing the ball" or "run-up" as a restart cue.
- No published work found on restart detection for 7v7/9v9 youth games on half pitches, where the nearest lines may be cones or overlapping markings.

## 2. SoccerNet action spotting and ball action spotting: classes, per-class scores, top methods, transfer to panoramic amateur video

### Takeaway
On broadcast SoccerNet-v2 (17 classes, older per-class figures), corners, ball out of play, throw-ins and goals are among the easiest classes, while offside, indirect free kicks, shots and cards are hard. The 2024 Ball Action Spotting winner T-DEED reached 73.39 mAP@1 over 12 ball classes; the 2025 team-aware version was won at 60.03 Team-mAP@1. Every one of these is trained on broadcast footage with replays, close-ups and graphics, and no published result shows them transferring to a single panoramic amateur camera.

### Cited Findings
- SoccerNet-v2 per-class Average-mAP (loose, 5-60 s tolerance), best method of Cioppa et al. 2021 (colour composition + ResNet-34 + FCL, overall 46.8%; older work): Penalty 50.5, Kick-off 34.8, Goal 76.2, Substitution 60.4, Offside 33.6, Shot on target 32.5, Shot off target 33.0, Clearance 55.4, Ball out of play 68.7, Throw-in 59.9, Foul 56.2, Indirect free kick 45.5, Direct free kick 48.6, Corner 78.7, Yellow card 50.4, Red card 8.5, Yellow->Red 3.1. CALF (older) had Kick-off 37.2, Corner 71.8, Throw-in 56.4, Ball out of play 63.9, Foul 53.0. — [arXiv 2104.09333 Table 2](https://ar5iv.labs.arxiv.org/html/2104.09333)
- SoccerNet-v2 class definitions: kick-off is the first pass by the two centre-circle players at the start of a half or after a goal; throw-in is the moment the ball is thrown; offside is the moment the assistant referee raises the flag; foul is the moment the foul is committed. — [SoccerNet-v2 supplemental, CVPRW 2021](https://openaccess.thecvf.com/content/CVPR2021W/CVSports/supplemental/Deliege_SoccerNet-v2_A_Dataset_CVPRW_2021_supplemental.pdf)
- Human-level Average-mAP on SoccerNet-v2 action spotting is reported as 80.5%. — [SoccerNet-v2 paper arXiv 2011.13367, via search summary](https://arxiv.org/pdf/2011.13367v1.pdf)
- Recent SoccerNet-v2 overall scores (tight / loose mAP) from Santra et al., CVPR 2025: their method 73.74 / 79.11; ASTRA 66.63 / 78.14; E2E-Spot RegNet-Y 800MF 61.82 / 74.05; E2E-Spot 200MF 61.19 / 73.25. The same table lists T-DEED at 39.43 / 52.93 (200MF) and 21.57 / 30.49 (800MF), taken "from the official repo", which looks like a different setup from T-DEED's own paper; treat the T-DEED SoccerNet-v2 numbers as unreliable. No per-class SoccerNet numbers in that paper. — [arXiv 2503.00147](https://arxiv.org/html/2503.00147)
- SoccerNet 2024 Ball Action Spotting: 12 classes (Pass, Drive, Header, High Pass, Out, Cross, Throw In, Shot, Ball Player Block, Player Successful Tackle, Free Kick, Goal). Leaderboard mAP@1 / tight avg-mAP: T-DEED 73.39 / 77.25; UniBw Munich VIS 71.35 / 75.24; FS-TAHAKOM 67.09 / 70.64; MobiusLabs 62.53 / 66.13; baseline 56.15 / 60.60. Per-class AP not reported. — [SoccerNet 2024 results, arXiv 2409.10587](https://arxiv.org/html/2409.10587v1)
- T-DEED (winner): 2D backbone with Gate-Shift-Fuse modules, temporally discriminant encoder-decoder, trained jointly on SoccerNet-Ball and SoccerNet-v2 with two heads; 100-frame clips at 796x448; ensemble of two models. Code: github.com/arturxe2/T-DEED. — [arXiv 2409.10587](https://arxiv.org/html/2409.10587v1); [T-DEED repo](https://github.com/arturxe2/T-DEED); [T-DEED paper arXiv 2404.05392](https://arxiv.org/html/2404.05392v2)
- SoccerNet 2025 Team Ball Action Spotting (same 12 classes, plus which team): Team-mAP@1 / mAP@1: dudek 60.03 / 61.56; Intellindust-AI-Lab 56.78 / 63.39; KIST-BAS 56.08 / 58.09; FSI-Tahakom 55.51 / 63.89; baseline 51.72. Winner re-implemented T-DEED with one joint team-action head, mirroring/crop/brightness augmentation, pretraining on 500+ broadcast matches and Bayesian hyperparameter tuning. — [SoccerNet 2025 results, arXiv 2508.19182](https://arxiv.org/html/2508.19182v1)
- UniSoccer / MatchVision (Rao et al., CVPR 2025): SoccerReplay-1988 dataset of 1,988 matches from six European leagues, labels from text commentary including "free kick", "lead to corner", "foul (no card)"; MatchVision encoder improves event classification. No per-class corner/free-kick figure found. — [arXiv 2412.01820](https://arxiv.org/html/2412.01820v3); [CVPR 2025 supplemental](https://openaccess.thecvf.com/content/CVPR2025/supplemental/Rao_Towards_Universal_Soccer_CVPR_2025_supplemental.pdf)

### Inferences
- The per-class pattern (corner, out of play, throw-in, goal easy; offside, indirect free kick, shots hard) matches what a location-based rule system would predict: the easy classes have a fixed place on the pitch and a clear dead-ball moment.
- Broadcast cues these models lean on (close-ups of the taker, replays after fouls, graphics, camera cuts to the corner flag) are absent in Veo/Hudl panoramic footage, so scores will drop; how far is not published. Fine-tuning T-DEED on locally labelled panoramic clips (for example from owner-corrected tags or vendor tags) is the realistic route; T-DEED's 796x448 input is already low-resolution, which suits a panorama crop.
- SoccerNet-Ball's "Out", "Throw In" and "Free Kick" are the classes most relevant here; "Goal kick" and "Corner" are not in the ball task, only in SoccerNet-v2 (corner) or nowhere (goal kick is not a SoccerNet-v2 class).

### Gaps
- No per-class AP for SoccerNet-Ball 2024/2025 or for E2E-Spot/ASTRA per class on SoccerNet-v2 was found in readable form.
- No published transfer study of SoccerNet-trained spotters to fixed panoramic amateur cameras was found.
- Goal kick is not a SoccerNet-v2 class, so there is no public benchmark number for goal-kick spotting.

## 3. Audio: referee whistle detection

### Takeaway
Whistle detection is well understood as signal processing (band energy threshold or MFCC/FFT features with a small classifier, CNNs in RoboCup), but the literature is mostly broadcast or robot soccer; confusion with crowd and other whistles is the stated failure mode, and audio plus video context is recommended. No study on amateur pitch audio from a Veo-style camera was found.

### Cited Findings
- A soccer highlights paper uses a whistle detector based on energy in a frequency band with a threshold, and notes video context is needed to tell the referee's whistle from vuvuzelas, horns and supporters' whistles. — [arXiv 1411.6496](https://arxiv.org/pdf/1411.6496)
- An older CVPR workshop paper on soccer audio event detection notes similar sound classes (crowd cheering, singing) as main error sources (older work, 2004). — [Baillie and Jose, CVPR 2004 workshop](https://www.dcs.gla.ac.uk/~jj/publications/conference/2004/bailliem_m_cvpr04.pdf)
- A RoboCup study on NAO robots uses continuous CNNs for real-time whistle detection. — [arXiv 2411.17347](https://pdf.arxiv.org/pdf/2411.17347)
- A UvA bachelor thesis reports FFT and MFCC features giving high accuracy for whistle classification on low-end hardware. — [Vermaas thesis](https://staff.fnwi.uva.nl/a.visser/education/bachelorAI/daniel_vermaas_thesis_bsc.pdf)
- An AES paper detects basketball referee whistles and horns with one-class classifiers. — [AES e-lib 20323](https://www.aes.org/e-lib/browse.cfm?elib=20323)

### Inferences
- Referee whistles are narrowband tones around 2-4 kHz with harmonics, so a band-energy or spectrogram template detector is cheap. On amateur pitches the main risks are: no whistle audible at the camera (camera on the far touchline, wind), parents' shouting, whistles from adjacent pitches (common at youth venues with several games side by side). Whistle should be used as a supporting cue that raises confidence for a stoppage already suggested by vision (ball still, players stop), not as a trigger.
- A whistle also fires at kick-off, half-time and full-time, which is useful for period boundaries.

### Gaps
- No measured whistle-detection accuracy on amateur or youth football audio was found.
- No study on whether Veo or Hudl cameras record usable audio at distance.

## 4. Foul detection: SoccerNet-MVFoul / VARS, pose contact, play-stopping inference

### Takeaway
Direct foul classification from video is weak even on pro multi-view broadcast clips: the 2025 challenge winner reached 52.22% combined balanced accuracy (foul type plus offence/severity), and VARS recognises foul type in about 50% of cases. For amateur panoramic video, the practical cue is not the contact itself but the stoppage it causes: play stops, the ball is placed and a free kick is taken from near the spot.

### Cited Findings
- VARS (Held et al., 2023): on SoccerNet-MVFoul (3,901 actions, 2-4 synchronised views, 5 s clips) the system recognises foul type in 50% of instances and the sanction in 46%. — [VARS arXiv 2304.04617](https://ar5iv.labs.arxiv.org/html/2304.04617)
- SoccerNet 2024 Multi-View Foul Recognition, combined balanced accuracy (mean of type BA and offence/severity BA): WJB (M2VFCN, multi-task, adaptive loss for imbalance, Kinetics-400 pretrain) 44.76; MLV_SoccerNet (VideoChat2-based) 42.50; MobiusLab (single live view, 720x1280 grayscale, light backbone) 42.23; UniBw Munich VIS (TAdaFormer-L/14 ensemble) 42.05; baseline 36.99. — [arXiv 2409.10587](https://arxiv.org/html/2409.10587v1)
- SoccerNet 2025 Multi-View Foul Recognition: UniBW Munich VIS 52.22 (single TAdaFormer-L/14, Kinetics 400/710 pretrain, max pooling over views, learned view embedding for live vs replay); zhangcc 49.91 (ViT-L, adaptive hybrid pooling); yeyee 49.32 using zero-shot prompting of a video LLM with no task-specific training. — [arXiv 2508.19182](https://arxiv.org/html/2508.19182v1)
- Follow-up work by Held et al. on towards automated refereeing is at ORBi (not read). — [Held 2025 ORBi](https://orbi.uliege.be/bitstream/2268/333460/1/Held2025Towards.pdf); [Held arXiv 2407.12483](https://arxiv.org/abs/2407.12483v2)
- On SoccerNet-v2 broadcast, the "Foul" class reached 56.2 Average-mAP (older method), indirect free kick 45.5, direct free kick 48.6. — [arXiv 2104.09333](https://ar5iv.labs.arxiv.org/html/2104.09333)

### Inferences
- The MobiusLab single-view entry (42.23, close to the multi-view winners in 2024) suggests replays add less than expected, but its input was still a broadcast close-up at 720p, far larger per player than a panorama.
- Realistic approach for amateur video: detect a "dead-ball free kick" from (a) collective speed drop of most players within 1-2 s, (b) ball still at a spot in play (not near a line), (c) restart by one player with others at distance (wall / 9.15 m clearance is often not respected in youth games), optionally (d) whistle. Then attribute the foul to the location and the time a few seconds before. This avoids contact classification entirely. No paper measuring this end to end was found.
- Pose-based contact detection at Veo resolution (players tens of pixels tall) is unlikely to work; no source tested it.

### Gaps
- No published pose-based contact / foul detection results on low-resolution amateur footage were found.
- No published "play stopped, therefore foul" inference study with numbers.

## 5. Offside from a single panorama in youth football

### Takeaway
Single-camera offside research is thin and mostly proof-of-concept (best measured figure about 83% accuracy on 240 instances). For youth football it is close to infeasible as a call, and of limited value since U9-U11 formats often do not apply offside or use retreat lines; a cheap proxy is the restart itself: an indirect free kick taken by the defending side from their own half with no preceding contact.

### Cited Findings
- YOLOv8 offside study (Abdel-Fattah and Belhaouari, HBKU): 83.0% accuracy, 85.0% precision, 87.0% recall, 86.0% F1 over 240 test instances; authors say single-camera constraints and a small dataset restrict it to proof of concept. — [HBKU record](https://elmi.hbku.edu.qa/en/publications/yolov8-computer-vision-for-automated-offside-detection-in-profess/)
- "Real Time Offside Detection using a Single Camera in Soccer" (arXiv 2502.16030, 2025) is a proposal with keypose and 3D line detection, no measured accuracy. — [arXiv 2502.16030](https://arxiv.org/html/2502.16030v1)
- Vision-based dynamic offside line marker (2018, older): Hough transform, colour quantisation, vanishing points; no accuracy reported. — [arXiv 1804.06438](https://ar5iv.labs.arxiv.org/html/1804.06438)
- An IJACSA 2025 paper claims 99.85% offside accuracy on live footage; setup unclear and the figure looks implausible without verification. — [IJACSA Vol 16 No 1 Paper 114](https://thesai.org/Downloads/Volume16No1/Paper_114-AI_Driven_Image_Recognition_System.pdf)
- On broadcast SoccerNet-v2, offside is one of the hardest classes (33.6 Average-mAP for the better 2021 method) and is defined by the flag going up, a cue a panoramic amateur camera will rarely see. — [arXiv 2104.09333](https://ar5iv.labs.arxiv.org/html/2104.09333); [SoccerNet-v2 supplemental](https://openaccess.thecvf.com/content/CVPR2021W/CVSports/supplemental/Deliege_SoccerNet-v2_A_Dataset_CVPRW_2021_supplemental.pdf)

### Inferences
- With a calibrated pitch and player positions, a "second-last defender" line at the moment of a forward pass is computable, but errors of 1 m in position (typical for far-side players in a panorama) swamp the decision. A proxy is more honest: label "possible offside" when play stops with the ball in the attacking half, and the restart is taken by the defending team from near where the attacker was.
- Youth format rules (retreat lines, no offside at the youngest ages in some associations) should be checked per format before spending effort; not sourced here.

### Gaps
- No offside study on youth or amateur panoramic footage was found.
- Format-specific offside rules for U9-U14 in England were not researched here.

## 6. Commercial amateur systems: how they detect set pieces and what they say about accuracy

### Takeaway
Veo publicly lists corners, free kicks, goal kicks, penalties, kick-offs, shots and goals as AI-detected events, but publishes no accuracy figure; an independent analyst called its detection "nowhere near 100%". Pixellot claims above 90% overall AI accuracy with no per-event breakdown. Hudl, Spiideo and others publish event taxonomies but not which events are automatic or how accurate. No vendor describes its method beyond "CNN" or "AI".

### Cited Findings
- Veo lists detected events as goals, kick-offs, half-time, corners, free kicks, goal kicks, penalty kicks and shots on goal. — [Veo football page](https://www.veo.co/sport/football)
- Veo added corner kicks and goal kicks to tagged highlights in a February 2023 update, and later says it tags all free kicks and penalties. — [Veo: AI now fully tags your game](https://www.veo.co/article/veos-ai-now-fully-tags-your-game)
- A later Veo update introduced "Football Events": goals, shots, corners, free kicks, period starts/ends, penalties and goal kicks are detected and shown in an Events menu, but automatic clips are now generated only for shots and goals. — [Veo updates announcement](https://updates.veo.co/announcements/ann_GZ57rEqSYpaYA)
- A 2024 analyst review (switching from Pixellot to Veo) says Veo's event detection is nowhere near 100% accurate and that users add missed events manually; it says Pixellot picks up shots, goals and restarts, while Veo also picks up free kicks, penalties, corners and goal kicks (single user's account). — [Medium, Switching from Pixellot to Veo](https://medium.com/miggle/switching-from-pixellot-to-veo-e19be34df9de)
- Pixellot says its AI is above 90% accurate, not 100%, using CNNs for image recognition. — [NVIDIA blog on Pixellot](https://blogs.nvidia.com/blog/2023/09/28/pixellot-vision-ai-sports-broadcasting/); [NVIDIA blog, amateur sports](https://blogs.nvidia.com/?p=41045)
- A GlobalLogic case study for Pixellot reports event tagging time falling from 2 hours to minutes, no per-event accuracy. — [GlobalLogic case study](https://www.globallogic.com/insights/case-studies/ai-sports-video-production-platform/)
- Spiideo AutoData captures event data and player tracking live when a Spiideo camera is installed; set-piece coverage not stated. — [Spiideo](https://www.spiideo.com/?p=1997)
- Hudl's Assist taxonomy includes corner kicks, goal kicks, free kicks and penalties; AI game summaries with set-piece analysis are in beta for Assist+ teams. Assist is historically human-tagged; the sources do not say which set pieces are automatic. — [Hudl Assist soccer](https://www.hudl.com/products/assist/soccer); [Hudl What's new in soccer](https://www.hudl.com/blog/whats-new-soccer)

### Inferences
- Veo's move from auto-clipping every set piece to clipping only shots and goals suggests its set-piece detections were not precise enough to push as highlights; this is inference, not a stated reason.
- Veo's own event list is a usable weak label source for training or cross-checking, but must be treated as noisy.

### Gaps
- Nothing found on Trace, XbotGo or Balltime set-piece detection.
- No vendor publishes per-event precision/recall.

## 7. Rules-plus-learning hybrids: game-state reconstruction and temporal context

### Takeaway
SoccerNet Game State Reconstruction gives exactly the inputs a restart rule system needs (players on pitch coordinates, team, role, jersey), and top 2025 systems reach about 64 GS-HOTA on broadcast. Combining a GSR pipeline with Vidal-Codina-style rules, and a learned spotter (T-DEED) for timing, is the most plausible hybrid; no published paper evaluates this end to end for restarts.

### Cited Findings
- SoccerNet 2024 GSR winner Constructor.tech: 63.81 GS-HOTA (DetA 49.52, AssA 82.23) using YOLOv5, ReID, orientation, team ID, jersey numbers, calibration voting between a CNN-Transformer and a keypoint model, DeepSORT in pitch coordinates, tracklet joining by ReID/team/jersey/speed; baseline 23.36. — [arXiv 2409.10587](https://arxiv.org/html/2409.10587v1)
- SoccerNet 2025 GSR winner KIST-GSR: 63.90 GS-HOTA with YOLO-X, Deep-EIoU tracking with OSNet ReID, multi-frame keypoint pitch model, identity (role, jersey, colour) by LLaMA-3.2-Vision, tracklet split/merge, team by jersey colour clustering; baseline 29.01. — [arXiv 2508.19182](https://arxiv.org/html/2508.19182v1)
- Rule system on tracking data for set pieces: over 90% detection in most categories (see section 1). — [arXiv 2202.00804](https://arxiv.org/abs/2202.00804v3)
- Unsupervised set-piece flag from formation role switching (SoccerCPD). — [arXiv 2206.10926](https://arxiv.org/pdf/2206.10926)

### Inferences
- Suggested hybrid for panoramic amateur video: (1) dead-ball detector from ball stillness plus collective player slow-down (plus optional whistle); (2) restart typing by rules on ball position at restart and the side that last touched the ball before it left (corner vs goal kick needs last-touch team, which is the weak link at low resolution); (3) a learned classifier on a short clip window around the restart to fix ambiguous cases (free kick near corner, throw-in vs free kick near touchline); (4) temporal consistency (a goal must be followed by a kick-off; a ball out over the goal line must be followed by a corner or goal kick).
- "Last touch" is hard from a panorama; a substitute is which side takes the restart (team colour of the taker), which needs only team ID on one player standing still, a much easier problem.

### Gaps
- No published end-to-end evaluation of GSR-plus-rules restart detection on video (as opposed to tracking data).
- No GSR results on panoramic or youth footage were found; all GSR numbers are broadcast.
