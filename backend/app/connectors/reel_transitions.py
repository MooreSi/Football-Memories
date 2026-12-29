"""Broadcast transitions between highlight-reel parts (spec 1310, owner request 2026-12-15).

`assemble_reel` normalises every part to one size, frame rate and audio layout. With a
transition, each normalised part is then cut into a body, and each join between two parts
is rendered once from the end of one and the start of the next, with their sound crossed.
The bodies and joins are joined in order without a further re-encode. Every piece's audio is
cut to its video's length, so a long reel does not drift.

Spec 2100 (owner request 2026-12-29, "broadcast quality"): movement is eased and blurred by
how fast it is going, as a camera's shutter would. The stinger is still artwork from the
browser (`lib/reelStinger.ts`), moved here frame by frame over both moments as they play.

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
# Kinds that go out through a colour and in again: seconds going out. Nothing overlaps, so
# such a join is twice its seconds and the reel keeps its length.
_THROUGH: dict[str, float] = {"dip": 0.4, "flash": 0.12}
# The stinger next to a title card: the cards fade from and to black themselves, so a
# crossfade reads as a smooth dip. Every other style plays there as it does elsewhere.
CARD_JOIN = ("fade", 0.4)
# The diagonal wipe into and out of a recorded stinger (a page from before spec 2100).
STINGER_WIPE = 0.3
# Spec 2100: the drawn stinger. Its artwork is one PNG: a slanted plate wider than the frame
# along the top, the crest and name bottom left, a soft streak of light bottom right. Sizes are
# for a 1080-line frame. `lib/reelStinger.ts` holds the same figures and draws to them.
ART_SECONDS = 1.4
ART_SIZE = (3700, 2160)
ART_PLATE = (3700, 1080, 0, 0)
ART_LOCKUP = (1600, 1080, 0, 1080)
ART_GLINT = (900, 1080, 1700, 1080)
# How far a layer is from the middle, u running -1 to 1: slow while it covers the picture,
# fast on the way in and out.
ART_DRIFT, ART_SWEEP = 220, 2620
# Half the time between two frames, as a film camera's shutter is open.
SHUTTER = 0.5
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

    @property
    def art(self) -> Path | None:
        """Spec 2100: the stinger as still artwork, which is moved here rather than played."""
        drawn = self.stinger is not None and self.stinger.suffix == ".png"
        return self.stinger if drawn else None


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
        art = not near_card and transition.art is not None
        if art:
            # Both moments play on under it, one to its middle and the other from there.
            kind, wanted = "art", ART_SECONDS / 2
            stinger_s = 2 * wanted
            if fps:
                stinger_s = 2 * math.floor(wanted * fps + 1e-6) / fps
        # A part shares itself with the join before it and the one after it.
        seconds = min(wanted, durations[index] * SHARE, durations[index + 1] * SHARE)
        if fps:
            seconds = math.floor(seconds * fps + 1e-6) / fps
        if seconds < MIN_JOIN:
            continue
        joins.append(Join(index, kind, round(seconds, 3), stinger_s if stinger or art else 0.0))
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


def _swept(name: str, frames: int, fps: float, low: float, high: float) -> str:
    """Commands moving a filter's pitch up to `high` in the middle and back down."""
    steps = max(8, frames)
    length = frames / fps
    return ";".join(
        f"{n * length / steps:.4f} {name} frequency "
        f"{low * (high / low) ** math.sin(math.pi * (n + 0.5) / steps) ** 2:.0f}"
        for n in range(steps)
    )


def _whoosh(length: float, fps: float, level: float) -> str:
    """Air moving past from left to right: noise whose pitch rises and falls, no music."""
    frames = max(1, round(length * fps))
    swell = f"pow(sin(PI*min(1,t/{length:.3f})),2)"
    sides = []
    for side, seed, pan in (
        ("l", 7, f"(1.15-0.6*t/{length:.3f})"),
        ("r", 11, f"(0.55+0.6*t/{length:.3f})"),
    ):
        sides.append(
            f"anoisesrc=d={length:.3f}:c=pink:r=48000:a=0.9:s={seed},"
            f"asendcmd=c='{_swept(f'bandpass@{side}', frames, fps, 260, 2600)}',"
            f"bandpass@{side}=f=260:width_type=q:w=0.8,"
            f"volume='{level}*{swell}*{pan}':eval=frame,"
            f"aformat=sample_fmts=fltp:channel_layouts=mono[w{side}]"
        )
    return ";".join(sides) + ";[wl][wr]join=inputs=2:channel_layout=stereo[w]"


