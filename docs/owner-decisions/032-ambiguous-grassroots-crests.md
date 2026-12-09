# 032: Which clubs are "Solihull", "Sutton United", SAFC, CTK, KWF, PA and FDC in Veo titles?

**Status:** open
**Raised by:** Veo crest blanks fix, 2026-12-09

## The question
The crest lookup cannot tell these apart from the name alone:
- "Solihull" (with Blues, Reds, Whites, Navys): Junior Grassroots Hub's only "Solihull" club page
  is in Brandon. Is that the club you play, or another Solihull side?
- "Sutton United" (Pumas, Tigers, Jaguars, Panthers): the site has Sutton United (Shipston on
  Stour, with a crest) and Sutton United FC (Sutton Coldfield, no crest). Which is it? The app
  also reads a bare "Sutton" as Sutton United, the National League club.
- SAFC, CTK, KWF, PA, FDC: what do these stand for?

## Why it matters
A wrong crest is worse than initials. Today "Solihull ..." and "Sutton United ..." teams show the
Brandon and Shipston crests.

## Provisional default in use
The lookup keeps its exact-name rule, so those two show the site's crests; the abbreviations show
initials. Any crest can be replaced in Settings, Club crests.

## What changes if the answer differs
Full names become aliases in `frontend/src/lib/clubs.ts`, or the right crest is uploaded once.

ANSWER:
