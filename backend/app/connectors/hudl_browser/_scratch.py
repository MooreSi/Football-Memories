"""What a reel or batch leaves behind: its outcome across a helper restart, and its scratch.

Owner report 2026-12-16: a reel failed, the helper restarted for a release four minutes
later and the error went with it (the helper said "idle"), while ~1.3 GB of scratch stayed
on the network share. A file deleted there while another process holds it open stays as
`.smbdeleteXXXX`, so its folder cannot be removed at the time.
"""

from __future__ import annotations

import json
import shutil
import time
from pathlib import Path
from typing import Any

# The helper's own hidden scratch folders (tempfile.TemporaryDirectory prefixes). Never
# `.part` files: a failed download keeps its `.part` on purpose (golden rule 4).
SCRATCH_PREFIXES = (
    ".batch-",
    ".reel-",
    ".veo-reel-",
    ".hudl-clips-",
    ".hudl-download-",
    ".hudl-capture-",
    ".hudl-analysis-",
    ".graphics-",
)
# Older than any reel or download takes, so a job still running (on this helper or on
# another install saving to the same shared folder) is never touched.
STALE_AFTER_S = 24 * 3600
_RECORD = "last-batch.json"
_NOUN = {"reel": "highlight reel", "batch": "batch export"}


def sweep_scratch(folder: Path, *, older_than_s: float = STALE_AFTER_S) -> list[Path]:
    """Remove stale scratch folders in the download folder and its reels/ and moments/."""
    cutoff = time.time() - older_than_s
    removed: list[Path] = []
    for place in (folder, folder / "reels", folder / "moments"):
        try:
            entries = list(place.iterdir())
        except OSError:
            continue
        for entry in entries:
            try:
                stale = (
                    entry.name.startswith(SCRATCH_PREFIXES)
                    and entry.is_dir()
                    and not entry.is_symlink()
                    and entry.stat().st_mtime < cutoff
                )
            except OSError:
                continue
            if stale:
                shutil.rmtree(entry, ignore_errors=True)
                if not entry.exists():
                    removed.append(entry)
    return removed


def mark_running(cache: Path, kind: str) -> None:
    _write(cache, {"state": "running", "kind": kind})


def mark_failed(cache: Path, kind: str, message: str) -> None:
    _write(cache, {"state": "error", "kind": kind, "message": message})


def mark_finished(cache: Path) -> None:
    (cache / _RECORD).unlink(missing_ok=True)


def restored(cache: Path) -> dict[str, Any] | None:
    """The last reel or batch that did not finish, as status fields; shown once."""
    path = cache / _RECORD
    try:
        record = json.loads(path.read_text())
    except (OSError, ValueError):
        return None
    path.unlink(missing_ok=True)
    if not isinstance(record, dict):
        return None
    kind = record.get("kind")
    if not isinstance(kind, str) or kind not in _NOUN:
        kind = "batch"
    noun = _NOUN[kind]
    if record.get("state") == "running":
        message = (
            f"The helper restarted while your {noun} was being made, so it was not saved. "
            "Make it again."
        )
    elif record.get("state") == "error" and isinstance(record.get("message"), str):
        message = f"Your last {noun} did not finish: {record['message']}"
    else:
        return None
    return {"state": "error", "message": message, "failed_kind": kind}


def _write(cache: Path, record: dict[str, Any]) -> None:
    try:
        cache.mkdir(parents=True, exist_ok=True)
        temporary = cache / f".{_RECORD}.tmp"
        temporary.write_text(json.dumps(record))
        temporary.replace(cache / _RECORD)
    except OSError:
        pass  # a note for after a restart; never a reason for the job itself to fail
