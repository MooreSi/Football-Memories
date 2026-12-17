# ruff: noqa: F811  (pytest fixtures imported from test_veo_reels are parameters here)
"""Spec 1370 (owner request 2026-12-17): one highlight reel from several Veo matches, chosen in
the Reel Studio's picker. Each match is cut in turn (the same reads as a one-match reel) and
the parts join as a Hudl combined reel does: opening, then per match its card, highlights and
stats card, then the closing card. Fakes and synthetic video only; no Veo."""

from pathlib import Path
from unittest.mock import patch

from app.connectors.veo._connection import VeoConnection
from tests.connectors.test_veo_playback import IDENTITY, FakeMedia
from tests.connectors.test_veo_reels import _card, _ready, _seed_download, match_video  # noqa: F401

SECOND = "veo-second-match"


def _two_matches(tmp_path: Path, match_video: Path):  # noqa: ANN202
    media = FakeMedia()
    veo, api, sessions, folder, index = _ready(tmp_path, media)
    library = veo.library()
    first = next(i for i in library if i["id"] == IDENTITY)
    library.append(
        {
            **first,
            "id": SECOND,
            "title": "Riverside v Southgate",
            "moments": [
                {"id": "s-1", "category": "GOAL", "time_s": 4.0, "duration_s": 3.0},
                {"id": "s-2", "category": "SAVE", "time_s": 12.0, "duration_s": 3.0},
            ],
        }
    )
    veo._write(library)
    _seed_download(veo, folder, index, match_video)
    saved = folder / "Riverside v Southgate.mp4"
    saved.write_bytes(match_video.read_bytes())
    index.record("match", SECOND, "Riverside v Southgate", saved, folder, [])
    return veo, api, sessions, folder, index


def _assembled(veo: VeoConnection, match_video: Path, reel: dict) -> list[list[Path]]:  # type: ignore[type-arg]
    seen: list[list[Path]] = []

    def fake_assemble(parts, output, **kwargs):  # noqa: ANN001, ANN003, ANN202
        seen.append(list(parts))
        output.write_bytes(match_video.read_bytes())

    with patch("app.connectors.veo._reels.assemble_reel", side_effect=fake_assemble):
        veo.start("reel", IDENTITY, name="Two matches", reel=reel)
    return seen


def test_a_reel_joins_several_veo_matches_each_with_its_own_cards(
    tmp_path: Path, match_video: Path
) -> None:
    veo, api, sessions, folder, index = _two_matches(tmp_path, match_video)
    opening, card_1, stats_1, card_2, closing = (_card(veo, tmp_path) for _ in range(5))
    names = {c: veo.cards.path(c).name for c in (opening, card_1, stats_1, card_2, closing)}
    calls, signed_in = len(api.paths), len(sessions)

    seen = _assembled(
        veo,
        match_video,
        {
            "opening_card": opening,
            "closing_card": closing,
            "matches": [
                {
                    "match_id": IDENTITY,
                    "moment_ids": ["h-2", "h-1"],
                    "match_card": card_1,
                    "stats_card": stats_1,
                },
                {"match_id": SECOND, "moment_ids": ["s-1"], "match_card": card_2},
            ],
        },
    )

    status = veo.status()
    assert status["state"] == "done", status["message"]
    assert status["message"] == "Highlight reel ready: 3 highlights from 2 matches."
    parts = [p.name for p in seen[0]]
    assert parts[0] == names[opening]
    assert parts[1] == names[card_1]
    assert [p.startswith("clip-") for p in parts[2:4]] == [True, True]
    assert parts[4] == names[stats_1]
    assert parts[5] == names[card_2]
    assert parts[6].startswith("clip-")
    assert parts[7:] == [names[closing]]
    # Each match's clips are its own highlights: two from the first, one from the second.
    assert len({p.parent for p in seen[0][2:4]}) == 1 and seen[0][6].parent != seen[0][2].parent
    assert (len(api.paths), len(sessions)) == (calls, signed_in)  # both matches were saved
    reels = [e for e in index.entries(folder) if e["kind"] == "reel"]
    assert len(reels) == 1 and reels[0]["matches"] == [IDENTITY, SECOND]
    assert not any(veo.cards.path(c).exists() for c in names)  # every card used once
    assert not list(folder.rglob(".veo-reel-*"))


