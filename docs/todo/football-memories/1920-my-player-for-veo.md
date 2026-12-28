# 1920: My Player is a full page for a player filmed on Veo

Owner, 28 December 2026: "what else can be done to the app to improve it for veo users", then "build all" to the list given.

**Why:** top moments, season story, milestones, insights and the timeline read Hudl's tags. A library with only Veo has none, so they are
empty or missing, although the app knows which moments in an analysed match are the player's.

## What it becomes

- **Kept numbers (spec 1890) also keep the moments:** kind, match time, who a pass went to (a number, never a name) and, for goals,
  assists, shots, chances and saves, the id a reel needs. Same service, same file, no new request. Older kept numbers have none: the
  panels wait, and nothing is worked out in the browser for them.
- **My Player, only-Veo library:** top five moments, season so far with its story, progress match by match (each count against the player's
  own average), milestones, who they pass to most, and the timeline of every moment. Each moment opens the match at that second.
- **Best bits:** one button a match, and for the newest match at the top: goals, assists, shots, chances and checked saves in Reel Studio.
- **Saves reel:** a goalkeeper's saves are right about 6 times in 10, so each is watched and ticked first; only ticked ones go in.
  Answers are kept with the account.

## Must not change

- A library with Hudl keeps its panels as they are. Counts on the card, in Player Stats and in the match list stay the same.
- Nothing is said about a player's moments that the app is not sure of; the wording stays "counted by the app".

## Tests

Kept moments equal the counts; a pass carries its receiver; old kept numbers still work; ranking, one clip a move, averages, seasons;
no panel with nothing in it; an unticked save never reaches a reel.

## State

Live on the admin library 28 December 2026 (b49574e1); families update themselves. Looked at on a read-only copy of the seven analysed matches (desktop and 375 px): every count equals its number
of kept moments, a kept file is at most 18 KB, a top moment opens eight seconds before it, and Best bits opens Reel Studio with the clips
chosen. No reel was made from that page. Not looked at signed in.
