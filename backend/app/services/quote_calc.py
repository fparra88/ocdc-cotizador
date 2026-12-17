"""Cálculos de cotización con Decimal. Debe coincidir con frontend/src/core/utils/money.js:
total de línea = redondeo a 2 decimales de (cantidad × precio); subtotal = suma de líneas;
IVA = redondeo a 2 decimales de (subtotal × tasa); total = subtotal + IVA. Redondeo ROUND_HALF_UP."""
from collections.abc import Iterable
from decimal import ROUND_HALF_UP, Decimal

from sqlmodel import Session, func, select

from app.core.config import settings
from app.models import Currency, Quote

CENT = Decimal("0.01")
PRICE = Decimal("0.0001")


def money(value) -> Decimal:
    return Decimal(str(value)).quantize(CENT, rounding=ROUND_HALF_UP)


def line_total(qty, unit_price) -> Decimal:
    return money(Decimal(str(qty)) * Decimal(str(unit_price)))


def tax_rate() -> Decimal:
    return Decimal(str(settings.QUOTE_TAX_RATE))


def compute_totals(lines: Iterable[tuple]) -> tuple[Decimal, Decimal, Decimal]:
    """lines: [(qty, unit_price)] → (subtotal, iva, total)."""
    subtotal = sum((line_total(q, p) for q, p in lines), Decimal("0")).quantize(CENT)
    tax = money(subtotal * tax_rate())
    return subtotal, tax, subtotal + tax


def convert_price(amount, source: Currency | str, target: Currency | str, rate) -> Decimal:
    """Convierte un precio entre MXN y USD; rate = MXN por 1 USD."""
    source, target = Currency(source), Currency(target)
    amount, rate = Decimal(str(amount)), Decimal(str(rate))
    if source == target:
        return amount.quantize(PRICE, rounding=ROUND_HALF_UP)
    if source == Currency.USD:
        return (amount * rate).quantize(PRICE, rounding=ROUND_HALF_UP)
    return (amount / rate).quantize(PRICE, rounding=ROUND_HALF_UP)


def format_folio(number: int) -> str:
    return f"{settings.FOLIO_PREFIX}-{number:04d}"


def next_folio_number(session: Session) -> int:
    current = session.exec(select(func.max(Quote.folio_number))).one()
    return max((current or 0) + 1, settings.FOLIO_START)
