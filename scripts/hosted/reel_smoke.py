"""Build a highlight reel with every transition style using this machine's ffmpeg.

Owner report 2026-12-16: transitions failed on every hosted library because the hosted
images' ffmpeg (Debian 7.1) refuses filter graphs the Mac's ffmpeg 9.1 accepts, and the
test suite only ever runs on the Mac. `reel-smoke-in-image.sh` runs this inside the hosted
capture image with the checkout's code, so a reel change is tried on the ffmpeg that ships.
Synthetic clips only: no footage, no network.
"""

from __future__ import annotations

import subprocess
import sys
import tempfile
from pathlib import Path

from app.connectors.hudl_batch import assemble_reel
from app.connectors.reel_transitions import STYLES, Transition
from app.services.media import probe


def _make(args: list[str]) -> None:
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True)


def main() -> int:
    work = Path(tempfile.mkdtemp(prefix="reel-smoke-"))
    clip, other, card, bug = (work / n for n in ("a.mp4", "b.mp4", "card.webm", "bug.png"))
    # A moment as Hudl's are cut: 1080p 25 fps, AAC, video starting just after the audio.
    for target, seconds in ((clip, 4), (other, 3)):
        _make([
            "-f", "lavfi", "-i", "testsrc2=size=1920x1080:rate=25",
            "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000",
            "-t", str(seconds), "-map", "0:v", "-map", "1:a",
            "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac",
            "-output_ts_offset", "0.04", str(target),
        ])  # fmt: skip
    # A browser-recorded title card: VP8 WebM, no audio, 30 fps.
    _make([
        "-f", "lavfi", "-i", "color=c=navy:size=1920x1080:rate=30", "-t", "2",
        "-c:v", "libvpx", "-b:v", "1M", str(card),
    ])  # fmt: skip
    _make(["-f", "lavfi", "-i", "color=c=red:size=160x160", "-frames:v", "1", str(bug)])
    failures = []
    cases = [(style, None) for style in STYLES] + [("stinger", None), ("dip", bug)]
    for number, (style, crest) in enumerate(cases):
        transition = Transition(style, card if style == "stinger" and number >= len(STYLES) else None)
        output = work / f"reel-{number}-{style}.mp4"
        label = f"{style}{' + stinger card' if transition and transition.stinger else ''}"
        label += " + crest" if crest else ""
        try:
            assemble_reel(
                [card, clip, other, clip, card],
                output,
                cards={card},
                transition=None if style == "cut" else transition,
                **({"bug": crest} if crest else {}),
            )
            info = probe(output)
            print(f"ok   {label}: {info.duration_s:.2f}s {info.width}x{info.height}")
        except Exception as error:  # report every style, then fail
            failures.append(label)
            print(f"FAIL {label}: {error}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
