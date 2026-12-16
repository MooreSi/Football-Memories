"""Owner report 2026-12-16: "A reel transition could not be encoded; nothing was saved" on
the admin library, with every style. The capture image's ffmpeg (Debian 7.1) refuses an
xfade whose inputs have no constant frame rate, and `settb=AVTB` leaves it unknown ("current
rate of 1/0 is invalid"). The Mac's ffmpeg 9.1 accepts it, so the real-ffmpeg transition
tests here passed. Every video stream into an xfade now has its frame rate set."""

import re
from pathlib import Path

import pytest

from app.connectors.reel_transitions import Join, joint_arguments, pieces


def _video_chains(arguments: list[str]) -> dict[str, str]:
    graph = arguments[arguments.index("-filter_complex") + 1]
    return dict(re.findall(r"\[(\d+:v)\]([^\[;]*)\[", graph))


@pytest.mark.parametrize(
    ("join", "stinger", "inputs"),
    [
        (Join(0, "fade", 0.4), None, {"0:v", "1:v"}),
        (Join(0, "diagonal", 0.3, stinger_s=1.2), Path("stinger.webm"), {"0:v", "1:v", "2:v"}),
    ],
)
def test_every_video_into_a_transition_has_a_constant_frame_rate(join, stinger, inputs):
    arguments = joint_arguments(Path("a.mp4"), 5.0, Path("b.mp4"), join, stinger, fps=25.0)
    chains = _video_chains(arguments)
    assert set(chains) == inputs
    for name, chain in chains.items():
        # Last in the chain: settb/setpts after it would make the rate unknown again.
        assert chain.endswith("fps=25"), (name, chain)


def test_the_rate_is_the_reels_own(tmp_path):
    jobs = pieces(
        [tmp_path / "a.mp4", tmp_path / "b.mp4"],
        [5.0, 5.0],
        [Join(0, "fade", 0.4)],
        None,
        tmp_path,
        [],
        29.97,
    )
    join = next(arguments for target, arguments in jobs if target.name.endswith("-b.mp4"))
    assert all(chain.endswith("fps=29.97") for chain in _video_chains(join).values())


def test_the_check_finds_a_chain_without_a_rate():
    # Negative control for the helper above: the graph as it was before the fix fails it.
    graph = "[0:v]settb=AVTB,setpts=PTS-STARTPTS[a];[1:v]settb=AVTB,setpts=PTS-STARTPTS[b]"
    chains = _video_chains(["-filter_complex", graph])
    assert set(chains) == {"0:v", "1:v"}
    assert not any(chain.endswith("fps=25") for chain in chains.values())
