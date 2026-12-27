# 1820: a match's players are read on both Macs at once

Owner, 27 December 2026, for the third time: "are you splitting the workload between the macbook and the mac mini, if not ensure
you're doing so to speed up all the work". Asked to build what was left out: "Do this task here: Players runs on both Macs at once".

**Status:** Shipped (worker cacf060, live on both Macs 27 December 2026, 20:38 UTC; first real run 19 minutes)
**Sensitive:** no. No login, credential, session, Hudl or Veo request, or library file is touched. Worker only.

## What is wrong or missing today

Working out a match's players (worker mode `match-identities`, "Build match players") always runs on the mini, whatever the Local /
MacBook / Split setting says (`worker.py`: "always here on the mini"). The gateway queues one such run a match, one at a time. Every
recent players change (specs 1700, 1710, 1750) ran all six or seven published matches again: three to four hours with the MacBook idle.

Measured on Norton Lindsey v Studley (six parts, 76 minutes of film), the whole step on an idle MacBook: 1,792 s. The same run on the
mini, busy with other work, took 2,248 s. Where the 1,792 s went:

| Stage | Seconds | Share |
|---|---|---|
| building the match's people (`match_build.build`) | 3 | 0% |
| kit pass over each part's match video (`squad_sides.kit_views`) | 450 | 25% |
| reading each part (`squad_tracks.read_window`): whole-pitch pass, close-up pass, the matching network | 1,313 | 73% |
| of which the player-matching network on our players' pictures | 884 | 49% |
| of which the shirt reader | 39 | 2% |
| everything after the film (cuts, looks, writing) | 12 | 1% |

So 98% of a run is two passes over the film that go part by part and do not depend on each other's results.

**Do the two Macs give the same answer?** Not as the code stands: the MacBook's `squad_tracks.json` differed from the mini's (2,725
pieces against 2,721, a different album). The networks are not the cause: 300 pictures through the matching network gave the same bytes
on both Macs. The pictures were: both Macs decode `panorama_view.mp4` (4096 wide) to the same YUV, but the MacBook's ffmpeg 9.0.2 turns
hardware-decoded frames into BGR differently from the mini's 9.1. With `format=yuv420p` put before that conversion both Macs give the
mini's bytes, on both videos of two parts, and the mini's own pictures do not change.

## What changes

**One run, both Macs.** With Split chosen and the MacBook ready with the mini's models, the two film passes of a players run are
shared part by part: the mini takes parts from the first, the MacBook from the last, each taking the next when it finishes, until they
meet. What each part's film showed is put on the document in part order, so the result does not depend on which Mac read which part.
One run takes about half as long, so a queue does too, with no change to the gateway or to the worker doing one job at a time.

- `squad_tracks.see_window` is the reading of one part without the document (what `read_window` did before it voted); `put_window` puts
  it on the document. `read_window` is the two together, as before, for the mini alone.
- The matching network is given each part's pictures as that part's own batches. Before, a batch could run over from one part into the
  next. A batch's make-up moves a few vectors in the sixth decimal place, so this is needed for a part read on either Mac to be the same.
- `squad_split.py`: who reads which part (`share`), what goes between the Macs (`pack`, `unpack`, one JSON file, arrays as bytes) and
  the check on the pictures (`frames_digest`).
- `_frames` asks ffmpeg for `format=yuv420p` before the BGR conversion.
- The MacBook node has a new task, `squad`, with two kinds: `sides` (the kit pass) and `views` (the reading). It gets one part's files
  and nothing of the document but our track numbers and our kit's colours.
- `RemoteNode.squad` sends a part and takes the answer; `worker.py` hands it to the build for a `match-identities` request with
  `execution: split`.

**Nothing is taken on trust.** The MacBook's answer carries a digest of the first eight pictures it decoded from each video; the mini
decodes the same pictures and compares. If they differ, or the MacBook cannot be reached, is on other code or models, fails, or has
not answered in 30 minutes (a part takes it about six), the mini reads that part itself, sends it no more parts in that run, and logs
the kind of failure. A players run never fails because of the MacBook.

Numbered 1820: it was written as 1770, which another change took the same afternoon. The scratch folders keep the old name
(`research/split-1770`, worktree `fm-worker-1770`) until they are deleted.

## What must NOT change

- A players run on the mini alone (Local, MacBook not ready) gives what it gives today, apart from the batches named above. Measured on
  Studley before release: see Verification.
- A run shared between the Macs gives byte for byte what the mini alone gives with the same code.
- A chosen player-matching model never runs as another: the MacBook uses the request's choice or refuses the part.
- The worker still does one job at a time. The gateway is not changed. Nothing is queued, published or deleted differently.
- `MacBook` (remote) in Settings still leaves this step on the mini, as now.
- The existing tests of `read_window`, `build` and `build_into_child` pass unmodified.

