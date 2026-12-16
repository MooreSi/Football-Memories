"""Spec 1350 (owner request 2026-12-16): the club crest in the top-right corner of a
reel's footage, like a TV channel's logo. The browser draws the crest as a PNG; the
helper lays it over every moment, never over a title card or the stinger.
Synthetic video and fakes only; no Hudl, no Veo."""

import base64
import shutil
import subprocess
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.connectors.hudl_batch import CardStore, assemble_reel
from app.connectors.hudl_companion import create_companion
from tests.connectors.test_hudl_batch import ORIGIN, _card, _connection, _wait
from tests.connectors.test_veo_playback import IDENTITY, FakeMedia
from tests.connectors.test_veo_reels import _ready, _seed_download, match_video  # noqa: F401

W, H = 640, 360


def _ff(*arguments: str) -> None:
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *arguments], check=True)


def _green_clip(path: Path, seconds: int = 3) -> Path:
    _ff(
        "-f", "lavfi", "-i", f"color=c=green:size={W}x{H}:rate=25",
        "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000",
        "-t", str(seconds), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac",
        str(path),
    )  # fmt: skip
    return path


def _bug_png(path: Path) -> Path:
    """Red on the right half, fully transparent on the left half (2:1)."""
    _ff(
        "-f", "lavfi", "-i", "color=c=red:size=100x100",
        "-vf", "format=rgba,pad=200:100:100:0:color=black@0",
        "-frames:v", "1", str(path),
    )  # fmt: skip
    return path


def _pixel(video: Path, seconds: float, x: int, y: int) -> tuple[int, int, int]:
    done = subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-ss", str(seconds),
            "-i", str(video), "-frames:v", "1",
            "-vf", f"crop=1:1:{x}:{y},format=rgb24", "-f", "rawvideo", "-",
        ],
        capture_output=True, check=True,
    )  # fmt: skip
    r, g, b = done.stdout[:3]
    return r, g, b


def _red(p: tuple[int, int, int]) -> bool:
    return p[0] > 170 and p[1] < 90 and p[2] < 90


def _green(p: tuple[int, int, int]) -> bool:
    return p[1] > 90 and p[0] < 60 and p[2] < 60


