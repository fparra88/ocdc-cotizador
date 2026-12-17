"""Tipo de cambio FIX de Banxico (serie SF43718, MXN por 1 USD)."""
import threading
import time
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

import httpx

from app.core.config import settings

SERIES_ID = "SF43718"
URL = f"https://www.banxico.org.mx/SieAPIRest/service/v1/series/{SERIES_ID}/datos/oportuno"
CACHE_SECONDS = 3600
TIMEOUT_SECONDS = 8


class BanxicoError(Exception):
    """Error al consultar Banxico; el mensaje es apto para mostrarse al usuario."""


@dataclass(frozen=True)
class ExchangeRate:
    rate: Decimal
    date: date
    source: str = "Banxico FIX"


_lock = threading.Lock()
_cache: tuple[float, ExchangeRate] | None = None


def parse_response(payload: dict) -> ExchangeRate:
    try:
        dato = payload["bmx"]["series"][0]["datos"][0]
        rate = Decimal(str(dato["dato"]).replace(",", "").strip())
        when = datetime.strptime(dato["fecha"], "%d/%m/%Y").date()
    except (KeyError, IndexError, TypeError, ValueError, InvalidOperation):
        raise BanxicoError("Banxico no devolvió un tipo de cambio válido.") from None
    if rate <= 0:
        raise BanxicoError("Banxico no devolvió un tipo de cambio válido.")
    return ExchangeRate(rate=rate, date=when)


def _fetch() -> ExchangeRate:
    if not settings.BANXICO_TOKEN:
        raise BanxicoError("Falta configurar BANXICO_TOKEN en el servidor.")
    try:
        resp = httpx.get(
            URL,
            headers={"Bmx-Token": settings.BANXICO_TOKEN, "Accept": "application/json"},
            timeout=TIMEOUT_SECONDS,
        )
    except httpx.HTTPError:
        raise BanxicoError("No se pudo conectar con Banxico.") from None
    if resp.status_code in (401, 403):
        raise BanxicoError("Banxico rechazó el token (BANXICO_TOKEN inválido).")
    if resp.status_code != 200:
        raise BanxicoError(f"Banxico respondió con error {resp.status_code}.")
    try:
        return parse_response(resp.json())
    except ValueError:
        raise BanxicoError("Banxico devolvió una respuesta ilegible.") from None


def get_exchange_rate(force: bool = False) -> ExchangeRate:
    """Último FIX publicado, con caché en memoria de una hora."""
    global _cache
    with _lock:
        now = time.monotonic()
        if not force and _cache and now - _cache[0] < CACHE_SECONDS:
            return _cache[1]
        result = _fetch()
        _cache = (now, result)
        return result


def clear_cache() -> None:
    global _cache
    with _lock:
        _cache = None
