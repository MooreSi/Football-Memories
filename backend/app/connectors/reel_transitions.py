"""Broadcast transitions between highlight-reel parts (spec 1310, owner request 2026-12-15).

`assemble_reel` normalises every part to one size, frame rate and audio layout. With a
transition, each normalised part is then cut into a body, and each join between two parts
is rendered once: the end of one part and the start of the next through ffmpeg's `xfade`
(and an audio crossfade), with a recorded stinger between two moments for the broadcast
style. The bodies and joins are joined in order without a further re-encode. Every piece's
audio is cut to its video's length, so a long reel does not drift.

Pure planning (`plan`) is separate from rendering so the overlaps can be tested exactly.
"""

from __future__ import annotations

import math
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

STYLES = ("stinger", "dip", "flash", "slide", "cut")

# (join kind, seconds taken from each side), per style. Spec 1850 (owner report 2026-12-27,
# "the only transition that works is broadcast stinger"): the others rendered but could not
# be seen on real footage. xfade's fadeblack was half a second in all with the way down in
# two frames, fadewhite six frames, and smoothleft reads as a dissolve.
_BETWEEN: dict[str, tuple[str, float]] = {
    "dip": ("dip", 0.4),
    "flash": ("flash", 0.4),
    "slide": ("slideleft", 0.5),
    # Without its stinger the broadcast style is the same diagonal wipe, clip to clip.
    "stinger": ("diagonal", 0.4),
}
# Kinds that go out through a colour and in again: (colour, seconds going out). Nothing
# overlaps, so such a join is twice its seconds and the reel keeps its length.
_THROUGH: dict[str, tuple[str, float]] = {"dip": ("black", 0.4), "flash": ("white", 0.12)}
# The stinger next to a title card: the cards fade from and to black themselves, so a
# crossfade reads as a smooth dip. Every other style plays there as it does elsewhere.
CARD_JOIN = ("fade", 0.4)
# The diagonal wipe into and out of the stinger.
STINGER_WIPE = 0.3
# A join is at most this share of either part, and none under MIN_JOIN.
SHARE = 1 / 3
MIN_JOIN = 0.1

# Bands sweeping left to right on a slant: B shows where X + (H - Y) / 2 has been passed.
_DIAGONAL = "custom:expr='if(lt(X+(H-Y)*0.5,(1-P)*(W+H*0.5)),B,A)'"


class TransitionSpec(BaseModel):
    """A reel request's transition, as the helper's routes accept it."""

    model_config = ConfigDict(extra="forbid", strict=True)
    style: Literal["stinger", "dip", "flash", "slide", "cut"]
    stinger_card: str | None = Field(default=None, max_length=64)


@dataclass(frozen=True)
class Transition:
    style: str
    stinger: Path | None = None


@dataclass(frozen=True)
class Join:
    """The join after part `index`: `seconds` taken from each side, `kind` an xfade
    transition or one of `_THROUGH`, and the stinger's length when one plays between."""

    index: int
    kind: str
    seconds: float
    stinger_s: float = 0.0

    @property
    def length(self) -> float:
        if self.kind in _THROUGH:
            return 2 * self.seconds
        return self.stinger_s if self.stinger_s else self.seconds


def transition_from(value: Any, stinger: Path | None = None) -> Transition | None:
    """The reel request's transition; None (a straight cut) when absent or unknown."""
    style = value.get("style") if isinstance(value, dict) else value
    if not isinstance(style, str) or style not in STYLES or style == "cut":
        return None
    return Transition(style, stinger if style == "stinger" else None)


def plan(
    durations: list[float],
    cards: list[bool],
    transition: Transition,
    stinger_s: float = 0.0,
    fps: float | None = None,
) -> list[Join]:
    """The joins between consecutive parts; a straight cut where a part is too short.

    With `fps`, every join is a whole number of frames, so no piece rounds its length."""
    joins: list[Join] = []
    for index in range(len(durations) - 1):
        near_card = cards[index] or cards[index + 1]
        kind, wanted = (
            CARD_JOIN if near_card and transition.style == "stinger" else _BETWEEN[transition.style]
        )
        stinger = (
            not near_card
            and transition.style == "stinger"
            and transition.stinger is not None
            and stinger_s >= 2 * STINGER_WIPE + 0.2
        )
        if stinger:
            kind, wanted = "diagonal", STINGER_WIPE
        # A part shares itself with the join before it and the one after it.
        seconds = min(wanted, durations[index] * SHARE, durations[index + 1] * SHARE)
        if fps:
            seconds = math.floor(seconds * fps + 1e-6) / fps
        if seconds < MIN_JOIN:
            continue
        joins.append(Join(index, kind, round(seconds, 3), stinger_s if stinger else 0.0))
    return joins


def reel_length(durations: list[float], joins: Iterable[Join]) -> float:
    """The joined reel's length: every part, less what each join overlaps, plus stingers."""
    total = sum(durations)
    for join in joins:
        total += join.length - 2 * join.seconds
    return total


def _xfade(kind: str, seconds: float, offset: float) -> str:
    transition = _DIAGONAL if kind == "diagonal" else kind
    return f"xfade=transition={transition}:duration={seconds:.3f}:offset={offset:.3f}"


