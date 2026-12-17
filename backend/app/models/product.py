from datetime import datetime
from decimal import Decimal
from enum import Enum

from sqlmodel import Field, SQLModel

from app.models.base import utcnow


class Currency(str, Enum):
    MXN = "MXN"
    USD = "USD"


class Product(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    sku: str = Field(index=True, unique=True, max_length=64)
    name: str = Field(index=True, max_length=255)
    description: str = Field(default="")
    unit: str = Field(default="PZA", max_length=20)
    price: Decimal = Field(default=Decimal("0"), max_digits=14, decimal_places=4)
    currency: Currency = Currency.MXN
    active: bool = True
    created_at: datetime = Field(default_factory=utcnow)
