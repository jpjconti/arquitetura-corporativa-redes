"""editor do desenho: conexões, estilo, camada ligada e versões

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-04 17:00:00
"""
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None

JSON = sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql")


def upgrade() -> None:
    op.add_column("map_elements", sa.Column("group_id", sa.String(length=64), nullable=True))
    op.add_column("map_elements", sa.Column("source_id", sa.String(length=64), nullable=True))
    op.add_column("map_elements", sa.Column("target_id", sa.String(length=64), nullable=True))
    op.add_column("map_elements", sa.Column("style", JSON, nullable=True))
    op.create_table(
        "map_versions",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("comment", sa.String(length=255), nullable=False, server_default=""),
        sa.Column("elements", JSON, nullable=False),
        sa.Column("author", sa.String(length=120), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("map_versions")
    for col in ("style", "target_id", "source_id", "group_id"):
        op.drop_column("map_elements", col)
