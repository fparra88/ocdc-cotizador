from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlmodel import Session

from app.api.routes import auth, clients, design, exchange_rate, health, products, quotes, users
from app.core.config import settings
from app.db import engine
from app.services.users import ensure_superuser


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Sincroniza el superusuario del .env con la base (idempotente)
    if settings.SUPERUSER_EMAIL and settings.SUPERUSER_PASSWORD:
        with Session(engine) as session:
            ensure_superuser(session)
    yield


app = FastAPI(title=settings.APP_NAME, version="0.3.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

api = APIRouter(prefix="/api")
for r in (health, auth, users, clients, products, quotes, design, exchange_rate):
    api.include_router(r.router)
app.include_router(api)


# --- Monolito: sirve el frontend compilado (si existe) con fallback de SPA ---
_dist = settings.FRONTEND_DIST.resolve()
if (_dist / "index.html").is_file():
    if (_dist / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=_dist / "assets"), name="frontend-assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def spa(full_path: str):
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="No encontrado")
        candidate = (_dist / full_path).resolve()
        if full_path and candidate.is_file() and candidate.is_relative_to(_dist):
            return FileResponse(candidate)
        return FileResponse(_dist / "index.html")
