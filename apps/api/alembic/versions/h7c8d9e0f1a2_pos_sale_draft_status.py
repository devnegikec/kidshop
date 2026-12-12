"""pos sale draft status

Revision ID: h7c8d9e0f1a2
Revises: g6b7c8d9e0f1
Create Date: 2026-12-12 00:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "h7c8d9e0f1a2"
down_revision: str | None = "g6b7c8d9e0f1"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "pos_sales",
        sa.Column(
            "status",
            sa.String(length=16),
            nullable=False,
            server_default="completed",
        ),
    )
    op.create_index("ix_pos_sales_status", "pos_sales", ["status"])


def downgrade() -> None:
    op.drop_index("ix_pos_sales_status", table_name="pos_sales")
    op.drop_column("pos_sales", "status")
