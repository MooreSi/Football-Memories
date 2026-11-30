from pathlib import Path
from unittest.mock import patch

import pytest

from app.connectors.hudl_account import Catalogue, Credentials, extract_matches
from app.connectors.hudl_capture import CaptureError
from app.connectors.hudl_keychain import Keychain


def test_credentials_repr_never_exposes_secret() -> None:
    secret = "FAKE_SECRET_42"  # noqa: S105 (synthetic leak detector)
    credentials = Credentials("parent@example.test", secret)
    assert secret in credentials.password.get_secret_value()
    assert secret not in repr(credentials)
    assert "parent@example.test" not in repr(credentials)


def test_match_catalogue_accepts_only_served_hudl_match_links() -> None:
    links = [
        {"href": "/watch/video/synthetic-a", "text": "Team A vs Team B"},
        {"href": "https://www.hudl.com/watch/video/synthetic-a", "text": "duplicate"},
        {"href": "https://evil.test/watch/video/synthetic-b", "text": "bad"},
        {"href": "/watch/video/synthetic-c?token=FAKE_SECRET", "text": "bad"},
    ]
    assert extract_matches(links) == [
        {
            "id": "synthetic-a",
            "title": "Team A vs Team B",
            "url": "https://www.hudl.com/watch/video/synthetic-a",
        }
    ]


def test_catalogue_cache_excludes_extra_response_fields(tmp_path: Path) -> None:
    catalogue = Catalogue(tmp_path)
    catalogue.replace(
        [
            {
                "id": "synthetic-a",
                "title": "Team A vs B",
                "url": "https://www.hudl.com/watch/video/synthetic-a",
                "cookie": "FAKE_SECRET",
            }
        ]
    )
    assert "FAKE_SECRET" not in next(tmp_path.glob("*.json")).read_text()
    assert Catalogue(tmp_path).items()[0]["title"] == "Team A vs B"


def test_keychain_sends_password_on_stdin_never_argv(tmp_path: Path) -> None:
    keychain = Keychain(tmp_path)
    with (
        patch.object(keychain, "_executable", return_value=Path("/synthetic/keychain")),
        patch("app.connectors.hudl_keychain.subprocess.run") as execute,
    ):
        execute.return_value.returncode = 0
        keychain.save(Credentials("parent@example.test", "FAKE_SECRET"))
    args, kwargs = execute.call_args
    assert "FAKE_SECRET" not in repr(args)
    assert b"FAKE_SECRET" in kwargs["input"]
    assert kwargs["capture_output"] is True


def test_keychain_errors_do_not_echo_secret(tmp_path: Path) -> None:
    keychain = Keychain(tmp_path)
    with (
        patch.object(keychain, "_executable", return_value=Path("/synthetic/keychain")),
        patch(
            "app.connectors.hudl_keychain.subprocess.run", side_effect=RuntimeError("FAKE_SECRET")
        ),
        pytest.raises(CaptureError, match="Keychain") as error,
    ):
        keychain.save(Credentials("parent@example.test", "FAKE_SECRET"))
    assert "FAKE_SECRET" not in str(error.value)


def test_authentication_stops_at_visible_verification_without_submitting() -> None:
    from unittest.mock import MagicMock

    from app.connectors.hudl_browser import authenticate

    page = MagicMock()
    page.locator.return_value.count.return_value = 1
    page.locator.return_value.first.is_visible.return_value = True
    with pytest.raises(CaptureError, match="verification"):
        authenticate(page, Credentials("parent@example.test", "FAKE_SECRET"))
    page.get_by_role.assert_not_called()


def test_stream_rejects_expired_resource_scope_before_fetch(tmp_path: Path) -> None:
    from unittest.mock import MagicMock

    from app.connectors.hudl_browser import BrowserConnection

    connection = BrowserConnection(MagicMock(), MagicMock(), tmp_path)
    connection._stream_id = "current-stream"
    connection._assets = {"0": "https://video.hudl.com/synthetic?token=FAKE_SECRET"}
    with patch("app.connectors.hudl_browser._account.fetch_media") as fetch:
        with pytest.raises(CaptureError, match="expired") as error:
            connection._resource("previous-stream", "0")
        fetch.assert_not_called()
    assert "FAKE_SECRET" not in str(error.value)
    connection._executor.shutdown()


