from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.models.product import Currency


class ProductIn(BaseModel):
    sku: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=255)
    description: str = Field(default="", max_length=2000)
    unit: str = Field(default="PZA", max_length=20)
    price: Decimal = Field(default=Decimal("0"), ge=0, max_digits=14, decimal_places=4)
    currency: Currency = Currency.MXN
    active: bool = True


class ProductRead(ProductIn):
    model_config = ConfigDict(from_attributes=True)
    id: int
    created_at: datetime
