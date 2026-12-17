from datetime import date as date_type
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.product import Currency
from app.models.quote import QuoteStatus

MAX_ITEMS = 300


class QuoteItemIn(BaseModel):
    product_id: int | None = None
    sku: str = Field(default="", max_length=64)
    description: str = Field(default="", max_length=2000)
    note: str = Field(default="", max_length=1000)
    qty: Decimal = Field(default=Decimal("1"), ge=0, max_digits=12, decimal_places=3)
    unit_price: Decimal = Field(default=Decimal("0"), ge=0, max_digits=14, decimal_places=4)
    source_price: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=4)
    source_currency: Currency | None = None

    @model_validator(mode="after")
    def not_empty(self):
        if not (self.description.strip() or self.sku.strip() or self.note.strip()):
            raise ValueError("Cada partida necesita modelo, descripción o nota")
        return self


class QuoteIn(BaseModel):
    client_id: int | None = None
    client_name: str = Field(default="", max_length=255)
    client_rfc: str = Field(default="", max_length=13)
    client_email: str = Field(default="", max_length=255)
    client_phone: str = Field(default="", max_length=50)
    client_address: str = Field(default="", max_length=1000)
    client_contact: str = Field(default="", max_length=255)
    agent_id: int | None = None
    agent_name: str = Field(default="", max_length=255)
    date: date_type
    validity_text: str = Field(default="", max_length=60)
    currency: Currency = Currency.MXN
    exchange_rate: Decimal = Field(default=Decimal("1"), gt=0, max_digits=12, decimal_places=6)
    notes: str = Field(default="", max_length=4000)
    items: list[QuoteItemIn] = Field(default_factory=list, max_length=MAX_ITEMS)


class QuoteItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    position: int
    product_id: int | None
    sku: str
    description: str
    note: str
    qty: Decimal
    unit_price: Decimal
    line_total: Decimal
    source_price: Decimal | None
    source_currency: Currency | None


class QuoteSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    folio: str
    date: date_type
    client_name: str
    agent_name: str
    currency: Currency
    total: Decimal
    status: QuoteStatus
    updated_at: datetime


class QuoteRead(QuoteSummary):
    client_id: int | None
    client_rfc: str
    client_email: str
    client_phone: str
    client_address: str
    client_contact: str
    agent_id: int | None
    validity_text: str
    exchange_rate: Decimal
    subtotal: Decimal
    tax: Decimal
    notes: str
    has_frozen_pdf: bool = False
    items: list[QuoteItemRead]


class StatusIn(BaseModel):
    status: QuoteStatus
