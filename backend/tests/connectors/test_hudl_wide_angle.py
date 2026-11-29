"""Spec 920 (owner request 2026-11-29): Video Lab windows come from Hudl's extra-wide angle
when a match's player offers one. Synthetic player and playlists; no Hudl request."""

import json
import re
import time
from unittest.mock import MagicMock, patch

from app.connectors.hudl_browser import BrowserConnection, Observation

WINDOW = {"start_s": 1.0, "duration_s": 2.0}
# Hudl signs its media addresses, so the same playlist can come back with a new query string.
_HUDL_MEDIA = r"https://video\.hudl\.com/(\w+)/(master\.m3u8|media\.m3u8|\d+\.ts)(?:\?sig=\d+)?"


def _master_url(angle):
    return f"https://video.hudl.com/{angle}/master.m3u8"


def _master_body(angle):
    return (
        "#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=3114816,RESOLUTION=1920x1080\n"
        f"https://video.hudl.com/{angle}/media.m3u8\n"
    )


class FakeResponse:
    def __init__(self, url, body, status=200):
        self.url, self.body, self.status = url, body, status

    def text(self):
        return self.body

    def json(self):
        raise ValueError("not JSON")


class FakePlayer:
    """Hudl's normal player as the helper drives it. A multi-angle video shows a Switch Angle
    control; choosing an angle in its box loads that angle's playlists a moment later."""

    def __init__(self, angles, loads=None):
        self.angles = list(angles)
        self.loads = loads or {}
        self.menu_open = False
        self.clicks: list[str] = []
        self.keys: list[str] = []
        self.listeners: list = []
        self._arriving: list = []
        self.keyboard = MagicMock()
        self.keyboard.press.side_effect = self._press

    def _press(self, key):
        self.keys.append(key)
        self.menu_open = False

    def on(self, event, handler):
        assert event == "response"
        self.listeners.append(handler)

    def remove_listener(self, event, handler):
        self.listeners.remove(handler)

    def wait_for_timeout(self, _ms):
        arriving, self._arriving = self._arriving, []
        for response in arriving:
            for handler in list(self.listeners):
                handler(response)

    def locator(self, selector):
        if selector == '[aria-label="Switch Angle"]':
            return _Control(self, len(self.angles) > 1)
        return MagicMock()

    def get_by_text(self, pattern):
        return _Options(self, [name for name in self.angles if pattern.search(name)])


class _Control:
    def __init__(self, player, shown):
        self.player, self.shown = player, shown
        self.first = self

    def count(self):
        return 1 if self.shown else 0

    def click(self):
        assert self.shown, "no Switch Angle control on a single-angle video"
        self.player.clicks.append("Switch Angle")
        self.player.menu_open = True


class _Options:
    def __init__(self, player, names):
        self.player, self.names = player, names

    def count(self):
        return len(self.names)

    def nth(self, index):
        return _Option(self.player, self.names[index])


class _Option:
    def __init__(self, player, name):
        self.player, self.name = player, name

    def is_visible(self):
        return self.player.menu_open

    def click(self):
        assert self.player.menu_open, "angle box is closed"
        self.player.clicks.append(self.name)
        self.player.menu_open = False
        self.player._arriving = list(self.player.loads.get(self.name, []))


def _wide_loads():
    # The player may ask for the default master again; only playlists new after the click count.
    return [
        FakeResponse(_master_url("default"), _master_body("default")),
        FakeResponse(_master_url("wide"), _master_body("wide")),
    ]


def _default_observation():
    observed = Observation("match")
    observed.manifests[_master_url("default")] = _master_body("default")
    return observed


