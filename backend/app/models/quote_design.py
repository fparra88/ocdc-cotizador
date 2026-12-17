from datetime import datetime

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel

from app.models.base import utcnow


class QuoteDesign(SQLModel, table=True):
    """Configuración del diseño del PDF (un solo registro, id=1)."""

    __tablename__ = "quote_design"

    id: int | None = Field(default=None, primary_key=True)
    config: dict = Field(default_factory=dict, sa_column=Column(JSON, nullable=False))
    updated_at: datetime = Field(default_factory=utcnow)
