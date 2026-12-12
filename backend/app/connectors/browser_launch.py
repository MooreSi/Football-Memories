"""One place that decides how a browser is opened (hosted gateway phase 2, task 020).

On the owner's computer: Google Chrome, headless or visible as the caller asks (D-022).
In a hosted library's capture container: always headless, Playwright's own Chromium, and
never a visible window: there is no screen, and a Hudl or Veo check is the user's to
complete in their own browser."""

from __future__ import annotations

import os
from typing import Any

from app.connectors.hudl_capture import CaptureError

HOSTED_CHECK = (
    "Hudl or Veo asked for a check this library cannot show. Sign in once in your own browser "
    "and complete it there, then try again."
)
# What a hosted Hudl sign-in says when the page it stopped on is recognised (12 Dec 2026).
# Each is one attempt, already stopped: the user acts in their own browser, then tests once.
HOSTED_STOPS = {
    "rejected": (
        "Hudl did not accept the email or password saved here. Sign in at hudl.com in your "
        "own browser with exactly the same details; if that works, save them here again and "
        "Test once. Please don't keep retrying: Hudl may lock the account."
    ),
    "code": (
        "Hudl asked for a code (usually sent to your email) that this library cannot enter. "
        "Sign in at hudl.com in your own browser, approve any email from Hudl, then Test once."
    ),
    "third_party": (
        "This Hudl account signs in with Google, Apple or another service, which this library "
        "cannot use. Set a Hudl password with Forgot password on hudl.com, save it here, then "
        "Test once."
    ),
    "captcha": (
        "Hudl showed a CAPTCHA, which this library will not answer. Sign in at hudl.com in "
        "your own browser, then Test again later."
    ),
}


def hosted() -> bool:
    return os.environ.get("FM_HOSTED") == "1"


def launch(playwright: Any, *, visible: bool) -> Any:
    if hosted():
        if visible:
            raise CaptureError(
                "This needs a visible browser window, which a hosted library does not have. "
                "Use your saved account instead; if Hudl asks for a check, complete it in your "
                "own browser."
            )
        proxy = os.environ.get("FM_EGRESS_PROXY")
        if proxy:
            # Phase 2, task 030: the capture container's only way out is its filtering proxy.
            return playwright.chromium.launch(headless=True, proxy={"server": proxy})
        return playwright.chromium.launch(headless=True)
    return playwright.chromium.launch(channel="chrome", headless=not visible)