## Non-goals

- Two players runs in flight at once, or a players run wholly on the MacBook.
- Progress for a players run (it reports none today).
- Changing what is read, the shirt reader, or any threshold.
- The hosted ffmpeg, or upgrading ffmpeg on either Mac.

## Open questions (and the default in use)

- None for the owner.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| `test_squad_split.py`: a part read in two steps | `see_window` then `put_window` leaves the document and the album as `read_window` does | a different reading gives a different document |
| same: the journey between the Macs | `unpack(pack(x))` is `x` to the bit, for views and for sides, float32 vectors and whole-number times included | a payload with a wrong shape, type, length or a number that is not finite is refused |
| same: both Macs read | with a second reader, every part is read once, the first by this Mac and the last by the other, and the document is the one a single Mac makes | without a second reader the other is never called |
| same: the other Mac fails | the part it failed is read here, it is asked nothing more, the document is unchanged | the failing reader was called exactly once |
| same: pictures that differ | an answer whose picture digest is not this Mac's is refused | the same answer with the right digest is taken |
| same: each part's own batches | the matching network never sees one batch with pictures of two parts | the old shared album does mix them (shown on the same input) |
| `test_squad_tracks.py` (added) | `_frames` fixes the picture format before the colour conversion | the command without it is not what is run |
| `test_worker_match_identities.py` (added) | Split with a ready MacBook hands the build a second reader | Local, MacBook (remote), no node, or models not in step: none, and the run completes |
| `test_squad_split.py` (not `test_remote_node.py` as first planned: it uses that file's in-process node) | a `squad` task goes through the real archive and node code and returns what `see_window` returns here | a model the node does not hold is refused; a wrong picture digest is refused |
| same: a MacBook that never answers | the wait ends at the bound with `TimeoutError` and leaves no scratch folder | seen failing first without the bound (it waited the whole 30 s of the stand-in) |
| same: a failure on this Mac | it is raised, not hidden, and waits for the other Mac's part to end | - |

## Real-account check

None against Hudl or Veo. Before release, without touching the live worker: the Studley players run once on the mini alone and once
shared, on copies in a scratch runtime with a scratch copy of the new code on the MacBook, compared byte for byte and timed. After
release: one real queued run watched to its end.

## Verification

- [x] worker suite green: 1,086 passed on the final code (1,071 on the mini in four parts, the 15 slow painted-line tests on the
  MacBook, same code); ruff check and format clean; project check 0 errors. Each new behaviour was removed in turn and its test
  went red (nine mutations; a tenth was a poor mutation, not a weak test).
- [x] no credential, cookie or token written to the repo, a log or a fixture. The fallback's log line names the kind of error only;
  a test holds an address out of it.
- [x] nothing on Hudl or Veo touched; no library file deleted or overwritten. The check ran on copies in a scratch runtime.
- [x] real check, Norton Lindsey v Studley, before release: `squad_tracks.json` (sha256 102679bd...) and `match_identities.json`
  (2da7b6f0...) are byte for byte the same from (a) today's live run on the old code, (b) the new code on the mini alone and (c) the
  new code shared between the Macs. The MacBook with the old code and only the picture-format fix also gives (a); without the fix it
  did not. So the per-part batches changed nothing here, and the result does not depend on who read a part.
- [x] times, both runs under load and partly at once (the live queue on the mini, two training jobs on the MacBook, the mini at batch
  priority): alone 4,332 s; shared 2,013 s, the MacBook reading four of six parts and half the kit pass. Not a clean benchmark.
- [x] one real queued run watched to its end: Studley's players, run c2af2bb3, execution split, queued 21:25:52 UTC on 27 December.
  All six parts read and the players document written after 1,137 s (19 minutes); complete, look cards included, after 1,160 s. The
  MacBook was at work on 55 of 58 twenty-second samples; the worker log has no "could not read a part" line. The same match took 37
  minutes on the mini alone that afternoon (2,248 s) and tonight's queue 68 to 70 minutes a match with the mini on low priority.
  The MacBook had no other job, so this is near the best case. Its result is not comparable with the afternoon's: new shirt weights
  (spec 1810, worker 5172b2e) went live a minute before it.

**Came out worse or different than planned:**
- The first baseline attempt on the mini ran 18 minutes and wrote no players document: my scratch copy lacked each part's
  `library_analytics.json`. A scratch runtime needs it beside the result.
- Each far part's files are sent twice, once a pass (about 1 GB a part). Not cached on the MacBook; seconds over the cable.
- A players run still reports no progress, and `_cards` (spec 1830) still runs on the mini alone after the build.
