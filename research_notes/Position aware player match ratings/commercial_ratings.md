# Commercial football player match ratings: baselines, weights, position handling

Research date: 31 Dec 2026. Source-quality note: none of the commercial vendors publish a full formula or weight table. Most of what follows is vendor marketing/help text (published facts about structure) plus a few secondary reports. Pages that could not be read are listed under Gaps. Nothing here is a reverse-engineered coefficient set; I found none that was public and credible.

## 1. Baseline and scaling (0-10, 3-10, other scales)

### Takeaway
SofaScore states its baseline: every player starts at 6.5, on a scale of 3.0 to 10.0. WhoScored's start of 6.0 comes from secondary sources only. Opta's own Player Ratings use a different scale: z-scores against the position average, mapped to 20-100. InStat's Index has no ceiling (Messi reached 401). Wyscout's Index is scaled linearly between the league's minimum and maximum.

### Cited Findings
- SofaScore: "Every player starts a match with a Rating of 6.5". The rating is recalculated about 60 times during the match and a few more times after the final whistle. Article dated 4 Oct 2024 — [SofaScore guide](https://www.sofascore.com/news/sofascore-rating)
- SofaScore scale runs from 3.0 minimum to 10.0 maximum (search-result summary of SofaScore's corporate rating page; the help-centre page shows the scale only as an image) — [SofaScore corporate](https://corporate.sofascore.com/about/rating); [SofaScore help centre](https://sofascore.helpscoutdocs.com/article/50-sofascore-statistical-ratings-explained)
- SofaScore says a later algorithm upgrade made it "more objective", and fans noticed that ratings below 7.0 "suddenly felt more common". That points to a shift in the distribution, not a new baseline (search snippet, Oct 2025 article) — [SofaScore rating improved](https://www.sofascore.com/news/sofascore-rating-breakdown-what-goes-into-calculations)
- WhoScored starts at 6.0 and moves up or down with performance. The final rating is out 5-10 minutes after the whistle. This is a secondary source; WhoScored's own explainer was not read — [Footyroom](https://footyroom.co/articles/whoscored-and-sofascore-the-main-resources-for-player-ratings-669e5b1cf6cd5044b86e6193)
- Opta Player Ratings (Stats Perform / The Analyst, launched Jul 2023): over 100 metrics are combined into six subcomponents. Raw scores are "smoothed out to measure how close they are to the average (Z-scores)" and converted to a 20-100 scale. Example season scores: Kane 90.7, Rodri 88.5, Raya (GK) 83.9, Trippier (RB) 83.7 — [The Analyst](https://theanalyst.com/na/2023/07/introducing-opta-player-ratings-premier-league-star-players-in-2022-23/)
- Opta Points is a separate Stats Perform live product: 19 real-time Opta data points combined into one score (search snippet; the page returned 403) — [Stats Perform Opta Points](https://www.statsperform.com/opta-points/)
- Flashscore (Opta data): over 70 stats distilled into one grade, "fully automated, benchmarked against past performances". The baseline is not given in the text — [Flashscore new rating](https://www.flashscore.com/news/rating/WtG2SIIU/)
- InStat Index has an open-ended scale. The CIES Football Observatory's 2019 ranking put Messi's 401 at the top — [CIES Football Observatory](https://football-observatory.com/IMG/sites/b5wp/2019/wp277/en/)
- Wyscout Index: the algorithm "assigns values linearly according to minimum and maximum values in the league". In the glossary's example, the goalkeeper with the most goals conceded gets -4.6 on that stat, the one with the fewest gets 0, and the rest are spread linearly between — [Wyscout data glossary](https://dataglossary.wyscout.com/wyscout_index/)

### Inferences
- The 0-10 consumer ratings all start around 6.0-6.5 and treat 10 as a rare ceiling. A player who did almost nothing therefore sits near "average" rather than near zero.
- The analyst-grade products (Opta Player Ratings, Wyscout Index) normalise against a reference population, either by z-score or by league min/max. That is a cleaner way to make positions comparable than a fixed baseline.

### Gaps
- FotMob's baseline and scale could not be confirmed. The FotMob FAQ entry "FotMob Rating" did not render. Observed FotMob ratings fall in 0-10 with one decimal (general knowledge, not sourced here).
- WhoScored's own ratings explainer was not fetched. The 6.0 start and the minimum and maximum values are secondary.

## 2. Events that raise or lower a rating, and their weights

### Takeaway
No vendor publishes numeric weights. SofaScore and Flashscore list which events count and in which direction. Both say progressive or chance-creating actions are worth more than safe ones, and that "game-changing moments" (big chances, errors leading to goals) carry outsized weight. FotMob credits assists by pass quality (xA-like) rather than by the outcome of the finish. WhoScored is described as a weighted sum of hand-picked action counts.

### Cited Findings
- SofaScore positive events: goals, assists, big chances created, penalty saves, clearances off the line, last-man tackles, penalties won, diving saves. Negative events: red cards, own goals, conceding penalties, errors leading to goals, missed big chances, missed penalties, unsuccessful dribbles, lost challenges. "Every statistical category we receive from our data provider contributes to the rating, either positively or negatively" — [SofaScore guide, Oct 2024](https://www.sofascore.com/news/sofascore-rating)
- SofaScore (Oct 2025 and help centre, Nov 2025): a machine-learning model values each action by context and impact. There are five groups: shooting, passing, dribbling, defending, goalkeeping. Progressive or riskier passes rate higher than safe backward ones, and a long pass that directly creates a goal outweighs a short pass leading to a routine shot. Ratings are "not entered manually" — [SofaScore rating improved](https://www.sofascore.com/news/sofascore-rating-breakdown-what-goes-into-calculations); [SofaScore help centre](https://sofascore.helpscoutdocs.com/article/50-sofascore-statistical-ratings-explained)
- SofaScore: a player with many tackles, key passes, dribbles and interceptions can in theory outscore a player who scored twice but was otherwise uninvolved (search snippet) — [SofaScore corporate](https://corporate.sofascore.com/about/rating)
- FotMob: the rating draws on "more than 300 individual stats per player per match from Opta". Assist value "is not reliant on the finishing ability of the receiving player, but solely the quality of the pass provided" (search snippet of the FAQ; the page body did not render) — [FotMob FAQ](https://fotmob.com/faq)
- Flashscore inputs by role:
  - Goalkeeping: shot-stopping (saves, goals prevented), passing, sweeping, claiming
  - Defending: tackles, interceptions, recoveries, aerial duels, clearances, blocks
  - Progression: progressive passes and carries, final-third entries
  - Playmaking: xA, key passes, penalty-area entries
  - Attacking: xG, shots, box touches, with won dribbles and offensive aerials as secondary
  
  "Moments like big chances created or errors leading to goals will play a big role on top of the regular stats". Finishing is measured as xGOT minus xG, and GK shot-stopping as xGOT minus goals conceded — [Flashscore](https://www.flashscore.com/news/rating/WtG2SIIU/)
- Opta Player Ratings subcomponents: Shooting, Passing, Possession, Defending, Attacking, Goalkeeping. Individual metric weights are not published — [The Analyst](https://theanalyst.com/na/2023/07/introducing-opta-player-ratings-premier-league-star-players-in-2022-23/)
- WhoScored key positive drivers: goals, assists, chances created, penalties earned, successful tackles and interceptions, goal-line clearances (secondary) — [Footyroom](https://footyroom.co/articles/whoscored-and-sofascore-the-main-resources-for-player-ratings-669e5b1cf6cd5044b86e6193)
- WhoScored co-founder Cristiano Acconci, asked whether the stat weights are subjective or objective, answered "Objective". He called the ratings descriptive: they reflect current statistics live (search snippet; the Medium page returned 403) — [Danny Page Q&A with Acconci](https://medium.com/@dannypage/q-a-about-whoscored-ratings-160eebbbbccf)
- Academic characterisation: providers such as WhoScored use "internal schemes developed by a group of soccer experts" that compute "a weighted sum of the frequencies of a hand-picked set of actions" (PlayeRank paper, search snippet) — [Pappalardo et al., PlayeRank, arXiv 1802.04987](https://pdf.arxiv.org/pdf/1802.04987)
- Wyscout: "Every stat is assigned a weight, either positive on negative" (sic). The index is "a sum of statistical params multiplied by weights" — [Wyscout data glossary](https://dataglossary.wyscout.com/wyscout_index/)

### Inferences
- The shared pattern is: rate = baseline + sum(weight_i x event_i), with large one-off adjustments for decisive events (goal, assist, error leading to goal, red card, penalty). The newer systems (SofaScore since about 2024-25, Flashscore, FotMob) replace raw counts with context-valued actions: xG, xGOT, xA, progressive value.
- Weights per event cannot be stated from public sources. Any concrete numbers (for example "+1.0 per goal") would be guesswork.

### Gaps
- No published or credible reverse-engineered coefficient table was found for WhoScored, SofaScore or FotMob.
- Opta Points' points table was not read (403).

## 3. Position handling

### Takeaway
There are three approaches:
- (a) The same model for everyone, with small position exceptions (SofaScore).
- (b) The same events, with subcomponent weights by match position (Opta Player Ratings) or role profiles from what the player actually did (Flashscore).
- (c) Separate stat sets and weights per position (Wyscout Index, InStat Index position coefficients).

### Cited Findings
- SofaScore: "Calculation algorithm is the same for every player with some smaller exceptions depending on the player position" — [SofaScore help centre](https://sofascore.helpscoutdocs.com/article/50-sofascore-statistical-ratings-explained)
- Opta Player Ratings: each subcomponent is weighted according to the player's position in that match. For example, attacking actions are weighted differently for defenders and centre-forwards. Z-scores are taken relative to the average — [The Analyst](https://theanalyst.com/na/2023/07/introducing-opta-player-ratings-premier-league-star-players-in-2022-23/)
- Flashscore: players are profiled by role, not by lineup position: "each player will be judged based on their role on the pitch and the stats relevant to it." The top roles combine into a profile, for example a midfielder who tops Defending and Progression becomes a "ball-winning number 6". Goalkeeping applies only to goalkeepers — [Flashscore](https://www.flashscore.com/news/rating/WtG2SIIU/)
- Wyscout Index ranks players "for each position", each with its own stat list. The glossary covers GK, full-backs, centre-backs, defensive, central and attacking midfielders, wingers and forwards. Centre-backs, for example, are judged on "Team conceded goals, Defensive duels won, Loose ball duels won, Interceptions". For GKs, goals conceded is a negative weighted stat — [Wyscout data glossary](https://dataglossary.wyscout.com/wyscout_index/)
- InStat Index: "action coefficients specific to each position". A position coefficient (the same for everyone in that position) and a match-result coefficient are multiplied in, with an empirical constant of 0.7792. The final value is the player's final action coefficient times the average InStat Index of all players. This comes from a search snippet of an Italian Lega Pro page; the page itself now redirects to seriec.com and could not be read, so treat it as unverified secondary text — [Lega Pro (search snippet)](https://www.lega-pro.com/?p=39051)
- InStat assigns a position per match from where the player actually was, for example an attacking wing-back coded as a wide midfielder — [Squared Ball PlayerReport FAQ](https://cdn.shopify.com/s/files/1/0614/8522/0081/files/PlayerReport_FAQs.pdf)
- Academic counterpart: PlayeRank (Wyscout event data) learns feature weights and evaluates performance as "the scalar product between learned feature weights and the feature values". In the paper, roles are found by clustering players' average positions — [PlayeRank, ar5iv](https://ar5iv.labs.arxiv.org/html/1802.04987)

### Concrete position examples, built from what each source lists as the relevant stats
- Goalkeeper:
  - Flashscore: saves, goals prevented (xGOT minus conceded), passing, sweeping, claiming
  - Wyscout: goals conceded weighted negative, scaled from the league minimum to the maximum (-4.6 for the worst)
  - SofaScore: penalty saves and diving saves are explicit positives
- Centre-back:
  - Wyscout: team goals conceded, defensive duels won, loose-ball duels won, interceptions
  - Flashscore Defending role: tackles, interceptions, recoveries, aerials, clearances, blocks
  - SofaScore: last-man tackles and clearances off the line are big positives, errors leading to goals are big negatives
- Full-back: Opta weights attacking subcomponents differently for defenders (Trippier 83.7 at RB). Flashscore would typically profile them on Defending plus Progression or Playmaking.
- Defensive or central midfielder: Flashscore's "ball-winning number 6" means the top scores came in Defending plus Progression. Rodri was the top deep-lying midfielder in Opta's ratings at 88.5.
- Attacking midfielder or winger: Flashscore Playmaking (xA, key passes, box entries) plus Attacking (won dribbles). SofaScore penalises unsuccessful dribbles.
- Striker: Flashscore Attacking (xG, shots, box touches, finishing as xGOT minus xG). SofaScore penalises missed big chances. Kane 90.7 was Opta's top rating.

### Inferences
- The products that publish the most structure (Opta, Flashscore, Wyscout) all normalise within position or role. SofaScore's mostly position-agnostic approach is the one most exposed to the attacker bias described in section 6.
- Assigning the role from what the player did in the match (Flashscore, InStat) rather than from the team sheet suits footage where formations are fluid.

### Gaps
- No vendor gives per-position numeric multipliers.
- WhoScored's position handling is undocumented in what I could read.

## 4. Minutes played, substitutes and team result

### Takeaway
SofaScore and Flashscore both need 10 minutes before a player gets a rating, and the rating builds up as the match goes on. InStat needs 15 minutes, or 10 actions, or a goal or assist. WhoScored and InStat explicitly let the team result move the rating; SofaScore is described as more individual.

### Cited Findings
- SofaScore: "10 minutes of play is needed to generate the first ratings" — [SofaScore guide](https://www.sofascore.com/news/sofascore-rating)
- Flashscore: "at least 10 minutes to get a grade, which naturally scales as the match goes on". Another Flashscore page says extra time does not count toward the requirement (search snippet) — [Flashscore](https://www.flashscore.com/news/rating/WtG2SIIU/)
- InStat: a player gets an Index for a match after at least 15 minutes, or at least 10 actions, or a goal, an assist or a foul that led to a penalty. A match-result coefficient, the same for every player on a team, is part of the formula (unverified snippet) — [Lega Pro (search snippet)](https://www.lega-pro.com/?p=39051)
- InStat also uses "previous Index values for all players in the game" to account for team and league level. That makes it an opponent- and strength-adjusted model (unverified snippet) — [Lega Pro (search snippet)](https://www.lega-pro.com/?p=39051)
- WhoScored: Acconci confirmed that individual ratings get a boost if the player's team wins, "to reward team work and team contribution" (search snippet of the Q&A). Footyroom says WhoScored "also considers the result of the player's team in the match – Sofascore is more individualized" — [Danny Page Q&A](https://medium.com/@dannypage/q-a-about-whoscored-ratings-160eebbbbccf); [Footyroom](https://footyroom.co/articles/whoscored-and-sofascore-the-main-resources-for-player-ratings-669e5b1cf6cd5044b86e6193)
- SofaScore's help page says match ratings reflect "player and team performance during a single match" but does not say whether the result enters — [SofaScore help centre](https://sofascore.helpscoutdocs.com/article/50-sofascore-statistical-ratings-explained)
- Wyscout: team goals conceded is an explicit stat for CBs and GKs, so team defensive outcome enters for defenders — [Wyscout data glossary](https://dataglossary.wyscout.com/wyscout_index/)
- Opta Player Ratings: no per-match minimum is stated. Season comparisons used a 1,500-minute cut-off (Benson missed by 11 minutes) — [The Analyst](https://theanalyst.com/na/2023/07/introducing-opta-player-ratings-premier-league-star-players-in-2022-23/)

### Inferences
- Because these ratings sum events from a baseline rather than computing per-90 rates, a short substitute cameo stays near the baseline. The 10-minute minimum stops tiny samples from producing extreme ratings. Season ratings are plain averages of match ratings (SofaScore), not minute-weighted.
- Including the team result, or team goals conceded for defenders, is a design choice: it helps defenders, who otherwise have few rewardable events, but it double-counts luck.

### Gaps
- Whether any vendor scales by minutes (per-90) inside a single match rating is undocumented.
- The size of WhoScored's win boost is unpublished.
- Whether FotMob uses the result is unknown.

## 5. Ratings or "player scores" in Veo, Hudl, Pixellot and other amateur camera products

### Takeaway
I found no composite player rating or score in Veo or Hudl's amateur soccer products. Veo Analytics 2 gives per-player stat lists, maps and comparisons. Hudl's composite-style tools (Hudl IQ radars) are for American football. Its pro soccer brands, StatsBomb (OBV) and Wyscout (Wyscout Index), carry the elite metrics.

### Cited Findings
- Veo Analytics 2025 per-player metrics:
  - Minutes tracked, goals, assists, total attempts
  - Successful passes, dribbles and tackles; recoveries, interceptions, duels
  - High-intensity runs, distance; top speed and sprints via Veo Vision
  - Heat maps, pass maps and defensive-action maps
  
  The page mentions no rating or score. "With Veo Analytics 2, every player can access the full data set in the Veo app" — [Veo Analytics 2025](https://www.veo.com/product/veo-analytics-2025)
- In the Veo app, players get a "My Performance" card summarising key match stats, plus player comparisons. Physical stats are AI-generated and cannot be edited. Player-level data covers matches recorded after 18 Aug 2026 (search snippets; the help article returned 403) — [Veo help: Player stats in the Veo app](https://support.veo.com/hc/en-us/articles/49676211129489); [Veo help: Player Stats in Analytics Studio](https://support.veo.com/hc/en-us/articles/26638373131409)
- Hudl IQ (American football) radars "use specific stats and metrics to provide a comprehensive overview of player traits and performance", comparable to national averages — [Hudl QB guide](https://www.hudl.com/blog/how-to-evaluate-quarterbacks-using-hudl-iq); [Hudl Football IQ](https://www.hudl.com/products/football-iq)
- Hudl owns Wyscout, whose per-position Wyscout Index is described in section 3 — [Hudl legal update](https://www.hudl.com/legal/updates/2024-01-10/wyscout-now-using-auth0); [Wyscout data glossary](https://dataglossary.wyscout.com/wyscout_index/)

### Inferences
- An amateur app that shows a 0-10 rating would be going beyond what Veo or Hudl offer amateurs today. The closest commercial precedent for a camera-derived dataset (no Opta-grade event feed) is Flashscore's role-profile approach or Wyscout's per-position weighted sum.

### Gaps
- Pixellot, Trace, Spiideo and PlayerMaker were not searched within the call budget.
- The contents of Veo's "Open full player card" could not be checked.

## 6. Known criticisms

### Takeaway
The recurring criticisms are bias toward attacking and volume stats, ignored match context and player role, team-result boosts that reward luck, and opacity. Evidence is mostly qualitative. I found no rigorous quantified study of position bias in WhoScored or SofaScore.

### Cited Findings
- WhoScored "puts a lot of emphasis on both dribbling and goals & assists" and "simply values non-defensive metrics more highly, in many ways for good reason" (analyst Substack, search snippet) — [Trust the Process Substack](https://trusttheprocess.substack.com/p/botman-ak-adarabioyo-8-of-the-most)
- Footyroom: the WhoScored algorithm "does not consider the match context and the specific tasks of the players" — [Footyroom](https://footyroom.co/articles/whoscored-and-sofascore-the-main-resources-for-player-ratings-669e5b1cf6cd5044b86e6193)
- Analyst Danny Page preferred that ratings not get bonuses from the match result (search snippet) — [Danny Page Q&A](https://medium.com/@dannypage/q-a-about-whoscored-ratings-160eebbbbccf)
- A JHU student design project reports "a systemic bias that favored attacking players, often overlooking defensive contributions" in player rating systems. It is not peer-reviewed and does not name the vendors — [JHU Design Day](https://engineering.jhu.edu/designcenter/design-gallery/entry/35531)
- SofaScore itself concedes "attackers and playmakers get most of the credit". After its algorithm update, ratings below 7.0 felt more common and some users disliked it (search snippets) — [SofaScore attributes article](https://sofascore.com/news/?p=71965); [SofaScore rating improved](https://www.sofascore.com/news/sofascore-rating-breakdown-what-goes-into-calculations)
- Academic critique: expert-weighted sums of hand-picked action counts are not validated against outcomes. PlayeRank learns the weights from data and evaluates within roles instead — [PlayeRank, arXiv 1802.04987](https://pdf.arxiv.org/pdf/1802.04987)

### Inferences
- The mitigations the vendors themselves adopted are:
  - Normalise within position or role (Opta z-scores, Wyscout per position, Flashscore roles).
  - Value actions by context (xG, xA, progression) rather than volume.
  - Include defensive outcome stats, such as team goals conceded for CBs and GKs.

### Gaps
- No quantified distribution of ratings by position for WhoScored, SofaScore or FotMob was found.
