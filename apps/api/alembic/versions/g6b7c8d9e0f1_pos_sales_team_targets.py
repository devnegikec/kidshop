"""pos sales salesperson attribution + monthly sales targets

Revision ID: g6b7c8d9e0f1
Revises: f5a6b7c8d9e1
Create Date: 2026-12-12 00:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "g6b7c8d9e0f1"
down_revision: str | None = "f5a6b7c8d9e1"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "pos_sales",
        sa.Column("sales_employee_id", sa.Integer(), nullable=True),
    )
    op.create_foreign_key(
        "fk_pos_sales_sales_employee",
        "pos_sales",
        "employees",
        ["sales_employee_id"],
        ["id"],
    )
    op.create_index(
        "ix_pos_sales_sales_employee_id", "pos_sales", ["sales_employee_id"]
    )

    op.create_table(
        "sales_targets",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column(
            "shop_id",
            sa.String(length=20),
            sa.ForeignKey("shops.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "employee_id",
            sa.Integer(),
            sa.ForeignKey("employees.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("period", sa.String(length=7), nullable=False),
        sa.Column(
            "target_amount",
            sa.Numeric(precision=14, scale=2),
            nullable=False,
            server_default="0",
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.UniqueConstraint("shop_id", "employee_id", "period", name="uq_sales_target"),
    )
    op.create_index("ix_sales_targets_shop_id", "sales_targets", ["shop_id"])
    op.create_index("ix_sales_targets_employee_id", "sales_targets", ["employee_id"])
    op.create_index("ix_sales_targets_period", "sales_targets", ["period"])


def downgrade() -> None:
    op.drop_index("ix_sales_targets_period", table_name="sales_targets")
    op.drop_index("ix_sales_targets_employee_id", table_name="sales_targets")
    op.drop_index("ix_sales_targets_shop_id", table_name="sales_targets")
    op.drop_table("sales_targets")

    op.drop_index("ix_pos_sales_sales_employee_id", table_name="pos_sales")
    op.drop_constraint("fk_pos_sales_sales_employee", "pos_sales", type_="foreignkey")
    op.drop_column("pos_sales", "sales_employee_id")
