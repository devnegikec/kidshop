"""pos returns, credit notes, exchanges, and POS settings

Revision ID: i8d9e0f1a2b3
Revises: h7c8d9e0f1a2
Create Date: 2026-12-12 00:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "i8d9e0f1a2b3"
down_revision: str | None = "h7c8d9e0f1a2"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _timestamps() -> list[sa.Column]:
    return [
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
    ]


def upgrade() -> None:
    op.add_column(
        "pos_sale_lines",
        sa.Column("returned_qty", sa.Integer(), nullable=False, server_default="0"),
    )

    op.create_table(
        "pos_settings",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column(
            "shop_id",
            sa.String(length=20),
            sa.ForeignKey("shops.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "allow_cash_refund",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
        *_timestamps(),
        sa.UniqueConstraint("shop_id", name="uq_pos_settings_shop"),
    )
    op.create_index("ix_pos_settings_shop_id", "pos_settings", ["shop_id"])

    op.create_table(
        "pos_returns",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("reference", sa.String(length=24), nullable=False, unique=True),
        sa.Column(
            "shop_id",
            sa.String(length=20),
            sa.ForeignKey("shops.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "sale_id",
            sa.Integer(),
            sa.ForeignKey("pos_sales.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "customer_id",
            sa.Integer(),
            sa.ForeignKey("customers.id"),
            nullable=True,
        ),
        sa.Column("resolution", sa.String(length=16), nullable=False),
        sa.Column(
            "total",
            sa.Numeric(precision=14, scale=2),
            nullable=False,
            server_default="0",
        ),
        sa.Column(
            "refund_amount",
            sa.Numeric(precision=14, scale=2),
            nullable=False,
            server_default="0",
        ),
        sa.Column(
            "credit_amount",
            sa.Numeric(precision=14, scale=2),
            nullable=False,
            server_default="0",
        ),
        sa.Column("credit_note_reference", sa.String(length=24), nullable=True),
        sa.Column(
            "exchange_sale_id",
            sa.Integer(),
            sa.ForeignKey("pos_sales.id"),
            nullable=True,
        ),
        sa.Column("reason", sa.String(length=255), nullable=False, server_default=""),
        sa.Column("note", sa.Text(), nullable=False, server_default=""),
        sa.Column(
            "processed_by_employee_id",
            sa.Integer(),
            sa.ForeignKey("employees.id"),
            nullable=True,
        ),
        *_timestamps(),
    )
    op.create_index("ix_pos_returns_shop_id", "pos_returns", ["shop_id"])
    op.create_index("ix_pos_returns_sale_id", "pos_returns", ["sale_id"])

    op.create_table(
        "pos_return_lines",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column(
            "return_id",
            sa.Integer(),
            sa.ForeignKey("pos_returns.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "sale_line_id",
            sa.Integer(),
            sa.ForeignKey("pos_sale_lines.id"),
            nullable=True,
        ),
        sa.Column(
            "product_id",
            sa.Integer(),
            sa.ForeignKey("products.id"),
            nullable=True,
        ),
        sa.Column(
            "variant_id",
            sa.Integer(),
            sa.ForeignKey("product_variants.id"),
            nullable=True,
        ),
        sa.Column("product_name", sa.String(length=255), nullable=False),
        sa.Column(
            "size", sa.String(length=60), nullable=False, server_default="One Size"
        ),
        sa.Column("qty", sa.Integer(), nullable=False),
        sa.Column(
            "unit_price",
            sa.Numeric(precision=12, scale=2),
            nullable=False,
            server_default="0",
        ),
        sa.Column(
            "line_total",
            sa.Numeric(precision=14, scale=2),
            nullable=False,
            server_default="0",
        ),
    )
    op.create_index("ix_pos_return_lines_return_id", "pos_return_lines", ["return_id"])


def downgrade() -> None:
    op.drop_index("ix_pos_return_lines_return_id", table_name="pos_return_lines")
    op.drop_table("pos_return_lines")
    op.drop_index("ix_pos_returns_sale_id", table_name="pos_returns")
    op.drop_index("ix_pos_returns_shop_id", table_name="pos_returns")
    op.drop_table("pos_returns")
    op.drop_index("ix_pos_settings_shop_id", table_name="pos_settings")
    op.drop_table("pos_settings")
    op.drop_column("pos_sale_lines", "returned_qty")
