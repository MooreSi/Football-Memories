# 1850: Veo in Reel Studio and Stats, transitions that show, and Player Tags as one game

Owner, 27 December 2026, with three pictures (the Player reel saying a player "is not tagged in any Hudl match yet", Reel Studio's cards
saying "Home", Player Tags' analytics counting one part): "this doesn't work for veo games and needs updating so it does", "add in the app
analytics version of the game", "understand who the home team is from the match name", "the ability to change the name of both teams",
"the only transition that works is broadcast stinger", the Stats page "should look and feel like the hudl version" in last meeting order
and sortable, "you shouldn't show Parts or add parts to the filename", "the pitch analytics on player tags should relate to the whole
match", "make this easy for a user as they are not an admin".

**Status:** Shipped
**Sensitive:** no. No login, session, Hudl or Veo account request or library file handling changes. Reels are cut as before.

## What changes

- **Player reel** has a Hudl / Veo choice. For Veo, a player is whoever is named on a match the app analysed; their moments are the ones the
  app gives their number, cut from the Veo match. The saved match list is asked for once.
- **Reel Studio, Veo:** a match the app analysed is also listed as "App analytics", with the app's own moments (sent as `clips`: a name, a
  time and a length, cut from the same Veo video).
- **Teams:** both are read from the match name, the first being home; a shortened name (NL, RCW) is spelt out, and its crest is used.
  A Teams panel lets either be typed over; every card, the crest on the footage and the running order follow.
- **Transitions:** dip, flash and slide were rendered but too short and too soft to see, and next to a title card every one was the same
  cross-fade. Now each has its own look, long enough to see, on cards too, and choosing one plays a preview.
- **Stats, Veo:** last meeting first; the Opponent and Last meeting titles sort the list. Clicking a game opens its stats as Hudl's do, from the
  app's analytics where the game was analysed. Racing Club Warwick and Norton Lindsey head the club list.
- **Player Tags:** a match is one game. The list gives its name and date. One bar covers the whole match; the analysed stretches take over
  from each other by themselves, the next loaded half a minute before. View, speed, switches, half-typed names and skipped questions are
  kept across the join, and it waits for somebody typing a name. Questions, Previous/Next, goals and shots, and the pitch analytics are the
  whole match's. The list and the questions use shirt numbers, as the video does.
- **Found on the way:** a library with Veo and no Hudl could not have saved a reel with title cards (those routes needed the Hudl
  permission), and a long Veo reel was refused for its size (8 KB). Both fixed: `/veo/reel/cards`, `/veo/files/...`, `/veo/action` 4 MB.

## What must NOT change

- Player Tags saves are what they were: one set of answers and names for the match, for everybody who has it (specs 1720, 1760, 1800).
- The Video Lab still shows runs and parts: the admin works on those there.
- A straight cut, and a Hudl reel without Veo, come out as before. The stinger is unchanged.

## Tests that pinned rules the owner has reversed, rewritten

Player Tags' part buttons and "2 parts"; every transition being a cross-fade beside a card and its lengths; no preview for dip; the
opponents in most-played order; Reel Studio asking for the Veo team name when the match name already gives both teams.

## Checked

Every suite; the reel smoke in the hosted image (ffmpeg 7.1); dip, flash and slide looked at on real Veo footage; Player Tags, Stats and Reel
Studio looked at on real matches (Norton Lindsey v Studley) through a read-only stand-in. Not looked at signed in.

## Left out

- Full screen in Player Tags: the browser's own full screen showed the film without the numbers, so the match bar does not offer it.
- For an analysed Hudl match the page's analytics show the app's counts only: Hudl's were for one stretch.
