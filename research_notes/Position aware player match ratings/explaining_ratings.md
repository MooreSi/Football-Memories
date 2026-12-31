# How sports products and explainable-scoring practice show how a player rating was calculated

Scope note: 15 tool calls. Primary sources were used where they could be fetched. statsperform.com (Opta Points) and medium.com (WhoScored Q&A) returned 403, so they appear only through search snippets. The official FPL rules page (fantasy.premierleague.com/help/rules) is rendered by JavaScript and was not fetched, so the BPS table below comes from Fantasy Football Scout and Fantasy Football Hub, both of which cite FPL, and is checked against the Premier League's own news articles where possible. Today is 31 Dec 2026, so the current FPL season is 2026/27.

## 1. How SofaScore, FotMob, WhoScored, FPL, Football Manager and EA FC present the parts behind a rating

### Takeaway
Of all the products studied, only FPL publishes a full per-action points table (BPS). The rating apps (SofaScore, FotMob, WhoScored, Flashscore) publish a baseline, a scale and the category names, but not the weights. They explain a rating by showing the stats and key moments around it, not by showing how the number adds up. Football Manager shows a bare number, and the community criticises it for exactly that. No source said that EA publishes its position formulas.

### Cited Findings
**SofaScore**
- Scale is 3 (lowest possible) to 10 (perfect). Every player starts at 6.5. A 10 comes about once in 3,000 performances. A player needs 10 minutes on the pitch before a first rating appears, and the rating updates about 60 times during a match plus a few times after the final whistle. — [Sofascore corporate: Pin-pointing excellence](https://corporate.sofascore.com/about/rating)
- Named positive inputs: goals, assists, big chances created, penalty or diving saves. Named negative inputs: red card, own goal, penalty conceded, error leading to a goal, missed big chance, missed penalty, failed dribbles, lost challenges. — [Sofascore corporate](https://corporate.sofascore.com/about/rating)
- The improved rating (article dated 26 Oct 2025) groups actions into five categories: Shooting, Passing, Dribbling, Defending and Goalkeeping. Each is described as an impact on the team's chance to score or concede. "Not all passes are equal": progressive or risky passes count for more than safe backward ones. The article says fans can "see exactly what influenced each Rating", but it does not show the screen or give the weights. — [Sofascore: Rating Improved, What Goes Into Calculations?](https://www.sofascore.com/news/sofascore-rating-breakdown-what-goes-into-calculations)
- The help centre says the "Calculation algorithm is the same for every player with some smaller exceptions depending on the player position." A machine-learning model values offensive, defensive and goalkeeping actions by context and impact. It separates Match Rating (one game) from Season Rating (an average). — [Sofascore help: ratings explained](https://sofascore.helpscoutdocs.com/article/50-sofascore-statistical-ratings-explained)
- None of the fetched SofaScore pages give colour-band thresholds. The scale appears only as an image. — [Sofascore help](https://sofascore.helpscoutdocs.com/article/50-sofascore-statistical-ratings-explained)

**FotMob**
- The rating is "calculated based on more than 300 individual stats per player per match" from Opta. A pass is credited on its own quality, not on whether the receiver scores. Leaderboards need at least 50% of matches played and at least 90 minutes. This comes from search snippets of the FAQ; the fetched copy showed only the heading. — [FotMob FAQ](https://fotmob.com/faq)
- FotMob publishes no weights and no description of an in-app breakdown. — [FotMob FAQ](https://fotmob.com/faq)

**WhoScored**
- Every player starts at 6.0 on a 1-10 scale, and match events push the rating up or down. Unlike SofaScore, it also takes account of the team's result. Live ratings update often, and the final rating arrives 5-10 minutes after the match. — [FootyRoom: WhoScored and Sofascore](https://footyroom.co/articles/whoscored-and-sofascore-the-main-resources-for-player-ratings-669e5b1cf6cd5044b86e6193) (search snippet)
- An academic paper puts WhoScored among the "traditional approaches which simply compute a weighted sum of the frequencies of a hand-picked set of actions". — [arXiv 1712.02224](https://pdf.arxiv.org/pdf/1712.02224) (search snippet)
- A WhoScored co-founder describes their explanation page as "not explicit, but does give a little bit of insight". — [Medium Q&A with Cristiano Acconci](https://medium.com/@dannypage/q-a-about-whoscored-ratings-160eebbbbccf) (snippet only; the page returned 403)

**Flashscore (a useful comparator: it explains by role)**
- The rating combines more than 70 Opta statistics and is "benchmarked against past performances". A player needs at least 10 minutes to be graded. — [Flashscore: The new Flashscore Rating](https://www.flashscore.com/news/rating/WtG2SIIU/)
- It is position-aware by role, not by the listed position. There are five roles: Goalkeeping, Defending, Progression, Playmaking and Attacking. Players can combine roles, giving profiles such as a "ball-winning number 6". Game-changing moments (big chances, errors leading to goals, duels) adjust the final grade, and Finishing and Shot stopping can move it either way. A Player Card shows "contextual data, key moments and standout attributes" behind the grade. No weights are published. — [Flashscore](https://www.flashscore.com/news/rating/WtG2SIIU/)

**Opta Points (Stats Perform)**
- Opta Points combine 19 real-time Opta data points into one score. — [Stats Perform: Opta Points](https://www.statsperform.com/opta-points/) (search snippet; the page returned 403, so the 19 items were not captured)

**Football Manager**
- A Football Manager Projects article (20 Nov 2024) calls match ratings "a trap" and "a simplistic way of telling you which player did well and which player performed poorly". The UI shows a number for each player. Finding out why means digging through match stats that lack context. The article asks whether Sports Interactive should rebuild the system. — [FM Projects: Match Ratings in Football Manager](https://fmprojects.substack.com/p/match-ratings-in-football-manager)
- The FM Match Lab team (FM24) found that "ratings just didn't add up". — [VideoGamer](https://www.videogamer.com/?p=1165056) (snippet)
- A guide for FM26 says the scale is "highly compressed around just a few numbers", which confuses newcomers. — [Operation Sports: How match ratings in FM26 work](https://www.operationsports.com/how-do-match-ratings-in-football-manager-26-work) (snippet)
- FM's star ratings, a different thing from match ratings, are relative to the user's squad and competitions rather than a fixed scale. — [footballmanager.com](https://www.footballmanager.com/node/674) (snippet)

**EA SPORTS FC 26**
- EA's public ratings database lists each player's position, OVR and the six face stats with their sub-attributes. Rank ordering sorts by Overall and then by "subjective factors based on the athletes' real-life performance (not item attributes)". — [EA FC 26 Ratings](https://www.ea.com/games/ea-sports-fc/ratings) (snippet)
- No official or verified community source for the per-position OVR weights was found in this pass. See Gaps.

### Inferences
- The industry pattern is "baseline plus events": SofaScore starts at 6.5 and WhoScored at 6.0, and each event moves the score. That is easy to present as a waterfall from the starting value, but none of these apps publish the per-event deltas, so users cannot rebuild the number.
- Flashscore's role-based framing (Defending, Progression, Playmaking, Attacking, Goalkeeping) is the closest published model to position-aware explanation that ordinary users can follow: the stats that count depend on what the player did, not on the label on the team sheet.
- Football Manager shows the cost of an unexplained number: users cannot act on it, and the community distrusts it.

### Gaps
- No source described the actual SofaScore or FotMob breakdown screen (row order, per-category numbers, colours). Neither app's help pages describe it, and app screenshots could not be read here. Do not assume the layout.
- WhoScored's explanation page and the Opta Points list of 19 items were blocked (403).
- EA FC 26 position weights: no source found. Community-documented formulas exist for older FIFA titles, but they were not verified in this pass and must not be quoted without a check.
- Football Manager's match-rating formula (starting value, event weights) has no confirmed source.

## 2. FPL Bonus Points System (BPS): the published per-action, position-aware table

### Takeaway
FPL is a fully public, additive, position-aware scheme. Every action has a fixed BPS value. Goals are weighted by position: 24 for a forward, 18 for a midfielder, 12 for a defender or goalkeeper, and 12 for a penalty in any position. The top three BPS totals in each match get 3, 2 and 1 bonus points. It is reviewed every season (2025/26 and 2026/27 both changed it), and FPL states the reason for each change.

### Cited Findings
**How BPS becomes bonus points (official)**
- The three highest BPS totals in a match get 3, 2 and 1 bonus points. Ties share: if two players tie for first, both get 3 and the next player gets 1, so more than three players can earn bonus. — [Premier League: FPL basics, scoring points](https://www.premierleague.com/en/news/2174909)
- Worked tie example: two players on 35 BPS both get 3, and three players on 34 BPS all get 1. — [Premier League: 2025/26 BPS changes](https://www.premierleague.com/en/news/4362127/whats-new-in-202526-fantasy-changes-to-bonus-points-system) (snippet)

**FPL points table (official, current page)**
- Up to 60 minutes +1; 60 or more minutes +2. Goal: goalkeeper +10, defender +6, midfielder +5, forward +4. Assist +3. Clean sheet: goalkeeper or defender +4, midfielder +1. Every 3 saves +1. Penalty save +5. Defensive contributions: defender 10 CBIT +2; midfielder or forward 12 CBIRT (recoveries included) +2. Penalty miss -2. Bonus +1 to +3. Every 2 goals conceded (goalkeeper or defender) -1. Yellow -1, red -3, own goal -2. — [Premier League: FPL basics, scoring points](https://www.premierleague.com/en/news/2174909)

**Full BPS table, 2026/27 (Fantasy Football Scout, 20 Jul 2026)**
| Action | BPS |
|---|---|
| Playing 1-60 min | 3 |
| Playing over 60 min | 6 |
| Goal, forward (non-penalty) | 24 |
| Goal, midfielder (non-penalty) | 18 |
| Goal, goalkeeper or defender (non-penalty) | 12 |
| Penalty goal (any position) | 12 |
| Match-winning goal | +3 |
| Assist | 9 |
| Clean sheet, goalkeeper or defender | 12 |
| Penalty save | 7 |
| Save from inside the box | 3 |
| Any other save | 2 |
| Save denying a big chance (penalties included) | +1 |
| Open-play cross | 1 |
| Big chance created | 3 |
| Key pass | 1 |
| Successful dribble | 1 |
| Shot on target | 2 |
| Every 3 clearances, blocks and interceptions | 1 |
| Every 3 recoveries | 1 |
| Successful tackle | 2 |
| Goal-line clearance | 9 |
| Foul won | 1 |
| Pass accuracy 70-79% (min 30 passes) | 2 |
| Pass accuracy 80-89% | 4 |
| Pass accuracy 90%+ | 6 |
| Goalkeeper or defender concedes a goal | -4 |
| Concedes a penalty | -3 |
| Misses a penalty | -6 |
| Yellow card | -3 |
| Red card | -9 |
| Own goal | -6 |
| Misses a big chance | -3 |
| Error leading to a goal | -3 |
| Error leading to an attempt | -1 |
| Foul conceded | -1 |
| Caught offside | -1 |
| Shot off target | -1 |
— [Fantasy Football Scout: What are FPL bonus points](https://www.fantasyfootballscout.co.uk/2026/07/20/what-are-fpl-bonus-points-2)

**2026/27 changes and FPL's stated reasons**
- The -1 BPS for being tackled is removed. Clearances, blocks and interceptions now earn 1 BPS per 3 instead of per 2, to "limit any crossover in players earning both defensive contribution (DC) points and bonus points". Saves: any save 2, +1 inside the box, +1 for denying a big chance. A penalty save drops from 8 to 7 "to avoid double counting". — [Fantasy Football Hub: FPL bonus points](https://www.fantasyfootballhub.co.uk/articles/fpl-bonus-points)

**2025/26 changes (before -> after)**
- Penalty goal: 24/18/12 (FWD/MID/DEF) -> 12 for every position. Goalkeeper penalty save 9 -> 8. A flat 2 per save was replaced by 3 inside the box and 2 outside. Goal-line clearance 3 -> 9. "Successful tackle (net)" 2 was replaced by "Tackle won" 2. A penalty save totalled 11 (8 + 3 for an inside-box shot). — [Fantasy Football Scout: 2025/26 BPS changes](https://www.fantasyfootballscout.co.uk/2025/07/19/fpl-2025-26-all-the-bonus-points-changes-explained?hc_page=-1); matches [Premier League](https://www.premierleague.com/en/news/4362127/whats-new-in-202526-fantasy-changes-to-bonus-points-system) (snippet)
- 2025/26 also brought separate defensive contribution points (up to +2 in FPL points). — [Fantasy Football Hub](https://www.fantasyfootballhub.co.uk/articles/fpl-bonus-points)

**How BPS is shown**
- Third-party apps (for example Fantasy Football Hub's 2026/27 live mode) show each player's live BPS total and who is on course for bonus. — [Fantasy Football Hub](https://www.fantasyfootballhub.co.uk/articles/fpl-bonus-points)

### Inferences
- Position-awareness in BPS is narrow. It applies only to the goal value (24/18/12), clean sheets (goalkeepers and defenders only, at 12 BPS) and goals conceded (goalkeepers and defenders). Everything else is the same for every position. Separately, FPL's defensive contribution thresholds differ by position (10 for defenders, 12 for midfielders and forwards).
- The design pattern is a public, integer, additive table that changes every season with its reasons given. That makes it auditable: any user can rebuild a player's BPS from the match stats. This is the opposite end from SofaScore and FotMob.
- Rates and thresholds ("every 3 CBIs", pass accuracy bands needing at least 30 passes) keep small stats from adding noise. The 30-pass minimum is in effect a confidence gate.

### Gaps
- The official fantasy.premierleague.com/help/rules table was not fetched (JavaScript page). The 2026/27 table relies on Fantasy Football Scout. It is consistent with the change list from Fantasy Football Hub and the Premier League's 2025/26 article.
- The fetched 2026/27 table lists no clean-sheet BPS for midfielders. Whether that is deliberate was not confirmed.
- The 2025/26 values for pass-accuracy bands, recoveries and "being tackled -1" were not read directly (that part of the Fantasy Football Scout page was cut off). Fantasy Football Hub says CBI was "per two" before 2026/27.

## 3. What makes a breakdown understandable to non-experts (parents, kids)

### Takeaway
The most useful sources come from consumer credit scoring and Google PAIR, not from sport. Rank the contributions by how much each one moved the score, explain them in plain words with what to do next, take the explanation from the model itself (not a simplified stand-in), and accept that a partial explanation, with more detail on request, beats a complete one.

### Cited Findings
- Credit reason codes use "points below maximum": for each factor, multiply its gap from the best value by its coefficient, then rank the results. The first code is where the consumer lost the most points, and US rules require the top four. This is an additive, sorted contribution list. — [Google Patents US7280980B1: Algorithm for explaining credit scores](https://patents.google.com/patent/US7280980B1) (snippet)
- Category labels ("insufficient credit history") "describe what the model saw" but don't say what the person can do. — [Riverty: Explainable credit decisions](https://www.riverty.com/en/business/company/fintech-2040-insights/explainable-credit-decisions) (snippet)
- VantageScore rewrote jargon-heavy reason codes in plain English and added tips on how to improve. — [VantageScore: How to be inclusive and transparent](https://www.vantagescore.com/resources/knowledge-center/how-to-be-inclusive-and-transparent) (snippet)
- Reason codes should come from the same model that produced the score, not from a stand-in model. — [Edinburgh CRC paper (McBurnett)](https://cer.business-school.ed.ac.uk/wp-content/uploads/sites/55/2019/07/C12-Predictive-Models-with-Explanatory-Concepts-McBurnett.pdf) (snippet)
- Equifax publishes an interactive "Point Swing by Attribute" tool that shows how each factor moves a demonstration score. — [Equifax: Visualizing XAI in credit risk](https://equifax.com/business/blog/-/insight/article/visualizing-xai-in-credit-risk) (snippet; design not checked)
- Google PAIR separates general system explanations (what data is used and what it optimises for) from specific output explanations (why this result). It also covers example-based and interactive "what if" explanations. "The best explanation is likely a partial one", with more detail on request. Don't show "what" without "why" in high-stakes cases. — [Google PAIR Guidebook: Explainability + Trust](https://pair.withgoogle.com/chapter/explainability-trust/)
- In sport, Flashscore groups by role (Defending, Progression, Playmaking, Attacking, Goalkeeping) and SofaScore by action type (Shooting, Passing, Dribbling, Defending, Goalkeeping). Both are short lists of five plain words. — [Flashscore](https://www.flashscore.com/news/rating/WtG2SIIU/); [Sofascore](https://www.sofascore.com/news/sofascore-rating-breakdown-what-goes-into-calculations)
- Football Manager's bare number, with the reasons buried in match stats, is criticised as something users cannot act on. — [FM Projects](https://fmprojects.substack.com/p/match-ratings-in-football-manager)

### Inferences
- For a family audience, the FPL-style layout reads best: a baseline line ("Played the whole match: +6"), then grouped rows (Attacking, Passing, Defending, and Goalkeeping for keepers) with plain integer contributions, sorted by size within each group, and a total. Integers make the sum checkable by hand, which a 6.5-to-10 decimal does not.
- Lead with the two or three biggest movers ("Scored a goal", "Lost the ball 6 times"), the way credit reason codes do, and put the full table behind a "See all" link.
- If the app's real scorer is a weighted model, the rows shown must be that model's actual contributions. A friendlier rewrite that does not add up to the shown total would break the "same model" rule.
- For the position-aware part, say once, in plain words, what is weighted differently for this player's role (for example "Goals count extra for forwards"), as FPL's goal values and Flashscore's roles do.

### Gaps
- No user-research source measured parents' or children's understanding of a sports rating breakdown. The guidance above is carried over from credit and AI-UX practice.
- No source on waterfall-chart best practice for score contributions was fetched in this pass.

## 4. Good practice for showing uncertainty or low-confidence data in a score

### Takeaway
Show confidence only where it changes what the user would do. Prefer plain categories (High/Medium/Low) that each come with an action over percentages. Use thresholds and minimum-sample gates to leave out or soften rows built on little data. Avoid granular decimals that suggest precision the data doesn't have.

### Cited Findings
- "If it doesn't make an impact on user decision making, consider not showing it." Test whether showing confidence actually improves decisions. — [Google PAIR](https://pair.withgoogle.com/chapter/explainability-trust/)
- Categorical confidence is easier to read, but the product team sets the cutoffs, and each category should "clearly indicate what action a user should take". — [Google PAIR](https://pair.withgoogle.com/chapter/explainability-trust/)
- Numeric percentages are the riskiest format because they assume users understand probability. A high number can make users "blindly accept a result", and "more granular confidence can be confusing if the impact isn't clear". — [Google PAIR](https://pair.withgoogle.com/chapter/explainability-trust/)
- Ranges (error bars, shaded bands) show the spread but can be expert-only, so test them with real users. Showing several candidates (N-best) when confidence is low prompts users to "rely on their own judgement". — [Google PAIR](https://pair.withgoogle.com/chapter/explainability-trust/)
- Partial explanations "intentionally leave out parts of the system's function that are unknown". — [Google PAIR](https://pair.withgoogle.com/chapter/explainability-trust/)
- Sports products handle thin data with minimum-exposure gates, not confidence badges. SofaScore and Flashscore give no rating under 10 minutes played. FotMob leaderboards need at least 50% of matches and 90 minutes. FPL's pass-accuracy BPS needs at least 30 passes. — [Sofascore corporate](https://corporate.sofascore.com/about/rating); [Flashscore](https://www.flashscore.com/news/rating/WtG2SIIU/); [FotMob FAQ](https://fotmob.com/faq); [Fantasy Football Scout](https://www.fantasyfootballscout.co.uk/2026/07/20/what-are-fpl-bonus-points-2)
- SofaScore says "100% accuracy" because the rating is recalculated after the final whistle, which is a claim to provisional-then-final status. WhoScored gives a final rating 5-10 minutes after the match. — [Sofascore corporate](https://corporate.sofascore.com/about/rating); [FootyRoom](https://footyroom.co/articles/whoscored-and-sofascore-the-main-resources-for-player-ratings-669e5b1cf6cd5044b86e6193) (snippet)

### Inferences
- For an app whose stats come from computer vision, the closest version of these practices is:
  - Each breakdown row carries a plain confidence word, or is shown muted, when the stat behind it is weak.
  - Rows below a sample gate (for example fewer than N passes, or a stat type the app has not checked on film) are left out of the total, not just greyed out, and the panel says so ("Crosses not counted: not reliable yet").
  - The total is shown rounded, or as a short range when weak rows could move it, instead of one decimal.
  - The rating is marked "provisional" until the match's analysis is final.
- None of the major sports apps were found showing confidence for each stat. This would be a gap to fill, not a convention to copy.

### Gaps
- No sports product was found that shows confidence or uncertainty per stat inside a rating breakdown.
- No empirical study was found on how children or non-expert parents read rating ranges or confidence badges.
