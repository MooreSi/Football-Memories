"""A hosted Hudl sign-in that fails says why (12 December 2026).

Every hosted failure used to read "Hudl or Veo asked for a check", even a wrong password, so
a user could not tell what to fix and kept retrying. The page the sign-in stopped on is now
read (structure and host only: never a field's value, never a navigation or a click) and the
message names the kind of stop. Anything unrecognised keeps the old message. Nothing here
retries, and the saved password never appears in a message."""

import base64
import re
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

from app.connectors.browser_launch import HOSTED_CHECK
from app.connectors.hudl_account import Credentials
from app.connectors.hudl_browser import BrowserConnection
from app.connectors.hudl_browser._capture import sign_in_stop
from app.connectors.hudl_capture import CaptureError

SECRET = "FAKE_SECRET_PW_77"  # noqa: S105 (synthetic leak detector)


class FakeLocator:
    def __init__(self, visible: bool) -> None:
        self._visible = visible
        self.first = self

    def count(self) -> int:
        return 1 if self._visible else 0

    def is_visible(self) -> bool:
        return self._visible


class FakePage:
    """Only the read calls sign_in_stop may use: no goto, click, fill or evaluate exist, so
    calling one fails the test."""

    def __init__(
        self,
        url: str,
        selectors: tuple[str, ...] = (),
        texts: tuple[str, ...] = (),
        buttons: tuple[str, ...] = (),
    ) -> None:
        self.url = url
        self._selectors, self._texts, self._buttons = selectors, texts, buttons

    def locator(self, selector: str) -> FakeLocator:
        parts = [part.strip() for part in selector.split(",")]
        return FakeLocator(any(part in self._selectors for part in parts))

    def get_by_text(self, pattern: re.Pattern[str]) -> FakeLocator:
        return FakeLocator(any(pattern.search(text) for text in self._texts))

    def get_by_role(self, role: str, name: re.Pattern[str]) -> FakeLocator:
        return FakeLocator(role == "button" and any(name.search(b) for b in self._buttons))


LOGIN = "https://identity.hudl.com/u/login/password?state=synthetic"
MASKED_FIELD = 'input[type="password"]'


@pytest.mark.parametrize(
    ("page", "reason"),
    [
        (FakePage(LOGIN, (MASKED_FIELD,), ("Wrong email or password",)), "rejected"),
        (FakePage(LOGIN, (MASKED_FIELD,), ("Incorrect username or password.",)), "rejected"),
        (FakePage(LOGIN, ('input[autocomplete="one-time-code"]',)), "code"),
        (FakePage(LOGIN, (), ("Check your email", "Enter the code we sent")), "code"),
        (FakePage(LOGIN, ('iframe[src*="captcha"]', MASKED_FIELD)), "captcha"),
        (FakePage("https://accounts.google.com/v3/signin/identifier?x=1"), "third_party"),
        (FakePage("https://appleid.apple.com/auth/authorize"), "third_party"),
        (FakePage(LOGIN, (), (), ("Continue with Google",)), "third_party"),
        # The password page with no message on it: nothing to say beyond the general check.
        (FakePage(LOGIN, (MASKED_FIELD,)), "unknown"),
        (FakePage("chrome-error://chromewebdata/"), "unknown"),
    ],
)
def test_the_stopped_page_names_its_kind(page: FakePage, reason: str) -> None:
    assert sign_in_stop(page) == reason


def test_a_code_page_wins_over_a_password_error_on_the_same_page() -> None:
    page = FakePage(LOGIN, ('input[name="otp"]', MASKED_FIELD), ("Incorrect username or password",))
    assert sign_in_stop(page) == "code"


def test_a_page_that_cannot_be_read_is_unknown() -> None:
    page = MagicMock()
    page.url = LOGIN
    page.locator.side_effect = RuntimeError("Target page, context or browser has been closed")
    page.get_by_text.side_effect = RuntimeError("closed")
    page.get_by_role.side_effect = RuntimeError("closed")
    assert sign_in_stop(page) == "unknown"


@pytest.fixture
def hosted(monkeypatch: pytest.MonkeyPatch) -> None:
    import app.connectors.hudl_keychain as store

    monkeypatch.setattr(store, "_CAPTURE_KEY", None)
    monkeypatch.setenv("FM_HOSTED", "1")
    monkeypatch.setenv("FM_CAPTURE_KEY", base64.b64encode(b"k" * 32).decode())


def failed_login(tmp_path: Path, reason: object) -> tuple[CaptureError, MagicMock, list[bool]]:
    """One hosted sign-in that fails; sign_in_stop reports `reason` (or raises it)."""
    loader = MagicMock(return_value=Credentials("parent@example.test", SECRET))
    connection = BrowserConnection(loader, MagicMock(), tmp_path / "inbox")
    playwright = MagicMock()
    browser = playwright.chromium.launch.return_value
    closed_when_read: list[bool] = []

    def stop(_page: object) -> str:
        closed_when_read.append(browser.close.called)
        if isinstance(reason, Exception):
            raise reason
        return str(reason)

    with (
        patch("app.connectors.hudl_browser._account.sync_playwright") as factory,
        patch(
            "app.connectors.hudl_browser._account.authenticate",
            side_effect=TimeoutError(f"Timeout 45000ms exceeded; filled {SECRET}"),
        ),
        patch("app.connectors.hudl_browser._account.sign_in_stop", side_effect=stop),
    ):
        factory.return_value.start.return_value = playwright
        with pytest.raises(CaptureError) as error:
            connection._login()
    assert connection._visible_next is False
    connection._executor.shutdown()
    return error.value, browser, closed_when_read


@pytest.mark.parametrize(
    ("reason", "says"),
    [
        ("rejected", "did not accept the email or password"),
        ("code", "code"),
        ("third_party", "Google, Apple"),
        ("captcha", "CAPTCHA"),
    ],
)
def test_a_hosted_failure_says_what_hudl_showed(
    tmp_path: Path, hosted: None, reason: str, says: str
) -> None:
    error, browser, closed_when_read = failed_login(tmp_path, reason)
    assert says in str(error)
    assert str(error) != HOSTED_CHECK
    # The page is read while it is still open, then the browser closes: one attempt only.
    assert closed_when_read == [False]
    browser.close.assert_called_once()
    assert browser.new_context.call_count == 1


@pytest.mark.parametrize("reason", ["unknown", RuntimeError("page gone")])
def test_an_unrecognised_stop_keeps_the_general_message(
    tmp_path: Path, hosted: None, reason: object
) -> None:
    error, browser, _ = failed_login(tmp_path, reason)
    assert str(error) == HOSTED_CHECK
    browser.close.assert_called_once()


@pytest.mark.parametrize("reason", ["rejected", "code", "third_party", "captcha", "unknown"])
def test_no_message_carries_the_password_or_the_browser_error(
    tmp_path: Path, hosted: None, reason: str
) -> None:
    error, _, _ = failed_login(tmp_path, reason)
    text = f"{error} {error!r} {error.args}"
    assert SECRET not in text
    assert "Timeout 45000ms" not in text
    # Negative control: the browser error this test feeds in does carry the secret.
    assert error.__cause__ is not None and SECRET in str(error.__cause__)
