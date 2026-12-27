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


def _pixel(path: Path, at: float, where: str = "2:2:iw/2:ih/2") -> tuple[int, int, int]:
    raw = subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-ss", f"{at:.3f}", "-i", str(path),
            "-frames:v", "1", "-vf", f"crop={where}", "-f", "rawvideo", "-pix_fmt", "rgb24",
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


def test_the_chosen_style_plays_at_every_join_title_cards_included():
    """Owner request 2026-12-27 (spec 1850): only the stinger could be seen. A reel with one
    moment between title cards never showed its style at all, so every join has it now."""
    joins = plan([1, 4, 3, 1], [True, False, False, True], Transition("dip"))
    assert joins == [
        Join(0, "dip", 0.333),
        Join(1, "dip", 0.4),
        Join(2, "dip", 0.333),
    ]
    # Out through black and in again: nothing overlaps, so the reel keeps its length.
    assert reel_length([1, 4, 3, 1], joins) == pytest.approx(9)
    slide = plan([4, 3, 4], [True, False, False], Transition("slide"))
    assert slide == [Join(0, "slideleft", 0.5), Join(1, "slideleft", 0.5)]
    assert reel_length([4, 3, 4], slide) == pytest.approx(11 - 1)


def test_a_stinger_plays_between_two_moments_but_not_next_to_a_card():
    joins = plan(
        [4, 3, 2], [False, False, True], Transition("stinger", Path("s.mp4")), stinger_s=1.2
    )
    assert joins == [Join(0, "diagonal", 0.3, 1.2), Join(1, "fade", 0.4)]
    assert reel_length([4, 3, 2], joins) == pytest.approx(9 - 0.6 + 1.2 - 0.4)


def test_the_broadcast_style_without_its_stinger_still_wipes():
    assert plan([4, 3], [False, False], Transition("stinger")) == [Join(0, "diagonal", 0.4)]


def test_with_a_frame_rate_every_join_is_whole_frames():
    joins = plan([1, 4, 3], [True, False, False], Transition("slide"), fps=25)
    assert joins == [Join(0, "slideleft", 0.32), Join(1, "slideleft", 0.48)]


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
    # Whole frames at the clips' 25 fps. A dip and a flash overlap nothing.
    overlap = {"dip": 0, "flash": 0, "slide": 0.32 + 0.48 + 0.32, "stinger": 0.32 + 0.4 + 0.32}
    expected = 1 + 4 + 3 + 1 - overlap[style]
    streams = _streams(output)
    assert streams["video"] == pytest.approx(expected, abs=0.05)
    assert streams["audio"] == pytest.approx(streams["video"], abs=0.1)


def _two_colours(tmp_path: Path, style: str) -> Path:
    """A red moment, then a blue one: each join's picture can be read off one pixel."""
    red = _colour(tmp_path / "red.mp4", "red", 3)
    blue = _colour(tmp_path / "blue.mp4", "blue", 3)
    output = tmp_path / f"{style}.mp4"
    assemble_reel([red, blue], output, cards={red, blue}, transition=Transition(style))
    return output


def _dark(p: tuple[int, int, int]) -> bool:
    return max(p) < 40


def _white(p: tuple[int, int, int]) -> bool:
    return min(p) > 200


def test_a_dip_goes_all_the_way_to_black_and_back(tmp_path):
    output = _two_colours(tmp_path, "dip")
    assert _dark(_pixel(output, 2.98)) and _dark(_pixel(output, 3.02))
    # Half way down and half way up are half lit: a fade each side, not a cut.
    assert 60 < _pixel(output, 2.8)[0] < 200
    assert 60 < _pixel(output, 3.2)[2] < 200


def test_a_flash_goes_white_fast_and_clears_slowly(tmp_path):
    output = _two_colours(tmp_path, "flash")
    assert _white(_pixel(output, 3.02))
    before, after = _pixel(output, 2.8), _pixel(output, 3.2)
    assert before[0] > 200 and before[1] < 60  # still the first moment
    assert after[2] > 200 and 40 < after[1] < 200  # the second, washed out


def test_a_slide_pushes_the_last_moment_off(tmp_path):
    """The old slide was a soft wipe that looked like a dissolve on real footage."""
    output = _two_colours(tmp_path, "slide")
    left = _pixel(output, 2.75, "2:2:iw/4:ih/2")
    right = _pixel(output, 2.75, "2:2:iw*3/4:ih/2")
    assert left[0] > 200 and left[2] < 60
    assert right[2] > 200 and right[0] < 60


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