def _whoosh(length: float) -> str:
    """A soft swell of filtered noise under the stinger, peaking in its middle."""
    rise = length * 0.45
    return (
        f"anoisesrc=d={length:.3f}:c=pink:r=48000:a=0.6,highpass=f=250,lowpass=f=6000,"
        f"afade=t=in:st=0:d={rise:.3f},afade=t=out:st={rise:.3f}:d={length - rise:.3f},"
        "volume=0.3,aformat=sample_fmts=fltp:channel_layouts=stereo"
    )


def joint_arguments(
    before: Path,
    before_s: float,
    after: Path,
    join: Join,
    stinger: Path | None,
    *,
    fps: float,
) -> list[str]:
    """ffmpeg inputs and filters for one join (no output options or target)."""
    d, length = join.seconds, join.length
    inputs = ["-ss", f"{before_s - d:.3f}", "-t", f"{d:.3f}", "-i", str(before)]
    inputs += ["-t", f"{d:.3f}", "-i", str(after)]
    # Owner report 2026-12-16: ffmpeg 7.1 (the hosted images) refuses an xfade input with
    # no constant frame rate, and settb leaves it unknown; `fps` last sets it again.
    fit = f"settb=AVTB,setpts=PTS-STARTPTS,fps={fps:g}"
    if join.kind in _THROUGH:
        colour, out = _THROUGH[join.kind]
        out = min(out, d)
        graph = (
            f"[0:v]{fit},fade=t=out:st={d - out:.3f}:d={out:.3f}:color={colour}[a];"
            f"[1:v]{fit},fade=t=in:st=0:d={d:.3f}:color={colour}[b];"
            f"[a][b]concat=n=2:v=1:a=0,fps={fps:g},format=yuv420p[v];"
            f"[0:a]apad,atrim=end={d:.3f},asetpts=PTS-STARTPTS,"
            f"afade=t=out:st={d - out:.3f}:d={out:.3f}[x];"
            f"[1:a]apad,atrim=end={d:.3f},asetpts=PTS-STARTPTS,afade=t=in:st=0:d={d:.3f}[y];"
            f"[x][y]concat=n=2:v=0:a=1,apad,atrim=end={length:.3f}[au]"
        )
        return [
            *inputs, "-filter_complex", graph,
            "-map", "[v]", "-map", "[au]", "-t", f"{length:.4f}",
        ]  # fmt: skip
    tail_audio = f"apad,atrim=end={d:.3f},asetpts=PTS-STARTPTS,afade=t=out:st=0:d={d:.3f}"
    head_audio = f"apad,atrim=end={d:.3f},asetpts=PTS-STARTPTS,afade=t=in:st=0:d={d:.3f}"
    if join.stinger_s and stinger is not None:
        inputs += ["-t", f"{length:.3f}", "-i", str(stinger)]
        late = int(round((length - d) * 1000))
        graph = (
            f"[0:v]{fit}[a];[1:v]{fit}[b];[2:v]{fit}[s];"
            f"[a][s]{_xfade(join.kind, d, 0)}[as];"
            f"[as][b]{_xfade(join.kind, d, length - d)},format=yuv420p[v];"
            f"[0:a]{tail_audio}[x];"
            f"[1:a]{head_audio},adelay={late}:all=1[y];"
            f"{_whoosh(length)}[w];"
            f"[x][y][w]amix=inputs=3:duration=longest:normalize=0,"
            f"apad,atrim=end={length:.3f}[au]"
        )
    else:
        graph = (
            f"[0:v]{fit}[a];[1:v]{fit}[b];"
            f"[a][b]{_xfade(join.kind, d, 0)},format=yuv420p[v];"
            f"[0:a]{tail_audio}[x];[1:a]{head_audio}[y];"
            f"[x][y]amix=inputs=2:duration=longest:normalize=0,apad,atrim=end={d:.3f}[au]"
        )
    return [*inputs, "-filter_complex", graph, "-map", "[v]", "-map", "[au]", "-t", f"{length:.4f}"]


def body_arguments(part: Path, start: float, frames: int, fps: float) -> list[str]:
    """One part less the frames its joins take, audio cut to the video's length."""
    length = frames / fps
    return [
        "-ss", f"{start:.4f}", "-i", str(part),
        "-map", "0:v:0", "-map", "0:a:0",
        "-af", f"apad,atrim=end={length:.4f}",
        "-frames:v", str(frames),
    ]  # fmt: skip


def pieces(
    parts: list[Path],
    durations: list[float],
    joins: list[Join],
    stinger: Path | None,
    scratch: Path,
    encode: list[str],
    fps: float,
) -> list[tuple[Path, list[str]]]:
    """Every body and join to encode, in the reel's order, as (target, ffmpeg arguments)."""
    after = {j.index: j for j in joins}
    jobs: list[tuple[Path, list[str]]] = []
    for index, (part, length) in enumerate(zip(parts, durations, strict=True)):
        head = after[index - 1].seconds if index - 1 in after else 0.0
        tail = after[index].seconds if index in after else 0.0
        frames = round((length - head - tail) * fps)
        if frames > 0:
            target = scratch / f"piece-{index:04}-a.mp4"
            arguments = body_arguments(part, head, frames, fps)
            jobs.append((target, [*arguments, *encode, str(target)]))
        if index in after:
            join = after[index]
            target = scratch / f"piece-{index:04}-b.mp4"
            arguments = joint_arguments(part, length, parts[index + 1], join, stinger, fps=fps)
            jobs.append((target, [*arguments, *encode, str(target)]))
    return jobs


Runner = Callable[[list[str]], bool]
