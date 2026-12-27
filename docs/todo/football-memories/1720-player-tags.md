# 1720: Player Tags, a cut-down Video Lab for putting players right

Owner, 27 December 2026: "add a button next to My Player called 'Player Tags' which is available to the admin and Lambro, it should be
a cut down version of the video lab, in this page they cannot analyse a video but they have the ability to tag players [...] the purpose
of this is to allow users of the app to make corrections themselves to avoid reliance on just the admin, once they update a player
number, name etc. it automatically updates all parts and updates the library. if there is anything else that would be useful for the
user add this in as they are acting as an analyst now".

**Status:** Done, live 27 December 2026
**Sensitive:** yes, in one place: somebody a match is shared with can now change the match owner's numbered players (a new write on the
gateway). No login, credential, session, Hudl or Veo request, or library file is touched. Threat model updated (gateway).

## What is missing today

Only the admin can put a wrong player number right, in Video Lab. Lambro sees the numbers and Player Stats on the matches shared with
him (spec 1620) but can change nothing, so every correction waits for the admin.

## What changes

**A new access switch, Player Tags** (gateway). On for the admin by default, off for everybody else until the admin turns it on under
the user's Manage panel (admin console) or, for the admin's own account, Advanced settings. Turned on for Lambro at release, as asked.

**A Player Tags button** in the top bar straight after My Player, for accounts with the switch. It opens `/player-tags`:

- **Analysis run**: only the matches in the library (the analysed matches the account can see), and the parts of the one chosen.
  Nothing can be analysed, queued or deleted here.
- **The video**, follow-cam or whole pitch, with the numbers on our players, as in Video Lab.
- **Numbered players**, with Video Lab's own options: tags, shirt numbers or off; click a player to say who they are (one of the
  numbers, a shirt number, another player of ours, the goalkeeper, not one of ours); check the unsure moments; confirm or remove
  substitutions; undo the last answer; when each player was on the pitch.
- **Name a numbered player**: a list of the match's players with a name box each. A name saves when you leave its box.
- **The pitch map**, as in Video Lab.

Added because the user is now an analyst:

- **Slow motion and five-second steps** under the video, for telling two players apart.
- **Goals and shots to check**: our goals and shots with the number the app gives each to, and a button to watch it. Worked out only
  when opened (it takes a few seconds), and again after a correction.
- **A saved line** that says when a change is in, and that the match page and Player Stats now use it.
- Every change is a new revision of the owner's labels with who made it and when (the gateway already keeps every revision), so a
  wrong change can be found and put back.

**Saving.** A number correction is one set of answers for the whole match (spec 1470), kept in the match players run's labels. The
gateway gets one new write, `PUT /_portal/api/analysed-matches/<match>/players/squad`: full session, CSRF token, the Player Tags
switch, and a match the account can see. It replaces only the numbered players' answers; a new answer must be about a part of that
match. Everything that reads the numbers (the match video, the moment list, Player Stats, My Player, Player Lab, Video Lab) reads those
same answers, so they follow without anything being analysed again. Names use the store they already have (specs 1630 and 1640).

## What must NOT change

- Video Lab, Player Lab and the library pages behave as they do now for accounts without the switch, and for the admin.
- A shared match stays read-only in every other way: no other label, no run, no file can be changed through it.
- The players run itself stays closed to the people a match is shared with (spec 1620): only its answers are written.
- Somebody without the switch, or who cannot see the match, changes nothing; nor does a request without the CSRF token.
- Names stay where they are: a name somebody else types is in their own library, and the owner's go only to the people the owner chose.
- No name is sent with a number correction. Players are never named by the app.

## Non-goals

- Analysing, rebuilding or deleting anything from this page; pitch, boundary, kit and ball tools; training.
- Passing a non-owner's names on to the owner or anybody else (owner decision 041).
- Hudl matches: their players are not numbered (no whole-pitch view). They are listed, and the page says why there is nothing to tag.
- A history screen for changes. The revisions are on the server.

## Open questions (and the default in use)

