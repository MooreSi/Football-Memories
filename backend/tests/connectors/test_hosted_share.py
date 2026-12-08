"""Spec 1170 (owner request 2026-12-08): the admin's hosted library can save downloads to the
owner's network share. The gateway mounts one host folder into that library's capture
container only and names it in FM_SHARE_FOLDER; the page can pick it or the library's own
storage, never any other path. No Hudl requests; tmp folders only."""

import base64
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ORIGIN = {"Origin": "http://127.0.0.1:8765"}


@pytest.fixture
def hosted(monkeypatch: pytest.MonkeyPatch) -> None:
    import app.connectors.hudl_keychain as store

    monkeypatch.setattr(store, "_CAPTURE_KEY", None)
    monkeypatch.setenv("FM_HOSTED", "1")
    monkeypatch.setenv("FM_CAPTURE_KEY", base64.b64encode(b"k" * 32).decode())


@pytest.fixture
def share(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    folder = tmp_path / "share"
    folder.mkdir()
    monkeypatch.setenv("FM_SHARE_FOLDER", str(folder))
    monkeypatch.setenv("FM_SHARE_LABEL", "/Volumes/SMB_Share/Football")
    return folder


def _companion(tmp_path: Path):  # type: ignore[no-untyped-def]
    from app.connectors.hudl_companion import create_companion

    inbox = tmp_path / "data" / "inbox"
    inbox.mkdir(parents=True, exist_ok=True)
    app = create_companion(inbox)
    return app, inbox, TestClient(app, base_url="http://127.0.0.1:8766")


def _folder(client: TestClient, action: str):  # type: ignore[no-untyped-def]
    return client.post("/downloads/folder", headers=ORIGIN, json={"action": action})


def test_hosted_library_offers_the_mounted_share(tmp_path: Path, hosted: None, share: Path) -> None:
    app, inbox, client = _companion(tmp_path)
    with client:
        data = client.get("/downloads", headers=ORIGIN).json()
    assert data["is_default"] is True
    assert data["share"] == {
        "folder": str(share.resolve()),
        "label": "/Volumes/SMB_Share/Football",
        "available": True,
        "in_use": False,
    }


def test_choosing_the_share_sends_new_downloads_there_and_survives_restart(
    tmp_path: Path, hosted: None, share: Path
) -> None:
    app, inbox, client = _companion(tmp_path)
    with client:
        r = _folder(client, "share")
    assert r.status_code == 200
    assert r.json()["share"]["in_use"] is True
    assert app.state.downloads.folder == share.resolve()
    assert app.state.account.output == share.resolve()
    assert app.state.capture.output == share.resolve()
    again, _inbox, client2 = _companion(tmp_path)
    assert again.state.downloads.folder == share.resolve()
    with client2:
        back = _folder(client2, "reset")
    assert back.json()["is_default"] is True
    assert again.state.account.output == inbox.resolve()


def test_hosted_never_opens_a_folder_picker(tmp_path: Path, hosted: None, share: Path) -> None:
    app, inbox, client = _companion(tmp_path)
    with client:
        r = _folder(client, "choose")
    assert r.status_code == 404
    assert app.state.downloads.folder == inbox.resolve()


def test_without_a_mounted_share_the_folder_route_stays_absent(
    tmp_path: Path, hosted: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("FM_SHARE_FOLDER", raising=False)
    app, inbox, client = _companion(tmp_path)
    with client:
        assert _folder(client, "share").status_code == 404
        assert client.get("/downloads", headers=ORIGIN).json()["share"] is None


def test_a_share_that_is_not_mounted_is_refused_and_reported(
    tmp_path: Path, hosted: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("FM_SHARE_FOLDER", str(tmp_path / "not-mounted"))
    app, inbox, client = _companion(tmp_path)
    with client:
        r = _folder(client, "share")
        data = client.get("/downloads", headers=ORIGIN).json()
    assert r.status_code == 400
    assert app.state.downloads.folder == inbox.resolve()
    assert data["share"]["available"] is False


def test_a_chosen_share_that_disappears_is_reported_not_hidden(
    tmp_path: Path, hosted: None, share: Path
) -> None:
    app, inbox, client = _companion(tmp_path)
    with client:
        _folder(client, "share")
    share.rmdir()  # the network share is not mounted when the library restarts
    again, _inbox, client2 = _companion(tmp_path)
    with client2:
        data = client2.get("/downloads", headers=ORIGIN).json()
    assert data["folder"] == str(inbox.resolve())
    assert data["saved_unavailable"] is True


def test_the_storage_limit_does_not_count_the_owners_share(
    tmp_path: Path, hosted: None, share: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("FM_QUOTA_BYTES", "1000")
    (share / "big.mp4").write_bytes(b"x" * 2000)
    app, inbox, client = _companion(tmp_path)
    with client:
        _folder(client, "share")
        r = client.post(
            "/account/action", headers=ORIGIN, json={"action": "download", "match_id": "m"}
        )
    assert r.status_code != 409


def test_the_storage_limit_still_applies_to_library_storage(
    tmp_path: Path, hosted: None, share: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Negative control."""
    monkeypatch.setenv("FM_QUOTA_BYTES", "1000")
    app, inbox, client = _companion(tmp_path)
    (inbox / "big.mp4").write_bytes(b"x" * 2000)
    with client:
        r = client.post(
            "/account/action", headers=ORIGIN, json={"action": "download", "match_id": "m"}
        )
    assert r.status_code == 409


def test_deleting_from_the_share_keeps_the_file_on_the_share(
    tmp_path: Path, hosted: None, share: Path
) -> None:
    """A rename into the container's own Trash would cross drives and fail."""
    app, inbox, client = _companion(tmp_path)
    (share / "game.mp4").write_bytes(b"video")
    with client:
        _folder(client, "share")
        r = client.post("/downloads/delete", headers=ORIGIN, json={"name": "game.mp4"})
    assert r.status_code == 200
    assert not (share / "game.mp4").exists()
    assert (share / "Football Memories Trash" / "game.mp4").read_bytes() == b"video"


def test_the_owner_install_has_no_share_option(
    tmp_path: Path, share: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The owner's own app picks folders in Finder; FM_SHARE_FOLDER means nothing there."""
    monkeypatch.delenv("FM_HOSTED", raising=False)
    app, inbox, client = _companion(tmp_path)
    with client:
        assert _folder(client, "share").status_code == 400
        assert client.get("/downloads", headers=ORIGIN).json()["share"] is None
    assert app.state.downloads.folder == inbox.resolve()


# --- the shared download list -------------------------------------------------------------


def _entry(file: str, created: float) -> dict[str, object]:
    return {
        "kind": "match",
        "match_id": "m-" + file,
        "matches": ["m-" + file],
        "title": file,
        "file": file,
        "moment_count": 0,
        "codes": [],
        "combined": False,
        "created": created,
    }


def test_a_chosen_folder_lists_downloads_another_install_saved_there(tmp_path: Path) -> None:
    """Owner: the admin library lists every download in the folder, as the owner's app does.
    The owner's app records its downloads in the folder's own list, which any install
    using that folder reads."""
    from app.connectors.hudl_index import SHARED_INDEX, DownloadIndex

    folder = tmp_path / "share"
    (folder / "reels").mkdir(parents=True)
    (folder / "a.mp4").write_bytes(b"a")
    (folder / "reels" / "b.mp4").write_bytes(b"bb")
    owner = DownloadIndex(tmp_path / "owner" / "downloads-index.json")
    owner.record("match", "m1", "A", folder / "a.mp4", folder, [], shared=True)
    owner.record("reel", None, "B", folder / "reels" / "b.mp4", folder, [], shared=True)
    admin = DownloadIndex(tmp_path / "admin" / "downloads-index.json")
    assert sorted(e["file"] for e in admin.entries(folder, shared=True)) == ["a.mp4", "reels/b.mp4"]
    assert admin.entries(folder, shared=False) == []  # library storage keeps its own list
    assert (folder / SHARED_INDEX).is_file()


def test_publish_copies_earlier_downloads_into_the_folders_list(tmp_path: Path) -> None:
    from app.connectors.hudl_index import SHARED_INDEX, DownloadIndex

    folder = tmp_path / "share"
    folder.mkdir()
    (folder / "old.mp4").write_bytes(b"o")
    local = tmp_path / "owner" / "downloads-index.json"
    local.parent.mkdir()
    local.write_text(json.dumps([_entry("old.mp4", 1.0), _entry("gone.mp4", 2.0)]))
    DownloadIndex(local).publish(folder)
    listed = json.loads((folder / SHARED_INDEX).read_text())
    assert [e["file"] for e in listed] == ["old.mp4"]  # only files that are really there
    admin = DownloadIndex(tmp_path / "admin" / "downloads-index.json")
    assert [e["file"] for e in admin.entries(folder, shared=True)] == ["old.mp4"]


def test_publish_keeps_what_another_install_already_listed(tmp_path: Path) -> None:
    from app.connectors.hudl_index import SHARED_INDEX, DownloadIndex

    folder = tmp_path / "share"
    folder.mkdir()
    for name in ("mine.mp4", "theirs.mp4"):
        (folder / name).write_bytes(b"v")
    (folder / SHARED_INDEX).write_text(json.dumps([_entry("theirs.mp4", 5.0)]))
    local = tmp_path / "owner" / "downloads-index.json"
    local.parent.mkdir()
    local.write_text(json.dumps([_entry("mine.mp4", 1.0)]))
    DownloadIndex(local).publish(folder)
    listed = json.loads((folder / SHARED_INDEX).read_text())
    assert sorted(e["file"] for e in listed) == ["mine.mp4", "theirs.mp4"]


def test_a_broken_folder_list_never_stops_a_download_being_recorded(tmp_path: Path) -> None:
    from app.connectors.hudl_index import SHARED_INDEX, DownloadIndex

    folder = tmp_path / "share"
    folder.mkdir()
    (folder / SHARED_INDEX).mkdir()  # cannot be read or replaced
    (folder / "a.mp4").write_bytes(b"a")
    index = DownloadIndex(tmp_path / "own" / "downloads-index.json")
    index.record("match", "m1", "A", folder / "a.mp4", folder, [], shared=True)
    assert [e["file"] for e in index.entries(folder, shared=True)] == ["a.mp4"]


def test_the_folders_list_cannot_point_outside_the_folder(tmp_path: Path) -> None:
    from app.connectors.hudl_index import SHARED_INDEX, DownloadIndex

    folder = tmp_path / "share"
    folder.mkdir()
    (tmp_path / "secret.mp4").write_bytes(b"s")
    (folder / SHARED_INDEX).write_text(
        json.dumps([_entry("../secret.mp4", 1.0), _entry("/etc/passwd", 1.0), "junk"])
    )
    index = DownloadIndex(tmp_path / "own" / "downloads-index.json")
    assert index.entries(folder, shared=True) == []


def test_the_companion_reads_the_folders_list_only_for_a_chosen_folder(
    tmp_path: Path, hosted: None, share: Path
) -> None:
    from app.connectors.hudl_index import SHARED_INDEX

    (share / "a.mp4").write_bytes(b"a")
    (share / SHARED_INDEX).write_text(json.dumps([_entry("a.mp4", 1.0)]))
    app, inbox, client = _companion(tmp_path)
    with client:
        before = client.get("/downloads/index", headers=ORIGIN).json()
        _folder(client, "share")
        after = client.get("/downloads/index", headers=ORIGIN).json()
    assert before == []
    assert [e["file"] for e in after] == ["a.mp4"]
