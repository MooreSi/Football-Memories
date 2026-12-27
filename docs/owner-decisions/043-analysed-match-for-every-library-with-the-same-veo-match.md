# 043: should an analysed match show for every library that has the same Veo match?

Raised 27 December 2026 (spec 1760).

Answering decision 041 the owner said names should be shared with "anyone else who has the same Veo match", and that "any user who
shares the same match should share the same metadata".

Names, numbers and Player Stats belong to an analysed match. Today an analysed match shows only for its owner and the accounts the
owner shared it with (every published match: the admin and Lambro). A family that has the same Veo match in its own library, but was
not given the analysed match, sees Veo's own page for it and none of the app's numbers, names or analytics.

**The question:** should every library that has the same Veo match see the analysed match by itself (its numbered players, names,
Player Stats and app analytics), without the owner sharing it with each account?

**Until answered:** no. Sharing an analysed match stays the owner's step, account by account. Whoever it is shared with gets the
names and numbers at once (spec 1760), and can change them.

**If yes:** the gateway would need to know which accounts have which Veo matches (today only each family's own library knows), and the
owner should say whether that covers every family or only chosen ones, since it shows analysed footage and children's names more widely.

## Answered 27 December 2026

Owner, asked "Should every library that has the same Veo match see the analysed match automatically, without you sharing it with each
account?": **"Yes"**. So every library, not only chosen ones. Done in spec 1800.
