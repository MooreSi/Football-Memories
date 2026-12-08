"""What the desktop helper has downloaded, for the Downloaded screen and Library badges.

Spec 190 (owner request 2026-11-10). One small JSON file in the helper cache records
each completed download. Only entries whose file still exists inside the download
folder are reported, so a file removed in Finder simply disappears from the list.
Full-match captures made before the index existed are recognised by their
`hudl-<capture key>-highest-...` file name. Nothing here moves or deletes files.

Spec 1170 (owner request 2026-12-08): a chosen download folder (not the default one) also
keeps a list of its own, ``SHARED_INDEX``, so every install saving to the same folder (the
owner's app and the admin's hosted library on one network share) lists the same downloads.
The helper's own list stays the source; the folder's list is added to and read, never
trusted for a path outside the folder, and a failure to read or write it never fails a
download.
"""

from __future__ import annotations

import json
import logging
import os
import re
import tempfile
import threading
import time
from collections.abc import Callable
from pathlib import Path
from typing import Any

from app.connectors.hudl_metadata import capture_key

_CAPTURE = re.compile(r"hudl-([a-zA-Z0-9]+)-highest-[^/]*\.mp4")
KINDS = {"match", "moments", "reel"}
SHARED_INDEX = ".football-memories-downloads.json"


def _well_formed(entry: dict[str, Any]) -> bool:
    """Another install wrote the folder's list: keep only entries shaped like ours."""
    created = entry.get("created")
    return (
        entry.get("kind") in KINDS
        and isinstance(entry.get("file"), str)
        and isinstance(created, (int, float))
        and not isinstance(created, bool)
        and isinstance(entry.get("matches", []), list)
    )


class DownloadIndex:
    def __init__(self, path: Path) -> None:
        self.path = path
        self._lock = threading.Lock()
        # Spec 220: told after each completed download (the media library). It must
        # never fail the download, which is already saved and verified.
        self.on_record: Callable[[], object] | None = None
        # Spec 1170: whether a download folder keeps its own list (the helper sets this:
        # a chosen folder does, the default folder does not).
        self.shared_for: Callable[[Path], bool] | None = None

    def _shared(self, root: Path, shared: bool | None) -> bool:
        if shared is not None:
            return shared
        return bool(self.shared_for and self.shared_for(root))

    def _load(self, path: Path | None = None) -> list[dict[str, Any]]:
        try:
            data = json.loads((path or self.path).read_text())
        except (OSError, ValueError):
            return []
        return [e for e in data if isinstance(e, dict)] if isinstance(data, list) else []

    def _save(self, entries: list[dict[str, Any]], path: Path | None = None) -> None:
        target = path or self.path
        if path is None:
            target.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        descriptor, temporary = tempfile.mkstemp(dir=target.parent, suffix=".tmp")
        try:
            with os.fdopen(descriptor, "w") as stream:
                json.dump(entries, stream)
            os.replace(temporary, target)
        finally:
            Path(temporary).unlink(missing_ok=True)

    def _merge_shared(self, root: Path, entries: list[dict[str, Any]]) -> None:
        """Add ``entries`` to the folder's own list, newest record of a file winning."""
        target = root / SHARED_INDEX
        try:
            with self._lock:
                merged = {str(e.get("file")): e for e in self._load(target)}
                for entry in entries:
                    old = merged.get(str(entry["file"]))
                    if old is None or float(old.get("created") or 0) <= float(
                        entry.get("created") or 0
                    ):
                        merged[str(entry["file"])] = entry
                self._save(list(merged.values()), target)
        except (OSError, ValueError, TypeError):
            logging.getLogger(__name__).warning("The download folder's list was not updated")

    def publish(self, root: Path) -> None:
        """Copy this install's earlier downloads that are in ``root`` into its own list."""
        base = root.resolve()
        mine = [e for e in self._load() if self._inside(base, str(e.get("file", ""))) is not None]
        if mine:
            self._merge_shared(base, mine)

    def record(
        self,
        kind: str,
        match_id: str | None,
        title: str | None,
        file: Path,
        root: Path,
        moments: list[dict[str, Any]],
        *,
        combined: bool = False,
        matches: list[str] | None = None,
        shared: bool | None = None,
    ) -> None:
        if kind not in KINDS:
            raise ValueError(kind)
        try:
            relative = file.resolve().relative_to(root.resolve()).as_posix()
        except ValueError:
            return  # Never index anything outside the download folder.
        entry = {
            "kind": kind,
            "match_id": match_id,
            "matches": matches or ([match_id] if match_id else []),
            "title": title,
            "file": relative,
            "moment_count": len(moments),
            "codes": sorted({str(m.get("category", "")) for m in moments} - {""}),
            "combined": combined,
            "created": time.time(),
        }
        with self._lock:
            entries = [e for e in self._load() if e.get("file") != relative]
            entries.append(entry)
            self._save(entries)
        if self._shared(root, shared):
            self._merge_shared(root.resolve(), [entry])
        if self.on_record is not None:
            try:
                self.on_record()
            except Exception:  # see on_record; Downloaded > Update reports the details
                logging.getLogger(__name__).warning("Media library update failed", exc_info=True)

    def entries(
        self,
        root: Path,
        catalogue: list[dict[str, Any]] | None = None,
        *,
        shared: bool | None = None,
    ) -> list[dict[str, Any]]:
        base = root.resolve()
        found: list[dict[str, Any]] = []
        with self._lock:
            recorded = self._load()
            if self._shared(root, shared):
                recorded += [e for e in self._load(base / SHARED_INDEX) if _well_formed(e)]
        seen: set[str] = set()
        for entry in recorded:
            file = entry.get("file")
            if not isinstance(file, str) or file in seen:
                continue
            path = self._inside(base, file)
            if path is None:
                continue
            seen.add(file)
            stat = path.stat()
            found.append({**entry, "size": stat.st_size, "modified": stat.st_mtime})
        known = {e["file"] for e in found}
        keys = {capture_key(str(item["id"])): item for item in catalogue or []}
        try:
            names = sorted(p.name for p in base.iterdir())
        except OSError:
            names = []
        for name in names:
            match = _CAPTURE.fullmatch(name)
            if not match or name in known or match.group(1) not in keys:
                continue
            path = self._inside(base, name)
            if path is None:
                continue
            item = keys[match.group(1)]
            stat = path.stat()
            found.append(
                {
                    "kind": "match",
                    "match_id": item["id"],
                    "matches": [item["id"]],
                    "title": item.get("title"),
                    "file": name,
                    "moment_count": 0,
                    "codes": [],
                    "combined": False,
                    "created": stat.st_mtime,
                    "size": stat.st_size,
                    "modified": stat.st_mtime,
                }
            )
        found.sort(key=lambda e: -float(e.get("created") or 0))
        return found

    def contains(self, root: Path, relative: str) -> bool:
        return any(e["file"] == relative for e in self.entries(root))

    @staticmethod
    def _inside(base: Path, relative: str) -> Path | None:
        if not relative or relative.startswith("/") or "\\" in relative:
            return None
        parts = relative.split("/")
        if any(p in {"", ".", ".."} or p.startswith(".") for p in parts) or len(parts) > 2:
            return None
        path = base.joinpath(*parts)
        if path.is_symlink() or not path.is_file():
            return None
        try:
            path.resolve().relative_to(base)
        except ValueError:
            return None
        return path
