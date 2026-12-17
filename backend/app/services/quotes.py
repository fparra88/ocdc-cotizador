"""Reglas de negocio de cotizaciones: copia de datos, partidas, totales, folio, estados y PDF congelado."""
from pathlib import Path

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session

from app.core.config import settings
from app.models import Client, Product, Quote, QuoteItem, QuoteStatus, User
from app.models.base import utcnow
from app.schemas.quote import QuoteIn
from app.services import quote_calc
from app.services.design import get_design
from app.services.pdf.renderer import render_pdf

FOLIO_RETRIES = 5


def _fill_snapshot(session: Session, data: QuoteIn) -> QuoteIn:
    """Completa los datos copiados desde el catálogo cuando vienen vacíos y valida las referencias."""
    data = data.model_copy(deep=True)
    if data.client_id is not None:
        client = session.get(Client, data.client_id)
        if not client:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "El cliente seleccionado no existe")
        if not data.client_name.strip():
            data.client_name = client.name
            data.client_rfc = data.client_rfc or client.rfc
            data.client_email = data.client_email or client.email
            data.client_phone = data.client_phone or client.phone
            data.client_address = data.client_address or client.address
            data.client_contact = data.client_contact or client.contact_name
    if not data.client_name.strip():
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Indica el cliente de la cotización")

    if data.agent_id is not None:
        agent = session.get(User, data.agent_id)
        if not agent:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "El agente seleccionado no existe")
        if not data.agent_name.strip():
            data.agent_name = agent.full_name or agent.email

    product_ids = {it.product_id for it in data.items if it.product_id is not None}
    for pid in product_ids:
        if not session.get(Product, pid):
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, f"El producto {pid} no existe")
    return data


def _apply(quote: Quote, data: QuoteIn) -> None:
    fields = data.model_dump(exclude={"items"})
    for k, v in fields.items():
        setattr(quote, k, v.strip() if isinstance(v, str) else v)
    quote.client_rfc = quote.client_rfc.upper()

    quote.items.clear()
    for pos, it in enumerate(data.items):
        quote.items.append(QuoteItem(
            position=pos,
            product_id=it.product_id,
            sku=it.sku.strip(),
            description=it.description.strip(),
            note=it.note.strip(),
            qty=it.qty,
            unit_price=it.unit_price,
            line_total=quote_calc.line_total(it.qty, it.unit_price),
            source_price=it.source_price,
            source_currency=it.source_currency,
        ))
    quote.subtotal, quote.tax, quote.total = quote_calc.compute_totals((i.qty, i.unit_price) for i in data.items)
    quote.updated_at = utcnow()


def create_quote(session: Session, data: QuoteIn, user: User) -> Quote:
    data = _fill_snapshot(session, data)
    for _ in range(FOLIO_RETRIES):
        number = quote_calc.next_folio_number(session)
        quote = Quote(folio_number=number, folio=quote_calc.format_folio(number), created_by_id=user.id,
                      date=data.date)
        _apply(quote, data)
        session.add(quote)
        try:
            session.commit()
        except IntegrityError:
            # Otro usuario tomó el mismo folio al mismo tiempo: se reintenta con el siguiente
            session.rollback()
            continue
        session.refresh(quote)
        return quote
    raise HTTPException(status.HTTP_409_CONFLICT, "No se pudo asignar el folio, intenta de nuevo")


def update_quote(session: Session, quote: Quote, data: QuoteIn) -> Quote:
    ensure_editable(quote)
    data = _fill_snapshot(session, data)
    _apply(quote, data)
    session.add(quote)
    session.commit()
    session.refresh(quote)
    return quote


def ensure_editable(quote: Quote) -> None:
    if quote.status != QuoteStatus.borrador:
        raise HTTPException(status.HTTP_409_CONFLICT,
                            "Solo se pueden modificar cotizaciones en borrador. Regrésala a borrador para editarla.")


def to_input(quote: Quote) -> QuoteIn:
    return QuoteIn.model_validate({
        **quote.model_dump(),
        "items": [it.model_dump() for it in quote.items],
    })


def render_data(quote: Quote | None, data: QuoteIn | None = None, folio: str = "BORRADOR") -> dict:
    """Diccionario que recibe la plantilla. Si se pasa data (borrador sin guardar) se calcula al vuelo."""
    if data is None:
        data = to_input(quote)
        folio = quote.folio
    items = [{**it.model_dump(), "line_total": quote_calc.line_total(it.qty, it.unit_price)} for it in data.items]
    subtotal, tax, total = quote_calc.compute_totals((it.qty, it.unit_price) for it in data.items)
    return {**data.model_dump(exclude={"items"}), "folio": folio, "items": items,
            "subtotal": subtotal, "tax": tax, "total": total}


def build_pdf(session: Session, quote: Quote) -> bytes:
    """PDF de una cotización guardada: el congelado si existe, si no se genera con el diseño actual."""
    frozen = frozen_path(quote)
    if frozen and frozen.is_file():
        return frozen.read_bytes()
    return render_pdf(render_data(quote), get_design(session).model_dump(mode="json"))


def frozen_path(quote: Quote) -> Path | None:
    return Path(settings.STORAGE_DIR) / quote.pdf_path if quote.pdf_path else None


def change_status(session: Session, quote: Quote, new: QuoteStatus) -> Quote:
    if new == quote.status:
        return quote
    if new == QuoteStatus.borrador:
        # Al regresar a borrador se descarta el PDF congelado
        path = frozen_path(quote)
        if path and path.is_file():
            path.unlink()
        quote.pdf_path = None
    elif quote.status == QuoteStatus.borrador:
        # Sale de borrador (enviada / aceptada / rechazada): se congela el PDF tal como está hoy
        if not quote.items:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "La cotización no tiene partidas")
        pdf = render_pdf(render_data(quote), get_design(session).model_dump(mode="json"))
        rel = Path("quotes") / f"{quote.folio}.pdf"
        dest = Path(settings.STORAGE_DIR) / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(pdf)
        quote.pdf_path = rel.as_posix()
    quote.status = new
    quote.updated_at = utcnow()
    session.add(quote)
    session.commit()
    session.refresh(quote)
    return quote


def duplicate(session: Session, quote: Quote, user: User) -> Quote:
    from datetime import date

    data = to_input(quote)
    data.date = date.today()
    return create_quote(session, data, user)


def pdf_filename(quote_folio: str, client_name: str) -> str:
    safe = "".join(ch for ch in client_name.upper() if ch.isalnum() or ch in " -_").strip()[:60]
    return f"{quote_folio} {safe}.pdf".strip()