def test_one_match_veo_no_longer_has_saves_nothing(tmp_path: Path, match_video: Path) -> None:
    veo, _, _, folder, _ = _two_matches(tmp_path, match_video)
    library = veo.library()
    for item in library:
        if item["id"] == SECOND:
            item["available"] = False
    veo._write(library)

    seen = _assembled(
        veo,
        match_video,
        {
            "matches": [
                {"match_id": IDENTITY, "moment_ids": ["h-1"]},
                {"match_id": SECOND, "moment_ids": ["s-1"]},
            ]
        },
    )

    assert veo.status()["state"] == "error"
    assert "Riverside v Southgate" in veo.status()["message"]
    assert seen == []
    assert not list((folder / "reels").glob("*.mp4"))


def test_a_match_with_none_of_its_highlights_known_saves_nothing(
    tmp_path: Path, match_video: Path
) -> None:
    veo, _, _, folder, _ = _two_matches(tmp_path, match_video)

    seen = _assembled(
        veo,
        match_video,
        {
            "matches": [
                {"match_id": IDENTITY, "moment_ids": ["h-1"]},
                {"match_id": SECOND, "moment_ids": ["gone"]},
            ]
        },
    )

    assert veo.status()["state"] == "error"
    assert "Riverside v Southgate" in veo.status()["message"]  # says which match
    assert seen == []
    assert not list((folder / "reels").glob("*.mp4"))


def test_the_helper_route_forwards_several_matches(tmp_path: Path) -> None:
    from fastapi.testclient import TestClient

    from app.connectors.hudl_companion import create_companion
    from tests.connectors.test_hudl_batch import ORIGIN

    app = create_companion(tmp_path / "inbox")
    with TestClient(app, base_url="http://127.0.0.1:8766") as client:
        app.state.veo_configured = True
        with patch.object(app.state.veo, "start") as start:
            ok = client.post(
                "/veo/action",
                json={
                    "action": "reel",
                    "name": "R",
                    "opening_card": "o",
                    "matches": [
                        {"match_id": "v1", "moment_ids": ["a"], "match_card": "c1"},
                        {"match_id": "v2", "moment_ids": ["b", "c"], "stats_card": "s2"},
                    ],
                },
                headers=ORIGIN,
            )
            assert ok.status_code == 202, ok.text
            args, kwargs = start.call_args
            assert args[:2] == ("reel", "v1")
            assert kwargs["reel"]["opening_card"] == "o"
            assert kwargs["reel"]["matches"] == [
                {"match_id": "v1", "moment_ids": ["a"], "match_card": "c1", "stats_card": None},
                {
                    "match_id": "v2",
                    "moment_ids": ["b", "c"],
                    "match_card": None,
                    "stats_card": "s2",
                },
            ]
            empty = client.post(
                "/veo/action",
                json={"action": "reel", "matches": [{"match_id": "v1", "moment_ids": []}]},
                headers=ORIGIN,
            )
            assert empty.status_code == 400
    app.state.account._executor.shutdown()


def test_the_reel_really_encodes_every_match_in_order(tmp_path: Path, match_video: Path) -> None:
    from app.services.media import probe

    veo, _, _, folder, _ = _two_matches(tmp_path, match_video)
    veo.start(
        "reel",
        IDENTITY,
        name="Two matches",
        reel={
            "matches": [
                {"match_id": IDENTITY, "moment_ids": ["h-1", "h-2"]},
                {"match_id": SECOND, "moment_ids": ["s-1"]},
            ]
        },
    )
    status = veo.status()
    assert status["state"] == "done", status["message"]
    info = probe(folder / status["filename"])
    assert info.video_codec == "h264" and info.audio_codec == "aac"
    assert 9.0 < info.duration_s < 11.5  # 3 s + 4 s from the first match, 3 s from the second
