# 1190: Video Lab runs without duplicate video, so a full Veo match fits on the mini

**Status:** Draft, folded into [spec 1390](1390-analysed-runs-keep-analytics.md) (19 Dec 2026), which builds its items 2-3 first.
**Sensitive:** no. Worker run folders under `runtime/` and the gateway's run file route only. No
Hudl or Veo request, credential, session or library file is touched. The one-off clean-up of
existing runs rewrites run files, so it runs dry first and only `--apply`s on the owner's word.

Owner, 10 December 2026: "If I analysed a full Veo match is there enough storage space?" Measured
answer: no. Owner approved writing this spec.

## What is wrong or missing today

Measured on the mini, 10 December 2026, with 108 GB free:

- A 5-minute whole-pitch Veo run (509f48bd) takes 7.6 GB: 6.6 GB of run folder plus 1.0 GB of
  source clips in `samples/`. That is about 1.5 GB a minute, or about 90 GB for a 60-minute match.
- The analytics themselves are 37-100 MB a run. Almost everything else is the same video stored
  again:
  - `inherit` (`team_enrichment.py`, used by every stage) copies **every** artifact, video
    included, into each new stage folder with `shutil.copyfile`. On macOS that writes a full
    copy (no APFS clone). `analysis-base/` and `result/` each hold `sample.mp4`,
    `annotated.mp4` and the panorama files, and a child run (camera tracking, review, shirt
    numbers) copies its parent's whole result again.
  - `engine.py:329` copies the source from `samples/` into the run as `sample.mp4`.
  - `publish` and `engine.py:482` rebuild `bundle.zip` in every stage: an uncompressed zip of the
    folder, so each folder holds every video twice.
  - `annotated.mp4` is the first-pass render with raw detection boxes burned in (about 1 GB for 5
    minutes). The app no longer plays it: it plays the clean `sample.mp4` with live overlays
    (`VideoLabPage.tsx:290`). It is offered only as "Download raw detections", and
    **Download analysed video** (spec 1070) already records the full overlay in the browser.
- Across the 9 live runs (28 GB): `bundle.zip` 15.1 GB, `annotated.mp4` 8.9 GB, `sample.mp4`
  5.1 GB, analytics 0.57 GB. The biggest Hudl run holds its 610 MB source five times over.

## What changes

1. **Clone, don't copy, on the same disk.** One helper, `clone_or_copy(src, dst)`, makes an APFS
   clone (`clonefile`) and falls back to a byte copy when the target is on another volume or
   filesystem (the SMB archive share, a fresh mount). `inherit` and the `sample.mp4` copy in
   `engine.py` use it. A clone is an independent file: changing one never changes the other, so
   the existing rules (no symlinks, hash every inherited file) stay as they are.
2. **No stored `bundle.zip`.** The worker stops writing it, in `engine.py` and in `publish`.
   The gateway's `GET .../files/bundle.zip` builds the same uncompressed zip on request from the
   manifest's files and streams it. The URL, file names and contents stay the same, so the
   download link does not change. The MacBook node's transfer (`node_artifacts.py`,
   `node_task.py`) no longer expects it.
3. **`annotated.mp4` only on request** (provisional, see open questions). New runs stop the
   first-pass render pipe in `engine.py`. That also saves an H.264 encode on every run.
   "Download raw detections" goes from the download list. **Download analysed video**, which
   shows the full overlay, stays.
4. **Existing runs:** `worker dedupe-runs RUNTIME [--apply]`. It is a dry run by default. It
   replaces byte-identical copies (same SHA-256) of a run's video between `samples/`,
   `analysis-base/` and `result/`, and parent and child runs, with clones. It reports the space
   it would free. It deletes nothing and never touches `bundle.zip` or `annotated.mp4` in
   existing runs.

Expected size for that 5-minute Veo run: about 1.4 GB (one source clip, one panorama, the panorama
view and the analytics). That is about 16 GB for a 60-minute match, or about 28 GB if
`annotated.mp4` stays.

## What must NOT change

- Every analysis output, byte for byte: `manifest.json` lists the same files with the same
  hashes, apart from the missing `annotated.mp4`.
- `inherit`'s checks: the source hash, every inherited file's hash, and refusing symlinks.
- Video Lab playback, overlays, reviews, child runs, Split and Remote modes, and the archive to the
  MacBook share. Archived runs become full copies on the share, which is expected.
- Run folder names and layout, and the run list. Old runs that still have `bundle.zip` and
  `annotated.mp4` keep serving them.
- Worker tests pass unmodified. The exceptions are those that assert `bundle.zip` or
  `annotated.mp4` is written; they change with this spec and are listed in its first commit.
- Worker code is deployed to both Macs together: the node transfer list changes.

## Non-goals

- Deleting `bundle.zip`, `annotated.mp4` or anything else from existing runs. That is the owner's
  call, separately.
- Moving or re-encoding the source footage, or the library on the NAS.
- Raising the 10-minute limit on "Analyse a Match", or analysing a whole match as one run.
- Clearing the old trial folders in `runtime/`, about 50 GB.

## Open questions (and the provisional default in use)

- **Drop `annotated.mp4` for new runs?** Default: yes. The in-browser **Download analysed
  video** covers it, and nothing in the app plays it. If the owner wants raw detections back,
  render them on request from `detections.jsonl` as a child job.
- **Run `dedupe-runs --apply` on today's runs?** Default: dry run only, and report the result.

## Test plan

| Test | Asserts | Negative control |
|---|---|---|
| `clone_or_copy` same volume | the copy's bytes equal the source's, writing to the copy leaves the source unchanged, and `df` free space drops by less than 1% of the file size | a plain `copyfile` drops free space by the whole file size |
| `clone_or_copy` across volumes | the fallback writes a full, correct copy when cloning is refused (fake `clonefile` raising `EXDEV`/`ENOTSUP`) | without the fallback the call raises |
| `inherit` with clones | still refuses a symlink and a hash mismatch, and the child folder's files match the parent manifest | a tampered parent file is still refused |
| no bundle in new runs | `engine` and `publish` leave no `bundle.zip`, and the manifest still excludes it | the current code writes one |
| gateway bundle on request | `files/bundle.zip` for a run without one streams a zip whose entries and bytes equal the manifest's files; an old run's stored zip is served as before | a name outside the manifest is still 404; another user's run is still refused |
| node transfer | a Split and a Remote run complete through the real merge with no `bundle.zip` on either Mac | the old transfer list fails on the missing file |
| no `annotated.mp4` | a new run has none, and the download list has no "raw detections" | an old run with one still offers it |
| `dedupe-runs` | the dry run changes nothing and reports the bytes; `--apply` keeps every SHA-256 and frees about the reported space (by `df`) | a file whose bytes differ is left alone |
| full 5-minute Veo run, scratch runtime | the run uses ≤ 1.6 GB by `df` delta (it is 7.6 GB today) | the same run on e7ffe21 |

Measure with `df` free space, never `du`: `du` counts each clone at full size.

## Real-account check

None needed. Runs use footage already in `samples/`; nothing is fetched from Hudl or Veo.

## Verification (filled in when shipped)
- [ ] suite green: <numbers>
- [ ] no credential, cookie or token written to the repo, a log or a fixture
- [ ] nothing on Hudl modified; no existing library file deleted or overwritten
- [ ] real-account check: not needed
