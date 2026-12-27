# 1770: Stats fills from Veo in every library that only has Veo

Owner, 27 December 2026, with a picture of an empty Stats page ("No dated matches yet"): "on a veo account it should populate this
for all users".

**Status:** Shipped
**Sensitive:** no. Reads the two "is a login saved" answers the app already reads. No backend change.

## What is wrong today

Spec 1730 made Stats read Veo where only a Veo login is saved, and it was live when the picture was taken. The page was Lambro's
library (Veo login, no Hudl login, no Hudl match) in a browser where Settings > Show Veo matches was off. That switch
(`fm.connections.hidden`) is kept by the browser, not the account, so it follows every account signed in there. With Veo hidden the
rule never asked who was signed in, and the page showed an empty Hudl table. Seen on the live page, 27 December.

## What changes

- **Stats** (`/opponents`) asks `useVeoOnly({ evenHidden: true })`: Veo hidden in this browser no longer counts against it. The
  switch's own text says it chooses what All matches and Clips list, so Stats was never its business.

## What must NOT change

- A library with a Hudl login saved or Hudl matches in it keeps its Hudl Stats page, hidden Veo or not.
- A hosted library that never allowed Veo reads nothing from it.
- `useVeoOnly()` without the option, so the season report, My Player and the player hub are as they were.

## Not done

- The switch is still shared by every account in one browser, so with Veo hidden My Player, the player hub, the season report and
  the Library of a Veo-only library still act as if Veo were not there.

## Tests (written first, three seen red)

`pages/OpponentsVeoHidden.test.tsx`: three fill cases, three controls.