def _connection(tmp_path, player):
    catalogue = MagicMock()
    catalogue.find.return_value = {"id": "match", "title": "260426 U10 v Synthetic (A)"}
    connection = BrowserConnection(MagicMock(), catalogue, tmp_path / "inbox")
    connection.output.mkdir(parents=True)
    connection._context = MagicMock()
    connection._page = player
    connection.details.write(
        "match",
        {
            "tag_status": "synced",
            "moments": [{"id": "a", "category": "SAM", "time_s": 1.2, "duration_s": 0.5}],
        },
    )
    # An existing poster keeps the poster frame's own fetch out of the segment counts.
    connection.details.path("match", ".poster").write_bytes(b"synthetic poster")
    return connection


def _hudl(hls, fetched):
    playlist, segments = hls

    def fetch(_context, url):
        found = re.fullmatch(_HUDL_MEDIA, url)
        assert found, url
        angle, name = found.groups()
        if name == "master.m3u8":
            return _master_body(angle).encode()
        if name == "media.m3u8":
            return re.sub(
                r"asset-(\d+)\.bin", lambda m: f"https://video.hudl.com/{angle}/{m[1]}.ts", playlist
            ).encode()
        index = int(name.split(".")[0])
        fetched.append((angle, index))
        return segments[index]

    return fetch


def _wait(connection):
    for _ in range(400):
        if not connection.status()["busy"]:
            return connection.status()
        time.sleep(0.05)
    raise AssertionError("the Hudl operation did not finish")


def _run(connection, hls, observe, action, *args, **kwargs):
    fetched: list = []
    with (
        patch.object(connection, "_observe", observe),
        patch.object(connection, "_download", side_effect=AssertionError("no full download")),
        patch("app.connectors.hudl_browser._account.fetch_media", side_effect=_hudl(hls, fetched)),
    ):
        connection.start(action, *args, **kwargs)
        status = _wait(connection)
    return status, fetched


def _info(tmp_path, status):
    folder = tmp_path / ".hudl-account" / "analysis" / status["analysis_ticket"]
    return json.loads((folder / "info.json").read_text())


def test_window_is_cut_from_the_extra_wide_angle_when_the_player_offers_it(tmp_path, hls):
    player = FakePlayer(["Tactical", "ExtraWideTactical"], {"ExtraWideTactical": _wide_loads()})
    connection = _connection(tmp_path, player)
    observe = MagicMock(side_effect=lambda *_: _default_observation())

    status, fetched = _run(connection, hls, observe, "analysis", "match", window=WINDOW)

    assert status["state"] == "done", status["message"]
    assert sorted(fetched) == [("wide", 1), ("wide", 2)]
    assert _info(tmp_path, status)["angle"] == "ExtraWideTactical"
    assert player.clicks == ["Switch Angle", "ExtraWideTactical"]
    connection._executor.shutdown()


def test_a_wide_stream_is_never_offered_to_the_in_app_player(tmp_path, hls):
    player = FakePlayer(["Tactical", "ExtraWideTactical"], {"ExtraWideTactical": _wide_loads()})
    connection = _connection(tmp_path, player)
    observe = MagicMock(side_effect=lambda *_: _default_observation())

    status, _ = _run(connection, hls, observe, "analysis", "match", window=WINDOW)

    assert status["state"] == "done", status["message"]
    assert status["stream_url"] is None
    connection._executor.shutdown()


def test_single_angle_match_window_uses_the_default_angle_without_any_click(tmp_path, hls):
    player = FakePlayer(["Angle 1"])
    connection = _connection(tmp_path, player)
    observe = MagicMock(side_effect=lambda *_: _default_observation())

    status, fetched = _run(connection, hls, observe, "analysis", "match", window=WINDOW)

    assert status["state"] == "done", status["message"]
    assert sorted(fetched) == [("default", 1), ("default", 2)]
    assert _info(tmp_path, status)["angle"] is None
    assert player.clicks == []
    connection._executor.shutdown()


