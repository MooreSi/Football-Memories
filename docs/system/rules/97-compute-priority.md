# Compute priority: the mini stays usable, the MacBook works flat out

Owner, 27 December 2026: "this should always run low priority on the mac mini and full resources on
the macbook as i need to use the mac mini as my daily computer".

This covers **all** analysis, training, evaluation and video cutting, the live worker included. It
replaces the older rule that the live worker must never be lowered.

## On the mini: always low

| What | Start it with | Scheduler level |
|---|---|---|
| The live worker (LaunchAgent) and all it starts | `/usr/sbin/taskpolicy -c utility` | 20 |
| Everything else: batches, backfills, training, evaluation, ffmpeg cuts | `nice -n 20 /usr/sbin/taskpolicy -b <command>` | 4 |
| Ordinary apps, for comparison | | 31 to 47 |

- **`nice` alone is not enough.** Measured on 27 December: a job at `nice 20` still ran at level 31, the
  same as an app. Check the `pri` column of `ps -o pid,ni,pri,command`, not `ni`.
- Children inherit both settings. For something already running, `taskpolicy -b -p <pid>`, the parent
  first (`xargs`, a shell loop) so that its next children start low; `-B -p <pid>` undoes it.
- The worker is on `utility`, not `-b`: `-b` also throttles disk and network, and the worker has fixed
  time limits (30 s for the MacBook check, 1,800 to 2,400 s for some stages) that a throttled run could pass.
- Cap ffmpeg at `-threads 2` in batches on the mini. No CPU caps on the worker or the containers.
- The LaunchAgent keeps `ProcessType Interactive`; the clamp is what lowers it. Whoever rewrites that plist
  keeps the first three arguments (`/usr/sbin/taskpolicy`, `-c`, `utility`).
- The app's own containers are not analysis and are left alone.

## On the MacBook: full use

No `taskpolicy`, no thread caps, all cores, GPU and Neural Engine. Put the slow and GPU work there first.
`nice` 10 to 20 on research jobs is allowed only so the worker's own tasks go ahead of them: with cores
free it costs nothing. Memory is the limit: at most three analysis tasks at once (18 GB).
