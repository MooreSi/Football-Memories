# 040: show shirt numbers instead of the app's own numbers?

Raised 26 December 2026 (spec 1700). Answered 26 December 2026: keep the app's own numbers.
**Answered again 27 December 2026, in the owner's words: "read shirt numbers by default and default when playing in video lab and
player tags".** So the badge on the video and on the 2D map is the shirt's own number unless somebody chooses otherwise, on the
library pages, Video Lab and Player Tags.

What that changed (27 December): the default of the Shirt numbers / Tags from 1 / Off switch, on a new saved key so a browser that
had the old default saved gets shirt numbers too (only "off" is carried over). In a match where no shirt of ours could be read the
app's own numbers stand in, and the Shirt numbers choice is disabled there with the reason. Not changed: Player Stats, the naming
box and the pass network still write both ("3 · shirt 5"), and the app's own numbers remain what answers and names are saved by.

The first answer, kept for the record:

The owner: "you should also be using other player attributes hence having the option to tag an outfield player from 2 upwards as well".
Taken to mean: players are tagged from 2 upwards whether or not their shirt can be read (spec 1710), with the shirt number beside it.

The badge on the match video and in Player Stats is the app's own number: the goalkeeper is 1, then 2 upwards in shirt order, as
the owner asked in spec 1470. At Norton Lindsey v Studley shirt 4 shows as 2 and shirt 9 as 7, so a right answer looks wrong.

**The question:** show the real shirt number everywhere, with GK for the goalkeeper and ? where no shirt was read?

**Until answered:** the app's own numbers stay. Player Stats also gives the shirt ("7 · shirt 9"), and Video Lab has a switch to
shirt numbers that the library video follows on that browser.

**If yes:** the badge, Player Stats, the pass network, Spotlight and the naming box change together, and the tests that describe
numbering from 1 change with the rule.
