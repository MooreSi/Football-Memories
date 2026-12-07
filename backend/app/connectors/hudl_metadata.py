"""Private metadata and image cache; signed source addresses never go to disk."""

from __future__ import annotations

import hashlib
import html
import json
import math
import os
import re
import tempfile
from datetime import date
from pathlib import Path
from typing import TYPE_CHECKING, Any

from app.connectors.hudl_actions import SUPPORTED_ACTIONS, clean_label_counts

if TYPE_CHECKING:
    from app.connectors.hudl_capture import Moment


def canonical_code(code: str) -> str:
    """Spec 230: one spelling per tag code. Coaches' exports mix "&amp;" with "&",
    double spaces and "Chris Demo" with "CHRIS DEMO"; counted apart they split one
    player or situation in two. Upper case is the majority form in real caches."""
    return " ".join(html.unescape(code).split()).upper()


def canonical_moments(details: dict[str, Any]) -> dict[str, Any]:
    """The cached details with every moment's code in its canonical spelling."""
    moments = details.get("moments")
    if not isinstance(moments, list):
        return details
    return {
        **details,
        "moments": [
            {**m, "category": canonical_code(m["category"])}
            if isinstance(m, dict) and isinstance(m.get("category"), str)
            else m
            for m in moments
        ],
    }


def age_group(title: str) -> str:
    match = re.search(r"\bU(?:nder\s*)?(\d{1,2})(?:s)?(?:\s*/\s*U?(\d{1,2}))?\b", title, re.I)
    if not match:
        return "Unclassified"
    return f"U{int(match[1])}" + (f"/U{int(match[2])}" if match[2] else "")


def analysis_age(item: dict[str, Any]) -> str | None:
    """Spec 1140: the single age group ("U11") a Video Lab clip sends with its match, from the
    match's saved age groups or its title; None when unknown or mixed (the worker assumes U13)."""
    groups = item.get("age_groups") or [
        item.get("age_group") or age_group(str(item.get("title") or ""))
    ]
    first = groups[0]
    return first if isinstance(first, str) and re.fullmatch(r"U[0-9]{1,2}", first) else None


def season_label(title: str) -> str:
    prefix = re.match(r"^(\d{2})(\d{2})(\d{2})(?:\s|$)", title.strip())
    if not prefix:
        return "Unclassified"
    try:
        played = date(2000 + int(prefix[1]), int(prefix[2]), int(prefix[3]))
    except ValueError:
        return "Unclassified"
    start = played.year if played.month >= 7 else played.year - 1
    return f"{start}/{(start + 1) % 100:02d}"


def capture_key(identity: str) -> str:
    return hashlib.sha256(identity.encode()).hexdigest()[:16]


def optional_moments(
    payloads: list[dict[str, Any]], identity: str, duration: float
) -> tuple[list[Moment], str]:
    """Cache native playback ranges independently of a full video capture."""
    from app.connectors.hudl_capture import UnsyncedTags, clip_tag_padding, parse_moments

    try:
        moments = parse_moments(
            clip_tag_padding(payloads, identity, duration), identity, set(), native_playback=True
        )
    except UnsyncedTags:
        return [], "unsynced"
    return moments, "synced" if moments else "none"


class MatchCache:
    def __init__(self, directory: Path) -> None:
        self.directory = directory

    def path(self, identity: str, suffix: str = ".json") -> Path:
        return self.directory / (hashlib.sha256(identity.encode()).hexdigest() + suffix)

    def write(self, identity: str, details: dict[str, Any]) -> None:
        clean: dict[str, Any] = {"moments": []}
        for item in details.get("moments", []):
            if not isinstance(item, dict):
                continue
            start, length = item.get("time_s"), item.get("duration_s")
            if (
                isinstance(start, (int, float))
                and isinstance(length, (int, float))
                and math.isfinite(start)
                and math.isfinite(length)
                and start >= 0
                and length >= 0
                and isinstance(item.get("id"), str)
                and isinstance(item.get("category"), str)
            ):
                clean["moments"].append(
                    {
                        "id": item["id"][:300],
                        "time_s": start,
                        "duration_s": length,
                        "category": item["category"][:200],
                        **(
                            {
                                # Spec 830: repeats are label occurrences, not duplicates.
                                "actions": [
                                    a
                                    for a in item["actions"]
                                    if isinstance(a, str) and a in SUPPORTED_ACTIONS
                                ][:500]
                            }
                            if isinstance(item.get("actions"), list)
                            else {}
                        ),
                    }
                )
        if "label_counts" in details:
            clean["label_counts"] = clean_label_counts(details["label_counts"])
        if "label_counts" in details:
            clean["label_counts"] = clean_label_counts(details["label_counts"])
        if details.get("tag_status") in {"unsynced", "synced", "none", "unavailable"}:
            clean["tag_status"] = details["tag_status"]
        if isinstance(details.get("tag_error"), str):
            clean["tag_error"] = details["tag_error"][:300]
        for stamp in ("checked_at", "poster_checked_at"):
            checked = details.get(stamp)
            if isinstance(checked, (int, float)) and math.isfinite(checked) and checked > 0:
                clean[stamp] = checked
        for key in ("duration_s", "quality_height"):
            value = details.get(key)
            if isinstance(value, (int, float)) and math.isfinite(value) and value > 0:
                clean[key] = value
        self.directory.mkdir(parents=True, exist_ok=True, mode=0o700)
        fd, name = tempfile.mkstemp(dir=self.directory)
        try:
            with os.fdopen(fd, "w") as stream:
                json.dump(clean, stream)
            os.replace(name, self.path(identity))
        finally:
            Path(name).unlink(missing_ok=True)

    def read(self, identity: str) -> dict[str, Any]:
        try:
            data = json.loads(self.path(identity).read_text())
            return data if isinstance(data, dict) else {}
        except (OSError, ValueError):
            return {}

    def image(self, identity: str, content: bytes) -> None:
        if len(content) > 5_000_000 or not content.startswith(
            (b"\xff\xd8\xff", b"\x89PNG\r\n\x1a\n", b"RIFF")
        ):
            return
        self.directory.mkdir(parents=True, exist_ok=True, mode=0o700)
        try:
            fd = os.open(self.path(identity, ".image"), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        except FileExistsError:
            return
        with os.fdopen(fd, "wb") as stream:
            stream.write(content)
