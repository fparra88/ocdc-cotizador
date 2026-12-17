from fastapi import APIRouter, HTTPException, Query, status
from sqlmodel import col, func, or_, select, update

from app.api.deps import CurrentUser, SessionDep
from app.models import Client, Quote
from app.schemas.client import ClientIn, ClientRead
from app.schemas.common import Page

router = APIRouter(prefix="/clients", tags=["clientes"])


def _get(session, client_id: int) -> Client:
    client = session.get(Client, client_id)
    if not client:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Cliente no encontrado")
    return client


@router.get("", response_model=Page[ClientRead])
def list_clients(session: SessionDep, _: CurrentUser, q: str = "", limit: int = Query(50, le=200), offset: int = 0):
    stmt = select(Client)
    if q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(col(Client.name).ilike(like), col(Client.rfc).ilike(like),
                              col(Client.email).ilike(like), col(Client.contact_name).ilike(like)))
    total = session.exec(select(func.count()).select_from(stmt.subquery())).one()
    items = session.exec(stmt.order_by(Client.name).offset(offset).limit(limit)).all()
    return Page(items=items, total=total)


@router.post("", response_model=ClientRead, status_code=201)
def create_client(data: ClientIn, session: SessionDep, _: CurrentUser):
    client = Client(**data.model_dump())
    client.rfc = client.rfc.upper().strip()
    session.add(client)
    session.commit()
    session.refresh(client)
    return client


@router.get("/{client_id}", response_model=ClientRead)
def get_client(client_id: int, session: SessionDep, _: CurrentUser):
    return _get(session, client_id)


@router.put("/{client_id}", response_model=ClientRead)
def update_client(client_id: int, data: ClientIn, session: SessionDep, _: CurrentUser):
    client = _get(session, client_id)
    for k, v in data.model_dump().items():
        setattr(client, k, v)
    client.rfc = client.rfc.upper().strip()
    session.add(client)
    session.commit()
    session.refresh(client)
    return client


@router.delete("/{client_id}", status_code=204)
def delete_client(client_id: int, session: SessionDep, _: CurrentUser):
    client = _get(session, client_id)
    # Las cotizaciones conservan la copia de los datos del cliente
    session.exec(update(Quote).where(Quote.client_id == client_id).values(client_id=None))
    session.delete(client)
    session.commit()
