# 2000: check a match and publish it, from Video Lab

**Status:** Built 28 December 2026; the state of each part is in [HANDOFF](../../HANDOFF.md)
**Sensitive:** no (writes a new record and a new video beside it; no library file is changed)

Owner, 28 December 2026: "what would happen if i only used the video lab", then "build 1-6". This is 1.

## What is missing today

A whole match analysed in Video Lab stays there. Putting it in the library is an operator's script, edited for each match
(`runtime/scratch-1380/pub/`), and the checks that go with it are done by whoever runs the script.

## What changes

1. **Video Lab, "Ready for the library":** each Veo match with every part analysed and not published. "Check" works out each part's
   library version (as the open Lab does, hidden) and says what it found; "Put it in the library" publishes.
2. **The checks**, each fine, worth a look, or stopping:
   - every part analysed;
   - which kit is ours in each part, from Veo's sides of the same moments; a part with too few is told from the others; not known: stops;
   - our kit against the one we wore in the team's other published matches. The other way round: worth a look, with "Swap the teams"
     (Easington, where Veo had it wrong), which turns Veo's own figures round too;
   - the app's score against Veo's;
   - time on the ball against the score, and a part where one team has nearly all of it (misread shirts: Studley, Leamington).
3. **Gateway (`app/publish_match.py`):** `POST /video-analytics/publish/check` and `POST /video-analytics/publish`, admin only. The runs, Veo's figures and
   the sides are worked out by the gateway, never taken from the page. One record a match.
4. **Worker (`match_film.py`):** when idle, joins the parts into the match's video, as the script did, for a record that has none.
5. After publishing, the players number themselves (spec 1550) and every library with the same Veo match sees it (spec 1800). The page
   names those libraries before the button is pressed.

## What must NOT change

The seven published matches: their records, videos and statistics. Nothing is published without a press. The page tests as they are.

## Non-goals

Hudl matches: the teams are too often wrong (spec 1380, 2020). The card says so (rule 80, unfinished). Publishing again over a record: the Lab's
own edits already reach the library.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| gateway: check | parts, sides, usual kit | a missing part, a tie, a swapped kit |
| gateway: publish | the record as the script made it | refused with a part or a version missing, twice, or not the admin |
| worker: film | segments cut at the middle of overlaps, from kick-off | a finished one is left alone; a short video is refused |
| page | the checks and the press | nothing published while one stops |
| the seven live matches | the same side for every part as their records | |

## What was measured (28 December 2026)

- **Replayed read-only on the seven published matches:** the check picks the same run and the same side as the records in all 42 parts, each from
  Veo's sides alone.
- **The whole flow on a scratch copy** of Stratford with its record taken away and two parts' statistics removed: both were worked out again in the page,
  the score came to 5-0 as Veo says, and the record written equals the hand-made one but for `kit_titles` (which nothing here fills).
- **The kit check** is right on Easington, which Veo has the wrong way round, and is a false alarm on Stratford, where we wore a change kit. It
  therefore never stops anything, and its words allow for a change kit. Unknown on Leamington.
- **The limits for the ball** come from those seven matches (one team never above 85% in a part; 42% or more of the ball in every match won
  well). They have not met a new match.

**Not covered:** a match nobody has published before; the first will be the first real use. The app's score and Veo's agreeing does not show that both
have the teams the right way round.
