"""Spec 870: one Veo match's analysis sources, saved for the Video Lab trial, read-only.

Both renders (the follow-cam `standard` and the fixed two-lens `panorama`), the lens
calibration (`render_settings`) and the follow-cam camera path (`camera_directions`) go into
a new folder the caller names, never the library or its download index. Every read goes
through `_client`; addresses stay in memory and never reach a file, the manifest or an error.
Run by an operator: `python -m app.connectors.veo._sources --title ... --out ...`.
"""

from __future__ import annotations

import hashlib
import json
import math
import subprocess
import sys
from collections.abc import Callable
from datetime import UTC, datetime
from fractions import Fraction
from pathlib import Path
from typing import Any

from app.connectors.hudl_capture import CaptureError
from app.services.publish import publish_new

from . import _client

RENDERS = ("panorama", "standard")
CALIBRATION_KEYS = ("intrinsic_left", "intrinsic_right", "field_length", "field_width")


def check_calibration(body: bytes) -> dict[str, Any]:
    """Veo's lens calibration JSON, or CaptureError if it is not in that form."""
    try:
        data = json.loads(body)
    except ValueError:
        data = None
    alignment = data.get("alignment") if isinstance(data, dict) else None
    if not isinstance(alignment, dict) or any(k not in alignment for k in CALIBRATION_KEYS):
        raise CaptureError("Veo's lens calibration is not in the expected form; nothing was kept.")
    return data  # type: ignore[no-any-return]


def check_camera_path(body: bytes) -> int:
    """Rows in Veo's camera path: four finite numbers each. CaptureError otherwise."""
    rows = 0
    try:
        lines = body.decode("ascii").splitlines()
    except UnicodeDecodeError:
        lines = []
    for line in lines:
        if not line.strip():
            continue
        parts = line.split(",")
        try:
            values = [float(p) for p in parts]
        except ValueError:
            values = []
        if len(values) != 4 or not all(math.isfinite(v) for v in values):
            raise CaptureError("Veo's camera path is not four numbers a row; nothing was kept.")
        rows += 1
    if rows == 0:
        raise CaptureError("Veo's camera path is empty; nothing was kept.")
    return rows


def _entry(videos: Any, render: str) -> dict[str, Any] | None:
    for video in videos if isinstance(videos, list) else []:
        if (
            isinstance(video, dict)
            and video.get("render_type") == render
            and video.get("availability") == "available"
            and isinstance(video.get("url"), str)
            and _client.video_problem(video["url"]) is None
        ):
            return video
    return None


def _periods(body: Any) -> list[list[float]]:
    found = []
    for period in body if isinstance(body, list) else []:
        frame = period.get("timeframe") if isinstance(period, dict) else None
        if (
            isinstance(frame, list)
            and len(frame) == 2
            and all(isinstance(v, (int, float)) for v in frame)
        ):
            found.append([float(frame[0]), float(frame[1])])
    return found


def _probe(path: Path) -> dict[str, Any]:
    """Frame count, size and timing of a downloaded render (CaptureError if unreadable)."""
    proc = subprocess.run(  # noqa: S603 (fixed ffprobe arguments, our own file)
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=codec_name,width,height,nb_frames,avg_frame_rate:format=duration",
            "-of",
            "json",
            str(path),
        ],
        capture_output=True,
        text=True,
        timeout=120,
        check=False,
    )
    try:
        data = json.loads(proc.stdout or "{}")
        stream = data["streams"][0]
        return {
            "codec": str(stream["codec_name"]),
            "width": int(stream["width"]),
            "height": int(stream["height"]),
            "frames": int(stream["nb_frames"]),
            "fps": float(Fraction(stream["avg_frame_rate"])),
            "duration_s": float(data["format"]["duration"]),
        }
    except (KeyError, IndexError, ValueError, ZeroDivisionError, TypeError):
        raise CaptureError(
            f"The downloaded {path.name.split('.')[0]} video could not be read; its partial"
            " file was kept."
        ) from None


