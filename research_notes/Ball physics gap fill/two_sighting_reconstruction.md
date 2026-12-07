# Reconstructing ball travel between sightings from one camera (bidirectional fill and monocular 3D), state as of December 2026

Scope: methods that use the sighting before a gap and the sighting after it (smoothers, boundary-value physics fits), and methods that recover 3D ball flight from a single camera. This adds to `research_notes/Amateur ball tracking models and logic/gap_prediction_logic.md`, which already covers Yandex beam search modes (arXiv 2506.07981), Maksai MIP, ballradar, TranSPORTmer and TrackNetV3. Those are not repeated except where a new number matters. Read-only research: nothing was downloaded or run. About 18 search/fetch calls. Several sources were read only through search snippets or abstract pages; this is marked where it applies.

## Smoothing vs filtering (RTS, fixed-lag, forward-backward, IMM smoothers)

### Takeaway
No published sports-ball benchmark was found that measures how much a fixed-interval smoother beats a causal Kalman filter inside occlusion gaps. The best indirect evidence is Yandex's latency parameter. Its tracker is a bounded beam search (effectively a fixed-lag smoother over discrete modes): at latency L=1 it trails the offline MIP at every threshold, and at L=25 to 50 frames it matches or beats it. In plain terms, using the "after" sighting is what closes the gap to the offline optimum.

