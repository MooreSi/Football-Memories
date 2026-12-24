# 1600: player numbers and Player Stats in the library

Owner, 24 December 2026: "it should also ensure it adds to the player number to the main library, along with the player stats".

## What

On a library match the app analysed (its Veo page and its analysed page):

- **Player Stats** lists our players by the app's number and the shirt it read: minutes on the pitch (about), passes, passes
  received, crosses, balls into the final third. A count opens its moments; a moment plays on the page's own video.
- On the analysed page the **video** shows each player's number, as Video Lab does (its Tags / Shirts / Off choice is kept),
  and goes with the page's graphics button.
- The analysed page's **moments** name the player when the app is sure who it was.

## How

`components/analysed/matchPlayers.ts` holds what Player Lab's Who did what worked out for itself, so all three read one thing.
Telling players apart takes 2 to 16 seconds, so it runs in a worker (`playersWorker.ts`); the page stays usable.

## Rules kept

- By number only: no names (decision 033 is open), and no ranking. Counts are of moments the app is sure of, and say so.
- Read from the Video Lab's files, so for whoever may open the Video Lab. Anybody else a match is shared with sees what they saw before (changed the same day by spec 1620: the share is enough).
- A match with no numbered players keeps the old Player Stats panel. Hudl matches keep their tagged players.

## Checked

In a browser on read-only copies of Birmingham and Stratford: the table, a count's moment playing at the right place, numbers on the video,
121 named moments at Birmingham, and no sideways scrolling at phone width. At Stratford the numbers came after 5.6 s and the page never
stopped for longer than 0.15 s. The Veo page's panel is covered by a test, not looked at on real data.
