"""cotizaciones y diseño pdf

Recrea las tablas quote y quoteitem con el nuevo esquema (cliente, agente y partidas copiados,
folio consecutivo, PDF congelado) y agrega quote_design. Las tablas estaban vacías al crear esta
migración, por eso se recrean en lugar de alterarse.

Revision ID: 3c1f0a7d9e21
Revises: 026abff884c9
Create Date: 2026-12-14
"""
from typing import Sequence, Union

import sqlalchemy as sa
import sqlmodel
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "3c1f0a7d9e21"
down_revision: Union[str, None] = "026abff884c9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Los tipos ENUM ya existen en Postgres (creados en la migración inicial): no se vuelven a crear
currency = postgresql.ENUM("MXN", "USD", name="currency", create_type=False)
quotestatus = postgresql.ENUM("borrador", "enviada", "aceptada", "rechazada", name="quotestatus", create_type=False)


def _drop_quote_tables() -> None:
    op.drop_table("quoteitem")
    op.drop_table("quote")


def upgrade() -> None:
    _drop_quote_tables()

    op.create_table(
        "quote_design",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("config", sa.JSON(), nullable=False),
        sa.Column("updated_at", sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_table(
        "quote",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("folio_number", sa.Integer(), nullable=False),
        sa.Column("folio", sqlmodel.sql.sqltypes.AutoString(length=32), nullable=False),
        sa.Column("client_id", sa.Integer(), nullable=True),
        sa.Column("client_name", sqlmodel.sql.sqltypes.AutoString(length=255), nullable=False),
        sa.Column("client_rfc", sqlmodel.sql.sqltypes.AutoString(length=13), nullable=False),
        sa.Column("client_email", sqlmodel.sql.sqltypes.AutoString(length=255), nullable=False),
        sa.Column("client_phone", sqlmodel.sql.sqltypes.AutoString(length=50), nullable=False),
        sa.Column("client_address", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("client_contact", sqlmodel.sql.sqltypes.AutoString(length=255), nullable=False),
        sa.Column("agent_id", sa.Integer(), nullable=True),
        sa.Column("agent_name", sqlmodel.sql.sqltypes.AutoString(length=255), nullable=False),
        sa.Column("created_by_id", sa.Integer(), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("validity_text", sqlmodel.sql.sqltypes.AutoString(length=60), nullable=False),
        sa.Column("currency", currency, nullable=False),
        sa.Column("exchange_rate", sa.Numeric(precision=12, scale=6), nullable=False),
        sa.Column("subtotal", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("tax", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("total", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("notes", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("status", quotestatus, nullable=False),
        sa.Column("pdf_path", sqlmodel.sql.sqltypes.AutoString(length=255), nullable=True),
        sa.Column("created_at", sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.Column("updated_at", sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.ForeignKeyConstraint(["agent_id"], ["user.id"], name="fk_quote_agent_id_user"),
        sa.ForeignKeyConstraint(["client_id"], ["client.id"], name="fk_quote_client_id_client"),
        sa.ForeignKeyConstraint(["created_by_id"], ["user.id"], name="fk_quote_created_by_id_user"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_quote_client_id"), "quote", ["client_id"], unique=False)
    op.create_index(op.f("ix_quote_folio"), "quote", ["folio"], unique=True)
    op.create_index(op.f("ix_quote_folio_number"), "quote", ["folio_number"], unique=True)
    op.create_index(op.f("ix_quote_status"), "quote", ["status"], unique=False)
    op.create_table(
        "quoteitem",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("quote_id", sa.Integer(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("product_id", sa.Integer(), nullable=True),
        sa.Column("sku", sqlmodel.sql.sqltypes.AutoString(length=64), nullable=False),
        sa.Column("description", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("note", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("qty", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("unit_price", sa.Numeric(precision=14, scale=4), nullable=False),
        sa.Column("line_total", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("source_price", sa.Numeric(precision=14, scale=4), nullable=True),
        sa.Column("source_currency", currency, nullable=True),
        sa.ForeignKeyConstraint(["product_id"], ["product.id"], name="fk_quoteitem_product_id_product"),
        sa.ForeignKeyConstraint(["quote_id"], ["quote.id"], name="fk_quoteitem_quote_id_quote"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_quoteitem_quote_id"), "quoteitem", ["quote_id"], unique=False)


def downgrade() -> None:
    _drop_quote_tables()
    op.drop_table("quote_design")

    op.create_table(
        "quote",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("folio", sqlmodel.sql.sqltypes.AutoString(length=32), nullable=False),
        sa.Column("client_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("valid_until", sa.Date(), nullable=True),
        sa.Column("currency", currency, nullable=False),
        sa.Column("exchange_rate", sa.Numeric(precision=12, scale=6), nullable=False),
        sa.Column("subtotal", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("tax", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("total", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("notes", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("status", quotestatus, nullable=False),
        sa.Column("created_at", sqlmodel.sql.sqltypes.UTCDateTime(), nullable=False),
        sa.ForeignKeyConstraint(["client_id"], ["client.id"]),
        sa.ForeignKeyConstraint(["user_id"], ["user.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_quote_client_id"), "quote", ["client_id"], unique=False)
    op.create_index(op.f("ix_quote_folio"), "quote", ["folio"], unique=True)
    op.create_table(
        "quoteitem",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("quote_id", sa.Integer(), nullable=False),
        sa.Column("product_id", sa.Integer(), nullable=True),
        sa.Column("description", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("qty", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("unit_price", sa.Numeric(precision=14, scale=4), nullable=False),
        sa.Column("currency", currency, nullable=False),
        sa.Column("line_total", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.ForeignKeyConstraint(["product_id"], ["product.id"]),
        sa.ForeignKeyConstraint(["quote_id"], ["quote.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_quoteitem_quote_id"), "quoteitem", ["quote_id"], unique=False)
