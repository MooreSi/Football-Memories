"""A match's player numbers, worked out once for everybody (spec 1890).

    python -m app.player_numbers_service      (reads and writes FM_NUMBERS_DIR, no network)

The gateway leaves what it wants in `wanted/<match>.json`: the match, its players run, the paths of
each part's files and a key made of all of it. This runs the app's own counting code over it
(`player_numbers/numbers.mjs`, built from the frontend, on the Node that Playwright brings) and
keeps the answer beside it as `<match>.json`. Shirt numbers and counts only: nobody is named."""

from __future__ import annotations

import hashlib
import json
import logging
import os
import re
import subprocess
import time
from collections.abc import Callable
from pathlib import Path
from typing import Any

import playwright

from app.logging_setup import configure_logging

log = logging.getLogger(__name__)
BUNDLE = Path(__file__).with_name("player_numbers") / "numbers.mjs"
MATCH = re.compile(r"[a-f0-9]{32}")
ROUND_S, LONGEST_S = 2, 300
AGAIN_S = 600
"""How long a match that failed is left before it is tried again."""


def logic() -> str:
    """Which counting code this is: new code means every match is counted again."""
    return hashlib.sha256(BUNDLE.read_bytes()).hexdigest()


def count_in_node(request: Path) -> dict[str, Any]:
    node = Path(playwright.__file__).with_name("driver") / "node"
    done = subprocess.run(
        [str(node), str(BUNDLE), str(request)],
        capture_output=True,
        text=True,
        timeout=LONGEST_S,
        check=True,
    )
    numbers: dict[str, Any] = json.loads(done.stdout)
    return numbers


def _read(path: Path) -> dict[str, Any]:
    try:
        data = json.loads(path.read_text())
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def _log_goals(match: str, goals: Any) -> None:
    """One line a match (spec 2280): a goal counted twice, or a score unlike Veo's, is a warning."""
    if not isinstance(goals, dict):
        return
    score, veo = (goals.get(k) or {} for k in ("score", "veo"))
    said = [f"{s.get('ours', '?')}-{s.get('theirs', '?')}" for s in (score, veo)]
    joined, doubled = goals.get("joined") or [], goals.get("doubled") or []
    split = sum(not j.get("agreed") for j in joined)
    line = (
        f"goals of {match}: {said[0]}, Veo {said[1]}, "
        f"{len(joined)} seen twice and counted once ({split} on whose)"
    )
    if doubled:
        line += f", COUNTED TWICE at {', '.join(str(t) for t in doubled)}"
    log.log(logging.WARNING if doubled or (veo and score != veo) else logging.INFO, "%s", line)


class Keeper:
    def __init__(
        self,
        folder: Path,
        count: Callable[[Path], dict[str, Any]],
        logic: str,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.folder, self.count, self.logic, self.clock = folder, count, logic, clock
        self.failed: dict[tuple[str, str], float] = {}

    def round(self) -> int:
        """Work out each match that is due, one at a time. How many were."""
        done = 0
        for request in sorted((self.folder / "wanted").glob("*.json")):
            key = _read(request).get("key")
            if not MATCH.fullmatch(request.stem) or not isinstance(key, str):
                continue
            target = self.folder / request.name
            kept = _read(target)
            if (kept.get("key"), kept.get("logic")) == (key, self.logic):
                continue
            if self.clock() < self.failed.get((request.stem, key), float("-inf")):
                continue
            started = self.clock()
            try:
                numbers = self.count(request)
            except Exception as exc:  # the match keeps its last numbers; the others go on
                self.failed[request.stem, key] = self.clock() + AGAIN_S
                log.warning("player numbers failed for %s: %s", request.stem, type(exc).__name__)
                continue
            part = target.with_suffix(".part")
            part.write_text(json.dumps({"key": key, "logic": self.logic, "numbers": numbers}))
            part.replace(target)
            log.info("player numbers of %s in %.1f s", request.stem, self.clock() - started)
            _log_goals(request.stem, numbers.get("goals"))
            done += 1
        return done


def main() -> None:
    configure_logging("INFO")
    keeper = Keeper(Path(os.environ["FM_NUMBERS_DIR"]), count_in_node, logic())
    while True:
        try:
            keeper.round()
        except OSError as exc:  # the folder away for a moment
            log.warning("player numbers round failed: %s", type(exc).__name__)
        time.sleep(ROUND_S)


if __name__ == "__main__":
    main()
