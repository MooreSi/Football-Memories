"""Spec 920 part 2 (owner decision 024): a refresh records each match's angle names from the
library listing it already loads, so Video Lab can list matches with the extra-wide angle.
Synthetic payloads; no Hudl request."""

from pathlib import Path
from unittest.mock import MagicMock, patch

from app.connectors.hudl_account import Catalogue
from app.connectors.hudl_browser import BrowserConnection


class LibraryResponse:
    """The team library page's GraphQL listing, as the page's response handler sees it."""

    url = "https://www.hudl.com/api/graphql/query"
    status = 200

    def __init__(self, payload):
        self.payload = payload

    def json(self):
        return self.payload


def _node(identity, title, streams):
    return {
        "node": {
            "__typename": "VideoItem",
            "id": identity,
            "title": title,
            "thumbnailUri": f"https://video.hudl.com/{identity}.jpg?token=FAKE_SECRET",
            "mediaStreams": [
                {
                    "id": f"stream-{n}",
                    "name": name,
                    "deletedAt": deleted,
                    "thumbnailPath": f"https://video.hudl.com/{identity}/{n}.jpg",
                }
                for n, (name, deleted) in enumerate(streams)
            ],
        }
    }


def _listing():
    return {
        "data": {
            "library": {
                "edges": [
                    _node(
                        "synthetic-wide",
                        "260426 U10 v Synthetic (A)",
                        [("Tactical", None), ("ExtraWideTactical", None)],
                    ),
                    _node(
                        "synthetic-single",
                        "261108 U10 v Synthetic (H)",
                        [("Angle 1", None), ("Angle 2", "2026-11-01T10:00:00Z")],
                    ),
                ]
            }
        }
    }


def _refresh(tmp_path: Path) -> Catalogue:
    catalogue = Catalogue(tmp_path / "cache")
    connection = BrowserConnection(MagicMock(), catalogue, tmp_path / "inbox")
    connection._context = MagicMock()
    library = "https://app.hudl.com/watch/team/101/analyze"
    connection._libraries = {library}
    connection._page = MagicMock(url=library)
    connection._links = MagicMock(return_value=[])

    def navigate(url, **kwargs):
        connection._page.url = url
        connection._library_response(LibraryResponse(_listing()))

    connection._page.goto.side_effect = navigate
    with patch(
        "app.connectors.hudl_browser._account.fetch_media", return_value=b"synthetic thumbnail"
    ):
        connection._discover(refresh=True)
    connection._executor.shutdown()
    return catalogue


def test_refresh_records_each_matchs_angle_names_from_the_library_listing(tmp_path):
    catalogue = _refresh(tmp_path)

    items = {item["id"]: item for item in catalogue.items()}

    assert items["synthetic-wide"]["angles"] == ["Tactical", "ExtraWideTactical"]
    assert items["synthetic-single"]["angles"] == ["Angle 1"]  # a deleted angle is not offered


def test_refresh_keeps_no_media_address_from_the_angle_listing(tmp_path):
    catalogue = _refresh(tmp_path)

    saved = catalogue.path.read_text()

    assert "video.hudl.com" not in saved
    assert "FAKE_SECRET" not in saved


def test_catalogue_keeps_only_well_formed_angle_names(tmp_path):
    catalogue = Catalogue(tmp_path)
    catalogue.replace(
        [
            {
                "title": "260426 U10 v Synthetic (A)",
                "url": "https://www.hudl.com/watch/video/synthetic-wide",
                "angles": ["Tactical", "ExtraWideTactical", "https://video.hudl.com/x", 7],
            },
            {
                "title": "261108 U10 v Synthetic (H)",
                "url": "https://www.hudl.com/watch/video/synthetic-odd",
                "angles": "ExtraWideTactical",
            },
        ]
    )

    items = {item["id"]: item for item in Catalogue(tmp_path).items()}

    assert items["synthetic-wide"]["angles"] == ["Tactical", "ExtraWideTactical"]
    assert "angles" not in items["synthetic-odd"]


def test_angle_names_are_read_from_the_newer_library_search_listing_too():
    from app.connectors.hudl_account import library_angles

    newer = {"data": {"viewer": {"librarySearch": _listing()["data"]}}}

    assert library_angles(newer) == {
        "synthetic-wide": ["Tactical", "ExtraWideTactical"],
        "synthetic-single": ["Angle 1"],
    }
