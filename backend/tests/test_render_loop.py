"""The background reel renderer must survive a failure at startup (audit, December 2026)."""

import threading

import pytest

from app import main
from app.config import Settings
from app.services import reels


def test_a_failed_recovery_at_startup_does_not_stop_the_renderer(
    monkeypatch: pytest.MonkeyPatch, settings: Settings
) -> None:
    stop = threading.Event()
    calls = {"recover": 0, "next": 0}

    def flaky_recover(db: object) -> int:
        calls["recover"] += 1
        if calls["recover"] == 1:
            raise RuntimeError("database not ready")
        return 0

    def next_job(factory: object, settings: object) -> None:
        calls["next"] += 1
        stop.set()

    monkeypatch.setattr(reels, "recover", flaky_recover)
    monkeypatch.setattr(reels, "process_next", next_job)
    monkeypatch.setattr(stop, "wait", lambda timeout=None: None)

    class Factory:
        def __call__(self) -> "Factory":
            return self

        def __enter__(self) -> object:
            return object()

        def __exit__(self, *exc: object) -> None:
            return None

    main._render_loop(Factory(), settings, stop)  # type: ignore[arg-type]
    assert calls == {"recover": 2, "next": 1}
