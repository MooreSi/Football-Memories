# Who did it: crediting passes, tackles and shots to players from one whole-pitch camera

1 January 2027. Research only: nothing was downloaded, trained or run on match film. Figures come from the papers and
pages linked. Almost all of them are from adult professional film, usually broadcast. None reports a score on under-11
7v7 panorama film, so any expected gain given here for this app is a judgement, not a measurement.

## The short answer

The published systems that credit events to players well do not get there by being sure about each moment. They get
there in three ways: they decode the whole sequence of who had the ball, they settle identity once per track rather
than once per moment, and they count with probabilities instead of discarding what is unsure. The app does the first
part a little and the other two hardly at all. Its per-player counts are low (1 pass credited against about 48 from a
human tagger) mainly because it multiplies several "sure" gates together. If the event must be sure, and the passer
must be named for sure, and the receiver too, the few moments that pass all three gates are a small fraction of the
real ones, even when each gate on its own looks reasonable.

The best reference point is the 2026 SoccerNet Player-Centric Ball Action Spotting challenge. The winner scored a
macro F1 of 0.59 on professional broadcast film, where an answer only counts if the time, the action, the team and the
shirt number are all right ([2026 results](https://arxiv.org/html/2607.07320v1)). In other words, even the best system
gets about three in five moments fully right, with big players, good light and readable numbers. An amateur panorama
will do worse per moment. That is the strongest argument for reporting expected counts with a range, rather than a
short list of certain ones.

## 1. SoccerNet ball action spotting and game state reconstruction

### Ball Action Spotting (the 12 classes)

- **Task and data.** Find when each ball action happens and label it: pass, drive, header, high pass, out, cross,
  throw-in, shot, ball player block, player successful tackle, free kick, goal. The 2024 set is small: 7 training games
  plus 2 held out, about 11,000 labels ([sn-spotting](https://github.com/soccernet/sn-spotting),
  [survey](https://arxiv.org/html/2410.01304v1)).
- **2024 winner: T-DEED**, 73.4 mAP@1 (one-second tolerance), against a 56.2 baseline. A 2D image backbone with
  Gate-Shift-Fuse modules over 100-frame clips at 796x448, an encoder-decoder that keeps neighbouring frames apart,
  trained jointly on the ball set and the larger original SoccerNet action set
  ([2024 results](https://arxiv.org/html/2409.10587v1), [paper](https://arxiv.org/abs/2404.05392),
  [code](https://github.com/arturxe2/T-DEED)). Second was UniBw Munich (71.4): a frame feature extractor and a
  transformer over long context.
- **2025: Team Ball Action Spotting.** The same 12 classes, but each action must also say which team. 77 training
  games. The winner (60.0 Team-mAP@1) re-implemented T-DEED with one joint "action plus team" head, against a 51.7
  baseline ([2025 results](https://arxiv.org/html/2508.19182v1)).
- **2026: Player-Centric Ball Action Spotting**, built on FOOTPASS (below). 8 classes (drive, pass, cross, shot, header,
  throw-in, tackle, block). An answer is right only within 12 frames and with class, team and shirt number all
  correct. Baseline 46.4, winner "PAVE" 58.9 macro F1. PAVE ensembles four models: a player-centric temporal
  transformer over each player's track features, and a game-state model with attention over 26 role slots that looks
  at where every player is. Tackle was the weakest class for every team
  ([2026 results](https://arxiv.org/html/2607.07320v1)).
- **Earlier base model: E2E-Spot**, a small per-frame RegNet-Y plus one GRU layer, about 4.5 M parameters, the design
  T-DEED grew from ([paper](https://arxiv.org/abs/2207.10213), [code](https://github.com/jhong93/spot)).

**What this means here.** These models spot *that* something happened, from the picture. On broadcast film the camera
follows the ball, so the ball is large and central. On a 4K panorama the action fills a few hundred pixels. Spotting
would have to run on a crop that follows the ball (or the ball's best guess), which the app already has from its ball
paths.

### FOOTPASS: the closest published problem to this one

FOOTPASS is 54 full matches with 102,992 on-ball events, each stored as frame, action, team and shirt number, with
player positions and roles ([paper](https://arxiv.org/html/2511.16183v1), [code](https://github.com/JeremieOchin/FOOTPASS)).
Its baselines show clearly where the gain comes from (test set, same player and class within 12 frames):

| Method | Precision | Recall | F1 |
|---|---|---|---|
| Picture only, per player (TAAD) | 25.6 | 59.9 | 35.9 |
| Plus a graph of player positions | 44.5 | 62.7 | 52.1 |
| Plus a sequence model over 750 frames of game state (DST) | 68.2 | 66.8 | 67.5 |

The picture-only model is noisy. The sequence model takes those noisy per-player guesses as a starting point and
cleans them with who stands where and what is possible in football. It can also credit an action to a player who has
no box in that frame. This is the single most relevant result for the app: **context over long sequences nearly
doubled F1**, mainly by raising precision, while recall stayed high because the noisy guesses were not thrown away
first.

### Game State Reconstruction (who is where, with numbers)

- **Task.** Detect, track and name every person (role, team, shirt number) on a top-down pitch map. Metric GS-HOTA.
  200 clips of 30 seconds ([paper](https://arxiv.org/abs/2404.11335), [sn-gamestate](https://github.com/SoccerNet/sn-gamestate),
  built on TrackLab).
- **2024 winner, Constructor Tech, 63.8.** YOLOv5 detection, tracking in pitch coordinates, then a post-processing
  step: split each tracklet so it holds one number and one team; merge tracklets with the same number and team when
  they do not overlap in time and the gap is physically runnable; then merge the rest by appearance similarity with the
  same limits; fill short gaps. They report about 90% fewer tracklets after this step
  ([paper](https://arxiv.org/html/2504.06357v1)).
- **2025 winner, KIST, 63.9.** YOLO-X, Deep-EIoU tracking with OSNet appearance, split-and-merge refinement, and a
  vision-language model (Llama 3.2 Vision) asked for role, number and colour. Others used PARSeq on torso crops found
  with ViTPose, a fine-tuned CLIP, or Qwen2-VL with zoom. One team named shirt numbers as their main weakness
  ([2025 results](https://arxiv.org/html/2508.19182v1)).

### SoccerTrack v2: the nearest public film to Veo

Ten university matches (932 minutes) from a fixed 4K panorama of the whole pitch, with per-frame pitch positions,
shirt numbers, persistent identities, roles, and 12-class ball actions **linked to the acting player**. CC BY 4.0
([paper](https://arxiv.org/abs/2508.01802), [code](https://github.com/AtomScott/SoccerTrack-v2),
[data](https://huggingface.co/datasets/atomscott/soccertrack-v2)). Its GS-HOTA falls as sequences get longer, which is
the identity-drift problem the app has. It has adults, not children, but it is the only public test set found where
"who did it" can be scored on panorama film.

## 2. Who has the ball

- **Distance rules.** The usual base: the nearest player within a small radius, held for a minimum time, becomes the
  possessor; a change of possessor between teammates is a pass, between opponents a ball won. Vidal-Codina and
  colleagues built this from professional tracking data with decision rules on how player-to-ball distances change,
  and report over 90% detection for most event types against hand tags
  ([paper](https://arxiv.org/abs/2202.00804v3)). That depends on near-perfect ball data, which a single amateur camera
  does not give.
- **Whole-sequence decoding (PathCRF).** Each moment is one of 676 "edges": a player holding the ball (a self-loop), the
  ball travelling from one player to another, or the ball out over one of four lines. Only legal changes are allowed
  (hold, kick after control, receive, go out). Viterbi picks the most likely legal sequence and an event is any change
  of edge. From player positions only, with no ball: event F1 75.7, precision 73.2, recall 78.4. Without the sequence
  step precision was 58.8; just adding Viterbi with the legal-move mask took it to 69.5
  ([paper](https://arxiv.org/html/2602.12080), [code](https://github.com/hyunsungkim-ds/pathcrf)). The lesson for ball
  gaps: **a pass can be read from the possessor before and after**, without seeing the ball in between.
- **Ball from players (Ball Radar).** A set transformer and Bi-LSTM first predict, each moment, the probability that each
  player has the ball, then the ball's path given those probabilities. The authors list gap filling and semi-automatic
  pass tagging as uses ([paper](https://arxiv.org/abs/2306.08206), [code](https://github.com/pientist/ballradar)).
- **Graph models.** FOOTPASS's position graph gave +16 F1 over pictures alone (table above). Gerats and colleagues used
  graph attention over players on a *static panoramic camera* for individual actions, with above 75% accuracy on ten of
  their classes; an early sign that panorama film works for per-player actions
  ([paper](https://www.scitepress.org/Papers/2021/103035)).
- **Foot contact.** The published soccer work found uses ball tracking for "last touch" with a touch-probability model
  ([Sports Engineering 2025](https://link.springer.com/article/10.1007/s12283-025-00518-3)). Ankle or toe keypoint to
  ball distance is a common heuristic, but no validated football study on small far players was found. Treat pose as a
  tie-breaker between two close candidates, not as the main signal.

**How they cope with gaps.** None of the strong methods needs the ball in every frame. They either model possession as
a hidden state and let the sequence carry it through the gap (PathCRF, DST), or infer the ball from players (Ball Radar).
Rules that need a visible ball between passer and receiver lose exactly the moments the app is losing: the notes on
spec 2520 say most wrong passes were "the ball never seen going between the two", not wrong identity.

## 3. Keeping identity through a match

- **Sport trackers.** Deep-EIoU drops the Kalman filter, grows boxes step by step to join fast irregular movers, and uses
  appearance: 85.4 HOTA on SoccerNet tracking ([paper](https://arxiv.org/abs/2306.13074),
  [code](https://github.com/hsiangwei0903/Deep-EIoU)). BoT-SORT is the common general alternative
  ([code](https://github.com/NirAharon/BoT-SORT)).
- **Team-aware re-identification (PRTreID).** One network learns identity, team and role together, because identity-only
  re-id tends to group people by surface look (for example skin tone) rather than team. Paired with a part-based
  tracklet merger it beat earlier trackers on SoccerNet tracking ([paper](https://arxiv.org/abs/2401.09942),
  [code](https://github.com/VlSomers/Prtreid)). SoccerNet's 2022 re-id challenge reached about 91.7 mAP on broadcast
  crops ([2022 results](https://arxiv.org/abs/2210.02365)).
- **Shirt numbers per tracklet, not per frame.** Koshkina and Elder: a "can this be read?" classifier first, then torso
  keypoints from ViTPose, then PARSeq reads the number, then predictions are combined over the tracklet. 87.4% of soccer
  tracklets right. They also found "number 1" tracklets that were the ball
  ([paper](https://arxiv.org/abs/2405.13896), [code](https://github.com/mkoshkina/jersey-number-pipeline), non-commercial
  licence). Most of the gain comes from discarding unreadable crops before voting, so blurry frames cannot outvote
  one clear one.
- **Roster limits.** In ice hockey, multiplying each tracklet's number probabilities by who can be on the ice at that
  moment raised identification by about 5 points to 83% ([paper](https://arxiv.org/abs/2110.03090)). In 7v7 the limit is
  stronger: at most 7 of ours on the pitch, and one person cannot be in two places at once.
- **Repairing finished tracks.** Constructor Tech's split-and-merge (above) and GTA-Link, which splits tracks at likely
  swaps and rejoins them by appearance, adding 4 to 10 HOTA to every tracker tested
  ([paper](https://arxiv.org/html/2411.08216v1), [code](https://github.com/sjc042/gta-link)).

**Through crossings.** The pattern that works is: split a tracklet wherever identity may have changed (a crossing, a
big appearance jump, a number change), then treat naming as one joint assignment of tracklets to people under the
"one place at a time" and "seven on the pitch" limits, using all readings and looks from each piece. The output should
be a probability over people for each tracklet piece, not a single name or "unknown".

## 4. Counting with probabilities instead of throwing away the unsure

No football paper found reports "expected passes per player with a range" as a product feature. The method is still
standard and short:

1. For each candidate event *e*, keep the model's probability that it really happened, P(e).
2. For each role in it (passer, receiver, tackler), keep a probability over people, P(player = i | e), from the tracklet
   posterior in section 3.
3. A player's expected count is the sum over events of P(e) x P(player = i | e). The variance is the sum of p(1 - p)
   over the same terms (a Poisson-binomial), which gives an honest range.

This only stays correct if the probabilities are **calibrated**: among moments given 0.7, about 7 in 10 must be real.
Modern networks are usually overconfident; temperature scaling or isotonic fitting on held-out labels fixes that
([Guo et al.](https://arxiv.org/abs/1706.04599)). The app already has what calibration needs: blind film cards with right
and wrong answers held out. A second check is at the count level: on matches with a human tagger, the expected totals
per player should sit inside their ranges about as often as the ranges claim.

Two related ideas from the literature:
- Action-valuation work (VAEP) already treats each action as a probability, not a yes/no
  ([paper](https://arxiv.org/abs/1802.07127)).
- ASTRA models uncertainty in *when* an action happened with a Gaussian head, because human timestamps are themselves
  uncertain ([paper](https://arxiv.org/abs/2404.01891)).

Keep two views: the expected count with its range for stats ("about 31 passes, likely 24 to 38"), and the "sure" list
for clips. A clip must still be right every time; a count only has to be right on average. Mixing the two is what
pushes counts down.

## 5. Learning from a partial human log

A parent-tagged log (time, player, event type, with gaps) is weak but valuable. What the literature offers:

- **Aligning tags to film.** Human tags drift by seconds. ETSY (rules) and ELASTIC (learned features from tracking only,
  no annotated locations) search a window around each logged time for the matching kick or reception; ELASTIC reports
  88.4% exact alignment against 21.1% for ETSY ([ELASTIC](https://arxiv.org/abs/2508.09238),
  [code](https://github.com/hyunsungkim-ds/elastic), [ETSY](https://dtai.cs.kuleuven.be/sports/blog/etsy:-a-rule-based-approach-to-event-and-tracking-data-synchronization)).
  TacEleven snaps event times to the nearest ball acceleration peak in a window
  ([paper](https://arxiv.org/pdf/2511.13326)). For this app: for each logged pass, choose among the app's candidate
  possession changes within, say, plus or minus 5 seconds, scoring time distance, event type and whether the logged
  player's tracklet is involved.
- **Training with loose times.** Timestamp supervision trains from one marked frame per action and gets close to full
  supervision ([paper](https://arxiv.org/abs/2103.06669), [code](https://github.com/ZheLi2020/TimestampActionSeg)).
  Dynamic label assignment lets a spotter's prediction match a label a little off in time, tested with added timing
  noise ([paper](https://arxiv.org/abs/2504.00149)).
- **A partial log is "positive and unlabelled".** An untagged moment is not a negative: the tagger may have missed it.
  Train the event judge only on tagged positives against confirmed negatives (film cards) or weight the untagged ones
  down, otherwise the model learns that most real passes are false.
- **Attribution labels for free.** Once a tag is aligned to a candidate, its player name is a label for the tracklet at
  that time. That teaches the identity step, and it is exactly the player-linked labelling FOOTPASS and SoccerTrack v2
  used. A player named by the parent can also be carried backwards and forwards along the repaired tracklet.
- **Choosing what to check next.** Active learning for action spotting reached similar accuracy with far fewer labels
  by asking about the moments the model is least sure of ([paper](https://openaccess.thecvf.com/content/CVPR2023W/CVSports/papers/Giancola_Towards_Active_Learning_for_Action_Spotting_in_Association_Football_Videos_CVPRW_2023_paper.pdf)).
  The app's "unsure.py" card choice already does this.

## 6. Parts that could run on the Macs

| Part | Use here | Notes |
|---|---|---|
| [PathCRF](https://github.com/hyunsungkim-ds/pathcrf) | Legal possession sequence | Small PyTorch model on positions. Copy the legal-move mask and Viterbi first; retraining needs possession labels |
| [FOOTPASS / DST](https://github.com/JeremieOchin/FOOTPASS) | Cleaning per-player guesses with game state | The model most like this problem. Trained on broadcast; reuse the design, not the weights |
| [T-DEED](https://github.com/arturxe2/T-DEED), [E2E-Spot](https://github.com/jhong93/spot) | Spotting touches on a crop that follows the ball | PyTorch. Whether every layer runs on MPS was not checked. E2E-Spot is small enough to fine-tune on the MacBook |
| [jersey-number-pipeline](https://github.com/mkoshkina/jersey-number-pipeline) with [PARSeq](https://github.com/baudm/parseq) | Readable-or-not filter and tracklet voting | Non-commercial licence. The filter is the part most worth copying |
| [PRTreID](https://github.com/VlSomers/Prtreid) | Looks that know the team | Tested on SoccerNet; children in one kit look alike, so team-aware training matters |
| [Deep-EIoU](https://github.com/hsiangwei0903/Deep-EIoU), [BoT-SORT](https://github.com/NirAharon/BoT-SORT), [GTA-Link](https://github.com/sjc042/gta-link) | Tracking and track repair | GTA-Link is post-processing and cheap to try on saved tracks |
| [rtmlib](https://github.com/Tau-J/rtmlib) (RTMPose, RTMW whole-body with feet) | Foot near ball, only at close contests | ONNX Runtime; a CoreML provider on Apple Silicon is claimed by third parties, not confirmed here |
| [ELASTIC](https://github.com/hyunsungkim-ds/elastic) | Aligning a human log to the app's candidates | Positions only |
| [Ball Radar](https://github.com/pientist/ballradar) | Possessor probability through ball gaps | Trained on professional positions |
| [sn-gamestate](https://github.com/SoccerNet/sn-gamestate) | Reference pipeline and GS-HOTA scoring | Useful for scoring on SoccerTrack v2 |

For comparison, Veo Analytics 2 now credits passes and tackles per player automatically for football matches uploaded
after 18 August 2026 with a subscription; no accuracy figures were found
([Veo support](https://support.veo.com/hc/en-us/articles/11873714080657-Veo-Analytics-2-Overview-and-features)).

## The five changes most likely to raise per-player counts while keeping them right

In order of expected gain for the effort. Each one should be judged on matches with a human tagger that were not used
to set it: per-player totals against the tagger, plus blind film cards for the individual moments.

### 1. Count with probabilities, keep "sure" for clips

- **What:** per-player pass, ball-won and shot counts become the sum of P(event) x P(this player) over all candidates,
  shown with a range. The event judges (pass and won weights) and the player namer output calibrated probabilities,
  fitted on the held-out film cards. Clips and the moments list keep the current sure rule.
- **Expected effect:** the largest and fastest. The count stops being the product of three sure gates. For the 1
  against 48 match the expected count should land in the tens; how close to 48 depends on candidate recall (change 2).
  Correctness is checkable: totals inside their ranges on tagged matches about as often as claimed.
- **Effort:** small to medium, a few days. No new model; calibration fitting, a counting change, a range on the page.
- **Risk:** opponents and bystanders leaking mass onto our players. Keep the existing "never on opponents or spectators"
  rules as hard zeros.

### 2. Decode who had the ball as one legal sequence

- **What:** a per-moment possessor state (each of our players, each opponent, ball loose, ball out) with Viterbi over
  the match, scored by distance to ball, ball-path confidence, player speed and the current judges, with PathCRF's
  legal-move mask. A pass candidate is any change of possessor between teammates, even when the ball was not seen
  between them; a ball won is a change to our side. Optionally clean the result with a DST-style sequence model later.
- **Expected effect:** high on recall, which is the main loss (passes missed because the ball was not seen travelling).
  PathCRF gained about 14 points of precision from sequence decoding alone; FOOTPASS nearly doubled F1 with sequence
  context. Expect less here because the app already has football rules.
- **Effort:** medium, one to two weeks, including building candidates from possession changes and re-scoring on the
  film cards.

### 3. Name tracklets once, with a probability over people

- **What:** split tracklets at crossings and appearance jumps; vote shirt readings per piece after a readable-or-not
  filter; merge pieces by number, team, looks and runnable gaps (Constructor Tech, GTA-Link); assign pieces to people
  jointly under "one place at a time" and "at most seven of ours". Output P(person) per piece, which change 1 consumes.
- **Expected effect:** medium to high. Spec 1870 found most lost moments were right numbers that were only a guess;
  this turns guesses into probability mass that counts, and one clear reading then names the whole piece rather than
  one moment.
- **Effort:** medium to large, two to three weeks, because it touches the number rules that earlier specs tuned
  (crossings, stand-ins, goalkeepers). Re-check those on film.

### 4. Learn from the human event log

- **What:** align each logged event to the app's candidates in a window (ELASTIC-style score on time, type and which
  tracklets are involved); use aligned tags as positives for the event judges and as identity labels for tracklets;
  treat untagged moments as unlabelled, not negative. Pre-train the event judge on SoccerTrack v2 events, which are
  already linked to players on panorama film.
- **Expected effect:** medium now, growing with every tagged match. It gives far more labels than blind cards and
  teaches the judges the same idea of "a pass" that the human count uses, which also makes change 1's totals comparable.
- **Effort:** medium for alignment and retraining on existing features (one to two weeks); large if it grows into a
  picture-based spotter (T-DEED or E2E-Spot on ball-following crops).
- **Condition:** use only logs the owner's account can already see, and keep logged matches out of the held-out test.

### 5. Foot and body cue at close contests

- **What:** only when two or more players are within reach of the ball at a candidate touch, run whole-body pose
  (RTMW via rtmlib) on those crops and add foot-to-ball distance and facing as features for the possessor step.
- **Expected effect:** small to medium, mainly on tackles, blocks and balls won, where the wrong one of two close
  players is credited. Uncertain: far players on a panorama may be too small for reliable foot points, and no
  validated football study of this was found.
- **Effort:** medium, about a week, plus MacBook time for pose on selected crops. Do it last and drop it if it adds
  nothing on film cards.

## What is not certain

- Every accuracy figure is from adult or professional film; most are broadcast. None is from youth 7v7 panorama.
- The SoccerNet 2026 report gives no per-class scores for passes, and does not split errors into wrong player against
  wrong time or class.
- Whether T-DEED, PRTreID or the shirt pipeline run fully on Apple MPS, and how fast, was not checked.
- Constructor Tech's paper gives no step-by-step ablation of its merge rules; the 90% fewer tracklets figure is theirs.
- The human tagger's 48 passes is one match. Human taggers also miss and disagree, so the target is a range, not 48.
