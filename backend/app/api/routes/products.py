from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlmodel import col, func, or_, select, update

from app.api.deps import CurrentUser, SessionDep
from app.models import Product, QuoteItem
from app.schemas.common import Page
from app.schemas.product import ProductIn, ProductRead

router = APIRouter(prefix="/products", tags=["productos"])


def _get(session, product_id: int) -> Product:
    product = session.get(Product, product_id)
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Producto no encontrado")
    return product


def _save(session, product: Product) -> Product:
    product.sku = product.sku.strip()
    session.add(product)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, f"Ya existe un producto con el modelo/SKU {product.sku}")
    session.refresh(product)
    return product


@router.get("", response_model=Page[ProductRead])
def list_products(session: SessionDep, _: CurrentUser, q: str = "", active: bool | None = None,
                  limit: int = Query(50, le=200), offset: int = 0):
    stmt = select(Product)
    if q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(col(Product.sku).ilike(like), col(Product.name).ilike(like),
                              col(Product.description).ilike(like)))
    if active is not None:
        stmt = stmt.where(Product.active == active)
    total = session.exec(select(func.count()).select_from(stmt.subquery())).one()
    items = session.exec(stmt.order_by(Product.sku).offset(offset).limit(limit)).all()
    return Page(items=items, total=total)


@router.post("", response_model=ProductRead, status_code=201)
def create_product(data: ProductIn, session: SessionDep, _: CurrentUser):
    return _save(session, Product(**data.model_dump()))


@router.get("/{product_id}", response_model=ProductRead)
def get_product(product_id: int, session: SessionDep, _: CurrentUser):
    return _get(session, product_id)


@router.put("/{product_id}", response_model=ProductRead)
def update_product(product_id: int, data: ProductIn, session: SessionDep, _: CurrentUser):
    product = _get(session, product_id)
    for k, v in data.model_dump().items():
        setattr(product, k, v)
    return _save(session, product)


@router.delete("/{product_id}", status_code=204)
def delete_product(product_id: int, session: SessionDep, _: CurrentUser):
    product = _get(session, product_id)
    # Las partidas conservan la copia de modelo, descripción y precio
    session.exec(update(QuoteItem).where(QuoteItem.product_id == product_id).values(product_id=None))
    session.delete(product)
    session.commit()
