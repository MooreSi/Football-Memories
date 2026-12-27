# 1790: the Hudl and Veo switches belong to the account, not the browser

Owner, 27 December 2026, asked whether to save the switches per account instead of per browser (spec 1770 left it open): "Yes".

**Status:** Shipped
**Sensitive:** no. A display choice. No login, session, Hudl or Veo request, or library file is touched.

## What is wrong today

"Show Hudl matches" and "Show Veo matches" (Settings > Connections) are kept in the browser as `fm.connections.hidden`. Every hosted
library is on one address, so a choice made in one account applied to every other account signed in on that browser. Veo hidden for the
owner's own library made Lambro's My Player, player hub, season report and Library act as if Veo were not there.

## What changes

- The choice is saved in the library's own database, as the colour theme is: `GET/PUT /api/settings/hidden-connections`, answering
  `{"hidden": null}` until a choice has been made. It follows the account to every device.
- The page reads it before the first draw (`loadHiddenConnections`, two seconds at most), so nothing flashes.
- **Hosted:** the old browser value is no longer read, since nobody can tell whose it was. Everybody starts with both shown.
- **The owner's own install** (8765, one library): the browser's old choice stands until a switch is next used, then the saved one wins.
- If saving fails the switch still applies for the visit, and the page says it was not saved.

## What must NOT change

- What each switch does once off. Which pages read it. The Stats rule of spec 1770.
- A service whose permission was never confirmed stays unshown on a hosted library.

## Tests (written first, seen red)

- `backend/tests/api/test_hidden_connections.py`: nothing until chosen, kept for another device, both shown again, bad values refused.
- `frontend/src/lib/connectionsAccount.test.ts`: hosted ignores the browser value; the account's wins; own install keeps the old value
  until there is a saved one; no answer or a slow one does not hold the page.
- `frontend/src/pages/ConnectionsPerAccount.test.tsx`: a switch saves to the account; a failed save says so; opening the page saves nothing.
