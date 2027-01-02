# Read the stoppages, then measure the team

2 January 2027. Research only: nothing in this report was downloaded, trained or tested on match film. Published figures come from adult professional football, mostly broadcast or professional tracking data, and none comes from under-11 panorama film. Every expected gain below is a judgement unless a figure is given. App figures come from the inventory in `research_notes/Game phase accuracy and pro metrics/00_app_current_state.md` and the specs it cites.

**The biggest remaining gains are in the moments between play, not in play itself.** The app is already strong where an event has a fixed place and a clear dead ball (goals about 0.93 F1, kick-offs 0.92, goal kicks 0.88), and weak where it has tried to see the action directly (throw-ins 0.34, fouls 0.39, free kicks 0.56, saves and balls won about 56-60% right). Published systems that do well on restarts do not look harder at the picture: they apply the laws of the game to where the ball went out, where it was put down and which side restarted, and reach over 90% on corners, throw-ins and goal kicks from clean tracking ([Vidal-Codina et al.](https://ar5iv.arxiv.org/html/2202.00804)). Fouls are the same story: even the best professional system names the foul type only about half the time from several close camera angles ([SoccerNet 2025](https://arxiv.org/html/2508.19182v1)), so the app should find fouls by the stoppage they cause, not the contact. The second finding is that the metrics coaches and scouts use split cleanly into two groups on noisy film: team measures (shape, territory, set-piece outcomes, pressing share) survive a lost ball and a swapped identity, while individual pro metrics (packing, pitch control, sprints, goals prevented) do not. The app currently has almost none of the first group, which is the cheapest place to add value for a coach. Before any of this, two things the app shows today have never been checked against anything, possession share and box entries, and the film cards to check them already exist.

## Ten changes, ranked by value for effort

The ranking weighs how much each change is likely to lift accuracy or add a trustworthy metric against how long it takes. None repeats an idea the app has already dropped, and each says what is different where it comes near one.

| Rank | Change | What the app shows now | Expected gain (judgement) | Effort |
|---|---|---|---|---|
| 1 | Check possession share and box entries on the existing random film cards | Possession % and third/box entries: never checked against anything | Turns two unverified figures into quoted ones, and gives every later change a possession yardstick | Small: days |
| 2 | Restarts as a chain: every ball out ends in exactly one restart, typed by the spot, the side taking it and a still ball | Throw-ins 0.34 F1 (7 of 23 real ones found by eye), corners 0.73 | Large for throw-ins, moderate for corners | Medium: 1-2 weeks |
| 3 | Free kicks and fouls found from the stoppage (everyone slows, ball placed in play, shape breaks) | Fouls 0.39, free kicks 0.56 F1 against Veo | Moderate for free kicks, small to moderate for fouls | Medium: 1-2 weeks |
| 4 | Team shape and territory: width, length, area, back-line height, distance between teams, field tilt | Absent | New, robust coach metric | Small: days |
| 5 | Set-piece and goal-kick outcomes: what happened in the next 10-15 s | Absent as a metric; the events underneath are the app's strongest | New, robust team metric | Small: days |
| 6 | Goalkeeper distribution: goal kicks and throws, how far, who got it first | Absent; GK tag 54 of 54 on film | New keeper metric beyond saves | Small to medium |
| 7 | A youth shot-quality (xG) model with keeper position and bodies in the way, fitted on the app's own shots | Absent; the rating uses flat shot points | New metric; better chance grading for teams over a season | Medium: 1-2 weeks |
| 8 | Attacking sequences: spells ended by a shot, a stoppage or a defensive action; regain-to-shot time | Possession spells exist as a statistic only | New coach metric built on existing spells | Small to medium |
| 9 | Team pressing share and quick regains after losing the ball | Absent (Hudl coach phase codes only) | New team metric; player credit not advised | Small to medium |
| 10 | Roles from where players stand in each spell, not from kick-off alone | Kick-off positions, not checked on film | Better "ratings by position"; a checkable truth set exists | Medium |

Tackles and interceptions are deliberately missing from the table: spec 2690 is measuring them on film right now, and nothing should be changed there until it reports.

## Restarts and stoppages: apply the laws, not a sharper eye

### Throw-ins and corners become a chain from the ball going out

**Now.** Against Veo on 13 unseen matches the moments model scores corners 0.73 and throw-ins 0.34 F1, but Veo itself logged only 7 of 23 real throw-ins on a by-eye test, so the throw-in figure understates the app; the app's live rules also found just 7 of those 23, with 3 wrong ([spec 2030](../docs/todo/football-memories/2030-restarts-judged-on-film.md)). On the eight published matches the app calls 191 throw-ins to Veo's 117, with 69 shared ([spec 2540](../docs/todo/football-memories/2540-own-stats-lead.md)). Out of play, the step before every restart, is much better at 0.77 F1.

**The idea.** Treat each stoppage as one chain: the ball goes out (already 0.77), then exactly one restart follows, and its type is decided by three easy things. First, where the ball is put down: on the touchline is a throw-in, in the corner arc a corner, in the six-yard box a goal kick. Second, which side restarts, read from the ring colour of the one player standing over a still ball, which is a far easier question than who touched the ball last as it left. Third, the ball is still for a moment before it is played: the app's own spec 2590 already found that restarts with the ball still for 1 s or more were real 9 times in 12, against 2 in 12 under a second ([spec 2590](../docs/todo/football-memories/2590-assists-a-restart-needs-the-ball-out.md)). A throw-in with no ball-out before it, or a second restart inside the same stoppage, is dropped. A corner taken by the side defending that end is impossible, so it is sent back for a second look rather than shown.

**Why this is not the dropped film judge.** Spec 2030 tried judging corners and throw-ins from the picture around each candidate, and its extra throw-ins were right no more often than the ones it dropped. This change looks at no new pixels. It uses the out-of-play call, the taker's ring and the pitch position the app already has, and asks whether the sequence is legal. If the current corner and throw-in rules already demand a preceding ball-out, the gain shrinks to the taker-side and still-ball checks.

**Evidence.** Vidal-Codina and colleagues type set pieces with a plain decision tree over possession and player positions during dead-ball spells and report over 90% for corners, throw-ins and goal kicks against human tags, with free kicks the worst class because they have no fixed place ([paper](https://ar5iv.arxiv.org/html/2202.00804)). Their known mistakes are free kicks near the corner flag called corners and free kicks near the touchline called throw-ins, exactly the cases the taker-side and "ball placed on the line" checks separate. On broadcast film the same pattern shows: corners, out of play and throw-ins are among the easiest classes for learned spotters too ([Cioppa et al., table 2](https://ar5iv.labs.arxiv.org/html/2104.09333)). The 90% is on clean professional tracking; the app's ball is placed right about 69% of the time, so expect well under it.

**Expected gain.** Large for throw-ins, because the failure today is calls with no legal chain around them. Moderate for corners, which are already decent. A side benefit: the rule needs tracks and team rings but not the moments model, so it could later run on Hudl runs too, where the app has no moments at all, once Hudl team sides are better than today's 64%.

**Test.** The 23 by-eye throw-ins and the 104 plus 42 restart moments in `research/restarts-2030`; the 13-match unseen Veo set for corners; the spec 2540 table for the published matches. The throw-in set is small, so first read another 50 or so throw-ins blind from random four-second cards, because Veo cannot be the yardstick for throw-ins. Stop if corners fall below 0.73.

**Effort.** Medium, one to two weeks, most of it building the chain and the bigger throw-in test.

### Free kicks and fouls found by the stoppage they cause

**Now.** Live from the moments model only, with cut-offs that lifted unseen F1 to 0.39 for fouls and 0.56 for free kicks ([matchMoments.ts](../frontend/src/components/videoLab/matchMoments.ts)). Analysing at 10 frames a second doubled fouls with no better agreement and was dropped ([frame rate trial](../docs/todo/football-memories/2650-frame-rate-trial.md)).

**The idea.** Stop asking the picture whether there was contact. Instead find a dead ball in open play: most players slow down together within a second or two; the ball comes to rest at a spot well inside the pitch, not on a line; the team shape breaks as players walk to new places; then one player restarts with the others standing off. That is a free kick. The foul is then placed at that spot a few seconds earlier, and whoever restarted tells you which side was fouled. Penalties fit the same frame cheaply: a still ball on the penalty spot, one taker, the keeper on the line, everyone else out of the box. The moments model's free-kick score stays as one input rather than being the whole answer.

**Evidence.** Direct foul recognition is weak even in ideal conditions: the VARS system names the foul type in 50% of cases and the sanction in 46% on multi-view professional clips ([VARS](https://ar5iv.labs.arxiv.org/html/2304.04617)), and the 2025 challenge winner reached 52.22 combined balanced accuracy ([SoccerNet 2025](https://arxiv.org/html/2508.19182v1)). Players on a panorama are a few dozen pixels tall, so contact reading is out of reach. The stoppage route has support in parts: Vidal-Codina uses player configurations during dead-ball spells and labels a restart a free kick when no other pattern fits ([paper](https://ar5iv.arxiv.org/html/2202.00804)), and SoccerCPD shows that players leaving their formation roles flags a set piece without any labels, with a role switch rate near 0.9 ([SoccerCPD](https://arxiv.org/pdf/2206.10926)). No paper measures "play stopped, so there was a foul" end to end, so this is a reasoned design, not a proven one.

**Expected gain.** Moderate for free kicks, because the stoppage is large and visible even when the ball is lost. Smaller for fouls: a foul where the referee plays advantage causes no stoppage and stays invisible, and in youth games walls and distances are often ignored, which weakens the "others standing off" cue.

**Test.** Veo tags all free kicks and penalties ([Veo](https://www.veo.co/article/veos-ai-now-fully-tags-your-game)), so the 13-match unseen set is a fair yardstick for free kicks, and a blind card read of 50 app-only free kicks shows how many Veo missed. Check who took the free kick against the spec 1960 set (12 right, 0 wrong, 2 nobody).

**Effort.** Medium, one to two weeks. It shares the "ball still at a spot" piece with the restart chain, so build them together.

### Offsides: do not call them

Single-camera offside work is proof of concept at best, with about 83% accuracy on 240 professional cases ([HBKU study](https://elmi.hbku.edu.qa/en/publications/yolov8-computer-vision-for-automated-offside-detection-in-profess/)), and the pro definition is the assistant's flag going up, which a panorama rarely shows ([SoccerNet-v2 classes](https://openaccess.thecvf.com/content/CVPR2021W/CVSports/supplemental/Deliege_SoccerNet-v2_A_Dataset_CVPRW_2021_supplemental.pdf)). A metre of position error on a far-side player decides the call, and many youth formats play offside differently or not at all. If anything is wanted, the free-kick detector above will already catch the restart; at most label it "possible offside" when the defending side restarts deep in its own half with no contact before. Check the league's format rules first.

## Open play: check possession, then add what the sequence already knows

### Possession share and box entries need a check before anything else

**Now.** Possession % uses the standard tracking method (nearest player within reach every 0.2 s, spells from first control to the other side's) and has never been checked against anything on Veo film ([spec 1270](../docs/todo/football-memories/1270-possession-as-a-statistic.md)). On one Hudl clip it read 82/18 against Hudl's 70/30 ([decision 028](../docs/owner-decisions/028-app-tags-against-hudl-tags.md)). Third and box entries have no film figure either.

**The idea.** The 1,598 random four-second cards from spec 2620 already show every tracked player numbered, and spec 2690 plans to read them for every change of possession. Add two blind questions per card: which team has the ball at the middle moment (or nobody), and did the ball enter a third or the box in this card. That gives a possession truth and an entry truth at almost no extra cost. Also decide and label what the figure is: the app's is a share of time, while Opta's famous possession figure is based on passes ([NBC Sports](https://www.nbcsports.com/soccer/news/opta-possession-stat-not-based-on-time-on-number-of-passes)), and the two can differ a lot.

**Evidence.** Team possession is much easier than player possession: a model that sees only how players move gets the team on the ball right 92.4% of frames on professional data and the predicted home share within half a point, while naming the sender and receiver only about 80% of the time ([PathCRF](https://arxiv.org/html/2602.12080)). That is the right scale of ambition for the app's team figure.

**Expected gain.** Not a change to accuracy by itself, but it turns two figures the app shows into ones it can quote, and it gives restarts, pressing, sequences and shape a yardstick. Rank 1 because it is cheap and everything below leans on possession.

**Test.** It is the test. Report the share of card moments where the app's team matches the card, split by whether the ball was visible.

**Effort.** Small, a few days of reading, shared with spec 2690.

### Passes: the limit is the measures, so add one that needs no ball

**Now.** About 41% of real passes are found, 72% of a random sample of shown passes are right, and gradient boosting, more cards and soft counting have all failed to help: "the measures, not the model, are the limit" ([spec 2630](../docs/todo/football-memories/2630-passes-linked-in-the-picture.md), [spec 2610](../docs/todo/football-memories/2610-counts-checked-and-tackles.md)). Decoding who had the ball as one legal sequence is already recommended in the earlier "Event attribution" report and is still open; it is not repeated here as new.

**What is new.** A measure that guesses who has the ball from how the players move, for the 30% of the time the ball is not placed right. Ball Radar predicts the ball carrier from player movement alone as a step toward rebuilding the ball's path ([Ball Radar](https://arxiv.org/abs/2306.08206), [code](https://github.com/pientist/ballradar)), and semi-automated pass tagging with it reached about 87% pass F1 when given 20% of the true passes ([paper](https://arxiv.org/pdf/2306.08206)). As one more input to the pass linker it answers spec 2630's call for new measures directly. Caution: it was trained on 22 fully tracked professionals at high frame rates, and the app has 3 fps and players who leave the picture, so it would need retraining on the app's own cards, not reuse.

**A cheap check first.** On professional tracking, about 70% of 254 shot errors were blocked shots logged as passes, and 569 crosses were logged as passes ([Vidal-Codina](https://ar5iv.arxiv.org/html/2202.00804)). It is worth half a day to see whether the app's missed shots turn up as pass candidates toward goal, using the 334 shot cards from spec 2680. If they do, they can be handed to the existing shot judge as extra candidates. This is not the dropped separate shot detector (0.672 against 0.676, spec 1420), which tried to replace the judge; it only feeds it.

**Realistic ceiling.** When event tags and tracking come from independent sources, even rule-based pass detection on professional data drops from 0.92 to 0.71 F1 ([Bischofberger et al.](https://eprints.cs.univie.ac.at/8072)). The app's 41% recall will not approach that on youth film, and it should not promise pass accuracy percentages: spec 2610 showed intercepted passes are 2-9 a match, so the figure would read near 100% against a human log's 81-93%.

**Effort.** Medium, one to two weeks, best done inside the sequence work already recommended.

### Carries and dribbles: the easiest new individual event

**Now.** Not detected. Carries are already recommended for the rating in the earlier "Professional player evaluation" report; what that report did not cover is how to find and check them.

**The idea.** A carry is the same player keeping the ball while moving 5 m or more. A dribble (take-on) adds one condition: an opponent was goal-side of the carrier at the start and behind at the end. Both come from the possession spells and identity the app already has. FBref's progressive carry (a carry that moves the ball well toward goal, not ending in the defending half) is the pro version, and its distances would need scaling to a small pitch ([Sports Reference](https://www.sports-reference.com/blog/2023/02/fbref-progressive-carries-back-on-fbref-and-tweak-to-dribble-take-ons/)).

**Evidence.** No published method reports precision and recall for carries or take-ons from tracking; research links human take-on tags to tracking rather than detecting them ([Schepers et al.](https://arxiv.org/html/2506.22503v1)). The app's identity is good enough to try: 2 of 126 random numbered moments were plainly wrong, and the same boy keeps the ball in 17 of 19 order-of-play checks ([spec 2050](../docs/todo/football-memories/2050-who-had-the-ball-in-order.md)). The weak point is that about 1 in 8 opponents' actions are taken as ours.

**Expected gain.** Team carry counts should be fairly reliable; per-player carries depend on identity; dribble success less so. Aerial duels need ball height, which spec 2660 showed adds nothing here, so leave them out.

**Test.** Add "did anyone run with the ball 5 m or more, and did they go past an opponent" to the card reading above. Enter the stat as "Not checked yet" in the rating until the cards say otherwise.

**Effort.** Medium, about a week.

### Duels, tackles and interceptions: wait for spec 2690

The app already has a `contested_possession` type. Vidal-Codina's duel is simply two opponents within 1 m of the ball ([paper](https://ar5iv.arxiv.org/html/2202.00804)), but that radius assumes professional position accuracy, and the app's far-side errors are larger. Once possession is checked, `contested_possession` could be read on the same cards and, if it holds up, shown as a team "contests" count, not won or lost per player. Tackles and interceptions are being checked on film in spec 2690; published tackle spotting is the hardest class for every team even on broadcast film ([SoccerNet 2026](https://arxiv.org/html/2607.07320v1)), and the earlier report already rules out tackle-spotting models. The inventory says most wrong balls won are no change of possession at all, so the likely fix lies in the possession sequence, not a new detector.

### Pressing: measure the team, not the player

**Now.** Absent on app film. Hudl coach phase codes (PRESSING and transitions) feed "phase involvement" only on Hudl matches ([spec 810](../docs/todo/football-memories/810-phase-involvement.md)).

**The idea.** StatsBomb's human-coded pressure is a defender within about five yards of the player on the ball ([StatsBomb](https://blogarchive.statsbomb.com/articles/soccer/lets-talk-about-press-baybee/)). The app can compute the team version: the share of opponent possession time with one of ours within about 4-5 m of their carrier, and the number of times we win the ball back within 5 s of losing it, which is StatsBomb's counter-pressure regain ([StatsBomb](https://blogarchive.statsbomb.com/articles/soccer/how-statsbomb-data-helps-measure-counter-pressing/)). A distance gate needs only positions and a carrier, so it is sturdier than the speed-based Pressing Intensity model, which has no published validation and needs clean velocities ([Bekkers](https://arxiv.org/html/2501.04712v2)) that 3 fps tracking cannot give.

**Avoid PPDA for now.** It divides opponent passes by our defensive actions ([Premier League](https://www.premierleague.com/news/4250153)), and both halves are among the app's weakest figures (opponent passes fell 55-70% after the pass weights; balls won 56% right).

**Expected gain.** A new team metric coaches recognise. Per-player pressure credit inherits carrier identity errors, so keep it at team level.

**Test.** Blind cards asking "is one of ours closing the ball carrier". As a second yardstick, Hudl's coded PRESSING phases, but only once Hudl team sides are trustworthy.

**Effort.** Small to medium, about a week.

## Attacking sequences and team shape: the metrics that survive noise

### Team shape and territory need only the rings

**Now.** Heat maps, pass networks and a shot map exist per player; nothing describes the team's shape.

**The idea.** Per possession spell and per half, for each team: centroid, width, length, area covered, back-line height (deepest outfield players), distance between the two teams, and field tilt (our share of the ball's time in the attacking third, a time version of the pro pass-based figure ([Stats Perform](https://www.statsperform.com/resource/how-we-measure-pressure/))). Split by in and out of possession.

**Evidence.** These are standard tactical measures in the research literature ([systematic review](https://pmc.ncbi.nlm.nih.gov/articles/PMC7084353/)), and, unusually, they are studied in youth football: length, width and centroid distance are used as tactical measures in youth small-sided games ([Hanze](https://research.hanze.nl/en/publications/length-width-and-centroid-distance-as-measures-of-teams-tactical-/)), stretch index grows with age ([PMC12127938](https://pmc.ncbi.nlm.nih.gov/articles/PMC12127938)), and the opposing formation changes area and stretch in 7-a-side ([PLOS One](https://dx.doi.org/10.1371/journal.pone.0295787)). They need team labels, not shirt numbers, and a team median barely moves when one player is mislabelled for a few seconds. The app's rings are strong on most matches; Studley in low sun is the known weak spot.

**Expected gain.** High robustness, new coach value, almost no risk to existing figures.

**Test.** No outside truth is needed to check repeatability: parts overlap by 12 s at every join, so the same real seconds are measured twice, and the two readings should agree closely. Kick-offs give a sanity check (every player in his own half). Spot-check 20 random frames by eye for width and back-line height.

**Effort.** Small, days.

### Set-piece and goal-kick outcomes reuse the strongest events

**The idea.** For every corner, free kick and goal kick, record what followed in the next 10-15 s: a shot, a goal, a box entry, possession kept past halfway, or the ball lost. Shown per team and per match, this is a metric coaches use for set-piece work and it sits on the app's best events (goal kicks 0.88, shots 0.76, corners 0.73, goals 0.93).

**Test.** A neat one: on the 13 unseen Veo matches, compute the same outcome table from Veo's own events and from the app's events and compare match by match. Agreement shows the metric is stable even where single events differ.

**Effort.** Small, days.

### Attacking sequences follow the pro definition

**The idea.** Opta splits a team's possession into sequences that end at a defensive action, a stoppage or a shot, and possessions that end only when the other side takes control ([The Analyst](https://theanalyst.com/articles/possessions-and-sequences-in-football)). Build both from the app's existing possession spells and moments, then show: sequences ending in a shot or box entry, time from winning the ball to the first shot, and where regains happen by third. Shot-creating actions as FBref counts them need dribbles and fouls won ([FBref](https://www.sports-reference.com/blog/2020/04/goal-creation-possession-passing-and-more-advanced-stats-on-fbref/trackback/)), so add them only after carries and the free-kick detector exist.

**Expected gain.** Medium robustness: a wrong possession team biases it directly, which is another reason the possession check comes first.

**Test.** On the random cards: does each card's sequence end the way the app says.

**Effort.** Small to medium.

### Roles from where players stand, checked against the owner's answers

**Now.** Ratings by position use kick-off positions, which were never checked on film, and the format is guessed from players seen together ([spec 2550](../docs/todo/football-memories/2550-match-ratings-by-position.md)).

**The idea.** Assign each of our players a role for each stretch of play from where the team stands at that time, in the Bialkowski way, where roles are learned from the data and handed out afresh each window, so no stable identity is needed ([Bialkowski et al.](https://la.disneyresearch.com/publication/large-scale-analysis-of-soccer-matches-using-spatiotemporal-tracking-data/)); SoccerCPD adds the moment a formation or role changes ([SoccerCPD](https://web3.arxiv.org/pdf/2206.10926v1)). A boy who kicks off at the back and plays the second half in midfield is then compared with the right peers.

**Test.** The owner's position answers in Player Tags are a truth set that already exists. Measure how often the role for the first spell matches the answer, against kick-off positions alone.

**Effort.** Medium, one to two weeks; role templates must be learned per format (7v7 and 9v9).

## Goalkeeping and shot quality: build on the keeper tag, not the goal mouth

### Saves are near their ceiling at this picture size

**Now.** 59% of listed saves are saves and 64% are found; two human readers agreed only 80% of the time, and T-DEED's temporal half, UniSoccer and V-JEPA 2 all added nothing ([spec 1460](../docs/todo/football-memories/1460-saves-to-watch.md), [spec 2480](../docs/todo/football-memories/2480-saves-this-round.md)). The obvious published advice, judge a save by the restart that follows (corner after a shot suggests a parry or block, goal kick a miss), is already how spec 1450 estimates saves. No vendor publishes save accuracy ([Spiideo definitions](https://support.spiideo.com/en/articles/16760804-definitions-autodata-soccer-advanced)), so there is no better benchmark to chase. Leave saves alone until a closer camera exists; the earlier report's phone behind the goal is still the only real lever.

### Keeper distribution is measurable now

**Now.** No keeper action beyond saves exists, but the GK tag follows the right person 54 of 54 times on film and goal kicks are one of the app's strongest events.

**The idea.** The professional advanced goalkeeping table counts launches, average pass length, goal kicks launched and their length, throws, and defensive actions outside the box ([FBref](https://fbref.com/en/comps/13/2017-2018/keepersadv/2017-2018-Ligue-1-Stats)); Spiideo logs punts and throws as separate events ([Spiideo](https://support.spiideo.com/en/articles/16760804-definitions-autodata-soccer-advanced)). For the app: for each goal kick and each keeper release, record which team controls the ball first, in which third, and whether we still have it 10 s later. "Where it landed" is better taken from the first player to control it than from the ball's flight, because the ball's position is right only about 69% of the time. FBref's 40-yard launch line must be scaled to the pitch. Sweeping (keeper outside his box when the ball is contested) is possible but leans on balls won, so add it later.

**Expected gain.** A new, fairly robust keeper metric, useful to a goalkeeper's family and coach.

**Test.** 50 blind goal-kick cards: who got it first, and where.

**Effort.** Small to medium, about a week.

### Shot quality: a small youth model, not a borrowed professional one

**Now.** No xG. The rating uses flat shot points; the earlier ratings report plans a zone value fitted on the app's own shots once about 300 exist. The earlier tools report rightly warns that professional xG is misleading at youth level.

**What this report adds.** The inputs worth fitting. Professional xG rests on shot distance and angle; StatsBomb adds the keeper's position and the bodies between shooter and posts, and recently softened the blocker count because hard counts made xG jump when a keeper crossed the edge of the triangle ([Hudl StatsBomb](https://www.hudl.com/blog/upgrading-expected-goals)). The app knows the keeper (GK tag), everyone's pitch position and whether the shot followed a set piece. So a model with about five inputs is within reach: distance, angle computed with the real youth goal width, the keeper's distance from his line and from the line of the shot, a soft count of bodies in the shooter-to-posts triangle, and a set-piece flag. Keep it that small: the cross weights failed with 56 examples for 41 inputs (spec 2530). Leave out headers and body part, because ball height was measured and added nothing (spec 2660). No published youth or small-goal xG model exists; youth studies measure how often children shoot and score, not expected goals ([PMC5968898](https://pmc.ncbi.nlm.nih.gov/articles/PMC5968898)).

**Expected gain.** New metric, shown as team and season totals, never as the truth of one shot. It also lets "big chances" and chance grading replace flat points in the rating.

**Test.** Fit on shots from some matches and score on others (log loss and calibration), against distance-only and against a flat conversion rate. The app's settled goals (about 0.93 F1) give the labels; the 30 matches of spec 1440 give several hundred film-judged shots.

**Effort.** Medium, one to two weeks.

**Goals prevented and post-shot xG: no.** They depend most on where the ball crosses the goal line, in height and width ([Hudl StatsBomb PSxG](https://www.hudl.com/blog/a-new-way-to-measure-keepers-shot-stopping-post-shot-expected-goals)), and on a panorama the goal mouth is a few dozen pixels with the ball's height ambiguous.

## Which coach and scout metrics to show, and which to keep out

Youth scouting in England is organised around the FA Four Corner Model: technical, tactical, physical, and psychological and social ([The FA](https://www.thefa.com/bootroom/resources/coaching/the-fas-4-corner-model)). FIFA's template stresses there is no one-size-fits-all profile ([FIFA](https://fifatrainingcentre.com/media/native/community-area-document/talent-identification-guide-module-2-four-corner-model-edit.pdf)). The app can speak to the technical corner (shots, passes, carries), some of the tactical corner (roles, shape, pressing share) and little of the physical corner; the psychological and social corner belongs in a coach's notes. Research on youth coaches supports delayed, selective video feedback, with most players preferring 24-48 hours after the match ([Wright et al.](https://clok.uclan.ac.uk/15896/1/Wright%20et%20al%20(2016).pdf)), which suits post-match summaries and clips by phase rather than live numbers. No study links any particular metric to long-term youth development, so present these as descriptions of a match, not grades of a child.

| Metric | Robust on this film? | Why |
|---|---|---|
| Team shape: width, length, area, back-line height, distance between teams | Yes | Needs team rings only; studied in youth small-sided games |
| Territory and field tilt | Yes | Ball third and team; errors average out over a match |
| Set-piece and goal-kick outcomes | Yes | Built on the app's strongest events |
| Keeper distribution by first control | Yes, mostly | GK tag is strong; landing taken from first control, not flight |
| Possession share | Once checked | Team possession is easy in principle; this app's figure is unverified |
| Sequences, regain-to-shot time, box entries | Medium | A wrong possession team biases it |
| Team pressing share, quick regains | Medium | Distance gate only; carrier identity is the fragile part |
| Youth xG per team and season | Medium | Small model on own shots; never per-shot truth |
| Per-role stats from positions | Medium | Needs no stable identity; check against owner answers |
| Carries, then dribbles | Medium to low per player | Identity through the carry |
| PPDA | Not yet | Both halves are weak figures today |
| Packing and line-breaking passes | No | Needs every opponent located at each pass; off-camera players undercount ([Football-packing](https://samirak93.github.io/Football-packing/docs/html/misc/disclaimer.html)) |
| Pitch control, off-ball scoring chances, EPV | No | Needs all players' positions and speeds every moment ([EPV benchmark](https://arxiv.org/html/2502.02565v1)) |
| VAEP as published | No | Needs a clean typed event stream; its features carry team-strength bias, worse with big youth mismatches ([KU Leuven](https://lirias.kuleuven.be/retrieve/558069)) |
| Sprints, high-speed distance, accelerations per player | No | Even pro systems differ by over 40% on high-speed distance ([Linke et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC6056042)); youth needs lower thresholds (about 3.0, 4.8 and 5.8 m/s for elite U14-U16 girls, [Harkness-Armstrong et al.](https://repository.essex.ac.uk/33411/)); 3 fps gives two or three samples per sprint |
| Goals prevented, post-shot xG | No | Needs where the ball crossed the goal line |
| Aerial duels, headers | No | Needs ball height, which spec 2660 found unusable |
| Offside calls | No | See restarts above |

## What not to do, and what would change the answer

Several ideas that look like natural next steps have already been measured here and failed, or are ruled out by the notes. Judging corners and throw-ins on the picture failed in spec 2030; only the legal-sequence approach above is different, because it adds no new picture reading. A higher frame rate doubled fouls without more agreement and gave no ball gain (spec 2650), so do not use it as a fix for fouls or passes. Reading contact from the picture for fouls is out, given pro systems at about 50%. Whistle detection stays out, as the earlier report said: no football study measures it, and a neighbouring pitch's whistle sounds the same ([highlights paper](https://arxiv.org/pdf/1411.6496)); it would only be worth trying if a recording showed the camera picks up the referee clearly, and then only as a confirming cue. Tackle and block spotting models stay out (best 2026 scores very low). Saves models (T-DEED's temporal half, UniSoccer, V-JEPA 2) have been tried; so has a separate shot detector and dropping clearances filed as shots (spec 2680, which lost more real shots than it removed). Counting with probabilities does not help pass counts (spec 2610). Professional xG, xT and VAEP values copied as they are would mislead; a small model fitted on the app's own shots is the different thing proposed here. Top speed and sprints stay rejected. Finally, the largest data lever for every learned model, more whole matches with tags, is still gated by owner decisions 027 (no new bulk Veo reads by default) and 046 (more whole Hudl matches, open); every recommendation above was chosen so that it needs neither.

Ideas from the earlier reports that remain open and are not claimed as new here: decoding who had the ball as one legal sequence, naming tracks once with a probability over people, learning from the outside stats service's human log, a foot-and-body cue at close contests, zone-valued (xT-lite) points in the rating, and adding carries, interceptions and clearances to the rating. Several of the recommendations above (passes, sequences, pressing) will work better once the legal-sequence decoder exists.

## Conclusion

The pattern across every phase is that the app wins where football's own rules constrain the answer and loses where it asks the picture to see small things. Kick-offs, goals and goal kicks are strong because each one forces what comes next; throw-ins, fouls and free kicks are weak because they have been treated as things to spot rather than stoppages to reason about. Turning restarts into chains and free kicks into stoppages carries that lesson to the weakest events, and it is the one direction where published systems report high figures from positions alone.

For coaches and scouts, the more useful shift is from counting what one child did to describing what the team did. Team shape, territory, set-piece outcomes and pressing share are what a grassroots coach can act on, they are the measures most studied in youth football, and they are the ones the app's noise hurts least. Individual counts will stay rough on a single panorama; team measures need not. Any change that ships must, under rule 87, be refreshed onto every published match, and each figure above should enter the app as "Not checked yet" until its own blind film check says otherwise.