def _sha256(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def _write_new(path: Path, data: bytes) -> None:
    with path.open("xb") as out:
        out.write(data)


def save_sources(
    api: Any,
    slug: str,
    identity: str,
    title: str,
    folder: Path,
    *,
    media: Any = _client,
    progress: Callable[[str, int, int], None] | None = None,
) -> dict[str, Any]:
    """Save one match's renders, calibration and camera path into a new `folder`."""
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=False)
    _, videos = api.get(f"/api/app/matches/{slug}/videos/")
    entries = {render: _entry(videos, render) for render in RENDERS}
    missing = [render for render, entry in entries.items() if entry is None]
    if missing:
        raise CaptureError(f"Veo lists no readable {' or '.join(missing)} video for this match.")
    panorama, standard = entries["panorama"] or {}, entries["standard"] or {}
    settings, path = panorama.get("render_settings"), standard.get("camera_directions")
    if not isinstance(settings, str) or not isinstance(path, str):
        raise CaptureError("Veo lists no lens calibration or camera path for this match.")
    _, periods = api.get(f"/api/app/matches/{slug}/periods/")
    calibration = media.media_text(settings)
    check_calibration(calibration)
    camera_path = media.media_text(path)
    rows = check_camera_path(camera_path)
    report = progress or (lambda *_: None)
    probed: dict[str, tuple[Path, dict[str, Any]]] = {}
    for render in RENDERS:
        part = folder / f"{render}.mp4.part"
        media.media_download(
            str(entries[render]["url"]),  # type: ignore[index]
            part,
            lambda done, total, render=render: report(render, done, total),
        )
        probed[render] = (part, _probe(part))
    for render, (_, info) in probed.items():
        if info["frames"] != rows:
            raise CaptureError(
                f"Veo's camera path has {rows} rows but the {render} video has"
                f" {info['frames']} frames; nothing was published."
            )
    _write_new(folder / "calibration.json", calibration)
    _write_new(folder / "camera_path.det", camera_path)
    renders = {}
    for render, (part, info) in probed.items():
        target = folder / f"{render}.mp4"
        publish_new(part, target)
        part.unlink(missing_ok=True)
        renders[render] = {
            "file": target.name,
            "bytes": target.stat().st_size,
            "sha256": _sha256(target),
            **info,
        }
    manifest = {
        "spec": 870,
        "match_id": identity,
        "title": title,
        "saved_at": datetime.now(UTC).isoformat(timespec="seconds"),
        "renders": renders,
        "calibration": {
            "file": "calibration.json",
            "bytes": len(calibration),
            "sha256": hashlib.sha256(calibration).hexdigest(),
        },
        "camera_path": {
            "file": "camera_path.det",
            "rows": rows,
            "bytes": len(camera_path),
            "sha256": hashlib.sha256(camera_path).hexdigest(),
        },
        "periods": _periods(periods),
    }
    _write_new(folder / "sources.json", json.dumps(manifest, indent=1).encode())
    return manifest


def _own_match(api: Any, wanted: str) -> dict[str, Any]:
    """The one own recording whose title contains `wanted` (case-insensitive)."""
    _, clubs = api.get("/api/app/clubs/?filter=own")
    found = []
    for club in clubs if isinstance(clubs, list) else []:
        for page in range(1, 30):
            _, recordings = api.get(
                f"/api/app/clubs/{club['slug']}/recordings/?filter=own&page={page}"
            )
            recordings = recordings if isinstance(recordings, list) else []
            found += [r for r in recordings if wanted.lower() in str(r.get("title", "")).lower()]
            if len(recordings) < 20:
                break
    if len(found) != 1:
        raise CaptureError(f"{len(found)} own Veo recordings match that title; name exactly one.")
    match: dict[str, Any] = found[0]
    return match


def main(argv: list[str]) -> int:  # pragma: no cover (operator entry; needs the real account)
    import argparse

    from app.connectors.hudl_keychain import secret_store

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--title", required=True)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args(argv)
    store = secret_store(Path.home() / "Library/Caches/FootballMemories", service="Veo")
    shown: dict[str, int] = {}

    def show(render: str, done: int, total: int) -> None:
        percent = int(100 * done / total) if total else 0
        if shown.get(render) != percent and percent % 5 == 0:
            shown[render] = percent
            print(f"{render}: {percent}% of {total / 1e9:.2f} GB", file=sys.stderr, flush=True)

    with _client.session(lambda: store.load()) as api:
        recording = _own_match(api, args.title)
        manifest = save_sources(
            api,
            str(recording["slug"]),
            f"veo-{recording['identifier']}",
            str(recording.get("title") or args.title),
            args.out,
            progress=show,
        )
    print(json.dumps({k: v for k, v in manifest.items() if k != "periods"}, indent=1))
    print("periods:", manifest["periods"])
    return 0


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(main(sys.argv[1:]))
