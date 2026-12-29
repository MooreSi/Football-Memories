"""Spec 2100 (owner request 2026-12-29: transitions "for both hudl and veo games ... broadcast
quality"). Real ffmpeg on tiny synthetic media; never real footage.

What made a reel look home-made, each with a test: a frame rate nobody films at, frames
repeated or skipped at a join, cards in another colour range, and a stinger that was a
real-time recording."""

import json
import subprocess
from pathlib import Path

import pytest

from app.connectors.hudl_batch import CardStore, _reel_rate, _standard, assemble_reel
from app.connectors.hudl_capture import CaptureError
from app.connectors.reel_transitions import ART_SECONDS, Join, Transition, plan, reel_length


def _run(*arguments: str) -> bytes:
    return subprocess.run(
        ["ffmpeg", "-v", "error", "-y", *arguments], check=True, capture_output=True
    ).stdout


def _numbered(path: Path, first: int, rate: str = "25", frames: int = 80) -> Path:
    """A clip whose every frame is one step brighter than the last, so each can be told."""
    _run(
        "-f", "lavfi", "-i", f"color=gray:s=320x180:r={rate}",
        "-f", "lavfi", "-i", "sine=r=48000",
        "-frames:v", str(frames), "-shortest",
        "-vf", f"geq=lum='{first}+N':cb=128:cr=128,format=yuv420p",
        "-c:v", "libx264", "-qp", "0", "-c:a", "aac", str(path),
    )  # fmt: skip
    return path


def _brightness(path: Path) -> list[int]:
    """Every frame's luma as it is stored: planar YUV out, since grey would change its range."""
    raw = _run(
        "-i", str(path), "-vf", "scale=2:2:flags=area,format=yuv420p",
        "-fps_mode", "passthrough", "-f", "rawvideo", "-",
    )  # fmt: skip
    return list(raw[::6])


def _stream(path: Path) -> dict[str, str]:
    done = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v", "-show_streams", "-of", "json", path],
        capture_output=True, check=True,
    )  # fmt: skip
    return json.loads(done.stdout)["streams"][0]


def _pixel(path: Path, at: float, x: str = "iw/2", y: str = "ih/2") -> tuple[int, int, int]:
    raw = _run(
        "-ss", f"{at:.3f}", "-i", str(path), "-frames:v", "1", "-vf", f"crop=2:2:{x}:{y}",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
    )  # fmt: skip
    return raw[0], raw[1], raw[2]


def _artwork(path: Path) -> Path:
    """The browser's stinger artwork, plainly: a magenta plate and a white block for the crest."""
    _run(
        "-f", "lavfi", "-i", "color=black@0:s=3700x2160,format=rgba",
        "-vf", "drawbox=x=330:y=0:w=3040:h=1080:color=magenta@1:t=fill:replace=1,"
        "drawbox=x=600:y=1480:w=400:h=300:color=white@1:t=fill:replace=1",
        "-frames:v", "1", str(path),
    )  # fmt: skip
    return path


# --- the reel's frame rate


@pytest.mark.parametrize(
    ("measured", "tolerance", "filmed"),
    [
        (24.3, 0.2, 24000 / 1001 if abs(24.3 - 24000 / 1001) < abs(24.3 - 24) else 24.0),
        (25.0, 0.002, 25.0),
        (29.97, 0.002, 30000 / 1001),
        (48.9, 0.2, 50.0),
        (24.3, 0.002, None),  # a base rate must be one of them
        (90000.0, 0.002, None),  # a container's clock, not a camera
        (None, 0.2, None),
    ],
)
def test_a_measured_rate_is_taken_for_the_one_it_was_filmed_at(measured, tolerance, filmed):
    assert _standard(measured, tolerance) == filmed


def test_a_reel_has_the_rate_most_of_its_moments_were_filmed_at():
    assert _reel_rate([30.0, 25.0, 25.0]) == 25.0
    assert _reel_rate([None, 50.0]) == 50.0
    assert _reel_rate([]) == 25.0


def test_a_clip_whose_average_rate_is_off_still_makes_a_reel_at_the_cameras_rate(tmp_path):
    """The saved Hudl reels ran at 24.3 and 48.9 frames a second: a frame was dropped or
    repeated every second or so, all through."""
    clip = _numbered(tmp_path / "a.mp4", 20)
    # As a cut leaves it: the last frame held on, so the average falls under 25.
    held = tmp_path / "held.mp4"
    _run(
        "-i", str(clip), "-vf", "setpts='if(eq(N,79),PTS+3/25/TB,PTS)'", "-fps_mode", "vfr",
        "-c:v", "libx264", "-qp", "0", "-c:a", "copy", str(held),
    )  # fmt: skip
    top, bottom = map(int, _stream(held)["avg_frame_rate"].split("/"))
    assert top / bottom < 24.7  # the fixture is what it says
    output = tmp_path / "reel.mp4"
    assemble_reel([held, _numbered(tmp_path / "b.mp4", 130)], output, transition=Transition("dip"))
    assert _stream(output)["r_frame_rate"] == "25/1"


# --- every frame once, in order


@pytest.mark.parametrize("style", ["dip", "flash", "slide", "stinger", "art"])
def test_no_frame_is_repeated_or_skipped_either_side_of_a_join(tmp_path, style):
    first, second = _numbered(tmp_path / "a.mp4", 20), _numbered(tmp_path / "b.mp4", 130)
    transition = (
        Transition("stinger", _artwork(tmp_path / "art.png"))
        if style == "art"
        else Transition(style)
    )
    output = tmp_path / "reel.mp4"
    assemble_reel([first, second], output, transition=transition)
    seen = _brightness(output)
    # Clear of the join: 0.7 s from each side at the most.
    clear = 80 - 20
    assert [b - a for a, b in zip(seen[: clear - 1], seen[1:clear], strict=True)] == [1] * (
        clear - 1
    )
    tail = seen[-clear:]
    assert [b - a for a, b in zip(tail, tail[1:], strict=False)] == [1] * (clear - 1)
    assert (seen[0], seen[-1]) == (20, 130 + 79)


