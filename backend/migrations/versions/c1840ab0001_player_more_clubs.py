"""a player's teams after the first

Revision ID: c1840ab0001
Revises: b190c1ab0001
Create Date: 2026-12-27 21:30:00

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c1840ab0001"
down_revision: Union[str, Sequence[str], None] = "b190c1ab0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Spec 1840: a player can play for more than one team."""
    op.add_column("players", sa.Column("more_clubs", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("players", "more_clubs")
