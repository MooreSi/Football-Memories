# ruff: noqa: F811  (pytest fixtures imported from test_veo_reels are parameters here)
"""Spec 1850 (owner request 2026-12-27): a reel of the moments this app's own analysis found in a
Veo match. Veo's cache has never heard of them, so the request says where each one is and the
helper cuts it from the same Veo match. Fakes and synthetic video only; no Veo."""

from pathlib import Path
from unittest.mock import patch

import pytest

from app.connectors.veo._connection import VeoConnection
from app.services.media import probe
from tests.connectors.test_veo_multi_match_reel import SECOND, _two_matches
from tests.connectors.test_veo_playback import IDENTITY, FakeMedia
from tests.connectors.test_veo_reels import _ready, _seed_download, match_video  # noqa: F401


def _clip(name: str, at: float, length: float = 2.0) -> dict[str, object]:
    return {"id": name, "category": "RCW SHOT", "time_s": at, "duration_s": length}


def _cuts(veo: VeoConnection, reel: dict[str, object]) -> list[tuple[float, float]]:
    """Where in the match each highlight was cut from, and how long it is."""
    from app.connectors.veo import _reels

    real, seen = _reels._cut, []

    def cut(source, start, length, target, progress=None):  # noqa: ANN001, ANN202
        seen.append((start, length))
        return real(source, start, length, target, progress)

    with patch.object(_reels, "_cut", side_effect=cut):
        veo.start("reel", IDENTITY, name="App reel", reel=reel)
    return sorted(seen)


def test_moments_veo_never_had_are_cut_where_the_request_says(
    tmp_path: Path, match_video: Path
) -> None:
    veo, _, _, folder, index = _ready(tmp_path, FakeMedia())
    _seed_download(veo, folder, index, match_video)
    cuts = _cuts(veo, {"moment_ids": [], "clips": [_clip("app-2", 9), _clip("app-1", 3, 4)]})
    assert veo.status()["state"] == "done", veo.status()["message"]
    assert cuts == [(3.0, 4.0), (9.0, 2.0)]
    output = folder / veo.status()["filename"]
    assert probe(output).duration_s == pytest.approx(6, abs=0.5)
    made = [e for e in index.entries(folder) if e["kind"] == "reel"]
    assert [e["match_id"] for e in made] == [IDENTITY]


def test_veo_highlights_and_app_moments_of_one_match_join_in_match_order(
    tmp_path: Path, match_video: Path
) -> None:
    veo, _, _, folder, index = _ready(tmp_path, FakeMedia())
    _seed_download(veo, folder, index, match_video)
    cuts = _cuts(veo, {"moment_ids": ["h-2"], "clips": [_clip("app-1", 3)]})
    assert cuts == [(3.0, 2.0), (10.0, 4.0)]


def test_a_reel_of_several_matches_takes_each_ones_app_moments(
    tmp_path: Path, match_video: Path
) -> None:
    veo, *_ = _two_matches(tmp_path, match_video)
    cuts = _cuts(
        veo,
        {
            "matches": [
                {"match_id": IDENTITY, "moment_ids": [], "clips": [_clip("app-1", 1)]},
                {"match_id": SECOND, "moment_ids": ["s-1"]},
            ]
        },
    )
    assert veo.status()["message"] == "Highlight reel ready: 2 highlights from 2 matches."
    assert cuts == [(1.0, 2.0), (4.0, 3.0)]


def test_more_app_moments_than_a_reel_takes_saves_nothing(
    tmp_path: Path, match_video: Path
) -> None:
    veo, _, _, folder, index = _ready(tmp_path, FakeMedia())
    _seed_download(veo, folder, index, match_video)
    too_many = [_clip(f"app-{n}", n / 20) for n in range(151)]
    assert _cuts(veo, {"moment_ids": [], "clips": too_many}) == []
    assert "at most 150" in veo.status()["message"]