# --- colour


def test_a_browser_card_is_brought_to_the_footages_colours(tmp_path):
    """Chrome records cards with full-range colour, footage is limited: joined as they were,
    one of the two has its blacks and whites wrong."""
    clip = _numbered(tmp_path / "a.mp4", 100)
    card = tmp_path / "card.webm"
    _run(
        "-f", "lavfi", "-i", "color=white:s=320x180:r=30", "-t", "1",
        "-vf", "scale=out_color_matrix=bt709:out_range=pc,format=yuv420p",
        "-c:v", "libvpx-vp9", "-color_range", "pc", "-colorspace", "bt709", str(card),
    )  # fmt: skip
    assert _stream(card)["color_range"] == "pc"  # the fixture is what it says
    output = tmp_path / "reel.mp4"
    assemble_reel([card, clip], output, cards={card}, transition=Transition("dip"))
    made = _stream(output)
    assert (made["color_range"], made["color_space"]) == ("tv", "bt709")
    assert _brightness(output)[5] == pytest.approx(235, abs=2)  # white where TV puts it, not 255


# --- the drawn stinger


def test_drawn_artwork_plays_over_both_moments_and_not_beside_a_card():
    drawn = Transition("stinger", Path("art.png"))
    joins = plan([1, 4, 3], [True, False, False], drawn, fps=25)
    assert joins == [Join(0, "fade", 0.32), Join(1, "art", 0.68, 1.36)]
    # The moments play on underneath, so the reel is not lengthened by it.
    assert reel_length([1, 4, 3], joins) == pytest.approx(8 - 0.32)
    assert Transition("stinger", Path("old.webm")).art is None


@pytest.fixture
def drawn_reel(tmp_path: Path) -> Path:
    for name, colour in (("green", "green"), ("blue", "blue")):
        _run(
            "-f", "lavfi", "-i", f"color={colour}:s=640x360:r=25", "-f", "lavfi", "-i",
            "sine=r=48000", "-t", "3", "-c:v", "libx264", "-c:a", "aac",
            str(tmp_path / f"{name}.mp4"),
        )  # fmt: skip
    output = tmp_path / "reel.mp4"
    assemble_reel(
        [tmp_path / "green.mp4", tmp_path / "blue.mp4"],
        output,
        transition=Transition("stinger", _artwork(tmp_path / "art.png")),
    )
    return output


def test_the_drawn_stinger_covers_the_change_and_leaves_the_film_alone(drawn_reel):
    # Its middle is the join: the plate fills the frame, with the crest on it.
    assert min(_pixel(drawn_reel, 3.0)) > 200
    for x, y in (("4", "4"), ("iw-6", "ih-6"), ("4", "ih-6"), ("iw-6", "4")):
        red, green, blue = _pixel(drawn_reel, 3.0, x, y)
        assert red > 200 and green < 60 and blue > 200, (x, y)
    # On its way in the plate has the left and the film still has the right, no darker for the
    # layers lying over it (ffmpeg's planar overlay took 16 levels off).
    early = 3 - ART_SECONDS / 2 + 0.12
    alone, under = _pixel(drawn_reel, 1.0, "iw-6"), _pixel(drawn_reel, early, "iw-6")
    assert all(abs(a - b) <= 3 for a, b in zip(alone, under, strict=True))
    # On its way out the next moment is already behind it.
    alone, under = _pixel(drawn_reel, 5.0, "4"), _pixel(drawn_reel, 6 - early, "4")
    assert all(abs(a - b) <= 3 for a, b in zip(alone, under, strict=True))


def test_the_drawn_stinger_keeps_the_reels_length_and_its_sound_in_step(drawn_reel):
    done = subprocess.run(
        ["ffprobe", "-v", "error", "-show_streams", "-of", "json", drawn_reel],
        capture_output=True, check=True,
    )  # fmt: skip
    lengths = {s["codec_type"]: float(s["duration"]) for s in json.loads(done.stdout)["streams"]}
    assert lengths["video"] == pytest.approx(6, abs=0.05)
    assert lengths["audio"] == pytest.approx(lengths["video"], abs=0.1)


def test_a_moment_too_short_for_the_stinger_holds_its_picture(tmp_path):
    long, short = _numbered(tmp_path / "a.mp4", 20), _numbered(tmp_path / "b.mp4", 130, frames=20)
    output = tmp_path / "reel.mp4"
    art = Transition("stinger", _artwork(tmp_path / "art.png"))
    assemble_reel([long, short, long], output, transition=art)
    assert float(_stream(output)["duration"]) > 80 * 2 / 25
    assert _brightness(output)[-1] == 20 + 79


# --- what may be uploaded as one


def test_a_stinger_is_a_picture_or_a_recording_and_a_card_is_never_a_picture(tmp_path):
    store = CardStore(tmp_path / "cards")
    picture = store.save(_artwork(tmp_path / "art.png").read_bytes())
    recording = store.save(b"\x1a\x45\xdf\xa3" + b"0" * 32)
    assert store.stinger(picture).suffix == ".png"
    assert store.stinger(recording).suffix == ".webm"
    assert not store.path(picture).is_file()
    with pytest.raises(CaptureError):
        store.stinger("../../etc/passwd")
