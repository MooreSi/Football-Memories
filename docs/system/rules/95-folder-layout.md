# Folder layout on both Macs

Owner, 18 December 2026: "tidy up the folders related to football memories stored on both macs so
there are only a couple of main folders with the other folders nested as appropriate ... don't
break anything when you do this, add this as a rule for future runs and changes".

## The layout

The home folder holds the live folders below and **one** folder for everything else:
`~/Football-Memories-Workspace`. Nothing new goes at the top of the home folder.

**Mac mini: live, stay where they are** (services, LaunchAgents, compose labels or bind mounts
name these exact paths; moving one needs a restart window and the references changed with it):

| Folder | What reads it |
|---|---|
| `~/Football Memories` | the app checkout (main), 8765 compose, the helper LaunchAgent |
| `~/Football Memories Gateway` | live gateway compose, secrets, edge logs, the gateway-updater LaunchAgent |
| `~/Football Video Analytics` | worker `runtime/` and `models/` (LaunchAgent, gateway bind mount) |
| `~/Football-Video-Coordinator-730` | the worker's code and venv (video-analytics LaunchAgent) |
| `~/Football Analysis v2` | its `.venv` and `models/` (reid, OCR) named in `models/reid*.json`, `jersey.json`, `action-spotter.json` |
| `~/fm-archive-gateway` | the gateway's compose overrides and the edge's pinned Caddyfile (running containers' labels and mounts) |
| `~/Football-Analytics-Share` | mount point of the MacBook share (gateway bind mount) |

**MacBook: live:** `~/Football-Video-Node` (the node), `~/Football-Analytics-Store` (the SMB share).
`~/Football-Analytics-Share` there is a link to that store, so scripts written for the mini find it (rule 97).

**Everything else, both Macs: `~/Football-Memories-Workspace/`** (no spaces in the name, so
unquoted shell paths work):

```
worktrees/app/       git worktrees of Football-Memories
worktrees/gateway/   git worktrees of the gateway repo (deploy builds: fm-gw-<spec>)
worktrees/worker/    git worktrees of Football-Video-Analytics (fm-worker-<spec>)
research/            Football-Ball-Model, fm-eval, weights/ (loose yolo/sam .pt files)
training/runtime/    MacBook only: training runtimes mirrored from the mini (was ~/Football Video Analytics/runtime)
legacy/              superseded projects and copies, kept, not used
MOVED.tsv            every move: old path, new path, method
```

## Rules for every run and change

1. **New worktrees, scratch runs, research and downloads for this project go inside
   `~/Football-Memories-Workspace`**, in the group above, never at the top of the home folder.
   Create a worktree with `git -C <main checkout> worktree add ~/Football-Memories-Workspace/worktrees/<repo>/<name> ...`.
2. **Never move a live folder casually.** First find every reference: LaunchAgent plists
   (`~/Library/LaunchAgents`, `/Library/LaunchDaemons`), every container's compose labels and mounts
   (`docker inspect`), `lsof` (open files and working directories), config JSON in
   `~/Football Video Analytics/models`, and other sessions' processes. Moving one means changing
   those references and restarting what reads them while it is idle: plan it as a deploy.
3. **Move a git worktree with `git worktree move`** (or `mv` then `git -C <main checkout> worktree
   repair <new path>`), never a bare `mv`, so git still knows where it is. Check
   `git worktree list --porcelain | grep prunable` is empty afterwards.
4. **Never delete to tidy.** Old worktrees can hold unpushed commits (fm-encode-deploy and
   fm-goal-pitch-deploy did); move them to `legacy/` or `worktrees/`. Deleting needs the owner.
5. **Scripts that hard-code a path move with it**: grep the moved folder for its old path
   (`~/`, `$HOME/`, `/Users/simon/` and the MacBook's home-relative `fm-eval/` forms), rewrite them,
   and keep a backup of the originals beside `MOVED.tsv`.
6. **Record every move in `~/Football-Memories-Workspace/MOVED.tsv`** on the Mac where it happened,
   and update this file when the live list changes.
7. Older notes (HANDOFF, specs, memories) name the old paths (`~/fm-gw-1230`, `~/fm-eval/...`,
   `~/Football-Ball-Model`): read them through `MOVED.tsv`.

## The tidy of 18 December 2026

Mini: 50 items moved (38 git worktrees with `git worktree move`, Football-Ball-Model, fm-eval,
7 `.pt` weights, 3 old Football Analysis folders). MacBook: FM-Gateway-Verify-730 and
Football-Memories-main to `legacy/`, the training runtime mirror to `training/runtime`. 121 research
files plus 4 MacBook-relative scripts had their paths rewritten (backups
`path-rewrite-backup-2026-12-18*.tgz`). Nothing live moved; worker, gateway, 8765 and the share
checked healthy afterwards. Not moved, and why: the seven live mini folders above (each needs a
restart window to move). `Keeper AI` / `KeeperAI` are a separate project and stay.