def _speeds(places: Callable[[float], float], frames: int) -> list[float]:
    """How much each frame of a layer smears, as the blur's spread in pixels: the way it goes
    while the shutter is open. `places(p)`: where the layer is when `p` of its time has gone."""
    half = SHUTTER / 2
    # An even smear of length L has the spread of a normal one of L / sqrt(12).
    return [
        round(abs(places((n + half) / frames) - places((n - half) / frames)) / math.sqrt(12), 1)
        for n in range(frames)
    ]


def _smear(name: str, speeds: list[float], fps: float) -> str:
    # gblur takes a new strength at every frame, and smears more smoothly than a box blur.
    commands = ";".join(
        f"{max(0.0, (n - 0.5) / fps):.4f} gblur@{name} sigma {speed}"
        for n, speed in enumerate(speeds)
    )
    return f"sendcmd=c='{commands}',gblur@{name}=sigma={speeds[0]}:sigmaV=0:steps=2"


def _whip(join: Join, fps: float, width: int) -> str:
    """The next moment pushes the last off, slow then fast then slow, blurred as it goes."""
    frames = max(1, round(join.seconds * fps))

    def place(p: float) -> float:
        p = min(1.0, max(0.0, p))
        return width * (4 * p**3 if p < 0.5 else 1 - (2 - 2 * p) ** 3 / 2)

    p = f"min(1,(n+0.5)/{frames})"
    at = f"iw/2*if(lt({p},0.5),4*pow({p},3),1-pow(2-2*{p},3)/2)"
    speeds = _speeds(lambda q: place(q + 0.5 / frames), frames)
    return (
        f"[a]format=yuv444p[a4];[b]format=yuv444p[b4];[a4][b4]hstack,"
        f"{_smear('whip', speeds, fps)},crop=w=iw/2:h=ih:x='{at}':y=0,format=yuv420p[v]"
    )


# Limited-range black, where a fade must end.
_BLACK = 16 / 255


def _through(kind: str, seconds: float, out: float, *, leaving: bool) -> str:
    """One side of a dip (eased down to black) or a flash (over-exposed until white)."""
    if leaving:
        p = f"clip((t-{seconds - out:.3f})/{out:.3f},0,1)"
    else:
        p = f"clip(1-t/{seconds:.3f},0,1)"
    if kind == "dip":
        light = f"(1-{p}*{p}*(3-2*{p}))"
        return (
            f"eq=eval=frame:contrast='{light}':brightness='({light}-1)*{0.5 - _BLACK:.4f}'"
            f":saturation='{light}'"
        )
    white = f"pow({p},2)" if not leaving else p
    # Exposure first, so the bright parts burn out before the dark ones do.
    return (
        f"eq=eval=frame:contrast='1+2*{white}':brightness='{white}',"
        f"eq=eval=frame:brightness='{white}':saturation='1-{white}',limiter=min=16:max=235:planes=1"
    )


def _layer(
    box: tuple[int, int, int, int],
    scale: float,
    frames: int,
    fps: float,
    fade: str = "",
    smear: str = "",
) -> str:
    """One piece of the artwork, decoded and sized once and then held for every frame."""
    w, h, x, y = box
    return (
        f"crop={w}:{h}:{x}:{y},scale={round(w * scale)}:{round(h * scale)}:flags=lanczos,"
        f"format=gbrap,loop=loop=-1:size=1:start=0,"
        f"setpts=N/({fps:g}*TB),fps={fps:g},trim=end_frame={frames},setpts=PTS-STARTPTS,"
        f"{fade}premultiply=inplace=1{smear},format=rgba"
    )


