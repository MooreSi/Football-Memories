# 1930: the alerts bell works for Veo, and matches can be saved before Veo deletes them

Owner, 28 December 2026: "build all" (see 1920).

**Why:** the bell reads Hudl's list only. Veo deletes video 12 months after the match (decision 010) and nothing warns.

## What it becomes

- **Bell:** new match on Veo, match analysed, new moments of your player, and a match leaving Veo within 60 and again within 30 days
  that is not saved in full. What was read is kept with the account (`veo_alerts_seen`). The first look records the library as seen, except
  the expiry warnings, which are true whenever they are first shown.
- **Saving by itself (off until chosen):** Settings > Connections > Veo. Pick teams; a match of theirs with 60 days or less left and no
  full download is downloaded, one at a time, at most three a day, only while the app is open and Veo is idle. It uses the ordinary
  Download action. A failed match is not tried again that day.

## Must not change

- The Downloaded page shows only what is saved (owner, 20 November 2026): no list of unsaved matches comes back there.
- No new kind of request to Veo. Saving never deletes or overwrites. Hudl alerts stay as they are.
- Taking a saved Veo match off the list moves it to the Trash, and only on the person's click. Nothing is deleted for good.

## Also fixed

The Downloaded page of a library with only Veo never finished loading: its list was asked for on Hudl's address, which such a library may
not use. It has its own now (`/helper/veo/downloads/...`), which names, plays and removes only what the Veo list holds.

## State

Live on the admin library 28 December 2026 (b49574e1); families update themselves. Bell, choice and Downloaded page looked at on a stand-in. **Saving by itself has only run in tests:** it has not
downloaded a match from the real Veo account.
