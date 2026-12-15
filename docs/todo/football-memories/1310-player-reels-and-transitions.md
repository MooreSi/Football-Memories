# 1310: Player reels and broadcast transitions

Owner (15 December 2026): "when creating a highlight reel i want the ability to select a
player and a moment for example a player and goal and then the number of games. i also want
stylish and professional transition scenes that are broadcast quality. build all this in"

## 1. Player reel: player, moment, number of games

- A **Player reel** panel lists every player the Hudl library names (`playerChoices`), the
  moments that player has (goals, assists, shots on target, tackles... any metric Player Lab
  counts, plus "All their tagged moments" and, for keepers, Saves), and a number of games:
  1, 3, 5, 10, 20 or all.
- "Number of games" counts the player's **last N games played** (a game the player is tagged
  in or credited with a goal, as Player Lab's `labRows`), newest first. Provisional default,
  owner decision 034.
- Moments come from the same attribution Player Lab and the player stats use (`labRows`
  cells): goals are the owner's scorer, else the likely one; other metrics are the player's
  individual actions or team tags during the player's tags. Goals the owner added by hand
  have no clip and are left out (the panel says how many).
- The panel shows the count (for example "7 goals in the last 5 games") and opens the
  Reel Studio with those moments, one item per match, oldest match first.
- Hudl only: Veo matches name no players. The panel says so when the library has none.
- Where: the Reel Studio when no moments are chosen yet (in place of "Choose moments first")
  and a "Player reel" link on the Clip Explorer header.

## 2. Broadcast transitions

Chosen in the Reel Studio ("Transitions"), sent with the reel to the desktop helper. The
choice is remembered in the browser; Straight cut until one is picked (the existing studio
tests pin the old requests, and a straight cut sends nothing, so an older helper still works):

| Style | Between moments | Next to a title card |
|---|---|---|
| Broadcast stinger | diagonal wipe into an animated branded stinger (club crest, sweeping bands, light streak, soft whoosh), diagonal wipe out | 0.4 s crossfade |
| Dip to black | 0.5 s through black | same |
| Flash | 0.3 s through white (the replay flash) | same |
| Slide | 0.45 s smooth push | same |
| Straight cut | none, as before | none |

- The stinger is drawn and recorded in the browser like the title cards (1.2 s, the match
  card's theme colours are not used: it has its own navy/cyan/white look so it reads on any
  theme) and uploaded as a card.
- In the helper, `assemble_reel` normalises every part as before; with a transition each
  part is then cut into a body and each join is rendered once (ffmpeg `xfade` and
  `acrossfade`, the stinger between the two), and the pieces are joined as before. Every
  piece's audio is exactly its video's length, so a long reel does not drift.
- Hudl reels with a transition keep each moment as its own part (`cut_from_segments`), so
  transitions fall between moments, not only between matches. Straight cut keeps the old
  path exactly.
- A join is shortened when a part is short (at most a third of either side); under 0.1 s it
  is a straight cut.

## Not in scope

- Imported-clip reels (`services/reels.py`, spec 080): they keep their own fades.
- Veo reels get the transitions; the player reel is Hudl only.

## Done when

- Backend tests (real ffmpeg on tiny media) prove the joined reel's length is the parts minus
  the overlaps plus stingers, with audio and video the same length, for each style.
- Frontend tests prove the player reel picks the right moments and games.
- Checked in the browser: the panel, the transition picker, the stinger preview.
