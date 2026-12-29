# 2100: Veo games, moments and players in Reel Studio, and broadcast transitions

Owner, 29 December 2026: "in reel studio for a veo account/login i also need the ability to select games from a drop-down and then moments
from that game and/or players. you also need to improve the transitions for both hudl and veo games and ensure they are broadcast quality".

**Status:** Shipped 29 December 2026
**Sensitive:** no. No login, session, Hudl or Veo account request or library file handling changes. A Veo reel still reads the same parts of
the same videos; reels are still published without replacing a file.

## What changes

**Choosing a Veo reel's footage**
- Games are picked from a drop-down (search, season and age group inside it; one game or several). Picked games stay listed under it.
- A Players step, as Hudl has. It lists the numbered players of the picked games the app has analysed: by name where somebody has given one,
  otherwise by shirt. Picking a Veo game also offers the players of the app's analysis of that same game.
- Players and kinds of moment narrow each other, as with Hudl: a player alone gives everything the app credits to them.
- Review gains All and None for each game, so a few moments can be picked out of many.
- The Player reel's Games drop-down also lists each game by name, for Hudl and Veo.

**Transitions (both sources: they share `assemble_reel`)**
- **Broadcast stinger:** drawn as still artwork in the browser and moved by the helper frame by frame, over both moments while they play, with
  motion blur. It was a recording made in real time (dropped frames) behind a hard-edged wipe. Its colours come from the club's crest.
- **Slide** becomes a whip: eased, with motion blur that follows its speed.
- **Replay flash** over-exposes the picture and settles, instead of fading to a flat white.
- **Dip to black** eases down and up.
- Sound crosses at equal power; the stinger's whoosh moves in pitch and from left to right.
- A title card no longer fades to black where a transition joins it, so a style never plays from or into a black frame.

**Found on the way (whole reel, not only joins)**
- A reel took the first clip's measured average frame rate (24.3, 24.7, 48.9 in the saved Hudl reels), so every reel juddered. It now has the
  standard rate the footage was filmed at.
- Browser-recorded cards are full-range colour and footage is not. Every part is now brought to BT.709 limited range and tagged.

## What must NOT change

- A straight cut stays a straight cut. Hudl footage choosing works as before.
- An old page still open can send its recorded stinger (WebM) to a new helper.
- Names are never guessed: a player nobody has named is a shirt number.

## Checked

- Frames numbered by brightness: every style plays each frame once, in order, either side of a join. Every new check but the rate table was
  also run against the old code; those about rate, colour and the drawn stinger fail there.
- Frames of real reels, both sources, looked at on the Mac's ffmpeg and the hosted one.
- The picker on the real library with real analysed matches (Stratford Town, Studley), desktop and phone width.
- Hosted ffmpeg, 2 CPUs, three moments and two cards: stinger 26 s, was 27 s with the recorded one.

## Left

- Working out a match's players takes about ten seconds on first use.
- Players can be listed only for matches the app has analysed. Veo itself names nobody.
- Saved reels keep their old frame rate and transitions until they are made again.
