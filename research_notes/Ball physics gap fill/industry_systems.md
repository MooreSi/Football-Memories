# Industry ball-tracking systems: how they locate an occluded or out-of-view ball and fill gaps (state as of Dec 2026)

Scope note: about 22 searches and fetches were run on 7 Dec 2026. Vendors say little in public about what they do when the ball is hidden. Most of the detail below comes from FIFA/UEFA explainers, trade press, academic validations and patents not assigned to the named vendors. Background knowledge that could not be confirmed against a source in this session is either marked "unverified" under Inferences or listed under Gaps. Two PDFs (an EPTS test-report supplement and Nathan's Hawk-Eye spin note) were downloaded but could not be read: no PDF text extractor was available in this environment.

## 1. How each system decides where the ball is when it cannot see it

### Takeaway
Elite football has moved from "see it with many cameras" to "see it with cameras plus a sensor inside the ball". The connected ball (Kinexon IMU, with UWB positioning at Euro 2024) gives a position and touch signal whether or not a camera can see the ball. Broadcast-only trackers (SkillCorner, Stats Perform/Opta Vision) openly model or extrapolate whatever is off-screen. Amateur wide-angle cameras (Veo) avoid physical loss by recording the whole pitch, then virtually follow the ball in software afterwards. None of the amateur vendors publishes how it fills ball gaps.

### Cited Findings

**Hawk-Eye (Sony): semi-automated offside, connected ball, goal-line**
- SAOT at the 2022 World Cup: 12 tracking cameras under the roof tracked the ball and up to 29 points per player, 50 times a second. AI combined the limb data with the ball data and alerted video officials. The officials then checked the automatically selected kick point and offside line by hand before informing the referee. This is a human-in-the-loop confirmation step. [FIFA SAOT page](https://inside.fifa.com/innovation/world-cup-2022/semi-automated-offside-technology); [FIFA media release](https://inside.fifa.com/en/technical/media-releases/semi-automated-offside-technology-to-be-used-at-fifa-world-cup-2022-tm)
- An IMU at the centre of the ball sent data to the video room 500 times a second, "enabling precise kick-point detection". The kick moment comes from the ball sensor, not from video. [FIFA SAOT page](https://inside.fifa.com/innovation/world-cup-2022/semi-automated-offside-technology)
- MIT Sports Lab analysed the SAOT trial data and TRACK at Victoria University validated the limb tracking. The system was trialled at the Arab Cup 2021 and the Club World Cup 2021. [FIFA media release](https://inside.fifa.com/en/technical/media-releases/semi-automated-offside-technology-to-be-used-at-fifa-world-cup-2022-tm)
- Goal-line technology: cameras run at 500 fps and can locate the ball when only about a quarter of it is visible. [WIPO Magazine](https://www.wipo.int/web/wipo-magazine/articles/goal-line-technology-getting-it-right-37357) The Premier League explainer says seven cameras per goal. It says the ball can be located from a small visible fraction, and that in extensive tests the ball was always visible enough for a decision. [Premier League](https://premierleague.com/news/60515)
- Sources disagree on the goal-line camera count: seven in the Premier League explainer, six in an element14 article on the IFAB approval. [element14](https://community.element14.com/learn/publications/b/blog/posts/ifab-gives-fifa-s-new-goal-line-technology-the-go-ahead)
- Method as generally described: cameras at different positions are triangulated into a 3D ball trajectory. [Wikipedia: Hawk-Eye](https://en.wikipedia.org/wiki/Hawk-Eye)

**adidas / Kinexon connected ball (WC 2022, WWC 2023, Euro 2024, WC 2026 Trionda)**
- Al Rihla (2022): a suspension system at the centre of the ball holds a 500 Hz IMU. Kinexon developed the sensor, and it works with a local positioning system installed at each venue. FIFA owns the raw data. [adidas News](https://news.adidas.com/football/adidas-reveals-the-first-fifa-world-cup-official-match-ball-featuring-connected-ball-technology/s/cccb7187-a67c-4166-b57d-2b28f1d36fa0); [FiveThirtyEight](https://fivethirtyeight.com/features/the-world-cups-new-high-tech-ball-will-change-soccer-forever)
- Euro 2024 Fussballliebe: a 14 g box with a UWB sensor and an IMU. heise reports UWB at 100 Hz and IMU at 500 Hz, both sending to an LPS around the pitch. Kinexon claims ball position to at least 10 cm. The ball also fed UEFA's semi-automated offside. [heise](https://www.heise.de/en/background/EURO-2024-How-player-tracking-works-technically-9768864.html?seite=3); [DFB](https://www.dfb.de/en/news/detail/fussballliebe-the-adidas-euro-matchball-256793/)
- Other sources give different rates, for example UWB at 500 Hz. The heise figures are the most specific but were not confirmed against Kinexon documentation. (Search summary of [Dawn of the connected ball, SGI Europe](https://www.sgieurope.com/technology/dawn-of-the-connected-ball/109356.article) and [retail-news.de](https://retail-news.de/adidas-em-2024-ball-fussballliebe-high-tech/))
- UEFA said the ball sensor recorded a hand touching the ball at Euro 2024, the first time it supported a refereeing decision. [Regensports](https://regensports.substack.com/p/smart-balls-on-display-at-major-tournaments)
- WC 2026 Trionda: reported to keep a 500 Hz IMU. Reports say the main change is where the sensor sits; Al Rihla suspended it in the centre. [Yanko Design](https://www.yankodesign.com/2026/06/04/adidas-trionda-pro-brings-connected-ball-technology-to-the-fifa-world-cup-2026/); [T3](https://www.t3.com/active/outdoor-tech/adidas-world-cup-ball-could-be-the-most-advanced-ever-kicked-in-a-professional-match-heres-why)

**ChyronHego TRACAB (Gen5)**
- Gen5 tracks the ball in x, y, z at 25 fps. [Sports Engineering 2026, 29:15](https://link.springer.com/content/pdf/10.1007/s12283-026-00549-4.pdf) (paywalled; seen only in search snippet); [Sporting KC](https://www.sportingkc.com/news/sporting-kc-enhances-broadcasts-with-tracab-technology-to-feature-advanced-match)
- Gen5 uses a distributed camera layout: cameras on both sides of the pitch and behind each goal, giving four angles. The vendor says on-site operators can be removed where clients prefer, which implies operators were standard before. [4rfv / ChyronHego release](https://www.4rfv.co.uk/industrynews/259410/chyronhego_unveils_tracab_gen5); [Digital Media World](https://www.digitalmediaworld.tv/broadcast/2391-chyronhego-tracab-gen5-updates-tracking-algorithms-adds-ai-recognition)
- Bundesliga roll-out of the latest generation. [DFL](https://www.dfl.de/en/innovation/positional-tracking-takes-a-big-leap-forward-as-latest-generation-is-installed-at-bundesliga-and-bundesliga-2-stadiums/)

**SkillCorner (broadcast tracking)**
- SkillCorner maps all 22 players even when off-screen, using "intelligent extrapolation" that predicts their most likely positions. [SkillCorner XY Tracking](https://skillcorner.com/products/football/xy-tracking-data)
- Its open data has an `is_detected` flag (detected on screen vs extrapolated) and a separate `_tracking_extrapolated.jsonl` file. [SkillCorner Open Data](https://skillcorner.github.io/opendata/)
- No public technical detail was found on how SkillCorner handles the ball when it is off-screen. [SkillCorner XY Tracking](https://skillcorner.com/products/football/xy-tracking-data)
- Academic context: in broadcast footage players often leave and re-enter the moving camera's view, causing heavy occlusion. [arXiv 2311.14642](https://arxiv.org/html/2311.14642v1)

**Stats Perform / Opta Vision**
- Stats Perform says it built foundation models that rebuild complete tracking data from partial remote (broadcast) inputs. It says it learned a mapping between events and tracking data and uses it for gap filling. The pipeline includes ball tracking. [NVIDIA case study](https://www.nvidia.com/en-us/case-studies/stats-perform/); [Stats Perform GenAI blog](https://www.statsperform.com/resource/applications-of-generative-ai-in-sport-q2-update-part-two)
- Opta Vision combines event and tracking data, including remote tracking from video. [Stats Perform press](https://www.statsperform.com/press/stats-perform-to-launch-opta-vision/)

**Second Spectrum (Genius Sports), Track160, Signality, Fortune/KAI**
- No primary source on their ball-occlusion handling was retrieved this session (see Gaps).

**Amateur and grassroots**
- Veo Cam 3 records the whole pitch. After upload, AI generates a follow-cam view by finding ball and player positions frame by frame. Veo concedes the tracked view can briefly lose the ball, but the full recording still holds it. [Veo article](https://www.veo.com/en-us/article/football-ai-camera-smarter-film-sharper-coaching-better-results); [Veo guide](https://www.veo.com/article/ai-camera-for-sports-guide)
- Veo began (around 2017) as a Copenhagen deep-learning system to detect where the action is and follow the ball. [NVIDIA blog](https://developer.nvidia.com/blog/ai-technology-automatically-records-soccer-matches)
- Pixellot says its auto-tracking can lock onto a second ball when the in-play ball disappears, then jump back once the real ball reappears. A buffer is used to correct such mistakes. [Pixellot blog](https://www.pixellot.tv/blog/can-robotic-cameras-replace-human-camera-operators-in-sports/)
- Barca Innovation Hub on Pixellot: a latency buffer lets the system "look into the future" before framing, and player detection complements ball detection. [Barca Innovation Hub](https://barcainnovationhub.fcbarcelona.com/blog/how-pixellots-ai-technology-works-to-streamline-workflows-at-fc-barcelona/)
- Known failure: a Scottish club's AI camera (vendor not confirmed in this session) followed a linesman's bald head instead of the ball. [Gizmodo](https://gizmodo.com/ai-camera-mistakenly-tracks-referee-s-bald-head-instead-1845548314) A Pixellot user league notes it sometimes misses the ball and advises switching to Panoramic mode with manual pointing. [Floorball ACT](https://www.floorballact.org.au/about/pixellot)
- Spiideo has tracking modes including a default ball-or-players mode and an "All Players" mode. It does not document how it switches when the ball is lost. [Spiideo Dictionary](https://support.spiideo.com/en/articles/10943874-the-spiideo-dictionary)
- Hudl bought Balltime (volleyball AI: ball trajectories, 3D play views) in Feb 2025, then Titan Sports (GPS) and FastModel in 2025. No source links Balltime tech to Hudl Focus football tracking. [Hudl blog](https://www.hudl.com/blog/hudl-expands-volleyball-focus-through-game-changing-acquisition-of-balltime); [Silicon Prairie News](https://siliconprairienews.com/2025/06/lincoln-based-hudl-acquires-titan-sports-and-balltime-expanding-access-to-performance-data-for-athletes/)

**Patented methods for estimating an occluded ball (assignees not confirmed as the named vendors)**
- One US patent describes inferring the ball's location from the location of the ball-holding player, tracking the ball through occluded frames by designating that player. [USPTO 11861907, "Technology to automatically locate ball-holding players in multi-camera video feeds"](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11861907)
- US 10,241,205 stores the possessing player's location as the ball's location, and treats a change of associated player as a change of possession. [Justia](https://patents.justia.com/patent/10241205)
- Sensor-in-ball tracking patents ("Systems and methods for tracking sports balls configured with electronic components"). [USPTO 10486032](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10486032); [USPTO 12121777](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12121777)
- US 8,184,855 ("Three-level scheme for efficient ball tracking") classifies frames as global, medium, close-up or out-of-view, then links ball candidates into trajectories. [USPTO 8184855](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8184855)
- CA3061908C "Ball trajectory tracking" uses a neural network to locate a ball trajectory across frames (assignee not confirmed). [Google Patents](https://patents.google.com/patent/CA3061908C/en)
- US 9,036,864 "Ball trajectory and bounce position detection". [Google Patents](https://patents.google.com/patent/US9036864B2/en)

### Inferences
- Elite football now has three layers for ball gaps: (a) multi-camera redundancy (many views, high frame rate on the goal line, a quarter of the ball is enough); (b) a ball sensor, which gives touch and kick timing at 500 Hz, plus UWB position where an LPS is installed, so position no longer depends on line of sight; (c) a human operator confirming the critical moment (SAOT kick point). How optical and sensor data are fused is not described in any source found.
- Broadcast-only providers treat off-screen as normal and say so: SkillCorner flags extrapolated rows, and Stats Perform describes generative reconstruction from events. That suggests the ball is probably reconstructed off-screen from event context (who had it, where the next event happened) rather than from physics. This is not confirmed for the ball specifically.
- The patents show that "snap the ball to the possessing player" during occlusion is a known, patented approach in industry.
- Amateur products do not disclose gap filling. Pixellot's description (buffer, look-ahead, player detection as a complement) suggests delayed smoothing that uses player positions as a prior for where play is. That is a camera-framing method, not a ball-coordinate method.
- Unverified background knowledge: Veo Analytics and Pixellot both produce heatmaps and stats, but nothing found says whether those come from ball coordinates that include filled gaps.

### Gaps
- No primary source this session for Second Spectrum's ball pipeline or patents. Searching for Second Spectrum, ChyronHego, Hawk-Eye, Veo and Pixellot as assignees returned none; a direct assignee search on Google Patents is needed.
- No detail found on Hawk-Eye football tracking (SkeleTRACK) camera counts or frame rates beyond the SAOT figures, or on how the optical ball is fused with the Kinexon sensor.
- Track160, Signality (acquired by Spiideo), Fortune/KAI, Trace, XbotGo, Once Sport, Playermaker, Footbar, Zone14 and 2025-2026 entrants were not researched within the tool budget. Note that Playermaker, Footbar and Zone14 are, to my knowledge (unverified), foot or body sensors and do not track the ball's position.
- Hudl Focus football ball-tracking behaviour is not documented in anything found.

## 2. Physics models publicly described

### Takeaway
The only fully public trajectory models are from baseball and cricket. Statcast's public 9-parameter (constant-acceleration) fit, and Nathan's method of splitting it into drag and Magnus, are documented. Hawk-Eye cricket's predicted path is described only as a statistical or physics projection, with claimed millimetre-level accuracy. No football vendor publicly describes a physics model for ball gaps.

### Cited Findings
- Statcast/TrackMan publish a "9P" fit: release position (x0, y0, z0), release velocity (vx0, vy0, vz0) and constant average acceleration (ax, ay, az). This is the same model PITCHf/x used. Movement values derived from it are approximations. [FanGraphs THT: Pitch Movement, Spin Efficiency](https://tht.fangraphs.com/pitch-movement-spin-efficiency-and-all-that/); [FanGraphs: Lurking Error](https://tht.fangraphs.com/the-lurking-error-in-statcast-pitch-data/)
- Statcast was camera plus radar from 2015 to 2019 and became Hawk-Eye from 2020. [MLB glossary](https://www.mlb.com/glossary/statcast)
- Nathan's Hawk-Eye analysis starts from the 9P fit. He takes drag as the projection of the net acceleration onto the negative mean-velocity direction, and treats the rest (after gravity) as lift (Magnus plus non-Magnus effects such as seam-shifted wake). [Nathan, Hawk-Eye Spin Analysis Part I](https://baseball.physics.illinois.edu/HawkeyeSpinAnalysis-Part%20I-rev1.pdf) (search snippet only; the PDF could not be parsed)
- The earlier TrackMan-era fit uses drag and two spin components. Once those are known, the full trajectory can be calculated very accurately. [Beyond the Box Score / TrackMan SpinAxis](https://www.beyondtheboxscore.com/trackman/SpinAxis.pdf)
- A constant-acceleration model is a simplification. Its total acceleration includes gravity, so it is not the same as reported induced movement. [CalledThird](https://calledthird.pages.dev/analysis/tunneling-atlas-physics)
- Hawk-Eye cricket projects the path with a statistical algorithm based on the expected pathway. Accuracy claims: about 5 mm on the measured path, and within about 20 mm on prediction even when impact is close to the bounce point. Hawk-Eye's developer has said it does not predict the path after a bounce. [topendsports](https://www.topendsports.com/sport/cricket/equipment-hawkeye.htm); [ESPNcricinfo](https://www.espncricinfo.com/story/a-threat-or-an-advantage-250359)
- Independent critics (New Statesman, 2013) estimated from frame rate and ball speed that the achievable accuracy is lower than replays imply, and that errors are sometimes "much bigger" than the averages. [New Statesman](https://www.newstatesman.com/culture/sport/2013/12/cricket-tennis-and-now-football-use-hawk-eye-how-accurate-it)
- Academic single-camera soccer ball localisation uses an Extended Kalman Filter, but fails under extended occlusion. [arXiv 2506.07981](https://arxiv.org/html/2506.07981v1) Physics-based trajectory methods tend to fail when the ball is occluded or players interact with it unpredictably. [TOTNet, arXiv 2508.09650](https://arxiv.org/html/2508.09650v1) An MIT Technology Review piece explains why ball tracking works in tennis and cricket but not football. [MIT Technology Review 2015](https://www.technologyreview.com/2015/11/26/247406/why-ball-tracking-works-for-tennis-and-cricket-but-not-soccer-or-basketball/)
- Monocular 2D-to-3D ball trajectory estimation research. [arXiv 2506.05763 "Where Is The Ball"](https://arxiv.org/html/2506.05763v1)

### Inferences
- What transfers to football: a constant-acceleration (9P-style) fit is only valid for a free-flight segment between touches. Each free-flight segment of a football (pass, cross, shot) can be fitted with gravity plus constant drag/lift over a short window. The segment must end at the next contact, which in football comes every second or two, unlike a pitch or a cricket delivery. Cricket's predicted path projects a short distance after the last observation, and only for a single free-flight segment without a bounce. That limit is a useful design rule.
- Ground passes need a rolling-friction (deceleration) model rather than projectile physics. No vendor source describes one.

### Gaps
- No public documentation of Hawk-Eye's post-2020 Statcast fitting method (polynomial order, drag model) was found; Baseball Savant field docs would need checking.
- No public physics model from any football tracking vendor.
- Tennis Hawk-Eye trajectory reconstruction details (camera count, the bounce-mark model) were not retrieved this session.

## 3. Published accuracy numbers and validation studies

### Takeaway
Player accuracy is well validated (TRACAB Gen5 about 0.08 m RMSE). Ball accuracy is validated much less: a 2026 Sports Engineering study reports TRACAB Gen5 ball MAE of 0.07 m against Vicon, and FIFA's EPTS programme has assessed 2D ball position since 2021. Goal-line technology meets a ±3 cm FIFA requirement, and Kinexon claims 10 cm for its ball LPS. No study found reports accuracy specifically during occlusion.

### Cited Findings
- Linke, Link and Lames (2020, PLOS ONE): TRACAB Gen5 player position RMSE 0.08 m vs Gen4 0.09 m against a reference system. Both were judged valid. [PMC7064167](https://pmc.ncbi.nlm.nih.gov/articles/PMC7064167)
- Linke et al. (2018): position validity was LPS (radar) 23±7 cm, video 56±16 cm, GPS 96±49 cm. [PMC6056042](https://pmc.ncbi.nlm.nih.gov/articles/PMC6056042)
- TUM validated Gen5 with Vicon at the DFL's request (vendor release, 2019). [4rfv](https://www.4rfv.co.uk/industrynews/259410/chyronhego_unveils_tracab_gen5)
- Sports Engineering 2026 (29:15): TRACAB Gen5 ball position MAE 0.07 m vs Vicon. Gen5 at 25 Hz was used as the reference for broadcast-derived tracking providers. [Springer](https://link.springer.com/content/pdf/10.1007/s12283-026-00549-4.pdf) (paywalled; figures from search snippet only, provider names not seen)
- Mills et al. (Sheffield Hallam): to use broadcast tracking for automatic event detection, ball positional accuracy still had to be established. [SHURA](https://shura.shu.ac.uk/37410/1/Mills-AutomaticEventDetection%28VoR%29.pdf)
- FIFA EPTS: ball tracking was added to the Quality Programme (announced 1 July 2022), using the same Vicon setup. The first assessment was 2D ball position at Seville in Sept 2021, with velocity and 3D to follow. A live (real-time) submission protocol records latency. A Preferred Provider for live player and ball tracking was launched. No numbers on that page. [FIFA](https://inside.fifa.com/technical/news/validation-of-ball-tracking-technology-and-real-time-tracking-data-extends)
- The EPTS player test uses 10 participants doing football movements in a 30x30 m area, rated by RMSD against Vicon. [FIFA EPTS testing process](https://inside.fifa.com/innovation/standards/epts/epts-testing-process)
- Hawk-Eye and Kinexon EPTS reports (test date 18.09.2021) mark ball tracking as assessed. Hawk-Eye's report notes 3D ball methods were still in development. The numbers were not extracted. [SHURA supplement](https://shura.shu.ac.uk/36072/4/12283_2025_518_MOESM1_ESM.pdf); [Springer ESM](https://media.springernature.com/original/springer-static/esm/art%3A10.1007%2Fs12283-025-00518-3/MediaObjects/12283_2025_518_MOESM2_ESM.pdf)
- FIFA published its first EPTS performance reports. [FIFA](https://inside.fifa.com/technical/football-technology/resource-hub/news/fifa-publishes-first-performance-reports-on-epts)
- Goal-line technology beats the FIFA ±3 cm requirement. [Premier League](https://premierleague.com/news/60515)
- Kinexon ball LPS: at least 10 cm (vendor claim via heise). [heise](https://www.heise.de/en/background/EURO-2024-How-player-tracking-works-technically-9768864.html?seite=3)
- Broadcast-footage player-tracking concurrent validity study (2025). [ResearchGate 395033068](https://www.researchgate.net/publication/395033068_Concurrent_validity_of_computer-vision_artificial_intelligence_player_tracking_software_using_broadcast_footage)

### Inferences
- Even the best optical ball data (about 7 cm MAE at 25 Hz) comes from fixed multi-camera rigs. A single wide-angle amateur camera cannot reach that, and nothing has been published for Veo or Pixellot ball accuracy.
- Validations report aggregate error on frames where the ball is tracked. None found separate error on gap-filled frames, so a gap-fill method would need its own held-out test (hide frames where the ball is visible, then score the fill).

### Gaps
- Actual EPTS 2D ball RMSD values per provider: the PDFs were downloaded but could not be parsed here.
- No independent validation of Second Spectrum ball accuracy was found.
- No accuracy figures for any amateur product's ball tracking or for SkillCorner ball data.

## 4. What amateur products disclose about ball gaps (auto-follow and stats)

### Takeaway
Very little. Veo's line is that the full pitch is always recorded, so a lost ball is only a framing glitch in the virtual follow-cam. Pixellot admits it can switch to a second ball and corrects with a look-ahead buffer. Spiideo documents tracking modes but no fallback logic. Nobody discloses how stats handle frames without a ball.

### Cited Findings
- Veo: full-pitch recording; AI follow-cam produced after upload; the tracked view may briefly lose the ball. [Veo](https://www.veo.com/en-us/article/football-ai-camera-smarter-film-sharper-coaching-better-results); [Veo automatic tracking](https://www.veo.com/article/automatic-tracking-camera-for-football-let-the-camera-follow-the-game)
- Pixellot: second-ball confusion, then recovery when the real ball reappears; buffer used to correct; latency look-ahead; player detection complements ball detection. [Pixellot blog](https://www.pixellot.tv/blog/can-robotic-cameras-replace-human-camera-operators-in-sports/); [Barca Innovation Hub](https://barcainnovationhub.fcbarcelona.com/blog/how-pixellots-ai-technology-works-to-streamline-workflows-at-fc-barcelona/)
- Spiideo: default and All Players tracking modes. [Spiideo Dictionary](https://support.spiideo.com/en/articles/10943874-the-spiideo-dictionary)
- Trace publishes a 2026 multi-vendor camera comparison (basketball focus), useful for product positioning but not for ball-gap method. [Trace Academy](https://traceup.com/academy/trace-vs-veo-vs-hudl-vs-pixellot-vs-ballercam-which-basketball-camera-is-best)

### Inferences
- The industry-standard amateur pattern seems to be offline or delayed processing (post-upload for Veo, a latency buffer for Pixellot) with temporal smoothing and player-mass cues for framing. Offline processing means a gap can be filled with future frames as well as past ones (look-ahead), which is not possible in real time. That is directly relevant to a post-hoc gap fill.

### Gaps
- Veo, Pixellot and Spiideo stats docs on ball gaps were not found. XbotGo (phone gimbal, real-time on-device), Trace, Once Sport and 2025-2026 entrants were not covered within the tool budget.
