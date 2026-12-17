import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.db import get_session
from app.main import app
from app.models import User


@pytest.fixture()
def engine():
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    SQLModel.metadata.create_all(eng)
    return eng


@pytest.fixture()
def session(engine):
    with Session(engine) as s:
        yield s


@pytest.fixture()
def user(session):
    u = User(email="agente@ocdc.mx", full_name="Oscar Loza", hashed_password=hash_password("x"))
    session.add(u)
    session.commit()
    session.refresh(u)
    return u


@pytest.fixture()
def manager(session):
    u = User(email="gerente@ocdc.mx", full_name="Gerente", hashed_password=hash_password("clave-gerente"), role="gerencia")
    session.add(u)
    session.commit()
    session.refresh(u)
    return u


@pytest.fixture()
def superuser(session):
    u = User(email="root@ocdc.mx", full_name="Superusuario", hashed_password=hash_password("clave-root"),
             role="gerencia", is_superuser=True)
    session.add(u)
    session.commit()
    session.refresh(u)
    return u


@pytest.fixture()
def make_client(engine, tmp_path, monkeypatch):
    """Fábrica de clientes HTTP autenticados como el usuario indicado."""
    monkeypatch.setattr(settings, "STORAGE_DIR", tmp_path)
    monkeypatch.setattr(settings, "SUPERUSER_EMAIL", "")  # el arranque no debe tocar la base real
    monkeypatch.setattr(settings, "SUPERUSER_PASSWORD", "")

    def _session():
        with Session(engine) as s:
            yield s

    app.dependency_overrides[get_session] = _session
    opened = []

    def _make(u):
        c = TestClient(app)
        c.__enter__()
        opened.append(c)
        c.headers["Authorization"] = f"Bearer {create_access_token(u.id)}"
        return c

    yield _make
    for c in opened:
        c.__exit__(None, None, None)
    app.dependency_overrides.clear()


@pytest.fixture()
def client(make_client, user):
    return make_client(user)


def quote_payload(**overrides):
    base = {
        "client_name": "ERNESTO ELIZALDE",
        "agent_name": "OSCAR ANTONIO LOZA GONZALEZ",
        "date": "2026-09-26",
        "validity_text": "5 DIAS",
        "items": [
            {"qty": "1", "sku": "1783-US8T", "description": "Conmutador Stratix 2000",
             "note": "EQUIPO SIN CAJA GARANTIZADO ESTETICA 90", "unit_price": "2400"},
            {"qty": "1", "sku": "1783-US8T", "description": "Conmutador Stratix 2000", "unit_price": "4800"},
        ],
    }
    base.update(overrides)
    return base