def test_the_helper_route_takes_app_moments_and_refuses_nonsense(tmp_path: Path) -> None:
    from fastapi.testclient import TestClient

    from app.connectors.hudl_companion import create_companion
    from tests.connectors.test_hudl_batch import ORIGIN

    app = create_companion(tmp_path / "inbox")
    with TestClient(app, base_url="http://127.0.0.1:8766") as client:
        app.state.veo_configured = True

        def post(body: dict[str, object]) -> int:
            answer = client.post("/veo/action", json={"action": "reel", **body}, headers=ORIGIN)
            return answer.status_code

        with patch.object(app.state.veo, "start") as start:
            assert post({"match_id": "v1", "clips": [_clip("app-1", 3)]}) == 202
            assert start.call_args.kwargs["reel"]["clips"] == [_clip("app-1", 3)]
            several = [
                {"match_id": "v1", "clips": [_clip("app-1", 3)]},
                {"match_id": "v2", "moment_ids": ["b"]},
            ]
            assert post({"matches": several}) == 202
            sent = start.call_args.kwargs["reel"]["matches"]
            assert sent[0]["clips"] == [_clip("app-1", 3)] and "clips" not in sent[1]
            start.reset_mock()
            for bad in (_clip("a", -1), _clip("a", 3, 0), _clip("a", 3, 9999), _clip("", 3)):
                assert post({"match_id": "v1", "clips": [bad]}) in (400, 422)
            assert post({"match_id": "v1", "clips": []}) == 400  # nothing chosen at all
            assert post({"matches": [{"match_id": "v1", "moment_ids": []}]}) == 400
            assert not start.called
            # Spec 1850: 150 moments of each of several matches is far more than a small request.
            long = [_clip(f"aaaaaaaa-moment-shot-{n}-{n * 10.5}", n) for n in range(150)]
            assert (
                post({"matches": [{"match_id": f"v{n}", "clips": long} for n in range(8)]}) == 202
            )
    app.state.account._executor.shutdown()


def test_a_library_with_only_veo_uploads_its_cards_and_saves_its_reel_the_veo_way(
    tmp_path: Path, match_video: Path
) -> None:
    """A hosted library whose person confirmed Veo and not Hudl reaches only /veo routes, so
    title cards and the finished reel have one each. Only the reel just made is served."""
    import base64

    from fastapi.testclient import TestClient

    from app.connectors.hudl_companion import create_companion
    from tests.connectors.test_hudl_batch import ORIGIN

    app = create_companion(tmp_path / "inbox")
    with TestClient(app, base_url="http://127.0.0.1:8766") as client:
        data = base64.b64encode(match_video.read_bytes()).decode()
        saved = client.post("/veo/reel/cards", json={"data": data}, headers=ORIGIN)
        assert saved.status_code == 200, saved.text
        assert app.state.veo.cards.path(saved.json()["card_id"]).is_file()
        damaged = client.post("/veo/reel/cards", json={"data": "%%%"}, headers=ORIGIN)
        assert damaged.status_code == 400

        reels = app.state.downloads.folder / "reels"
        reels.mkdir(parents=True)
        for name in ("Mine (ab12cd34).mp4", "Other (ab12cd35).mp4"):
            (reels / name).write_bytes(match_video.read_bytes())
        made = {"state": "done", "filename": "reels/Mine (ab12cd34).mp4"}
        with patch.object(app.state.veo, "status", return_value=made):
            base = f"/veo/files/{app.state.file_scope}/reels"
            assert client.get(f"{base}/Mine (ab12cd34).mp4", headers=ORIGIN).status_code == 200
            assert client.get(f"{base}/Other (ab12cd35).mp4", headers=ORIGIN).status_code == 400
            other = "/veo/files/not-the-scope/reels/Mine (ab12cd34).mp4"
            assert client.get(other, headers=ORIGIN).status_code == 400
    app.state.account._executor.shutdown()
