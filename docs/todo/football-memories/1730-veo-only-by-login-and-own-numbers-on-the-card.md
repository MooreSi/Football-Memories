# 1730: My Player by hand wherever only Veo is connected, and own numbers on the card

Owner, 27 December 2026, with a picture of Lambro's My Player page showing the Hudl tag picker and "No players yet":
"put the own numbers on the player card too. this hasn't appeared on lambros page - update this, it should appear on anyones page
who just has veo connected and not hudl".

**Status:** Shipped
**Sensitive:** no. Reads the helper's own "is a login saved" answer (yes or no), which the app already reads on every page. No
login, session, Hudl or Veo request, or library file is touched. No backend change.

## What is wrong today

Spec 1670 shows the Add your player form where Hudl is not *shown*. On a hosted library "shown" means the Hudl permission box was
ticked. Lambro's library ticked both boxes but saved only a Veo login (checked 27 December: its sealed store holds a Veo login and
no Hudl one), so My Player still offers the Hudl tag picker, which has nothing to pick, and no form. The hub, Stats and Opponents
read the same rule, so they also wait on a Hudl library that will never come.

The player card on a Veo hub carries only the team's totals, although the hub's own-numbers panel (spec 1680) knows the player's.

## What changes

- **One rule, `useVeoOnly`**: a library is Veo only when Hudl is hidden or not allowed (as before), or when Hudl is shown but
  no Hudl login is saved, the Hudl library is empty and a Veo login is saved.
- **My Player** (`/player`): the form shows wherever no Hudl is connected under that rule. The tag picker and the import hint go.
- **Player hub**, **Stats** (`/report`) and **Opponents** use the same rule, so such a library gets its Veo pages.
- While the saved-login answer is on its way these pages wait (a spinner), so the Hudl version does not flash first.
- **Player card on the Veo hub**: once a numbered player carries the name in an analysed match, the card shows six of their own
  numbers (goals, shots, assists, passes, chances made, ball won; saves in place of ball won for a player with saves) under the
  team's two, each block captioned with what it is.

## What must NOT change

- A library with a Hudl login saved, or with Hudl matches in it, is exactly as it was, whatever Veo holds.
- If the helper does not answer, the old rule decides.
- The Library page still shows the Hudl connection panel to a library that ticked Hudl, so it can still sign in.
- The card's own numbers are the panel's (`matchPlayers`, `creditPlayers`): nothing is counted a second way. No ratings.
- A hub with Hudl keeps its card of tag counts.

## Non-goals

- Own numbers on a card that already carries Hudl tag counts: two different "goals" on one card needs the owner's view first.
- Changing what ticking a permission box means anywhere else.

## Tests (written first, seen red)

- `lib/useVeoOnly.test.tsx`: the rule, case by case.
- `pages/PlayerManualNoHudlLogin.test.tsx`: the form with Hudl ticked but not signed in; the picker stays with a Hudl login.
- `pages/PlayerHubNoHudlLogin.test.tsx`: the Veo hub with Hudl ticked but not signed in.
- `pages/VeoOnlyByLogin.test.tsx`: Stats and Opponents from Veo for such a library.
- `components/player/PlayerCardOwn.test.tsx` and `pages/PlayerHubNamed.test.tsx`: the card's own numbers.

## Verification

`/verify`, then in a browser as a hosted library with both boxes ticked and only a Veo login: the form, the hub and the card.

Done 27 December 2026 on a read-only stand-in with two real analysed matches and a made-up player: the form showed, the hub was the Veo
one, Stats and Opponents read Veo, and the card's six numbers equalled the named player's Player Stats row (1 goal, 1 shot, 15 passes).
With a Hudl login saved as well, the tag picker, the Hudl hub and the card of tag counts were as before. In the browser "Ball won"
wrapped and stretched the rows, so each label is kept on one line.