def test_no_extra_wide_option_closes_the_angle_box_and_uses_the_default(tmp_path, hls):
    player = FakePlayer(["Tactical", "Panoramic"])
    connection = _connection(tmp_path, player)
    observe = MagicMock(side_effect=lambda *_: _default_observation())

    status, fetched = _run(connection, hls, observe, "analysis", "match", window=WINDOW)

    assert status["state"] == "done", status["message"]
    assert sorted(fetched) == [("default", 1), ("default", 2)]
    assert player.clicks == ["Switch Angle"]
    assert player.keys == ["Escape"]
    connection._executor.shutdown()


def test_open_default_stream_of_a_multi_angle_match_is_prepared_again_for_a_window(tmp_path, hls):
    player = FakePlayer(["Tactical", "ExtraWideTactical"], {"ExtraWideTactical": _wide_loads()})
    connection = _connection(tmp_path, player)
    observe = MagicMock(side_effect=lambda *_: _default_observation())
    _run(connection, hls, observe, "stream", "match")  # the in-app player opened it first

    status, fetched = _run(connection, hls, observe, "analysis", "match", window=WINDOW)

    assert status["state"] == "done", status["message"]
    assert observe.call_count == 2
    assert sorted(fetched) == [("wide", 1), ("wide", 2)]
    connection._executor.shutdown()


def test_moment_export_after_a_wide_window_uses_the_default_angle(tmp_path, hls):
    player = FakePlayer(["Tactical", "ExtraWideTactical"], {"ExtraWideTactical": _wide_loads()})
    connection = _connection(tmp_path, player)
    observe = MagicMock(side_effect=lambda *_: _default_observation())
    _run(connection, hls, observe, "analysis", "match", window=WINDOW)

    status, fetched = _run(connection, hls, observe, "clips", "match", ["a"], combined=True)

    assert status["state"] == "done", status["message"]
    assert {angle for angle, _ in fetched} == {"default"}
    connection._executor.shutdown()


def test_wide_angle_that_does_not_load_falls_back_to_the_default_and_says_so(tmp_path, hls):
    player = FakePlayer(["Tactical", "ExtraWideTactical"], {"ExtraWideTactical": []})
    connection = _connection(tmp_path, player)
    observe = MagicMock(side_effect=lambda *_: _default_observation())

    status, fetched = _run(connection, hls, observe, "analysis", "match", window=WINDOW)

    assert status["state"] == "done", status["message"]
    assert sorted(fetched) == [("default", 1), ("default", 2)]
    assert _info(tmp_path, status)["angle"] is None
    assert "extra-wide angle did not load" in status["message"]
    connection._executor.shutdown()


def test_a_refusal_while_switching_angle_stops_with_nothing_saved(tmp_path, hls):
    refused = [FakeResponse(_master_url("wide"), "", status=403)]
    player = FakePlayer(["Tactical", "ExtraWideTactical"], {"ExtraWideTactical": refused})
    connection = _connection(tmp_path, player)
    observe = MagicMock(side_effect=lambda *_: _default_observation())

    status, fetched = _run(connection, hls, observe, "analysis", "match", window=WINDOW)

    assert status["state"] == "error"
    assert "rate-limit pause" in status["message"]
    assert [angle for angle, _ in fetched] == []
    assert not (tmp_path / ".hudl-account" / "analysis").exists()
    connection._executor.shutdown()


def test_default_playlist_reloaded_with_a_new_signature_is_not_taken_for_the_wide_angle(
    tmp_path, hls
):
    resigned = [
        FakeResponse(_master_url("default") + "?sig=2", _master_body("default")),
        FakeResponse(_master_url("wide"), _master_body("wide")),
    ]
    player = FakePlayer(["Tactical", "ExtraWideTactical"], {"ExtraWideTactical": resigned})
    connection = _connection(tmp_path, player)
    observe = MagicMock(side_effect=lambda *_: _default_observation())

    status, fetched = _run(connection, hls, observe, "analysis", "match", window=WINDOW)

    assert status["state"] == "done", status["message"]
    assert sorted(fetched) == [("wide", 1), ("wide", 2)]
    connection._executor.shutdown()
