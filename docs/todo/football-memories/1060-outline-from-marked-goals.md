# 1060: The outline from the goals uses the goal posts you marked

**Status:** Shipped
**Sensitive:** no (Video Lab only; nothing asked of Hudl or Veo, no library file touched)

## What is wrong or missing today
Owner, 4 December 2026: "make the pitch-from-goals step use my marked posts". The Video Lab's
whole-pitch calibration lets you correct the four goal-post ground contacts and tick "I checked
both goals and all four post ground contacts". Those are saved in the pitch review (`goal_posts`,
`goals_confirmed`), but the outline from the goals (`goalPitch`, spec of 27 November) only ever
reads the worker's own goal pair (`selected_goals`). Where the worker picked spare goals, or
mid-pitch detections, your corrected posts change nothing.

## What changes
- `decisions.ts`: `goalsFromPosts` turns the four contacts (AtlasReview order: left near, left
  far, right far, right near) into the two goals; `markedGoals` returns them only from an accepted
  review of this panorama with the goals confirmed.
- `labPanorama` takes the marked goals. With them the outline is built from your posts and is
  used without the play test (the test is there to throw out a wrong automatic pair; you have said
  these are the goals). It is marked `marked: true`. If your four contacts cannot be one game's two
  goals (`goalPitch`'s own checks), the automatic outline is used as before.
- The page and the spec 760 exporter (`labPlace`) pass the saved review's marked goals, so a
  benchmark scores what the lab shows.
- Review panel: once the goal contacts are ticked as checked, "Build the outline from these goals"
  puts the outline and halfway line from the contacts on screen now (draft), so one Accept saves
  both. If they do not make two goals it says so and changes nothing. The goal outline note says
  when the outline came from your marked goals.

## What must NOT change
- An accepted outline still wins over any proposal; nothing is replaced without your Accept.
- Unconfirmed contacts, or contacts saved for another panorama, are ignored.
- Veo whole-pitch runs (Veo's calibration) are unchanged; the button is not offered there.
- No worker or backend change.

## Non-goals
The worker still detects goals as before; marked posts do not feed the moments model.

## Test plan
| Test | Asserts | Negative control |
|---|---|---|
| goalPitch.test: labPanorama marked | outline from your posts, goal lines at them, halfway between, `marked` | worker's pair elsewhere would have been used/refused |
| goalPitch.test: marked beats play test | used though the painted outline holds more play | the first test: without your goals the worker's pair is refused |
| goalPitch.test: markedGoals | confirmed + same panorama only | unconfirmed, other panorama, three posts: undefined |
| goalPitch.test: unusable marks | both goals on one spot: automatic outline | |
| AtlasReview.test | button builds draft outline + halfway, Accept saves them with the posts | button absent until ticked; bad posts: message, nothing changed |

## Verification (filled in when shipped)
- [x] suite green: frontend 1,746 passed, typecheck, build. Backend unchanged, not run.
- [x] tests written first and seen failing (functions missing; button absent). No existing test edited.
- [x] browser check on real runs in the read-only harness (saves in memory; review.json on disk
  stayed at revision 21): Boldmere dca3fdc1 note reads "Outline from the goals you marked", Build
  draws it, Accept saved 4 corners, the halfway line and goals_confirmed; the "Use the outline from
  the goals" offer then went away. Wolves 1e923280: Build says the contacts do not make two goals
  (the worker's mid-court pair, unmoved).
- [x] nothing on Hudl or Veo touched; no library file changed.
- Not checked: the owner's hosted page itself after release (checked on the hosted bundle only).
