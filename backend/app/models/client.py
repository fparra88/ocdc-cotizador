from datetime import datetime

from sqlmodel import Field, SQLModel

from app.models.base import utcnow


class Client(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True, max_length=255)
    rfc: str = Field(default="", max_length=13)
    email: str = Field(default="", max_length=255)
    phone: str = Field(default="", max_length=50)
    address: str = Field(default="")
    contact_name: str = Field(default="", max_length=255)
    notes: str = Field(default="")
    created_at: datetime = Field(default_factory=utcnow)