def test_the_crest_sits_top_right_over_the_footage_and_not_over_the_cards(tmp_path):
    card = _card(tmp_path / "card.mp4", f"{W}x{H}", 1)
    clip = _green_clip(tmp_path / "clip.mp4")
    output = tmp_path / "reel.mp4"
    assemble_reel([card, clip, card], output, cards={card}, bug=_bug_png(tmp_path / "bug.png"))
    # The crest's red half sits in the top-right corner, inset from both edges.
    corner = (W - int(H * 0.07), int(H * 0.08))
    assert _red(_pixel(output, 2.5, *corner))
    # Its transparent half lets the footage through; the rest of the frame is untouched.
    assert _green(_pixel(output, 2.5, W - int(H * 0.22), int(H * 0.08)))
    assert _green(_pixel(output, 2.5, W // 2, H // 2))
    assert _green(_pixel(output, 2.5, W - 2, 2))  # not flush with the edge
    # The title cards stay clean.
    assert not _red(_pixel(output, 0.5, *corner))
    assert not _red(_pixel(output, 4.5, *corner))


def test_without_a_crest_the_footage_is_untouched(tmp_path):
    clip = _green_clip(tmp_path / "clip.mp4")
    output = tmp_path / "reel.mp4"
    assemble_reel([clip], output)
    assert _green(_pixel(output, 1.5, W - int(H * 0.07), int(H * 0.08)))


def test_the_card_store_keeps_crest_images_apart_from_title_card_videos(tmp_path):
    store = CardStore(tmp_path / "cards")
    png = _bug_png(tmp_path / "bug.png").read_bytes()
    bug = store.save(png)
    assert store.image(bug).read_bytes() == png and store.image(bug).suffix == ".png"
    # A crest image is never played as a title card, nor a video used as the crest.
    assert not store.path(bug).exists()
    video = store.save(_card(tmp_path / "c.mp4").read_bytes())
    assert not store.image(video).exists()
    store.discard([bug, video])
    assert not store.image(bug).exists() and not store.path(video).exists()


def test_the_card_route_takes_a_crest_png(tmp_path):
    app = create_companion(tmp_path / "inbox")
    png = _bug_png(tmp_path / "bug.png").read_bytes()
    with TestClient(app, base_url="http://127.0.0.1:8766") as client:
        body = {"data": base64.b64encode(png).decode()}
        r = client.post("/reel/cards", json=body, headers=ORIGIN)
        assert r.status_code == 200
        assert app.state.account.cards.image(r.json()["card_id"]).is_file()


@pytest.mark.parametrize("per_match", [False, True])
def test_a_hudl_reel_passes_the_crest_to_the_join_and_removes_it_after(
    tmp_path, tiny_video, per_match
):
    connection = _connection(tmp_path)
    cards = CardStore(tmp_path / "cards")
    connection.cards = cards
    bug = cards.save(_bug_png(tmp_path / "bug.png").read_bytes())
    bug_path = cards.image(bug)
    seen: list[object] = []

    def prepare(identity):
        connection._stream_id, connection._stream_match = f"s-{identity}", identity
        connection._stream_playlist = "#EXTM3U\n"

    def fake_export(playlist, fetch, selected, output, *, combined, match_title, progress):
        target = output / f"{selected[0]['id']}.mp4"
        shutil.copyfile(tiny_video, target)
        return target

    def fake_assemble(parts, output, **kwargs):
        seen.append(kwargs.get("bug"))
        shutil.copyfile(tiny_video, output)

    with (
        patch.object(connection, "_prepare_stream", side_effect=prepare),
        patch.object(connection, "_pause", lambda: None),
        patch("app.connectors.hudl_exports.export_from_segments", side_effect=fake_export),
        patch("app.connectors.hudl_batch.assemble_reel", side_effect=fake_assemble),
    ):
        connection.start_batch(
            [{"match_id": "m1", "moment_ids": ["a"]}, {"match_id": "m2", "codes": ["Sam Example"]}],
            combined=True,
            reel={"name": "R", "per_match": per_match, "bug_card": bug},
        )
        _wait(connection)
    connection._executor.shutdown()
    assert connection.status()["state"] == "done", connection.status()["message"]
    assert seen == ([bug_path, bug_path] if per_match else [bug_path])
    assert not bug_path.exists()


def test_the_batch_route_accepts_a_crest(tmp_path):
    app = create_companion(tmp_path / "inbox")
    app.state.catalogue.replace(
        [{"id": "m1", "title": "U11 v A", "url": "https://www.hudl.com/watch/video/m1"}]
    )
    with (
        TestClient(app, base_url="http://127.0.0.1:8766") as client,
        patch.object(app.state.account, "start_batch") as start,
    ):
        ok = client.post(
            "/account/batch",
            json={
                "items": [{"match_id": "m1", "codes": ["X"]}],
                "combined": True,
                "reel": {"name": "R", "bug_card": "b" * 24},
            },
            headers=ORIGIN,
        )
        assert ok.status_code == 202, ok.text
    assert start.call_args.kwargs["reel"]["bug_card"] == "b" * 24


def test_a_veo_reel_passes_the_crest_to_the_join_and_removes_it_after(
    tmp_path: Path,
    match_video: Path,  # noqa: F811
) -> None:
    media = FakeMedia()
    veo, _, _, folder, index = _ready(tmp_path, media)
    _seed_download(veo, folder, index, match_video)
    bug = veo.cards.save(_bug_png(tmp_path / "bug.png").read_bytes())
    bug_path = veo.cards.image(bug)
    seen: list[object] = []

    def fake_assemble(parts, output, **kwargs):  # noqa: ANN001, ANN003, ANN202
        seen.append(kwargs.get("bug"))
        output.write_bytes(match_video.read_bytes())

    with patch("app.connectors.veo._reels.assemble_reel", side_effect=fake_assemble):
        veo.start("reel", IDENTITY, name="R", reel={"moment_ids": ["h-1"], "bug_card": bug})
    assert veo.status()["state"] == "done", veo.status()["message"]
    assert seen == [bug_path]
    assert not bug_path.exists()


def test_the_veo_reel_action_passes_the_crest(tmp_path: Path) -> None:
    from tests.connectors.test_veo_routes import APP, SECRET, FakeStore, ReelConnection

    app = create_companion(tmp_path / "out")
    store = FakeStore()
    store.saved.append(("parent@example.test", SECRET))
    app.state.veo_store, app.state.veo = store, ReelConnection()
    client = TestClient(app, base_url="http://127.0.0.1:8766")
    body = {"action": "reel", "match_id": "veo-a", "moment_ids": ["h1"], "bug_card": "b" * 24}
    assert client.post("/veo/action", json=body, headers=APP).status_code == 202
    assert app.state.veo.reels[0][2]["bug_card"] == "b" * 24
