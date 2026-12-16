"""Bounded local analysis derivatives from the same authorised Veo source flow."""

from __future__ import annotations

import hashlib
import json
import os
import re
import secrets
from pathlib import Path
from typing import TYPE_CHECKING, Any

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse

from app.connectors.hudl_capture import CaptureError
from app.connectors.hudl_metadata import analysis_age
from app.services.media import probe
from app.services.publish import publish_new

from ._reels import _cut, _match_source

if TYPE_CHECKING:
    from ._connection import VeoConnection

router = APIRouter()


def publish_part(part: Path, target: Path) -> None:
    """publish_new, then drop the .part name when it is only a second hard link to the
    published file (same inode), so the cache does not keep it for good. On a drive
    without hard links publish_new moved it and there is nothing to drop."""
    publish_new(part, target)
    try:
        linked = part.exists() and os.path.samefile(part, target)
    except OSError:
        return
    if linked:
        part.unlink()


def export_sample(connection: VeoConnection, identity: str, window: dict[str, Any]) -> None:
    item = connection._match(identity) or {}
    start, duration = float(window["start_s"]), float(window["duration_s"])
    if not 0 <= start or not 0 < duration <= 600.1:
        raise CaptureError("Choose an analysis window of at most ten minutes.")
    total = item.get("duration_s")
    if isinstance(total, (int, float)) and start + duration > total + 0.1:
        raise CaptureError("The analysis window extends past this match.")
    ticket = secrets.token_hex(16)
    output = connection.directory / "analysis" / ticket
    output.mkdir(parents=True, exist_ok=False)
    partial = output / "sample.part.mp4"
    connection._report(
        message="Connecting to the selected footage…", analysis_ticket=None, progress=None
    )
    whole: dict[str, Any] | None = None
    if window.get("panorama") is True:
        # Spec 880: the same frames of the panorama and Veo's camera file come too.
        from ._whole_pitch import prepare

        start, duration, whole = prepare(connection, identity, start, duration, output)
    else:
        _cut_follow_cam(connection, identity, start, duration, partial)
    connection._report(message="Verifying the prepared clip…", progress=None)
    info = probe(partial)
    if info.video_codec != "h264" or abs(info.duration_s - duration) > 0.1:
        raise CaptureError("The analysis clip was incomplete; its partial file was kept.")
    target = output / "sample.mp4"
    publish_part(partial, target)
    with target.open("rb") as stream:
        checksum = hashlib.file_digest(stream, "sha256").hexdigest()
    metadata = {
        "match_id": identity,
        "title": item.get("title") or "Veo match",
        "duration_s": info.duration_s,
        "source_offset_s": start,
        "sha256": checksum,
        "size_bytes": target.stat().st_size,
        "tags": {
            "moments": item.get("moments") or [],
            "team_data": {"events": (item.get("team_data") or {}).get("events", [])},
        },
    }
    age = analysis_age(item)
    if age is not None:
        metadata["age_group"] = age  # spec 1140: the worker's kick cap
    if whole is not None:
        metadata["veo_calibration"] = whole
    with (output / "info.json").open("x") as f:
        json.dump(metadata, f, allow_nan=False)
    connection._report(
        state="done",
        progress=None,
        match_id=identity,
        analysis_ticket=ticket,
        message="Analysis window ready for Video Lab.",
    )


def _cut_follow_cam(
    connection: VeoConnection, identity: str, start: float, duration: float, partial: Path
) -> None:
    """Today's analysis window: the follow-cam only, from the saved match or Veo's host."""
    with _match_source(connection, identity, connection._folder()) as (address, relay):

        def progress(done: float) -> None:
            read = (
                f" · {relay.bytes / 1_000_000:.1f} MB fetched"
                if relay
                else " · using saved footage"
            )
            connection._report(
                message=f"Preparing selected footage · {done:.0f} of {duration:.0f} seconds{read}",
                progress={"done": done, "total": duration, "fraction": done / duration},
            )

        try:
            _cut(address, start, duration, partial, progress=progress)
        except CaptureError:
            # A match streamed from Veo: say what Veo said, not "the saved match".
            if relay is None or relay.failure is None:
                raise
        if relay is not None and relay.failure is not None:
            failure = relay.failure
            raise (
                failure
                if isinstance(failure, CaptureError)
                else CaptureError("Veo's video could not be read. Nothing was retried.")
            ) from None


def _folder(request: Request, ticket: str) -> Path:
    if not re.fullmatch(r"[a-f0-9]{32}", ticket):
        raise HTTPException(404, "Analysis clip unavailable.")
    connection: VeoConnection = request.app.state.veo
    base = connection.directory / "analysis"
    folder = base / ticket
    if base.is_symlink() or folder.is_symlink() or not (folder / "info.json").is_file():
        raise HTTPException(404, "Analysis clip unavailable.")
    return folder


@router.get("/analysis/{ticket}/info")
def sample_info(ticket: str, request: Request) -> Any:
    path = _folder(request, ticket) / "info.json"
    if path.is_symlink():
        raise HTTPException(404, "Analysis clip unavailable.")
    return json.loads(path.read_text())


@router.get("/analysis/{ticket}/video")
def sample_video(ticket: str, request: Request) -> FileResponse:
    path = _folder(request, ticket) / "sample.mp4"
    if path.is_symlink() or not path.is_file():
        raise HTTPException(404, "Analysis clip unavailable.")
    return FileResponse(path, media_type="video/mp4")


# Spec 880: a whole-pitch window's panorama and Veo's camera file, for the same ticket only.
@router.get("/analysis/{ticket}/panorama")
def sample_panorama(ticket: str, request: Request) -> FileResponse:
    return _file(request, ticket, "panorama.mp4", "video/mp4")


@router.get("/analysis/{ticket}/camera")
def sample_camera(ticket: str, request: Request) -> FileResponse:
    return _file(request, ticket, "veo_camera.json", "application/json")


def _file(request: Request, ticket: str, name: str, media_type: str) -> FileResponse:
    path = _folder(request, ticket) / name
    if path.is_symlink() or not path.is_file():
        raise HTTPException(404, "Analysis clip unavailable.")
    return FileResponse(path, media_type=media_type)
