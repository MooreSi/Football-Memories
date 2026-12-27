# 041: should names typed by somebody a match is shared with be passed on?

Raised 27 December 2026 (spec 1720, Player Tags).

Player Tags lets the admin and Lambro correct a match's player numbers, and a correction is seen by everybody who can see the match.
Names are different today (specs 1630 and 1640): a name is kept in the library of whoever typed it. The match owner's names go to the
people the owner chose; a name Lambro types stays in Lambro's library and the admin never sees it.

The owner asked that "once they update a player number, name etc. it automatically updates all parts and updates the library".
For numbers that is what happens. For names it happens in the library of the person who typed them.

**The question:** when Lambro names a player in a match the admin owns, should the admin (and anybody else the admin shows names to)
see that name too?

**Until answered:** no. Names are children's names, and who sees them was the owner's choice in spec 1640, so Player Tags does not
widen it. Lambro's names show in Lambro's library (Player Tags, Player Stats, the match video, My Player); the admin's show as before.

**If yes:** the gateway keeps one set of names for a match that anybody with the Player Tags switch can add to, and shows it to the
owner and the people the owner chose; each library still keeps its own copy first.
