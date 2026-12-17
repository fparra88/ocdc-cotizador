from datetime import date
from decimal import Decimal

import httpx
import pytest

from app.core.config import settings
from app.services import banxico

PAYLOAD = {"bmx": {"series": [{"idSerie": "SF43718", "datos": [{"fecha": "14/12/2026", "dato": "18.3456"}]}]}}


@pytest.fixture(autouse=True)
def _reset(monkeypatch):
    banxico.clear_cache()
    monkeypatch.setattr(settings, "BANXICO_TOKEN", "token-de-prueba")
    yield
    banxico.clear_cache()


def _fake_get(calls, response):
    def fake(url, headers=None, timeout=None):
        calls.append((url, headers))
        return response
    return fake


def test_parse_response():
    r = banxico.parse_response(PAYLOAD)
    assert r.rate == Decimal("18.3456")
    assert r.date == date(2026, 12, 14)


@pytest.mark.parametrize("dato", ["N/E", "", "0", "-1"])
def test_parse_response_invalid(dato):
    bad = {"bmx": {"series": [{"datos": [{"fecha": "14/12/2026", "dato": dato}]}]}}
    with pytest.raises(banxico.BanxicoError):
        banxico.parse_response(bad)


def test_endpoint_requires_auth(client):
    client.headers.pop("Authorization")
    assert client.get("/api/exchange-rate").status_code == 401


def test_endpoint_ok_sends_token_and_caches(client, monkeypatch):
    calls = []
    monkeypatch.setattr(httpx, "get", _fake_get(calls, httpx.Response(200, json=PAYLOAD)))
    r = client.get("/api/exchange-rate")
    assert r.status_code == 200
    body = r.json()
    assert Decimal(str(body["rate"])) == Decimal("18.3456")
    assert body["date"] == "2026-12-14"
    assert calls[0][1]["Bmx-Token"] == "token-de-prueba"
    assert "SF43718" in calls[0][0]

    client.get("/api/exchange-rate")
    assert len(calls) == 1  # segunda llamada desde caché
    client.get("/api/exchange-rate?refresh=true")
    assert len(calls) == 2


def test_endpoint_without_token(client, monkeypatch):
    monkeypatch.setattr(settings, "BANXICO_TOKEN", "")
    r = client.get("/api/exchange-rate")
    assert r.status_code == 503
    assert "BANXICO_TOKEN" in r.json()["detail"]


def test_endpoint_banxico_rejects_token(client, monkeypatch):
    monkeypatch.setattr(httpx, "get", _fake_get([], httpx.Response(401)))
    r = client.get("/api/exchange-rate")
    assert r.status_code == 503
    assert "token" in r.json()["detail"].lower()


def test_endpoint_network_error(client, monkeypatch):
    def boom(*a, **k):
        raise httpx.ConnectError("sin red")
    monkeypatch.setattr(httpx, "get", boom)
    assert client.get("/api/exchange-rate").status_code == 503
