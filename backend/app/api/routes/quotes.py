from urllib.parse import quote as urlquote

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlmodel import col, func, or_, select

from app.api.deps import CurrentUser, SessionDep
from app.models import Quote, QuoteStatus
from app.schemas.common import Page
from app.schemas.quote import QuoteIn, QuoteRead, QuoteSummary, StatusIn
from app.services import quotes as svc
from app.services.design import get_design
from app.services.pdf.renderer import render_pdf

router = APIRouter(prefix="/quotes", tags=["cotizaciones"])


def _get(session, quote_id: int) -> Quote:
    quote = session.get(Quote, quote_id)
    if not quote:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Cotización no encontrada")
    return quote


def _read(quote: Quote) -> QuoteRead:
    return QuoteRead.model_validate({**quote.model_dump(), "items": quote.items,
                                     "has_frozen_pdf": bool(quote.pdf_path)})


def _pdf_response(pdf: bytes, filename: str, download: bool) -> Response:
    disposition = "attachment" if download else "inline"
    return Response(pdf, media_type="application/pdf", headers={
        "Content-Disposition": f"{disposition}; filename*=UTF-8''{urlquote(filename)}",
        "Cache-Control": "no-store",
    })


@router.get("", response_model=Page[QuoteSummary])
def list_quotes(session: SessionDep, _: CurrentUser, q: str = "", status_: QuoteStatus | None = Query(None, alias="status"),
                limit: int = Query(50, le=200), offset: int = 0):
    stmt = select(Quote)
    if q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(col(Quote.folio).ilike(like), col(Quote.client_name).ilike(like),
                              col(Quote.agent_name).ilike(like)))
    if status_:
        stmt = stmt.where(Quote.status == status_)
    total = session.exec(select(func.count()).select_from(stmt.subquery())).one()
    items = session.exec(stmt.order_by(col(Quote.folio_number).desc()).offset(offset).limit(limit)).all()
    return Page(items=items, total=total)


@router.post("", response_model=QuoteRead, status_code=201)
def create_quote(data: QuoteIn, session: SessionDep, user: CurrentUser):
    return _read(svc.create_quote(session, data, user))


@router.post("/preview")
def preview_quote(data: QuoteIn, session: SessionDep, _: CurrentUser, quote_id: int | None = None):
    """PDF de un borrador sin guardarlo (vista previa del editor)."""
    folio = _get(session, quote_id).folio if quote_id else "BORRADOR"
    if not data.client_name.strip() and data.client_id is None:
        data = data.model_copy(update={"client_name": "—"})
    data = svc._fill_snapshot(session, data)
    pdf = render_pdf(svc.render_data(None, data, folio), get_design(session).model_dump(mode="json"))
    return _pdf_response(pdf, f"{folio}.pdf", download=False)


@router.get("/{quote_id}", response_model=QuoteRead)
def get_quote(quote_id: int, session: SessionDep, _: CurrentUser):
    return _read(_get(session, quote_id))


@router.put("/{quote_id}", response_model=QuoteRead)
def update_quote(quote_id: int, data: QuoteIn, session: SessionDep, _: CurrentUser):
    return _read(svc.update_quote(session, _get(session, quote_id), data))


@router.delete("/{quote_id}", status_code=204)
def delete_quote(quote_id: int, session: SessionDep, _: CurrentUser):
    quote = _get(session, quote_id)
    if quote.status != QuoteStatus.borrador:
        raise HTTPException(status.HTTP_409_CONFLICT, "Solo se pueden eliminar cotizaciones en borrador")
    session.delete(quote)
    session.commit()


@router.post("/{quote_id}/duplicate", response_model=QuoteRead, status_code=201)
def duplicate_quote(quote_id: int, session: SessionDep, user: CurrentUser):
    return _read(svc.duplicate(session, _get(session, quote_id), user))


@router.post("/{quote_id}/status", response_model=QuoteRead)
def set_status(quote_id: int, data: StatusIn, session: SessionDep, _: CurrentUser):
    return _read(svc.change_status(session, _get(session, quote_id), data.status))


@router.get("/{quote_id}/pdf")
def quote_pdf(quote_id: int, session: SessionDep, _: CurrentUser, download: bool = False):
    quote = _get(session, quote_id)
    return _pdf_response(svc.build_pdf(session, quote), svc.pdf_filename(quote.folio, quote.client_name), download)
