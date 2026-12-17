from datetime import date as date_type
from datetime import datetime
from decimal import Decimal
from enum import Enum

from sqlmodel import Field, Relationship, SQLModel

from app.models.base import utcnow
from app.models.product import Currency


class QuoteStatus(str, Enum):
    borrador = "borrador"
    enviada = "enviada"
    aceptada = "aceptada"
    rechazada = "rechazada"


class Quote(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    folio_number: int = Field(index=True, unique=True)
    folio: str = Field(index=True, unique=True, max_length=32)

    # Cliente: del catálogo (client_id) o texto libre. Los datos se copian siempre.
    client_id: int | None = Field(default=None, foreign_key="client.id", index=True)
    client_name: str = Field(default="", max_length=255)
    client_rfc: str = Field(default="", max_length=13)
    client_email: str = Field(default="", max_length=255)
    client_phone: str = Field(default="", max_length=50)
    client_address: str = Field(default="")
    client_contact: str = Field(default="", max_length=255)

    # Agente: usuario del portal (agent_id) o texto libre. El nombre se copia siempre.
    agent_id: int | None = Field(default=None, foreign_key="user.id")
    agent_name: str = Field(default="", max_length=255)

    created_by_id: int = Field(foreign_key="user.id")
    date: date_type
    validity_text: str = Field(default="", max_length=60)
    currency: Currency = Currency.MXN
    exchange_rate: Decimal = Field(default=Decimal("1"), max_digits=12, decimal_places=6)
    subtotal: Decimal = Field(default=Decimal("0"), max_digits=14, decimal_places=2)
    tax: Decimal = Field(default=Decimal("0"), max_digits=14, decimal_places=2)
    total: Decimal = Field(default=Decimal("0"), max_digits=14, decimal_places=2)
    notes: str = Field(default="")
    status: QuoteStatus = Field(default=QuoteStatus.borrador, index=True)
    # PDF congelado al marcar como enviada (ruta relativa a STORAGE_DIR)
    pdf_path: str | None = Field(default=None, max_length=255)
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)

    items: list["QuoteItem"] = Relationship(
        back_populates="quote",
        sa_relationship_kwargs={"cascade": "all, delete-orphan", "order_by": "QuoteItem.position"},
    )


class QuoteItem(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    quote_id: int = Field(foreign_key="quote.id", index=True)
    position: int = 0
    # Producto del catálogo (product_id) o línea libre. Los datos se copian siempre.
    product_id: int | None = Field(default=None, foreign_key="product.id")
    sku: str = Field(default="", max_length=64)
    description: str = Field(default="")
    note: str = Field(default="")
    qty: Decimal = Field(default=Decimal("1"), max_digits=12, decimal_places=3)
    # Precio en la moneda de la cotización
    unit_price: Decimal = Field(default=Decimal("0"), max_digits=14, decimal_places=4)
    line_total: Decimal = Field(default=Decimal("0"), max_digits=14, decimal_places=2)
    # Precio y moneda originales del catálogo, para recalcular si cambia moneda o tipo de cambio
    source_price: Decimal | None = Field(default=None, max_digits=14, decimal_places=4)
    source_currency: Currency | None = None

    quote: Quote | None = Relationship(back_populates="items")