### Cited Findings
- Yandex 2025: at L=1 (causal) the method trails Maksai's offline MIP at every threshold. At L=50 (2 s at 25 fps) it reaches Acc@0.5/1/2 m of 0.59/0.66/0.67 against the MIP's 0.56/0.64/0.68. This is the clearest published "looking ahead helps" number for football. It is a beam search over modes, not an RTS smoother. — [arXiv 2506.07981](https://arxiv.org/html/2506.07981v1) (numbers carried over from the earlier notes)
- An extended RTS smoother (EKF forward pass, RTS backward pass over the whole batch) with soft geometric state constraints (hill profile) was used for ski-jump trajectory reconstruction from wearable IMU+GNSS. This is athlete motion, not a ball, but it is the nearest sports use of the RTS-plus-constraints pattern found. Fang et al., Sensors 2020. — [Sensors 20(7):1995](https://mdpi.com/1424-8220/20/7/1995); [PMC7180840](https://pmc.ncbi.nlm.nih.gov/articles/PMC7180840)
- MathWorks documents an IMM filter plus smoother for rebuilding a ground-truth trajectory from sampled data. The smoother picks the better of the forward and backward predictions near manoeuvre transitions to cut errors there. Generic target, not a ball, but it describes exactly the mechanism for flight-to-bounce-to-roll switches. — [MathWorks: reconstruct ground truth trajectory using filtering, smoothing and interpolation](https://www.mathworks.com/help/fusion/ug/reconstruct-ground-truth-trajectory-from-sampled-data-using-filtering-smoothing-and-interpolation.html); [trackingIMM](https://au.mathworks.com/help/fusion/ref/trackingimm.html)
- IMM theory: a Markov chain governs switching between models. — [JHU APL Technical Digest, Genovese 2001](https://secwww.jhuapl.edu/techdigest/Content/techdigest/pdf/V22-N04/22-04-Genovese.pdf). A RoboCup paper on map-based multiple-model ball tracking names bouncing and kicking as the main nonlinearities, and says multiple-model Kalman filters beat single-model ones for manoeuvring targets (read via snippet only). — [Springer chapter, 978-3-540-32256-6_2](https://link.springer.com/content/pdf/10.1007/978-3-540-32256-6_2.pdf)
- Kalman-based trackers drift on small fast objects: 3 to 11 cm spatial error on racquetball footage (arXiv 2509.18451). TOTNet (2025) notes that Kalman occlusion handling predicts only from prior states, and replaces it with a learned temporal network that sees frames on both sides. — [arXiv 2509.18451](https://arxiv.org/html/2509.18451v1); [TOTNet arXiv 2508.09650](https://arxiv.org/html/2508.09650v1)
- A single-camera cricket preprint (TechRxiv, 2026, read via snippet only; page returned 403) reports that Kalman-based smoothing cuts high-frequency 3D reconstruction jitter by about 55%. — [TechRxiv 10.36227/techrxiv.176761698.86519755](https://www.techrxiv.org/doi/full/10.36227/techrxiv.176761698.86519755/v1)

### Inferences
- For an offline archive (our case), latency costs nothing, so a fixed-interval smoother or a full-window boundary-value fit beats any causal filter for free. Yandex's L=1 vs L=50 gap is the size of benefit to expect, and that was at 25 fps. At 5 to 10 Hz the per-frame information is smaller, so the "after" sighting should matter more, not less (inference, not measured).
- In a gap there are no measurements, so an RTS smoother with a constant-velocity or constant-deceleration model fills it with a cubic-like curve that meets both endpoints in position and roughly in velocity. That is close to a Hermite spline between the two sightings. The real gain comes from the mode structure (IMM smoother, or a mode-labelled beam), not from the RTS mathematics alone.
- A practical shape for us: run forward and backward mode-tracking passes over each gap, then combine them (two-filter smoother). Where the passes disagree on mode (for example, forward says flight, backward says possessed by player B), the disagreement shows where a kick or receive happened.

### Gaps
- No ball-specific (football or other) paper found that reports RTS or IMM-smoother vs filter error inside occlusion gaps. One search was spent on this; it returned none.
- Forward-backward particle smoothers for balls: none found.

## Boundary-value trajectory fitting (physics through both end sightings)

### Takeaway
This is now the dominant approach in racquet and net sports. Each shot is cut at contact events, then a physical model (gravity plus quadratic drag, sometimes Magnus and bounce friction) is fitted so it passes through or near both ends, minimising reprojection error plus endpoint priors taken from player positions. Reported 3D errors are about 8 to 30 cm on synthetic or controlled data and about 0.27 m RMSE on real volleyball. Nobody publishes this for amateur football; Yandex's kick-to-next-sighting velocity is the closest football analogue.

### Cited Findings
- **MonoTrack** (Liu, Wang; CVPRW 2022; older but foundational). Per-shot unknowns: initial position, initial velocity and a per-shot drag coefficient. Model: d2x/dt2 = g - Cd|v|v; spin ignored. Loss = sigma * reprojection + ||x(0) - x_hitter||^2 + ||x(t_R) - x_receiver||^2 + out-of-court distance^2. Hitter and receiver are their foot positions at an assumed 2 m height; sigma = ||P||^-2 balances pixels against metres. Constraints: start and end heights 0 to 3 m, speed at most 120 m/s, start on the hitter's side, velocity pointing at the receiver. Synthetic 3D error falls from 14.9 cm (reprojection only) to 8.0 cm with the endpoint priors. On real video, 2D reprojection is 8 to 10 px when bootstrapped and 23 to 37 px end to end. There is no real 3D ground truth and the frame rate is not stated. Code: an unofficial Gitee mirror exists, provenance unverified. — [ar5iv 2204.01899](https://ar5iv.arxiv.org/html/2204.01899); [CVF PDF](https://openaccess.thecvf.com/content/CVPR2022W/CVSports/papers/Liu_MonoTrack_Shuttle_Trajectory_Reconstruction_From_Monocular_Badminton_Video_CVPRW_2022_paper.pdf); [Gitee mirror](https://gitee.com/cheney03/monotrack)
- **Volley3D** (Boussouf, Maglo, Chaouch, Saito; arXiv 2610.38358, Oct 2026). TrackNetV3 2D track, then a light TCN that cuts the track at deflections (hits, passes, bounces), F1 0.898 at 1-frame tolerance on predicted tracks. A training-free heuristic matches each deflection to a collision agent (player hand or ground) using wrist proximity and wrist velocity: 83.3% correct on noisy tracks. 3D hand positions become the start and end conditions. The lift is a **boundary value problem**: gravity plus drag (Cd = 0.035 /m, no Magnus), initial velocity found with Nelder-Mead from a drag-free ballistic start, semi-implicit Euler integration. There is no 3D training data and no reprojection loss. Result on VolliQ (4-camera ground truth): **0.27 m 3D RMSE vs MonoTrack 1.56 m**, but 17.2 px reprojection vs MonoTrack's 3.89 px. The authors read this as MonoTrack overfitting the image plane. Paper CC BY-NC-SA 4.0; annotations promised; no code licence stated. — [arXiv 2610.38358](https://arxiv.org/html/2610.38358); [project page](https://noambsf.github.io/Volley3D/)
- **TT3D** (Gossard, Ziegler, Zell, Tuebingen; CVsports 2025). Flight model: ODE with quadratic drag, Magnus and gravity. Bounce: Coulomb friction with rolling and sliding regimes. The table bounce is the anchor state; the pre-bounce velocity and spin are optimised (IPOPT via CasADi) to minimise reprojection error. Segmentation uses piecewise quadratic fits by dynamic programming plus a motion-blur cost. Most footage is 25 fps, giving up to about 40 ms bounce-time uncertainty, which the polynomial bounce estimate is meant to beat. 3D MAE on simulated 2D observations of 130 trajectories (with noise): side 12.4 cm, oblique 17.1 cm, back 29.8 cm; success 87 to 97%. Needs at least 3 visible frames after a bounce. A moving camera breaks the polynomial assumption. No code licence stated. — [arXiv 2504.10035](https://arxiv.org/html/2504.10035v1); [project page](https://cogsys-tuebingen.github.io/tt3d/)
- TT4D (arXiv 2605.01234, May 2026) scales this to more than 140 h of reconstructed table tennis from monocular broadcast. It lifts the whole 2D track to 3D before segmenting shots (read via search snippet only). — [arXiv 2605.01234](https://arxiv.org/pdf/2605.01234)
- "Uplifting Table Tennis" (arXiv 2511.20250, Nov 2025) estimates 3D trajectory and initial spin from monocular video with a learned table keypoint detector. It notes that single-frame height cues are sensitive to errors in event identification and calibration (snippet only, numbers not read). — [arXiv 2511.20250](https://arxiv.org/pdf/2511.20250)
- Badminton speed estimation with air drag and court geometry (arXiv 2611.00031, 2026) exists; not read. — [arXiv 2611.00031](https://arxiv.org/pdf/2611.00031)
- A tennis broadcast pipeline states that direct 3D ball estimation from monocular video alone is not feasible, so it relies on bounce and contact events (snippet). — [arXiv 2507.20006](https://arxiv.org/pdf/2507.20006)
- Football: Yandex's Wait-after-Possession mode stores kick time and kicker position. On re-sighting it creates a Jumping state whose velocity comes from the kick point and the first visible point. That is a two-point boundary-value solve for a ballistic arc. — [arXiv 2506.07981](https://arxiv.org/html/2506.07981v1)
- Metzler and Pagel (Fraunhofer IOSB, MVA 2013; older classic): monocular, low-resolution football. Short tracklets from motion history images and a particle filter, then a 3D trajectory from physics and calibration, tested on Bundesliga footage. On Yandex's benchmark it scores 0.34/0.49/0.59 at 0.5/1/2 m. — [MVA 2013 PDF](https://www.mva-org.jp/Proceedings/2013USB/papers/04-22.pdf); [Fraunhofer record](https://publica.fraunhofer.de/entities/publication/43be2528-5e7c-46f2-9b7e-265b1d116257); [arXiv 2506.07981](https://arxiv.org/html/2506.07981v1)

### Inferences
- The recipe that carries over to our gaps: (1) cut at events (last sighting near player A's feet, first sighting near player B's feet, or a direction change); (2) take the endpoints from player positions at height 0 for ground passes or foot height for kicks; (3) fit the cheapest model that passes through both ends: rolling with constant deceleration for ground balls, drag ballistic for lofted balls; (4) score the fit against any in-gap weak detections. Volley3D's result says endpoint priors from players beat squeezing reprojection error. That matters for us because our in-gap detections are often wrong.
- Choosing between rolling and flight for a gap can be a model-selection problem: fit both, and use the residuals plus physical plausibility (implied rolling speed above about 30 m/s means airborne) to pick.
- A cheap boundary-value solve for rolling: with endpoints p0, p1, gap duration T and friction deceleration a, solve for the initial speed v0 so the ball covers |p1 - p0| in T. If no v0 >= 0 fits (it would have to stop earlier, or arrives too fast), the gap was not a free roll; it was possession, a dribble or a flight.

### Gaps
- No football paper found that does per-pass boundary-value fitting with player endpoints and reports metres. A 2026 "physics-based 3D ball trajectory reconstruction from monocular soccer video" benchmark was seen only as a citation; title and authors not retrieved, results unknown.
- MonoTrack and TT3D frame rates or real-video 3D errors are not reported (TT3D's benchmark used simulated 2D observations).

## Monocular 3D ball reconstruction (ground plane, parabola, ball size, shadows, event cues)

### Takeaway
Three families exist. (a) **Physics plus calibration** (Kim 1998, Ribnick 2009, Metzler 2013, MonoTrack, TT3D, Volley3D): fit a 3D arc whose projection matches the 2D track. It is accurate when contact or bounce events anchor it. (b) **Apparent ball size** (Van Zandycke 2022 basketball, Calandre table tennis): per-frame depth from diameter in pixels; about 1.8 to 2.3 m error even indoors at basketball range, and judged unusable for football or tennis distances. (c) **Learned lifting** (Where Is The Ball 2025): an LSTM over ray intersections, with about 1.19 m RMSE on real football (IPL, 25 fps). Event-anchored physics is the most accurate on real data published so far (Volley3D 0.27 m).

### Cited Findings
- Fundamental ambiguity: given calibration and a 2D detection, the ball lies somewhere on a ray from the camera. — [arXiv 2506.07981](https://arxiv.org/html/2506.07981v1). Reconstructing a moving point's 3D motion from a monocular camera is unfeasible without prior assumptions. — [arXiv 2502.19689](https://arxiv.org/abs/2502.19689)
- Ribnick, Atev, Papanikolopoulos, "Estimating 3D Positions and Velocities of Projectiles from Monocular Views", IEEE TPAMI 31(5):938-944, 2009 (older classic). Stationary monocular view; gives a theoretical analysis of the minimum conditions for a unique solution (abstract only; method not read). On Yandex's football benchmark: 0.30/0.56/0.63 at 0.5/1/2 m. — [dblp](https://dblp.org/rec/journals/pami/RibnickAP09.html); [UMN record](https://experts.umn.edu/en/publications/estimating-3d-positions-and-velocities-of-projectiles-from-monocu/); [arXiv 2506.07981](https://arxiv.org/html/2506.07981v1)
- Kim et al. 1998 (older classic) scores 0.21/0.39/0.52 on the Yandex benchmark; the original paper was not read. — [arXiv 2506.07981](https://arxiv.org/html/2506.07981v1)
- **Van Zandycke and De Vleeschouwer, "3D Ball Localization From A Single Calibrated Image"**, CVsports 2022. Detector candidates; a VGG-style CNN on 64x64 patches regresses diameter in pixels plus a presence confidence; known ball size plus calibration give 3D. Diameter MAE 1.6 px leads to 3D MAE **2.3 m** (DeepSport) and **1.8 m** (own set), about 10% relative. The Hough baseline gives 6.3 m and 5.1 m. The authors call it "a lousy approximation". No temporal filtering. The test set excludes occluded and held balls. DeepSport has 314 public images (1,514 under NDA). Code: github.com/gabriel-vanzandycke/deepsport, licence not stated in the paper. — [ar5iv 2204.00003](https://ar5iv.labs.arxiv.org/html/2204.00003); [CVF](https://openaccess.thecvf.com/content/CVPR2022W/CVSports/html/Van_Zandycke_3D_Ball_Localization_From_a_Single_Calibrated_Image_CVPRW_2022_paper.html); [repo](https://github.com/gabriel-vanzandycke/deepsport)
- Follow-up: Caio, Van Zandycke, De Vleeschouwer (MMSports 2023, arXiv 2309.03640) predict the ball's ground-plane projection, i.e. its height in pixels, then reconstruct 3D with the projection matrix, evaluated on DeepSport (snippet; numbers not read). — [arXiv 2309.03640](https://arxiv.org/abs/2309.03640v1)
- Calandre et al. (ICPR 2021, table tennis): a CNN estimates apparent ball size under motion blur; with table-corner calibration this gives depth. TT3D notes it assumes no sidespin and fails on broadcast, where the ball is under 10 px and depth regression is error-sensitive. — [ICPR 2021 PDF](https://pageperso.univ-lr.fr/laurent.mascarilla/pdf/ICPR_2021.pdf); [arXiv 2504.10035](https://arxiv.org/html/2504.10035v1)
- **Where Is The Ball** (Ponglertnapakorn, Suwajanakorn; CVsports 2025, arXiv 2506.05763). Each 2D point becomes its ray's intersections with the ground plane and a vertical plane (camera-independent canonical form). An LSTM predicts per-point height plus an end-of-trajectory probability; a refinement net then adjusts the 3D points. It assumes the sequence starts and ends on the ground, needs known calibration, and is trained only on simulated bounces (no spin or aerodynamics). Results: synthetic Mocap 0.60 cm RMSE vs Shen et al. physics fit 1.83 cm; **real IPL football (6 synced cameras, 25 fps) about 119 cm RMSE**, the hardest case; tennis landing error 0.63 m vs 3.58 m (SynthNet). It argues that size-based methods do not suit football or tennis because the ball is too far away; shadow and player-height cues are excluded for similar reasons. Paper CC BY 4.0; code and data "will be released". — [arXiv 2506.05763v1](https://arxiv.org/html/2506.05763v1); [project page](https://where-is-the-ball.github.io/)
- Volley3D replaces homography projection of jumping players with a better 3D lift: player depth drift MAE 0.23 m vs 1.05 m for a standard homography over 50 jumps. This is the same failure as projecting an airborne object through the ground plane. — [arXiv 2610.38358](https://arxiv.org/html/2610.38358)

### Inferences
- For a fixed or panning amateur camera at 30 to 60 m range, a football is a few to about 10 px. The ball-size family is ruled out (2 m error even on indoor basketball). Shadows were not found used in any recent paper.
- Event cues are the workable lever: kick at a foot gives height 0 at a known point; reception at a foot, chest or head gives a height band of about 0 to 2 m. That is exactly the endpoint prior MonoTrack and Volley3D use. One ray per frame plus two height-anchored endpoints plus a drag ballistic model is well-posed.
- A 1.2 m RMSE (Where Is The Ball on real football) is the level a learned lifter reaches without event anchoring; anchoring got volleyball to 0.27 m. No football number with anchoring exists.

### Gaps
- Kim 1998 and Ribnick 2009 methods and uniqueness conditions not read in full.
- No shadow-based ball-height paper found in the 2022-2026 window.
- Cricket and baseball monocular 3D: only the TechRxiv cricket preprint (snippet) was found; no accuracy in metres was retrieved.

## Depth ambiguity of a lofted ball through a ground homography; detecting airborne vs on the ground

### Takeaway
Every source agrees that a single 2D point fixes only a ray. Published methods decide "airborne" in three ways: discrete modes chosen by likelihood (Yandex), segmentation at deflection or bounce points followed by a physics fit per segment (TT3D, Volley3D, MonoTrack), or a learned per-point height (Where Is The Ball). None uses a simple speed threshold, but the physics fit residual effectively does the same job.

### Cited Findings
- Yandex: modes Jumping (free flight with bounces), Possession, Wait and Out-of-Pitch, scored by log-likelihood in a beam. Rolling is not a separate mode. — [arXiv 2506.07981](https://arxiv.org/html/2506.07981v1)
- Volley3D: a TCN segments deflection points; each segment is labelled hand or ground contact by heuristics. — [arXiv 2610.38358](https://arxiv.org/html/2610.38358)
- TT3D: piecewise quadratic fits by dynamic programming find bounces; needs 3 or more frames after the bounce. — [arXiv 2504.10035](https://arxiv.org/html/2504.10035v1)
- Where Is The Ball: the LSTM height output plus an end-of-trajectory probability; the canonical ground and vertical plane intersections expose the ray geometry to the network. — [arXiv 2506.05763v1](https://arxiv.org/html/2506.05763v1)
- A homography badly misplaces airborne objects: 1.05 m drift for jumping players vs 0.23 m with a 3D lift. — [arXiv 2610.38358](https://arxiv.org/html/2610.38358)

### Inferences
- Under a ground homography, a lofted ball at height h, seen from a camera at height H, lands on the pitch at a point displaced away from the camera by a factor of about H/(H - h) along the ray. For a 6 m mast and a ball at 3 m that is double the camera distance. Projected pitch-space speed spikes and the track curves away from the camera, then snaps back at landing. That signature (implausible projected speed or acceleration, or a fit that only works as a parabola in image space) is a usable airborne flag.
- For our viewer: during a flagged-airborne gap, show the straight segment between the two ground-anchored sightings (kick and landing or reception) rather than homography-projected in-gap points. Its ground track equals the true one for a planar flight, which a ballistic flight in still air is.

### Gaps
- No football paper found that reports airborne/ground classification accuracy from a single camera.

## Low and irregular frame rates (5 to 10 Hz, variable fps)

### Takeaway
Almost nothing published. Sports trajectory papers use 25 to 50 fps (TT3D 25 fps, Where Is The Ball 25 to 50 fps, Yandex 25 fps). TT3D quantifies that 25 fps alone gives about 40 ms bounce-time uncertainty. Imputation work (ballradar) runs at 10 Hz but on player tracking data, not video.

### Cited Findings
- TT3D: 25 fps gives up to about 40 ms bounce-time uncertainty; sub-frame bounce timing comes from intersecting polynomial fits. — [arXiv 2504.10035](https://arxiv.org/html/2504.10035v1)
- Where Is The Ball datasets: Mocap 50 fps, IPL football 25 fps, TrackNet tennis 30 fps. — [arXiv 2506.05763v1](https://arxiv.org/html/2506.05763v1)
- Volley3D integrates the ODE with semi-implicit Euler on its own time grid; the boundary-value formulation is time-continuous, so it does not need uniform sampling (method description). — [arXiv 2610.38358](https://arxiv.org/html/2610.38358)

### Inferences
- Boundary-value and ODE fits are naturally robust to irregular sampling because they compare the model at each observation's timestamp. Fixed-dt Kalman or LSTM models need resampling or a dt input. For variable-fps sources, use timestamp-driven continuous-time models (continuous-discrete Kalman or ODE fit) rather than per-frame models.
- At 8 Hz a 1 s pass gives about 8 samples, enough for a 2-parameter rolling fit or a 3D arc only with endpoint anchors. Sub-frame kick timing (TT3D's intersecting-fit trick) would help more at 8 Hz than at 25.

### Gaps
- No paper found that evaluates ball trajectory reconstruction at 5 to 10 Hz or with variable frame rate. No quantitative evidence exists for us to lean on; this would need our own measurement.

## Combining physics with player positions in gaps (event snapping)

### Takeaway
Event snapping is now standard: contact points are tied to the touching player (foot, wrist or hand), and physics fills between contacts. Ballradar snaps touch steps to the toucher and interpolates linearly; MonoTrack and Volley3D use the players' 3D positions as boundary conditions; Yandex ties the ball to players in possession mode and starts flights from the kicker.

### Cited Findings
- Volley3D: deflection-to-agent assignment by wrist proximity and wrist velocity, 85.3% on oracle tracks and 83.3% on predicted tracks; agent 3D hand positions become the sub-trajectory endpoints; 0.27 m 3D RMSE. — [arXiv 2610.38358](https://arxiv.org/html/2610.38358)
- MonoTrack: hitter and receiver positions (feet plus 2 m) as soft endpoint priors; they cut synthetic error from 14.9 to 8.0 cm. — [ar5iv 2204.01899](https://ar5iv.arxiv.org/html/2204.01899)
- Yandex: possession switch only within a distance threshold; kick = P/W to J transition with velocity from the kick point and first re-sighting. — [arXiv 2506.07981](https://arxiv.org/html/2506.07981v1)
- Ballradar post-processing: snap touch frames to the toucher, linear interpolation between touches (details in the earlier notes). — [ar5iv 2306.08206](https://ar5iv.labs.arxiv.org/html/2306.08206)

### Inferences
- Combined design for our gap fill: the gap endpoints are the last and first sightings. If a player is within about 1.5 m of an endpoint, snap that endpoint to the player's feet (height 0). Inside the gap, try (a) possession by the nearest player of A or B (ball follows that player's track), (b) a rolling boundary-value fit, (c) a ballistic boundary-value fit with ground anchors. Pick by plausibility (speed limits, deceleration sign, mid-gap player proximity). This is MonoTrack/Volley3D's structure in 2D pitch space with football modes.
- The earlier notes recommended Yandex-style modes; this research adds that the in-gap decision should be made with both ends known (offline), and that endpoint priors from players matter more than fitting noisy in-gap detections (Volley3D vs MonoTrack).

### Gaps
- No football-specific measurement of how much player-endpoint snapping improves gap fill error. The volleyball 0.27 m vs 1.56 m comparison mixes several changes (drag, hand bounds, no reprojection loss), so the snapping effect alone is not isolated.