def art_arguments(art: Path, stinger_s: float, fps: float, size: tuple[int, int]) -> list[str]:
    """The artwork moving across an empty frame, with the film showing through where it is not:
    made once and laid over every join (no target)."""
    width, height = size
    scale = max(height / 1080, width / 1920)
    frames = max(2, round(stinger_s * fps))

    def place(p: float) -> float:
        u = 2 * p - 1
        return scale * (ART_DRIFT * u + ART_SWEEP * u**3)

    u = f"(2*(n+0.5)/{frames}-1)"
    travel = f"{scale:.4f}*({ART_DRIFT}*{u}+{ART_SWEEP}*pow({u},3))"
    speeds = _speeds(lambda q: place(q + 0.5 / frames), frames)
    fades = (
        f"fade=t=in:st={stinger_s * 0.25:.3f}:d={stinger_s * 0.11:.3f}:alpha=1,"
        f"fade=t=out:st={stinger_s * 0.64:.3f}:d={stinger_s * 0.11:.3f}:alpha=1,"
    )
    glint = f"(W-w)/2+{scale:.4f}*3400*{u}"
    showing = f"between(n,{round(frames * 0.31)},{round(frames * 0.69)})"
    smear = "," + _smear("plate", speeds, fps)
    graph = (
        f"[1:v]split=3[p][l][g];"
        f"[p]{_layer(ART_PLATE, scale, frames, fps, smear=smear)}[plate];"
        f"[l]{_layer(ART_LOCKUP, scale, frames, fps, fades)}[lockup];"
        f"[g]{_layer(ART_GLINT, scale, frames, fps)}[glint];"
        f"[0:v]format=rgba[empty];"
        f"[empty][plate]overlay=x='(W-w)/2+{travel}':y='(H-h)/2':{_OVER}[s1];"
        f"[s1][glint]overlay=x='{glint}':y='(H-h)/2':enable='{showing}':{_OVER}[s2];"
        f"[s2][lockup]overlay=x='(W-w)/2+0.12*{travel}':y='(H-h)/2':{_OVER},format=bgra[v]"
    )
    return [
        "-f", "lavfi", "-i", f"color=c=black@0:s={width}x{height}:r={fps:g},format=rgba",
        "-i", str(art), "-filter_complex", graph,
        "-map", "[v]", "-frames:v", str(frames), "-c:v", "ffv1",
    ]  # fmt: skip


# Packed RGB: with planar RGB this filter takes 16 levels off whatever a layer covers, clear or
# not (seen on ffmpeg 9.1), which showed as upright seams on the film.
_OVER = "format=rgb:alpha=premultiplied:eof_action=pass"


def _art(join: Join, fps: float) -> str:
    """The moving artwork over the two moments, which change places underneath it."""
    frames = max(2, round(join.stinger_s * fps))
    middle = frames // 2
    return (
        # A moment too short to reach the middle holds its last (or first) picture there.
        f"[a]tpad=stop=-1:stop_mode=clone,trim=end_frame={middle},setpts=PTS-STARTPTS[a1];"
        f"[b]tpad=start={max(0, frames - middle - round(join.seconds * fps))}:start_mode=clone,"
        f"trim=end_frame={frames - middle},setpts=PTS-STARTPTS[b1];"
        f"[a1][b1]concat=n=2:v=1:a=0,fps={fps:g},"
        f"scale=in_color_matrix=bt709:in_range=tv,format=rgb24[under];"
        f"[2:v]format=rgba[over];[under][over]overlay={_OVER},"
        f"scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]"
    )


def _crossed(d: float, length: float) -> str:
    """The end of one part's sound and the start of the next's, crossing at equal power; where
    they do not overlap (under a stinger) each is only faded where it meets the other."""
    late = max(0, round((length - d) * 1000))
    fade = min(d, 0.3) if length >= 2 * d - 0.001 else d
    cut = f"apad,atrim=end={d:.3f},asetpts=PTS-STARTPTS"
    return (
        f"[0:a]{cut},afade=t=out:st={d - fade:.3f}:d={fade:.3f}:curve=qsin[x];"
        f"[1:a]{cut},afade=t=in:st=0:d={fade:.3f}:curve=qsin,adelay={late}:all=1[y];"
    )


