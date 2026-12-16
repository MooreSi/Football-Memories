"""Spec 1050 (owner request 4 December 2026): a downloaded match made again with the player's
graphics burned in: the score bug, the tagged moment straps, saved drawings.

The browser draws the graphics (the same code as the screen) as PNG images over a 1920x1080
frame. Each layer is a box at a fixed place with a run of spans, `[from, to, image]`, covering
the match from 0 s. ffmpeg overlays each layer, scaled to the video, and re-encodes the video;
the audio is copied. The downloaded match is only read; the result is a new file in `reels/`,
published without overwriting anything. Nothing here talks to Hudl or Veo.
"""

from __future__ import annotations

import struct
import subprocess
import tempfile
import threading
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from app.connectors.hudl_capture import CaptureError
from app.connectors.hudl_index import DownloadIndex
from app.connectors.hudl_names import download_name
from app.services.media import MediaError, probe
from app.services.publish import publish_new

FRAME_W, FRAME_H = 1920, 1080
MAX_IMAGES = 20_000
MAX_LAYERS = 6
_PNG = b"\x89PNG\r\n\x1a\n"
# As the moment exports (hudl_exports): near-transparent quality, plays everywhere.
_VIDEO = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p"]


@dataclass(frozen=True)
class Layer:
    x: int
    y: int
    spans: list[tuple[float, float, int]] = field(default_factory=list)


def png_size(data: bytes) -> tuple[int, int] | None:
    """Width and height from a PNG's header, or None when it is not a PNG."""
    if len(data) < 24 or not data.startswith(_PNG) or data[12:16] != b"IHDR":
        return None
    width, height = struct.unpack(">II", data[16:24])
    return int(width), int(height)


def check(images: list[bytes], layers: list[Layer]) -> None:
    """Refuse anything ffmpeg would draw wrongly or not at all."""
    bad = CaptureError("The match graphics were not drawn properly. Try again.")
    if not images or len(images) > MAX_IMAGES or not layers or len(layers) > MAX_LAYERS:
        raise bad
    sizes = [png_size(image) for image in images]
    if any(size is None for size in sizes):
        raise bad
    for layer in layers:
        if not layer.spans or any(not 0 <= i < len(images) for _, _, i in layer.spans):
            raise bad
        used = {sizes[i] for _, _, i in layer.spans}
        if len(used) != 1:
            raise bad
        width, height = next(iter(used)) or (0, 0)
        if layer.x < 0 or layer.y < 0 or layer.x + width > FRAME_W or layer.y + height > FRAME_H:
            raise bad
        at = 0.0
        for start, end, _ in layer.spans:
            if abs(start - at) > 1e-3 or end <= start:
                raise bad
            at = end


def _concat(folder: Path, layer: Layer, number: int) -> Path:
    """An ffconcat list showing each image for its span (the last named twice, as the
    demuxer needs, so its duration counts)."""
    lines = ["ffconcat version 1.0"]
    for start, end, image in layer.spans:
        lines += [f"file 'image-{image:05}.png'", f"duration {end - start:.3f}"]
    lines.append(f"file 'image-{layer.spans[-1][2]:05}.png'")
    path = folder / f"layer-{number}.txt"
    path.write_text("\n".join(lines) + "\n")
    return path


def render(
    source: Path,
    images: list[bytes],
    layers: list[Layer],
    output: Path,
    *,
    progress: Callable[[float], None] = lambda _: None,
    started: Callable[[subprocess.Popen[str]], None] = lambda _: None,
) -> None:
    """Write `output` (a new file) as `source` with the layers drawn on, in order."""
    check(images, layers)
    try:
        info = probe(source)
    except MediaError as error:
        raise CaptureError("The downloaded match could not be read.") from error
    if not info.width or not info.height:
        raise CaptureError("The downloaded match could not be read.")
    sx, sy = info.width / FRAME_W, info.height / FRAME_H
    with tempfile.TemporaryDirectory(prefix=".graphics-", dir=output.parent) as scratch_name:
        scratch = Path(scratch_name)
        for number, image in enumerate(images):
            (scratch / f"image-{number:05}.png").write_bytes(image)
        inputs: list[str] = ["-i", str(source)]
        graph: list[str] = []
        last = "0:v"
        for number, layer in enumerate(layers, start=1):
            inputs += ["-f", "concat", "-safe", "0", "-i", str(_concat(scratch, layer, number))]
            graph.append(
                f"[{number}:v]format=rgba,scale=iw*{sx:.6f}:ih*{sy:.6f}:flags=bicubic[g{number}]"
            )
            graph.append(
                f"[{last}][g{number}]overlay=x={layer.x * sx:.2f}:y={layer.y * sy:.2f}"
                f":eof_action=repeat[v{number}]"
            )
            last = f"v{number}"
        temporary = scratch / "out.mp4"
        command = [
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-nostats",
            "-progress", "pipe:1", *inputs, "-filter_complex", ";".join(graph),
            "-map", f"[{last}]", "-map", "0:a?", *_VIDEO, "-c:a", "copy",
            "-movflags", "+faststart", "-t", f"{info.duration_s:.3f}", str(temporary),
        ]  # fmt: skip
        # stderr is never read, so it is not piped (a full pipe would stall ffmpeg).
        process = subprocess.Popen(
            command, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True
        )
        try:
            started(process)
            assert process.stdout is not None
            for line in process.stdout:
                if line.startswith("out_time_us=") and info.duration_s > 0:
                    value = line.split("=", 1)[1].strip()
                    if value.isdigit():
                        progress(min(0.99, int(value) / 1e6 / info.duration_s))
            process.wait()
        finally:
            if process.poll() is None:  # stopped early: never leave ffmpeg running
                process.kill()
                process.wait()
            if process.stdout is not None:
                process.stdout.close()
        failed = CaptureError("The video with graphics could not be made. The match is unchanged.")
        if process.returncode != 0 or not temporary.is_file():
            raise failed
        try:
            made = probe(temporary)
        except MediaError:
            raise failed from None
        if not made.video_codec or made.duration_s <= 0:
            raise failed
        publish_new(temporary, output)
    progress(1.0)