def test_library_response_reads_only_video_item_identity_and_title() -> None:
    from app.connectors.hudl_account import library_matches

    payload = {
        "data": {
            "library": {
                "edges": [
                    {
                        "node": {
                            "__typename": "VideoItem",
                            "id": "synthetic-a",
                            "title": "Team A vs B",
                            "playbackUrl": "https://video.hudl.com/master?token=FAKE_SECRET",
                        }
                    },
                    {
                        "node": {
                            "__typename": "PlaylistItem",
                            "id": "playlist-a",
                            "title": "Playlist",
                        }
                    },
                ]
            }
        }
    }
    assert library_matches(payload) == [
        {
            "id": "synthetic-a",
            "title": "Team A vs B",
            "url": "https://www.hudl.com/watch/video/synthetic-a",
        }
    ]


def test_prepared_stream_playlist_contains_only_local_opaque_resources(tmp_path: Path) -> None:
    from unittest.mock import MagicMock

    from app.connectors.hudl_browser import BrowserConnection

    connection = BrowserConnection(MagicMock(), MagicMock(), tmp_path)
    observation = MagicMock()
    observation.master.return_value = "https://video.hudl.com/master.m3u8?token=FAKE_SECRET"
    master = b"#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=100,RESOLUTION=960x540\nchild.m3u8\n"
    media = b"#EXTM3U\n#EXT-X-TARGETDURATION:4\n#EXTINF:4,\npart.ts\n#EXT-X-ENDLIST\n"
    with (
        patch.object(connection, "_observe", return_value=observation),
        patch("app.connectors.hudl_browser._account.fetch_media", side_effect=[master, media]),
    ):
        connection._prepare_stream("synthetic-a")
    playlist, kind = connection._resource(connection._stream_id, "playlist.m3u8")
    assert kind == "application/vnd.apple.mpegurl"
    assert b"/stream/" in playlist
    assert b"hudl.com" not in playlist
    assert b"FAKE_SECRET" not in playlist
    assert connection.status()["stream_url"].startswith("http://127.0.0.1:8766/stream/")
    connection._executor.shutdown()


def test_a_stream_whose_codecs_hudl_named_is_served_behind_a_master_playlist_naming_them(
    tmp_path: Path,
) -> None:
    """iOS decides what it can decode from the master playlist; a bare HEVC media playlist
    left an iPhone fetching its first segment again and again (30 Nov 2026)."""
    from unittest.mock import MagicMock

    from app.connectors.hudl_browser import BrowserConnection

    connection = BrowserConnection(MagicMock(), MagicMock(), tmp_path)
    observation = MagicMock()
    observation.master.return_value = "https://video.hudl.com/master.m3u8?token=FAKE_SECRET"
    master = (
        b"#EXTM3U\n"
        b'#EXT-X-STREAM-INF:BANDWIDTH=6005952,RESOLUTION=1920x1080,CODECS="hvc1.1.6.L150,mp4a.40.2"\n'
        b"child.m3u8?token=FAKE_SECRET\n"
    )
    media = (
        b'#EXTM3U\n#EXT-X-TARGETDURATION:4\n#EXT-X-MAP:URI="init.mp4"\n'
        b"#EXTINF:4,\npart.m4s\n#EXT-X-ENDLIST\n"
    )
    with (
        patch.object(connection, "_observe", return_value=observation),
        patch("app.connectors.hudl_browser._account.fetch_media", side_effect=[master, media]),
    ):
        connection._prepare_stream("synthetic-a")
    stream = connection._stream_id
    top, kind = connection._resource(stream, "playlist.m3u8")
    assert kind == "application/vnd.apple.mpegurl"
    assert top.decode().splitlines() == [
        "#EXTM3U",
        '#EXT-X-STREAM-INF:BANDWIDTH=6005952,RESOLUTION=1920x1080,CODECS="hvc1.1.6.L150,mp4a.40.2"',
        "media.m3u8",
    ]
    media_playlist, kind = connection._resource(stream, "media.m3u8")
    assert kind == "application/vnd.apple.mpegurl"
    assert f"/stream/{stream}/0".encode() in media_playlist
    assert f"/stream/{stream}/1".encode() in media_playlist
    for served in (top, media_playlist):
        assert b"hudl.com" not in served
        assert b"FAKE_SECRET" not in served
    with pytest.raises(CaptureError):
        connection._resource("previous-stream", "media.m3u8")
    connection._executor.shutdown()


def test_app_host_match_links_use_canonical_watch_url() -> None:
    assert extract_matches(
        [{"href": "https://app.hudl.com/watch/video/synthetic-a", "text": "Team A vs B"}]
    ) == [
        {
            "id": "synthetic-a",
            "title": "Team A vs B",
            "url": "https://www.hudl.com/watch/video/synthetic-a",
        }
    ]


