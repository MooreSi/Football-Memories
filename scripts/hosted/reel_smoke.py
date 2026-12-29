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
import time
from pathlib import Path

from app.connectors.hudl_batch import assemble_reel
from app.connectors.reel_transitions import ART_SIZE, STYLES, Transition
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
    # Spec 2100: the stinger as the page draws it now, one picture with its three pieces laid out.
    art = work / "art.png"
    width, height = ART_SIZE
    _make([
        "-f", "lavfi", "-i", f"color=black@0:s={width}x{height},format=rgba",
        "-vf", "drawbox=x=330:y=0:w=3040:h=1080:color=navy@1:t=fill:replace=1,"
        "drawbox=x=600:y=1300:w=400:h=400:color=white@1:t=fill:replace=1",
        "-frames:v", "1", str(art),
    ])  # fmt: skip
    failures = []
    cases = [(style, None) for style in STYLES]
    cases += [("stinger", None), ("dip", bug), ("stinger", art)]
    for number, (style, crest) in enumerate(cases):
        drawn = crest is art
        recorded = style == "stinger" and number >= len(STYLES) and not drawn
        transition = Transition(style, art if drawn else card if recorded else None)
        crest = None if drawn else crest
        output = work / f"reel-{number}-{style}.mp4"
        label = f"{style}{' + artwork' if drawn else ' + stinger card' if recorded else ''}"
        label += " + crest" if crest else ""
        started = time.monotonic()
        try:
            assemble_reel(
                [card, clip, other, clip, card],
                output,
                cards={card},
                transition=None if style == "cut" else transition,
                **({"bug": crest} if crest else {}),
            )
            info = probe(output)
            print(f"ok   {label}: {info.duration_s:.2f}s {info.width}x{info.height} "
                  f"in {time.monotonic() - started:.0f} s")
        except Exception as error:  # report every style, then fail
            failures.append(label)
            print(f"FAIL {label}: {error}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
