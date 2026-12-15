"""Spec 1310 (owner request 2026-12-15): a reel's transition reaches the join, Hudl reels
keep each moment as its own part so transitions fall between moments, and the stinger card
is removed once used. Fakes and synthetic video only; no Hudl, no Veo."""

import shutil
from pathlib import Path
from unittest.mock import patch

import pytest

from app.connectors.hudl_batch import CardStore
from app.connectors.reel_transitions import Transition
from tests.connectors.test_hudl_batch import _card, _connection, _wait
from tests.connectors.test_veo_playback import IDENTITY, FakeMedia
from tests.connectors.test_veo_reels import _ready, _seed_download, match_video  # noqa: F401


@pytest.mark.parametrize("per_match", [False, True])
def test_a_hudl_reel_with_a_transition_joins_every_moment_through_it(
    tmp_path, tiny_video, per_match
):
    connection = _connection(tmp_path)
    cards = CardStore(tmp_path / "cards")
    connection.cards = cards
    stinger = cards.save(_card(tmp_path / "stinger.mp4").read_bytes())
    stinger_path = cards.path(stinger)
    seen: list[tuple[list[str], object]] = []
    cut_into: list[Path] = []

    def prepare(identity):
        connection._stream_id, connection._stream_match = f"s-{identity}", identity
        connection._stream_playlist = "#EXTM3U\n"

    def fake_cut(playlist, fetch, selected, folder, *, progress):
        cut_into.append(folder)
        clips = []
        for moment in selected:
            clip = folder / f"{moment['id']}.mp4"
            shutil.copyfile(tiny_video, clip)
            clips.append(clip)
        return clips

    def fake_assemble(parts, output, **kwargs):
        seen.append(([p.name for p in parts], kwargs.get("transition")))
        shutil.copyfile(tiny_video, output)

    with (
        patch.object(connection, "_prepare_stream", side_effect=prepare),
        patch.object(connection, "_pause", lambda: None),
        patch("app.connectors.hudl_exports.cut_from_segments", side_effect=fake_cut),
        patch(
            "app.connectors.hudl_exports.export_from_segments",
            side_effect=AssertionError("a transition reel cuts each moment"),
        ),
        patch("app.connectors.hudl_batch.assemble_reel", side_effect=fake_assemble),
    ):
        connection.start_batch(
            [
                {"match_id": "m1", "moment_ids": ["a", "b"]},
                {"match_id": "m2", "codes": ["Sam Example"]},
            ],
            combined=True,
            reel={
                "name": "R",
                "opening_card": None,
                "closing_card": None,
                "per_match": per_match,
                "transition": {"style": "stinger", "stinger_card": stinger},
            },
        )
        _wait(connection)
    connection._executor.shutdown()
    assert connection.status()["state"] == "done", connection.status()["message"]
    expected = Transition("stinger", stinger_path)
    if per_match:
        assert seen == [(["a.mp4", "b.mp4"], expected), (["c.mp4"], expected)]
    else:
        assert seen == [(["a.mp4", "b.mp4", "c.mp4"], expected)]
    # Each match's moments are cut into a folder of their own (segment names repeat).
    assert len(set(cut_into)) == 2
    assert not stinger_path.exists()


def test_a_hudl_reel_without_a_transition_keeps_the_combined_export(tmp_path, tiny_video):
    connection = _connection(tmp_path)
    connection.cards = CardStore(tmp_path / "cards")
    seen: list[object] = []

    def prepare(identity):
        connection._stream_id, connection._stream_match = f"s-{identity}", identity
        connection._stream_playlist = "#EXTM3U\n"

    def fake_export(playlist, fetch, selected, output, *, combined, match_title, progress):
        target = output / f"{selected[0]['id']}.mp4"
        shutil.copyfile(tiny_video, target)
        return target

    def fake_assemble(parts, output, **kwargs):
        seen.append(kwargs.get("transition"))
        shutil.copyfile(tiny_video, output)

    with (
        patch.object(connection, "_prepare_stream", side_effect=prepare),
        patch.object(connection, "_pause", lambda: None),
        patch("app.connectors.hudl_exports.export_from_segments", side_effect=fake_export),
        patch("app.connectors.hudl_batch.assemble_reel", side_effect=fake_assemble),
    ):
        connection.start_batch(
            [{"match_id": "m1", "moment_ids": ["a"]}],
            combined=True,
            reel={"name": "R", "transition": {"style": "cut"}},
        )
        _wait(connection)
    connection._executor.shutdown()
    assert connection.status()["state"] == "done", connection.status()["message"]
    assert seen == [None]


def test_a_veo_reel_passes_its_transition_and_removes_the_stinger(
    tmp_path: Path,
    match_video: Path,  # noqa: F811
) -> None:
    media = FakeMedia()
    veo, _, _, folder, index = _ready(tmp_path, media)
    _seed_download(veo, folder, index, match_video)
    stinger = veo.cards.save(_card(tmp_path / "stinger.mp4").read_bytes())
    stinger_path = veo.cards.path(stinger)
    seen: list[object] = []

    def fake_assemble(parts, output, **kwargs):  # noqa: ANN001, ANN003, ANN202
        seen.append(kwargs.get("transition"))
        output.write_bytes(match_video.read_bytes())

    with patch("app.connectors.veo._reels.assemble_reel", side_effect=fake_assemble):
        veo.start(
            "reel",
            IDENTITY,
            name="R",
            reel={
                "moment_ids": ["h-1", "h-2"],
                "transition": {"style": "stinger", "stinger_card": stinger},
            },
        )
    assert veo.status()["state"] == "done", veo.status()["message"]
    assert seen == [Transition("stinger", stinger_path)]
    assert not stinger_path.exists()


def test_the_helper_routes_accept_and_forward_a_transition(tmp_path):
    from fastapi.testclient import TestClient

    from app.connectors.hudl_companion import create_companion
    from tests.connectors.test_hudl_batch import ORIGIN

    app = create_companion(tmp_path / "inbox")
    app.state.catalogue.replace(
        [{"id": "m1", "title": "U11 v A", "url": "https://www.hudl.com/watch/video/m1"}]
    )
    chosen = {"style": "stinger", "stinger_card": "abcdefghijklmnopqrstuv"}
    with TestClient(app, base_url="http://127.0.0.1:8766") as client:
        with patch.object(app.state.account, "start_batch") as start:
            ok = client.post(
                "/account/batch",
                json={
                    "items": [{"match_id": "m1", "codes": ["X"]}],
                    "combined": True,
                    "reel": {"name": "R", "transition": chosen},
                },
                headers=ORIGIN,
            )
            assert ok.status_code == 202, ok.text
            assert start.call_args.kwargs["reel"]["transition"] == chosen
            bad = client.post(
                "/account/batch",
                json={
                    "items": [{"match_id": "m1", "codes": ["X"]}],
                    "reel": {"name": "R", "transition": {"style": "explode"}},
                },
                headers=ORIGIN,
            )
            assert bad.status_code == 400  # the helper reports any invalid request as 400
        app.state.veo_configured = True
        with patch.object(app.state.veo, "start") as start:
            ok = client.post(
                "/veo/action",
                json={
                    "action": "reel",
                    "match_id": "v1",
                    "moment_ids": ["h-1"],
                    "transition": {"style": "dip"},
                },
                headers=ORIGIN,
            )
            assert ok.status_code == 202, ok.text
            assert start.call_args.kwargs["reel"]["transition"] == {
                "style": "dip",
                "stinger_card": None,
            }
    app.state.account._executor.shutdown()
