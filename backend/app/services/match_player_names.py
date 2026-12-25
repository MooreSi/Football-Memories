"""Names the viewer gives a match's numbered players (spec 1630).

Kept in the backed-up preferences of the viewer's own library: a shared match never
carries them, so nobody else sees what was typed here (decision 033 is open).
"""

from __future__ import annotations

import hashlib
import json

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Preference

# Short on purpose: with the 64-character digest it must fit the 80-character key column.
PREFIX = "player-names:"


def _key(match_id: str) -> str:
    return PREFIX + hashlib.sha256(match_id.encode()).hexdigest()


def _read(row: Preference | None) -> dict[str, str]:
    try:
        data = json.loads(row.value or "{}") if row else {}
    except ValueError:
        return {}
    if not isinstance(data, dict):
        return {}
    return {k: v for k, v in data.items() if isinstance(v, str) and v}


def names(db: Session, match_id: str) -> dict[str, str]:
    return _read(db.get(Preference, _key(match_id)))


def used(db: Session) -> list[str]:
    """Every name given in any match, to offer again."""
    rows = db.scalars(select(Preference).where(Preference.key.startswith(PREFIX, autoescape=True)))
    return sorted({name for row in rows for name in _read(row).values()}, key=str.casefold)


def save(db: Session, match_id: str, player: str, name: str) -> dict[str, str]:
    values = names(db, match_id)
    clean = " ".join(name.split())
    if clean:
        values[player] = clean
    else:
        values.pop(player, None)
    row = db.get(Preference, _key(match_id))
    encoded = json.dumps(values, separators=(",", ":"))
    if row is None:
        db.add(Preference(key=_key(match_id), value=encoded))
    else:
        row.value = encoded
    db.commit()
    return values