def test_empty_prefetch_is_not_playback_evidence() -> None:
    from unittest.mock import Mock

    from app.connectors.hudl_browser import Observation

    observation = Observation("synthetic")
    response = Mock(url="https://video.hudl.com/prefetch.m3u8", status=200)
    response.text.return_value = ""
    observation.response(response)
    assert observation.manifests == {}


def test_a_repeated_stream_segment_is_served_without_another_hudl_request(tmp_path: Path) -> None:
    # Safari's native player asked for one segment 46 times in a minute; each ask was a new Hudl
    # fetch queued behind the others on the one Playwright worker, and playback stalled.
    from unittest.mock import MagicMock

    from app.connectors.hudl_browser import BrowserConnection

    connection = BrowserConnection(MagicMock(), MagicMock(), tmp_path)
    connection._stream_id = "current-stream"
    connection._assets = {str(i): f"https://video.hudl.com/part{i}.ts" for i in range(3)}
    with patch(
        "app.connectors.hudl_browser._account.fetch_media", side_effect=lambda _c, url: url.encode()
    ) as fetch:
        for _ in range(5):
            body, kind = connection.resource("current-stream", "1")
            assert body == b"https://video.hudl.com/part1.ts"
            assert kind == "application/octet-stream"
        assert fetch.call_count == 1
        connection.resource("current-stream", "2")
        assert fetch.call_count == 2
    connection._executor.shutdown()


def test_stream_segment_memory_keeps_only_recent_segments_of_the_open_stream(
    tmp_path: Path,
) -> None:
    from unittest.mock import MagicMock

    from app.connectors.hudl_browser import BrowserConnection
    from app.connectors.hudl_browser._account import SEGMENT_MEMORY

    connection = BrowserConnection(MagicMock(), MagicMock(), tmp_path)
    connection._stream_id = "current-stream"
    n = SEGMENT_MEMORY + 2
    connection._assets = {str(i): f"https://video.hudl.com/part{i}.ts" for i in range(n)}
    with patch(
        "app.connectors.hudl_browser._account.fetch_media", side_effect=lambda _c, url: url.encode()
    ) as fetch:
        for i in range(n):
            connection.resource("current-stream", str(i))
        assert fetch.call_count == n
        connection.resource("current-stream", str(n - 1))  # recent: from memory
        assert fetch.call_count == n
        connection.resource("current-stream", "0")  # long gone: fetched again
        assert fetch.call_count == n + 1
        connection._stream_id = "next-stream"
        with pytest.raises(CaptureError, match="expired"):
            connection.resource("current-stream", str(n - 1))
        assert fetch.call_count == n + 1, "an old stream's memory is never served"
    connection._executor.shutdown()


def test_stream_segments_say_what_they_are_so_apple_players_can_decode_them(
    tmp_path: Path,
) -> None:
    # The local segment addresses have no extension and every segment went out as
    # application/octet-stream: hls.js sniffs the bytes, Safari and iOS do not, and an iPhone
    # fetched one segment twice a second without ever playing it (30 Nov 2026).
    from unittest.mock import MagicMock

    from app.connectors.hudl_browser import BrowserConnection

    init = b"\x00\x00\x00\x18ftypiso6" + bytes(16)
    fragment = b"\x00\x00\x00\x10moof" + bytes(32)
    segment_index = b"\x00\x00\x00\x10styp" + bytes(32)
    transport = (b"\x47" + bytes(187)) * 3
    unknown = b"not a video"
    bodies = {"0": init, "1": fragment, "2": segment_index, "3": transport, "4": unknown}
    connection = BrowserConnection(MagicMock(), MagicMock(), tmp_path)
    connection._stream_id = "current-stream"
    connection._assets = {k: f"https://video.hudl.com/{k}" for k in bodies}
    with patch(
        "app.connectors.hudl_browser._account.fetch_media",
        side_effect=lambda _c, url: bodies[url.rsplit("/", 1)[1]],
    ):
        kinds = {k: connection.resource("current-stream", k)[1] for k in bodies}
        again = connection.resource("current-stream", "1")[1]  # from memory: same type
    assert kinds == {
        "0": "video/mp4",
        "1": "video/mp4",
        "2": "video/mp4",
        "3": "video/mp2t",
        "4": "application/octet-stream",
    }
    assert again == "video/mp4"
    connection._executor.shutdown()
