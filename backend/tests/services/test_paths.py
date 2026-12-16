"""safe_join is the only way a user-supplied name becomes a filesystem path.
It protects against path traversal through the API (brief section 13/21)."""

from pathlib import Path

import pytest

from app.services.paths import UnsafePath, safe_join, sanitize_component


def test_joins_a_plain_relative_name_inside_the_root(tmp_path: Path) -> None:
    assert safe_join(tmp_path, "games/a.mp4") == (tmp_path / "games" / "a.mp4").resolve()


@pytest.mark.parametrize("name", ["../secret", "a/../../secret", "/etc/passwd", "", "."])
def test_rejects_a_name_that_escapes_or_is_not_a_file_name(tmp_path: Path, name: str) -> None:
    with pytest.raises(UnsafePath):
        safe_join(tmp_path, name)


def test_rejects_a_symlink_that_points_outside_the_root(tmp_path: Path) -> None:
    root = tmp_path / "root"
    root.mkdir()
    outside = tmp_path / "outside.mp4"
    outside.write_bytes(b"x")
    (root / "link.mp4").symlink_to(outside)
    with pytest.raises(UnsafePath):
        safe_join(root, "link.mp4")


def test_sanitize_component_removes_separators_and_reserved_characters() -> None:
    assert sanitize_component('U12 / Rovers: "Final"?') == "U12 - Rovers - Final"


def test_sanitize_component_never_returns_a_dot_name_or_empty() -> None:
    assert sanitize_component("..") == "untitled"
    assert sanitize_component("   ") == "untitled"


@pytest.mark.parametrize(
    "rel", ["Matches/2026/a.mp4", "Compilations/Best (3).mp4", "Players/1/photo-ab.jpg", "a..b.mp4"]
)
def test_plain_relative_accepts_ordinary_stored_paths(rel: str) -> None:
    from app.services.paths import plain_relative

    assert plain_relative(rel)


@pytest.mark.parametrize("rel", ["", "/etc/passwd", "../x", "Matches/../../x", "C:/x", "a\x00b"])
def test_plain_relative_refuses_paths_that_could_leave_the_archive(rel: str) -> None:
    from app.services.paths import plain_relative

    assert not plain_relative(rel)


def test_stored_file_keeps_a_path_inside_its_own_folder_only(tmp_path: Path) -> None:
    from app.services.paths import stored_file

    folder = tmp_path / "Library" / "Compilations"
    assert stored_file(tmp_path, "Library/Compilations/r.mp4", folder) == folder / "r.mp4"
    assert stored_file(tmp_path, "Library/Matches/m.mp4", folder) is None
    assert stored_file(tmp_path, "Library/Compilations", folder) is None
    assert stored_file(tmp_path, None, folder) is None