- Should names typed by somebody the match is shared with be shown to the owner and the others? Decision 041. Default: no, as now.
- Two people correcting the same match at once: the second save is refused and that page says to reload. Default: yes.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| gateway `test_player_tags.py` | with the switch, a shared person's answers are saved as the next revision, with who made it, and are what everybody then reads | without the switch 403 and nothing written; a stranger 404; no CSRF 403 |
| same | a stale revision or an older players run is refused (409); an answer about another match's run is refused (422); a name in place of a number is refused (422) | the same request with the right revision and a part of this match is saved |
| same | the rest of the owner's labels are untouched by a save | they differ from the squad before and after |
| same (the switch's tests are in this file too, not in `test_lab_access.py`) | the switch is on for the admin, off for others, the admin can turn it on and off, `/me` says so, a family cannot give it to itself | the two older switches answer as before |
| gateway `test_migrations.py` | the migration matches the models | existing test, unchanged |
| `PlayerTagsAccess.test.tsx` | the button and page appear only with the switch, for a fully signed-in account | an account with Video Lab but not the switch sees neither |
| same (`PlayerTagsAccess.test.tsx`, not a new AppShell test) | Player Tags is the link straight after My Player | without the switch it is absent |
| `PlayerTagsPage.test.tsx` | only library matches are offered; no analyse, delete or pitch tools; a click on a player and an answer is sent to the match's own route, not to a run; the saved line appears | the Video Lab's run list and review route are never asked for |
| same | a name typed in the list is saved under the player's key; a refused save says to reload | a box left as it was saves nothing |
| same | a Hudl match says why there is nothing to tag | a Veo match shows the panel |
| `useSharedSquad.test.tsx` | answers are saved with the revision the page holds, and the next save uses the new one | a 409 stops saving and reports it |

## Real-account check

None against Hudl or Veo. After release: signed in as the admin, open Player Tags on one match, change one number and undo it, and
check the match page follows. Lambro's side can only be checked on the server (his switch is on, the route answers) unless he looks.

## Verification

Done 27 December 2026.

- Gateway 8c16328 (`tests/admin/test_player_tags.py`, 27 tests, every one red before the code). Taken out and seen to fail, then put
  back: the switch check on the save (2 tests fail), the parts check (3), the revision check (2, one of them an older Video Lab test).
  Whole gateway suite 874 passed, 3 skipped (need the app repo beside it or a real run), ruff and mypy clean; admin console 92 tests,
  typecheck, build.
- App: `PlayerTagsAccess.test.tsx`, `useSharedSquad.test.tsx`, `PlayerTagsPage.test.tsx`, `PlayerTagsFromStats.test.tsx` and two tests
  added to `AdvancedSettings.test.tsx` (30 new tests, red first). Taken out and seen to fail: the access check ignoring the switch (4),
  the export shown on this page (1), a name saved from a box left as it was (1). Whole suite, typecheck and build green.
- No backend change, so the backend suites were not run for this.
- Looked at in the browser on two real analysed matches (Stratford Town, Studley) through a read-only stand-in for the gateway that
  keeps saves in memory: button after My Player; run list of library matches; both views with the numbers; click a player, answer, the
  number changes on both views and the page says Saved; Undo; a name typed shows in the list, the panel and the goals list; slow motion;
  a goal's Watch opens its own part at the moment; phone width with no sideways scroll. The body the real page sent was then checked
  against the gateway's own model. The first try said "Not saved": that was a bug in the stand-in, not the app.
- Live: gateway `tags-8c16328` (migration 0013 ran), the switch on for the admin and for Lambro (audit row written), nobody else.
  App 88ebd05 on the admin library; Lambro's library updates itself (auto-update on).
  Read on the server: all seven published matches answer Lambro's account with a players run.
- **Not checked:** the page signed in as the admin or as Lambro on the live site (an agent cannot sign in), a save on the live server
  (it would change real numbers), and a Hudl match in the browser (no analysed Hudl match is published; its note is covered by a test).
