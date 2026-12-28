"""Spec 1930: a hosted library with only Veo permission reaches only /veo routes, so what it saved
from Veo is listed and served there. Nothing of Hudl's is, and no file the list does not name."""

import zipfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.connectors.hudl_companion import create_companion
from tests.connectors.test_hudl_batch import ORIGIN

MOMENT = [{"category": "GOAL"}]


@pytest.fixture
def helper(tmp_path: Path):
    app = create_companion(tmp_path / "inbox")
    root = app.state.downloads.folder
    index = app.state.account.index

    def save(kind: str, name: str, *matches: str) -> None:
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"film")
        index.record(kind, matches[0], "Westfield", path, root, MOMENT, matches=list(matches))

    save("match", "Westfield.mp4", "veo-1")
    save("reel", "reels/Two games.mp4", "veo-1", "veo-2")
    save("match", "hudl-9.mp4", "9")
    save("reel", "reels/Both.mp4", "veo-1", "9")
    (root / "reels" / "Unlisted.mp4").write_bytes(b"film")
    with TestClient(app, base_url="http://127.0.0.1:8766") as client:
        yield client, app
    app.state.account._executor.shutdown()


def test_the_list_holds_what_came_from_veo_and_nothing_of_hudls(helper) -> None:
    client, app = helper
    rows = client.get("/veo/downloads/index", headers=ORIGIN).json()
    assert {r["file"] for r in rows} == {"Westfield.mp4", "reels/Two games.mp4"}
    base = f"http://127.0.0.1:8766/veo/files/{app.state.file_scope}/"
    assert {r["url"] for r in rows} == {base + "Westfield.mp4", base + "reels/Two%20games.mp4"}
    everything = client.get("/downloads/index", headers=ORIGIN).json()
    assert len(everything) == 4  # the check above could have found Hudl's


def test_each_listed_file_is_served_and_no_other(helper) -> None:
    client, app = helper
    base = f"/veo/files/{app.state.file_scope}"
    for name in ("Westfield.mp4", "reels/Two games.mp4"):
        assert client.get(f"{base}/{name}", headers=ORIGIN).content == b"film"
    for name in ("hudl-9.mp4", "reels/Both.mp4", "reels/Unlisted.mp4", "reels/..%2FWestfield.mp4"):
        assert client.get(f"{base}/{name}", headers=ORIGIN).status_code == 400, name
    assert client.get("/veo/files/old-scope/Westfield.mp4", headers=ORIGIN).status_code == 400


def test_a_link_put_in_a_listed_files_place_is_not_followed(helper, tmp_path: Path) -> None:
    client, app = helper
    secret = tmp_path / "elsewhere.mp4"
    secret.write_bytes(b"private")
    listed = app.state.downloads.folder / "Westfield.mp4"
    listed.unlink()
    listed.symlink_to(secret)
    answer = client.get(f"/veo/files/{app.state.file_scope}/Westfield.mp4", headers=ORIGIN)
    assert answer.status_code == 400


def test_a_saved_zip_plays_clip_by_clip_and_a_hudl_one_does_not(helper) -> None:
    client, app = helper
    root = app.state.downloads.folder
    for name, match in (("moments/Clips.zip", "veo-1"), ("moments/Hudl.zip", "9")):
        (root / "moments").mkdir(exist_ok=True)
        with zipfile.ZipFile(root / name, "w") as archive:
            archive.writestr("01 Goal.mp4", b"goal")
        app.state.account.index.record("moments", match, "Westfield", root / name, root, MOMENT)
    rows = client.get(
        "/veo/downloads/members", params={"file": "moments/Clips.zip"}, headers=ORIGIN
    ).json()
    assert [r["name"] for r in rows] == ["01 Goal.mp4"]
    assert "/veo/files/" in rows[0]["url"]
    assert client.get(rows[0]["url"], headers=ORIGIN).content == b"goal"
    refused = client.get(
        "/veo/downloads/members", params={"file": "moments/Hudl.zip"}, headers=ORIGIN
    )
    assert refused.status_code == 400


def test_delete_moves_a_veo_file_to_the_trash_and_leaves_every_other(helper, monkeypatch) -> None:
    client, app = helper
    root, asked = app.state.downloads.folder, []
    monkeypatch.setattr(
        app.state.downloads, "trash_download", lambda file, listed: asked.append((file, listed))
    )
    url = "/veo/downloads/remove"
    for name in ("hudl-9.mp4", "reels/Both.mp4", "reels/Unlisted.mp4", "../outside.mp4"):
        assert client.post(url, json={"file": name}, headers=ORIGIN).status_code == 400, name
    assert asked == []
    monkeypatch.setattr(app.state.veo, "status", lambda: {"busy": True, "state": "working"})
    assert client.post(url, json={"file": "Westfield.mp4"}, headers=ORIGIN).status_code == 400
    monkeypatch.setattr(app.state.veo, "status", lambda: {"busy": False, "state": "ready"})
    assert client.post(url, json={"file": "Westfield.mp4"}, headers=ORIGIN).status_code == 200
    assert [a[0] for a in asked] == ["Westfield.mp4"] and "hudl-9.mp4" not in asked[0][1]
    assert (root / "hudl-9.mp4").is_file()
