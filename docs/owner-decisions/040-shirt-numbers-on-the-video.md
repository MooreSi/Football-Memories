# 040: show shirt numbers instead of the app's own numbers?

Raised 26 December 2026 (spec 1700). **Answered 26 December 2026: keep the app's own numbers.**

The owner: "you should also be using other player attributes hence having the option to tag an outfield player from 2 upwards as well".
Taken to mean: players are tagged from 2 upwards whether or not their shirt can be read (spec 1710), with the shirt number beside it.

The badge on the match video and in Player Stats is the app's own number: the goalkeeper is 1, then 2 upwards in shirt order, as
the owner asked in spec 1470. At Norton Lindsey v Studley shirt 4 shows as 2 and shirt 9 as 7, so a right answer looks wrong.

**The question:** show the real shirt number everywhere, with GK for the goalkeeper and ? where no shirt was read?

**Until answered:** the app's own numbers stay. Player Stats also gives the shirt ("7 · shirt 9"), and Video Lab has a switch to
shirt numbers that the library video follows on that browser.

**If yes:** the badge, Player Stats, the pass network, Spotlight and the naming box change together, and the tests that describe
numbering from 1 change with the rule.
