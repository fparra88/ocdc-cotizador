from datetime import date
from decimal import Decimal

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from app.api.deps import CurrentUser
from app.services import banxico

router = APIRouter(prefix="/exchange-rate", tags=["exchange-rate"])


class ExchangeRateOut(BaseModel):
    rate: Decimal
    date: date
    source: str


@router.get("", response_model=ExchangeRateOut)
def get_rate(_user: CurrentUser, refresh: bool = False):
    """Último tipo de cambio FIX de Banxico (MXN por 1 USD)."""
    try:
        result = banxico.get_exchange_rate(force=refresh)
    except banxico.BanxicoError as e:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(e)) from None
    return ExchangeRateOut(rate=result.rate, date=result.date, source=result.source)
