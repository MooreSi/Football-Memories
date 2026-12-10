"""A club crest scaled down for the crest store (Veo's own crest, and crests from the web
over the store's 2 MB: owner report 2026-12-09, Bustleholme's is a 2.9 MB PNG)."""

from __future__ import annotations

import subprocess

CREST_SIZE = 512
CREST_BYTES = 2_000_000  # the app's crest store takes up to 2 MB


def shrink_crest(data: bytes) -> bytes | None:
    """A crest scaled to fit 512 x 512 as PNG (Veo's is about 2000 px, 2.4 MB), or None."""
    try:
        done = subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-loglevel",
                "error",
                "-nostdin",
                "-i",
                "pipe:0",
                "-frames:v",
                "1",
                "-vf",
                f"scale={CREST_SIZE}:{CREST_SIZE}:force_original_aspect_ratio=decrease",
                "-f",
                "image2pipe",
                "-c:v",
                "png",
                "pipe:1",
            ],
            input=data,
            capture_output=True,
            timeout=60,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    out = done.stdout
    if done.returncode or not out.startswith(b"\x89PNG\r\n\x1a\n") or len(out) > CREST_BYTES:
        return None
    return bytes(out)
