from sqlmodel import Session

from app.models import QuoteDesign
from app.models.base import utcnow
from app.schemas.design import DesignConfig

DESIGN_ID = 1


def get_design(session: Session) -> DesignConfig:
    row = session.get(QuoteDesign, DESIGN_ID)
    if not row:
        return DesignConfig()
    # Campos nuevos en versiones futuras toman su valor por defecto
    return DesignConfig.model_validate(row.config)


def save_design(session: Session, cfg: DesignConfig) -> DesignConfig:
    row = session.get(QuoteDesign, DESIGN_ID) or QuoteDesign(id=DESIGN_ID)
    row.config = cfg.model_dump(mode="json")
    row.updated_at = utcnow()
    session.add(row)
    session.commit()
    return cfg
