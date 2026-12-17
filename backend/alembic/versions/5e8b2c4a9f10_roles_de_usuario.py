"""roles de usuario

Agrega nivel (role), marca de superusuario y auditoría a la tabla user. Los usuarios que ya
existían quedan como gerencia para no perder acceso.

Revision ID: 5e8b2c4a9f10
Revises: 3c1f0a7d9e21
Create Date: 2026-12-16
"""
from typing import Sequence, Union

import sqlalchemy as sa
import sqlmodel

from alembic import op

revision: str = "5e8b2c4a9f10"
down_revision: Union[str, None] = "3c1f0a7d9e21"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("user", schema=None) as batch_op:
        batch_op.add_column(sa.Column("role", sqlmodel.sql.sqltypes.AutoString(length=20), nullable=False, server_default="user"))
        batch_op.add_column(sa.Column("is_superuser", sa.Boolean(), nullable=False, server_default=sa.false()))
        batch_op.add_column(sa.Column("created_by_id", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("updated_at", sqlmodel.sql.sqltypes.UTCDateTime(), nullable=True))
        batch_op.add_column(sa.Column("updated_by_id", sa.Integer(), nullable=True))
        batch_op.create_foreign_key("fk_user_created_by_id_user", "user", ["created_by_id"], ["id"])
        batch_op.create_foreign_key("fk_user_updated_by_id_user", "user", ["updated_by_id"], ["id"])
    op.execute(sa.text('UPDATE "user" SET role = \'gerencia\''))


def downgrade() -> None:
    with op.batch_alter_table("user", schema=None) as batch_op:
        batch_op.drop_constraint("fk_user_updated_by_id_user", type_="foreignkey")
        batch_op.drop_constraint("fk_user_created_by_id_user", type_="foreignkey")
        batch_op.drop_column("updated_by_id")
        batch_op.drop_column("updated_at")
        batch_op.drop_column("created_by_id")
        batch_op.drop_column("is_superuser")
        batch_op.drop_column("role")
