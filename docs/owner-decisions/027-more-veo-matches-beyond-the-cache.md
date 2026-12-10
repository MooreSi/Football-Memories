# 027: May the match moments model read more Veo matches than the 19 it has, and how many?

**Status:** answered 2026-12-10
**Raised by:** spec 900 (match moments aligned with Veo's events), 2026-12-03

## The question
Decision 025 ("Yes you can read other Veo matches and longer matches as well, do what is needed
to improve the training model", 30 November) was used for the 14 matches the app's Veo list then
held with team events, and you named NL v Boldmere yourself on 1 December. All 19 are read
(18 train the model; Solihull Academy is unusable, Veo's pitch there is 87 m wide). May the model
read further matches from your Veo account, and how many?

## Why it matters
- It is the one thing left that showed a gain. A ten-match model scored about 0.03 lower by kind
  than the 13 to 14 match models on the same seven unseen matches. The live model (v9, 18
  matches) scores 0.732 by kind and 0.650 with the team on unseen 4-minute clips. Expect a few
  hundredths from several more matches, not a jump: Veo logs about half the throw-ins it shows,
  and shot or out of play is its own judgement.
- Everything that needs no new match was tried on 2 and 3 December and is in spec 900: training
  settings, the end a team defends (deployed), the kit split (deployed), training ends from
  Veo's events, leaving doubtful windows out, a decode with partner support. The analysed windows
  already cover all the playing time of the 18 matches.
- What it would read, read only, nothing on Veo changed:
  1. Your list of recordings: one request for the clubs, then one per page of 20 recordings.
  2. For each recording not yet read: its halves, match report and team events (three small
     requests), to see whether Veo logged team events for it.
  3. For each match chosen: its whole-pitch render (about 3.7 GB for an hour), calibration and
     camera path, and the follow-cam, saved to the scratch training folder on the MacBook, never
     the library. One match at a time.
- Analysis: about 2.5 to 5 hours a match on the two Macs, outside the live queue, at background
  priority on the mini.
- Why this is asked again and not taken from the 30 November answer: on 1 December Hudl
  restricted accounts over automated sign-ins (D-064). Veo is a different service and these are
  one sign-in and plain downloads, but how much to pull from an account, and when, is yours to
  say.

## Provisional default in use
No further Veo reads for training. The model stays v9 on the 18 matches, with worker 761eba0.

## What changes if the answer differs
"Yes, up to N matches" (or "these matches"): steps 1 to 3 above for that many, newest first
unless you name them; each analysed as whole-pitch windows, each scored unseen before it joins
training; the model retrained and deployed only if it scores better on unseen matches with one
model against the other on the same clips. "List only": steps 1 and 2, then I report how many
matches with team events there are and ask which.

ANSWER: 2026-12-10 (in the session): "train on other Veo matches and use 15mins of a game and keep
training until it's as close to parity as possible, if you need to improve the ball physics,
detection to help with this look for new models/training/weights and do it". Taken as: read only,
15 minutes of each further match, through the helper's own whole-pitch window (range reads, two
7.5-minute windows, one per half; nothing downloaded in full, nothing on Veo changed). The cached
list (292 recordings, 57 still available) holds only 2 unread matches with team events: RCW v
Cropredy (30 Nov) and Norton Lindsey v Sutton United Tigers (6 Dec). The other 36 available have
Veo's AI highlights only (GOAL, SHOT ON GOAL; no team, no other kinds). Spec 1200.
