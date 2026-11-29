"""Spec 920 (owner request 2026-11-29): Video Lab windows from Hudl's extra-wide angle.

Focus-recorded matches offer more than one angle. Hudl's normal player then shows a "Switch
Angle" control whose box lists the angle names. Choosing one loads that angle's playlists,
as for any viewer, and changes nothing on the account (checked with every write blocked,
2026-11-29; connectors README, "Hudl angles"). Only Video Lab windows ask for the wide angle;
playback, exports and downloads keep the player's default.
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from typing import Any
from urllib.parse import urlsplit

from app.connectors.hudl_capture import CaptureError

from ._capture import HudlBlocked, Observation

WIDE = "ExtraWideTactical"
SWITCH = '[aria-label="Switch Angle"]'
_WIDE_LABEL = re.compile(r"^\s*extra\s*wide\s*tactical\s*$", re.I)
# Half-second waits: about 30 s for the chosen angle's playlist, then the default is used.
_LOAD_STEPS = 60


def offers_switch(page: Any) -> bool:
    """A DOM read, no click: the player shows the control only on multi-angle videos."""
    return page is not None and bool(page.locator(SWITCH).count() == 1)


def wide_observation(page: Any, identity: str, seen: Iterable[str]) -> Observation | None:
    """Choose the extra-wide angle in the open player. None when the player does not offer it.
    Otherwise the playlists that loaded after the click and were not in `seen`; empty unless
    a new master playlist arrived in time. A refusal stops everything, as in any observation."""
    switch = page.locator(SWITCH)
    if switch.count() != 1:
        return None
    switch.first.click()
    page.wait_for_timeout(1000)
    options = page.get_by_text(_WIDE_LABEL)
    visible = [options.nth(i) for i in range(options.count()) if options.nth(i).is_visible()]
    if not visible:
        page.keyboard.press("Escape")
        return None
    # Hudl signs its media addresses: a playlist reloaded with a new query string is not new.
    known = {urlsplit(url).path for url in seen}
    after = Observation(identity)
    page.on("response", after.response)
    try:
        visible[0].click()
        for _ in range(_LOAD_STEPS):
            page.wait_for_timeout(500)
            if after.failure:
                raise (HudlBlocked if after.blocked else CaptureError)(after.failure)
            if any("#EXT-X-STREAM-INF" in text for url, text in _new(after, known)):
                break
    finally:
        page.remove_listener("response", after.response)
    fresh = dict(_new(after, known))
    after.manifests = fresh if any("#EXT-X-STREAM-INF" in t for t in fresh.values()) else {}
    return after


def _new(observation: Observation, known: set[str]) -> list[tuple[str, str]]:
    return [
        (url, text)
        for url, text in observation.manifests.items()
        if urlsplit(url).path not in known
    ]
