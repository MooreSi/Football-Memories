# 970: Mark the balls the detector missed, so they can train it

**Status:** Shipped (worker, gateway and app; see Verification)
**Sensitive:** no (Video Lab, the gateway's training routes and the worker's training requests.
No Hudl request, no credential, session or library change. Frames are cut from a finished run's
own clip into the worker's runtime folder, where label sets already live; nothing is committed.)

## Owner request (3 December 2026)
Spec 960 ended on a gap it could not close: in low sun the ball model returns nothing for a ball
at a player's feet, and the Training tab only offers crops of things the machine already called a
ball. Asked "Do you want me to build a way to mark balls the detector missed, so the low-sun gap
can be trained out?", the owner answered "Yes, build it".

## What exists, and what is missing
- **Label frames** (spec 670, `/video-lab/labels`) already lets the owner drag a box round a ball
  on a whole frame and confirm it; the gateway keeps those boxes as human-reviewed revisions.
- Its frame sets can only be made by hand: the set maker (`label_frames.py`) sits on an unmerged
  worker branch and needs a detector and a shell. The four sets that exist were made that way.
- Nothing connects "the Lab has no ball here" to "show the owner that frame".

## What changes
- **Lab, Analysis tab** (`missedBall.ts`, `MissedBallPanel.tsx`, a button "Mark missed balls"
  beside "Show ball"):
  - A missed moment is a time inside a stretch of 1.5 s or more between two sightings on the
    ball path (the stretch the page draws no ball in, or carries it across unseen). Moments are a
    second apart, centred in the stretch, taken from its ends inward (a ball just lost or about to
    be found is the likeliest to be in the picture), one from every stretch before a second from
    any, shortest stretches first.
  - The panel says how many there are and sends up to 60 at a time. A later batch for the same
    run takes the next 60.
  - Each request is listed with its state; a finished one links to its frames.
- **Gateway** (`video_analytics_ball_training.py`): `POST /training/ball-frames`
  `{job_id, times}` queues a `ball-frames` training request for a finished run the user owns
  that still has its clip. 1 to 80 times, each 0 to 6 hours. One waiting or running request a run.
  `GET /label-sets` also says which kinds a set is for.
- **Worker** (`missed_ball_frames.py`, `training_requests.py`): a `ball-frames` request cuts the
  first frame the chain search looked at (every fourth frame at 30 a second) at or after each
  time from the run's `result/sample.mp4` into `label-sets/<request id>/` in the spec 670 format
  (`label_origin: machine_proposal`, `kinds: ["ball"]`, reason `ball unseen`). A searched frame
  is one the detector really returned no chosen ball for, and the balls the run's
  `ball_chains.json` has on it (spares, a chain the Lab did not choose) line up exactly as the
  frame's proposals. No detector is run. The finished run is only read.
- **Label frames page**: opens a set named in the link (`?set=`); on a balls-only set the Person
  tool is not offered and the bar says what to do (box every ball in sight; remove a guess that
  is not exactly one ball; confirm with no box when none can be seen; skip when you cannot
  tell). The list shows which sets are missed balls, and when each was made.

## What must NOT change
- The Training tab's crops and ball model (spec 790), and existing label sets and their labels.
- A finished run: nothing in `jobs/<id>/` is written.
- Only human-reviewed labels train: a set is machine proposals until the owner confirms a frame.
- No existing test edited, in any of the three repos.

## Non-goals
- The retrain itself. It runs offline in `~/Football-Ball-Model` once the owner has confirmed
  enough frames; reading confirmed frames from `label-sets/*/labels.json` is a step of that work.
- Marking a ball by clicking on the Lab's video. The browser cannot name the exact frame it is
  showing, and a box a frame late is on grass.
- Knowing whether play was live at a missed moment. The owner confirms an empty frame instead.

## Seen on the reference run (scratch worker root and a stand-in gateway; deleted afterwards)
- The Lab counts 95 moments without a ball in the 4 minutes. The first batch of 60 times gave 58
  frames (two pairs of times fell on one searched frame) in 10 s, 36 MB of JPEG.
- 100 proposals from the chains, 64 at 0.4 or more, so drawn when the frame opens. By eye: the
  spare balls by the two goals, the match ball in the air against the dome (seen by the chains,
  not chosen by the Lab), and some boxes that cover two spares lying together. Those must be
  removed and redrawn, which is why the bar says so.
- Frame 1 (0:19): the spares are boxed and the ball at the keeper's feet is not. That is the
  case this was built for.

## Open questions (and the provisional default in use)
- How many confirmed frames a retrain needs. Default: unknown until tried; the panel sends 60 a
  batch and allows more.
- Whether chain proposals should start drawn. Default: yes at 0.4 or more, as on every other
  set; drawing three spares a frame by hand would cost more than removing the odd wrong box.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| worker `test_missed_ball_frames.py` | a frame for each time, the first searched one at or after it, numbered in time order with its real time; chain balls on that frame are its proposals, others are not; two times on one frame give one frame; the set is in the label page's format and owner-bound; the run is not written; an existing set is never replaced | times past the clip give no frame and no set |
| worker `test_training_requests.py` (3 new) | a `ball-frames` request makes the set and names it; another owner's run, an unfinished run, a run without its clip, bad times fail without detail | with no check of the times, `[true]` makes a set |
| gateway `test_video_analytics_ball_frames.py` (18) | queues owner-bound with the run's title; refuses a run that is not the user's, not finished or without its clip; refuses no times, too many, negative or non-numeric, extra fields; one waiting request a run, and crops and frames of one run do not block each other; CSRF and sign-in as the other training routes; the list names a set's kinds | fails when the clip is not required, and when "the same" ignores the kind |
| `missedBall.test.ts` (8) | no moment in a short gap; centred in a stretch; ends inward; every stretch before a second from any; batches of 60 in time order | fails with stretches in time order, and with one-second gaps counted |
| `MissedBallPanel.test.tsx` (6) | counts the moments; sends the batch for this run; lists the request, links a finished one to its frames; the next batch after one was sent; says so when the path has no gaps; opens from the Lab's playback bar | fails when a failed request counts as sent, and when other runs' requests are listed |
| `LabelFramesPage.test.tsx` (5 new) | a set named in the link opens; a link to a set that is not yours says so; the list marks missed-ball sets; a balls-only set has no Person tool and `p` does not draw people; a set without kinds keeps both tools | fails when `p` switches to people on a balls-only set |

## Real-account check
None needed: nothing here talks to Hudl.

## Verification (filled in when shipped)
- [x] suites green: worker 655 passed, ruff, format, project checks; gateway 632 passed (2
  skipped, 4 deselected), ruff, format, mypy; frontend 1,517 passed (244 files), typecheck and
  build OK; backend untouched (948 passed on SQLite, ruff, format and mypy clean; the Postgres
  run and alembic check were not run: no backend change, nothing serves 55432)
- [x] no credential, cookie or token written to a repo, a log or a fixture
- [x] nothing on Hudl modified; no existing library file or finished run deleted or overwritten
- [x] real-account check: not needed
- [x] checked in the browser on the reference run through the read-only harness and a scratch
  worker root; scratch frames deleted; no footage, frame or screenshot committed
- [x] worker e5214ca live on both Macs (code digests equal, local and remote ready); gateway
  de764ad live as `fm-gateway-gateway:ball-frames-de764ad` (only that container changed)
- [x] app main df41891 live on the admin library (web, backend, capture; families self-update)