def joint_arguments(
    before: Path,
    before_s: float,
    after: Path,
    join: Join,
    stinger: Path | None,
    *,
    fps: float,
    size: tuple[int, int] = (1920, 1080),
) -> list[str]:
    """ffmpeg inputs and filters for one join (no output options or target)."""
    d, length = join.seconds, join.length
    # Half a frame early: a time that falls a hair after its frame would skip that frame.
    inputs = ["-ss", f"{max(0.0, before_s - d - 0.5 / fps):.4f}", "-i", str(before)]
    inputs += ["-t", f"{d:.3f}", "-i", str(after)]
    # Owner report 2026-12-16: ffmpeg 7.1 (the hosted images) refuses an xfade input with
    # no constant frame rate, and settb leaves it unknown; `fps` last sets it again.
    fit = f"settb=AVTB,setpts=PTS-STARTPTS,fps={fps:g}"
    whoosh = f"apad,atrim=end={length:.3f}[au]"
    if join.kind in _THROUGH:
        out = min(_THROUGH[join.kind], d)
        graph = (
            f"[0:v]{fit}[a0];[1:v]{fit}[b0];"
            f"[a0]{_through(join.kind, d, out, leaving=True)}[a];"
            f"[b0]{_through(join.kind, d, out, leaving=False)}[b];"
            f"[a][b]concat=n=2:v=1:a=0,fps={fps:g},format=yuv420p[v];"
            f"[0:a]apad,atrim=end={d:.3f},asetpts=PTS-STARTPTS,"
            f"afade=t=out:st={d - out:.3f}:d={out:.3f}:curve=qsin[x];"
            f"[1:a]apad,atrim=end={d:.3f},asetpts=PTS-STARTPTS,"
            f"afade=t=in:st=0:d={d:.3f}:curve=qsin[y];"
            f"[x][y]concat=n=2:v=0:a=1,{whoosh}"
        )
    elif join.kind == "art" and stinger is not None:
        inputs += ["-i", str(stinger)]
        graph = (
            f"[0:v]{fit}[a];[1:v]{fit}[b];{_art(join, fps)};"
            f"{_crossed(d, length)}{_whoosh(length, fps, 0.9)};"
            f"[x][y][w]amix=inputs=3:duration=longest:normalize=0,alimiter=limit=0.95:level=0,"
            f"{whoosh}"
        )
    elif join.stinger_s and stinger is not None:
        inputs += ["-t", f"{length:.3f}", "-i", str(stinger)]
        graph = (
            f"[0:v]{fit}[a];[1:v]{fit}[b];[2:v]{fit}[s];"
            f"[a][s]{_xfade(join.kind, d, 0)}[as];"
            f"[as][b]{_xfade(join.kind, d, length - d)},format=yuv420p[v];"
            f"{_crossed(d, length)}{_whoosh(length, fps, 0.9)};"
            f"[x][y][w]amix=inputs=3:duration=longest:normalize=0,alimiter=limit=0.95:level=0,"
            f"{whoosh}"
        )
    elif join.kind == "slideleft":
        graph = (
            f"[0:v]{fit}[a];[1:v]{fit}[b];{_whip(join, fps, size[0])};"
            f"{_crossed(d, length)}{_whoosh(length, fps, 0.5)};"
            f"[x][y][w]amix=inputs=3:duration=longest:normalize=0,alimiter=limit=0.95:level=0,"
            f"{whoosh}"
        )
    else:
        graph = (
            f"[0:v]{fit}[a];[1:v]{fit}[b];"
            f"[a][b]{_xfade(join.kind, d, 0)},format=yuv420p[v];"
            f"{_crossed(d, length)}[x][y]amix=inputs=2:duration=longest:normalize=0,{whoosh}"
        )
    return [
        *inputs, "-filter_complex", graph,
        "-map", "[v]", "-map", "[au]", "-frames:v", str(max(1, round(length * fps))),
    ]  # fmt: skip


def body_arguments(part: Path, start: float, frames: int, fps: float) -> list[str]:
    """One part less the frames its joins take, audio cut to the video's length."""
    length = frames / fps
    return [
        # Half a frame early, as in `joint_arguments`, so no frame is played twice or missed.
        "-ss", f"{max(0.0, start - 0.5 / fps):.4f}", "-i", str(part),
        "-map", "0:v:0", "-map", "0:a:0",
        "-vf", f"setpts=PTS-STARTPTS,fps={fps:g}",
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
    size: tuple[int, int] = (1920, 1080),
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
            arguments = joint_arguments(
                part, length, parts[index + 1], join, stinger, fps=fps, size=size
            )
            jobs.append((target, [*arguments, *encode, str(target)]))
    return jobs


Runner = Callable[[list[str]], bool]
