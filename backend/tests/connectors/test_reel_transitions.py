"""Spec 1310 (owner request 2026-12-15): broadcast transitions between highlight-reel parts.

Real ffmpeg on tiny synthetic media; never real footage."""

import json
import subprocess
from pathlib import Path

import pytest

from app.connectors.hudl_batch import assemble_reel
from app.connectors.reel_transitions import (
    Join,
    Transition,
    plan,
    reel_length,
    transition_from,
)


def _colour(path: Path, colour: str, seconds: float, size: str = "320x240") -> Path:
    """A silent single-colour clip, like a browser-recorded card or stinger."""
    subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
            "-f", "lavfi", "-i", f"color=c={colour}:size={size}:rate=30",
            "-t", str(seconds), "-c:v", "libx264", "-pix_fmt", "yuv420p", str(path),
        ],
        check=True,
    )  # fmt: skip
    return path


def _streams(path: Path) -> dict[str, float]:
    done = subprocess.run(
        ["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", str(path)],
        capture_output=True, text=True, check=True,
    )  # fmt: skip
    return {s["codec_type"]: float(s["duration"]) for s in json.loads(done.stdout)["streams"]}


def _pixel(path: Path, at: float) -> tuple[int, int, int]:
    raw = subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-ss", f"{at:.3f}", "-i", str(path),
            "-frames:v", "1", "-vf", "crop=2:2:iw/2:ih/2", "-f", "rawvideo", "-pix_fmt", "rgb24",
            "-",
        ],
        capture_output=True, check=True,
    ).stdout  # fmt: skip
    return raw[0], raw[1], raw[2]


def test_a_straight_cut_or_an_unknown_style_is_no_transition():
    assert transition_from(None) is None
    assert transition_from({"style": "cut"}) is None
    assert transition_from({"style": "explode"}) is None
    assert transition_from({"style": "dip"}) == Transition("dip")
    # Only the broadcast style keeps its stinger.
    assert transition_from({"style": "flash"}, Path("s.mp4")) == Transition("flash")
    assert transition_from({"style": "stinger"}, Path("s.mp4")) == Transition(
        "stinger", Path("s.mp4")
    )


def test_joins_between_moments_use_the_style_and_next_to_cards_a_crossfade():
    joins = plan([1, 4, 3, 1], [True, False, False, True], Transition("dip"))
    assert joins == [Join(0, "fade", 0.333), Join(1, "fadeblack", 0.5), Join(2, "fade", 0.333)]
    # A one-second card gives at most a third of itself to a join.
    assert reel_length([1, 4, 3, 1], joins) == pytest.approx(9 - 0.333 - 0.5 - 0.333)


def test_a_stinger_plays_between_two_moments_but_not_next_to_a_card():
    joins = plan(
        [4, 3, 2], [False, False, True], Transition("stinger", Path("s.mp4")), stinger_s=1.2
    )
    assert joins == [Join(0, "diagonal", 0.3, 1.2), Join(1, "fade", 0.4)]
    assert reel_length([4, 3, 2], joins) == pytest.approx(9 - 0.6 + 1.2 - 0.4)


def test_the_broadcast_style_without_its_stinger_still_wipes():
    assert plan([4, 3], [False, False], Transition("stinger")) == [Join(0, "diagonal", 0.4)]


def test_with_a_frame_rate_every_join_is_whole_frames():
    joins = plan([1, 4, 3], [True, False, False], Transition("dip"), fps=25)
    assert joins == [Join(0, "fade", 0.32), Join(1, "fadeblack", 0.48)]


def test_a_very_short_part_is_joined_by_a_straight_cut():
    assert plan([0.2, 4], [False, False], Transition("slide")) == []


@pytest.mark.parametrize("style", ["dip", "flash", "slide", "stinger"])
def test_each_style_renders_a_reel_of_the_planned_length_without_drift(
    style, tiny_video, other_tiny_video, tmp_path
):
    card = _colour(tmp_path / "card.mp4", "navy", 1)
    output = tmp_path / "reel.mp4"
    assemble_reel(
        [card, tiny_video, other_tiny_video, card],
        output,
        cards={card},
        transition=Transition(style),
    )
    # Whole frames at the clips' 25 fps: a card join is 8 frames, each style its own.
    between = {"dip": 0.48, "flash": 0.28, "slide": 0.44, "stinger": 0.4}[style]
    expected = 1 + 4 + 3 + 1 - 0.32 - between - 0.32
    streams = _streams(output)
    assert streams["video"] == pytest.approx(expected, abs=0.05)
    assert streams["audio"] == pytest.approx(streams["video"], abs=0.1)


def test_the_stinger_fills_the_screen_between_two_moments(tiny_video, other_tiny_video, tmp_path):
    stinger = _colour(tmp_path / "stinger.mp4", "magenta", 1.2, "640x360")
    output = tmp_path / "reel.mp4"
    assemble_reel(
        [tiny_video, other_tiny_video],
        output,
        cards={stinger},
        transition=Transition("stinger", stinger),
    )
    streams = _streams(output)
    assert streams["video"] == pytest.approx(4 + 3 - 0.6 + 1.2, abs=0.05)
    assert streams["audio"] == pytest.approx(streams["video"], abs=0.1)

    # The stinger's middle: 4 - 0.3 into the reel, plus half its 1.2 s.
    def stinger_at(at: float) -> bool:
        red, green, blue = _pixel(output, at)
        return red > 200 and green < 80 and blue > 200

    assert stinger_at(4 - 0.3 + 0.6)
    # The moments either side are the clips themselves, not the stinger.
    assert not stinger_at(1.0) and not stinger_at(6.5)


def test_a_reel_without_a_transition_is_joined_as_before(tiny_video, other_tiny_video, tmp_path):
    output = tmp_path / "reel.mp4"
    assemble_reel([tiny_video, other_tiny_video], output, transition=None)
    assert _streams(output)["video"] == pytest.approx(7, abs=0.05)