class GraphicsExports:
    """One export at a time, in the background, with its progress for the page."""

    def __init__(
        self,
        index: DownloadIndex,
        folder: Callable[[], Path],
        entries: Callable[[], list[dict[str, Any]]],
    ) -> None:
        self.index, self.folder, self.entries = index, folder, entries
        self._lock = threading.Lock()
        self._process: subprocess.Popen[str] | None = None
        self._cancelled = False
        self._status: dict[str, Any] = {"state": "idle"}

    def status(self) -> dict[str, Any]:
        with self._lock:
            return dict(self._status)

    def _set(self, **values: Any) -> None:
        with self._lock:
            self._status = {**self._status, **values}

    def source(self, match_id: str) -> Path:
        root = self.folder().resolve()
        for entry in self.entries():
            if entry.get("kind") == "match" and match_id in (
                entry.get("matches") or [entry.get("match_id")]
            ):
                path = root / str(entry["file"])
                if path.suffix.lower() == ".mp4" and path.is_file():
                    return path
        raise CaptureError("Download the full match first, then make the video with graphics.")

    def _output(self, title: str | None, match_id: str) -> Path:
        reels = self.folder() / "reels"
        reels.mkdir(parents=True, exist_ok=True)
        stem = download_name(title or match_id, "Match graphics")
        for n in range(1, 100):
            path = reels / (f"{stem}.mp4" if n == 1 else f"{stem} ({n}).mp4")
            if not path.exists():
                return path
        raise CaptureError("Too many videos with graphics for this match. Remove some first.")

    def start(
        self, match_id: str, title: str | None, images: list[bytes], layers: list[Layer]
    ) -> None:
        check(images, layers)
        source = self.source(match_id)
        with self._lock:
            if self._status.get("state") == "running":
                raise CaptureError("A video with graphics is already being made. Wait for it.")
            self._cancelled = False
            self._status = {"state": "running", "match_id": match_id, "progress": 0.0}
        threading.Thread(
            target=self._run, args=(source, match_id, title, images, layers), daemon=True
        ).start()

    def _run(
        self,
        source: Path,
        match_id: str,
        title: str | None,
        images: list[bytes],
        layers: list[Layer],
    ) -> None:
        try:
            output = self._output(title, match_id)

            def started(process: subprocess.Popen[str]) -> None:
                with self._lock:
                    self._process = process
                if self._cancelled:
                    process.terminate()

            render(source, images, layers, output,
                   progress=lambda p: self._set(progress=round(p, 4)), started=started)  # fmt: skip
            root = self.folder()
            self.index.record("reel", match_id, title, output, root, [])
            relative = output.resolve().relative_to(root.resolve()).as_posix()
            self._set(state="done", progress=1.0, file=relative)
        except Exception as error:  # reported to the page; the match is only read
            cancelled = self._cancelled
            message = (
                str(error) if isinstance(error, CaptureError) else "The video could not be made."
            )
            self._set(state="cancelled" if cancelled else "error",
                      error=None if cancelled else message)  # fmt: skip
        finally:
            with self._lock:
                self._process = None

    def cancel(self) -> bool:
        with self._lock:
            if self._status.get("state") != "running":
                return False
            self._cancelled = True
            process = self._process
        if process is not None:
            process.terminate()
        return True
