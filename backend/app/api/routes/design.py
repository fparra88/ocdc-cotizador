from fastapi import APIRouter, HTTPException, Response, UploadFile, status
from fastapi.responses import FileResponse

from app.api.deps import CurrentUser, SessionDep
from app.core.config import settings
from app.schemas.design import DesignConfig
from app.services import assets
from app.services.design import get_design, save_design
from app.services.pdf.renderer import render_pdf
from app.services.pdf.sample import SAMPLE_QUOTE

router = APIRouter(tags=["diseño pdf"])


@router.get("/design", response_model=DesignConfig)
def read_design(session: SessionDep, _: CurrentUser):
    return get_design(session)


@router.put("/design", response_model=DesignConfig)
def update_design(cfg: DesignConfig, session: SessionDep, _: CurrentUser):
    return save_design(session, cfg)


@router.post("/design/reset", response_model=DesignConfig)
def reset_design(session: SessionDep, _: CurrentUser):
    return save_design(session, DesignConfig())


@router.get("/design/defaults", response_model=DesignConfig)
def design_defaults(_: CurrentUser):
    return DesignConfig()


@router.post("/design/preview")
def preview_design(cfg: DesignConfig, _: CurrentUser):
    """PDF de ejemplo con un diseño sin guardar."""
    pdf = render_pdf(SAMPLE_QUOTE, cfg.model_dump(mode="json"))
    return Response(pdf, media_type="application/pdf", headers={"Cache-Control": "no-store"})


@router.get("/assets")
def list_assets(_: CurrentUser):
    return assets.list_assets()


@router.post("/assets", status_code=201)
async def upload_asset(file: UploadFile, _: CurrentUser):
    data = await file.read(settings.MAX_UPLOAD_MB * 1024 * 1024 + 1)
    try:
        ref = assets.save_upload(data)
    except assets.AssetError as e:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(e))
    return {"ref": ref}


@router.get("/assets/{kind}/{name}")
def get_asset(kind: str, name: str, _: CurrentUser):
    path = assets.resolve(f"{kind}:{name}")
    if not path:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Imagen no encontrada")
    return FileResponse(path, media_type=assets.mime_for(path), headers={"Cache-Control": "private, max-age=3600"})


@router.delete("/assets/upload/{name}", status_code=204)
def delete_asset(name: str, session: SessionDep, _: CurrentUser):
    ref = f"upload:{name}"
    cfg = get_design(session)
    if ref in (cfg.header.logo, cfg.bank.logo) or ref in cfg.brands.logos:
        raise HTTPException(status.HTTP_409_CONFLICT, "La imagen está en uso en el diseño guardado")
    if not assets.delete_upload(name):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Imagen no encontrada")
