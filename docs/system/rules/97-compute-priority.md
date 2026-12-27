# Compute priority: the mini stays usable, the MacBook works flat out

Owner, 27 December 2026: "this should always run low priority on the mac mini and full resources on
the macbook as i need to use the mac mini as my daily computer".

Asked again the same evening, with the mini at load 25 and the MacBook at 1.6: "the mac mini should
always run at low priority and the macbook at high priority so i can use the mac mini without resource
constraints".

This covers **everything an agent or the app starts that uses real CPU**: analysis, training,
evaluation, video cutting, the live worker, and also **test suites, builds, bundles and one-minute
research scripts**. Being short is no exception. It replaces the older rule that the live worker must
never be lowered.

## Before starting anything that takes more than a few seconds

1. **Can it run on the MacBook? Then it runs there.** Not "both", not "the mini first".
2. Only if it cannot (it needs Docker, Postgres, `uv` or this project's Python, or the MacBook is
   unreachable) does it run on the mini, at the low level below, at most two at a time.

`scripts/mac/on-macbook.sh` does the first in one line: the same folder there, full priority, the
output and exit code back.

```bash
cd frontend && ../scripts/mac/on-macbook.sh --sync . -- npm test       # the full suite: 71 s there
scripts/mac/on-macbook.sh --sync <research folder> -- node <bundle.mjs> <args>
scripts/mac/on-macbook.sh --json "$HOME/Football Video Analytics/runtime/jobs" -- true   # results, no film
```

It copies only what changed, deletes nothing and brings no files back: copy results back with `rsync`.
Bundle on the mini, run the bundle there. `~/Football-Analytics-Share` on the MacBook is a link to the
store itself, so a script's share paths work on both. Checked 27 December: two matches' numbering gave
byte-identical files on both Macs.

## On the mini: always low

| What | Start it with | Scheduler level |
|---|---|---|
| The live worker (LaunchAgent) and all it starts | `/usr/sbin/taskpolicy -c utility` | 20 |
| Everything else: batches, backfills, training, evaluation, ffmpeg cuts, tests, builds, scripts | `nice -n 20 /usr/sbin/taskpolicy -b <command>` | 4 |
| Ordinary apps, for comparison | | 31 to 47 |

- **`nice` alone is not enough.** Measured on 27 December: a job at `nice 20` still ran at level 31, the
  same as an app. Check the `pri` column of `ps -o pid,ni,pri,command`, not `ni`.
- Children inherit both settings. For something already running, `taskpolicy -b -p <pid>`, the parent
  first (`xargs`, a shell loop) so that its next children start low; `-B -p <pid>` undoes it.
- The worker is on `utility`, not `-b`: `-b` also throttles disk and network, and the worker has fixed
  time limits (30 s for the MacBook check, 1,800 to 2,400 s for some stages) that a throttled run could pass.
- The worker shows level 46 for a moment now and then and drops back to 20: seen once in eight
  one-second samples. The cause is not known.
- Players runs stay on **Split**: the worker shares a run's film with the MacBook only in that mode, so
  Remote would put the whole run on the mini.
- **`taskpolicy` does not reach inside Docker**: a container's work runs in the virtual machine at an app's
  level. A one-off test or batch container gets `docker run --cpus 2` (one reel check without it used
  7 to 8 of the 10 cores). Image builds have no such cap yet: build once, not once per try.
- Cap ffmpeg at `-threads 2` in batches on the mini. No CPU caps on the worker or the containers.
- The LaunchAgent keeps `ProcessType Interactive`; the clamp is what lowers it. Whoever rewrites that plist
  keeps the first three arguments (`/usr/sbin/taskpolicy`, `-c`, `utility`).
- The app's own containers are not analysis and are left alone.

## On the MacBook: full use

No `taskpolicy`, no thread caps, all cores, GPU and Neural Engine. Put the slow and GPU work there first.
`nice` 10 to 20 on research jobs is allowed only so the worker's own tasks go ahead of them: with cores
free it costs nothing. Memory is the limit: at most three analysis tasks at once (18 GB).
