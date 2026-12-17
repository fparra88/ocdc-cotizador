from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    APP_NAME: str = "OCDC Cotizador"
    DATABASE_URL: str = "sqlite:///./cotizador.db"
    SECRET_KEY: str = "dev-secret-change-me"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720
    CORS_ORIGINS: str = "http://localhost:5173"
    BANXICO_TOKEN: str = ""

    # Superusuario: vive en el .env y se sincroniza con la base al arrancar. Sin ambos valores no se crea.
    SUPERUSER_EMAIL: str = ""
    SUPERUSER_PASSWORD: str = ""
    MIN_PASSWORD_LENGTH: int = 8

    # Archivos subidos (logos) y PDFs congelados de cotizaciones enviadas
    STORAGE_DIR: Path = BACKEND_DIR / "storage"
    # Frontend compilado (monolito). Si la carpeta existe, FastAPI lo sirve en "/" con fallback de SPA.
    FRONTEND_DIST: Path = BACKEND_DIR.parent / "frontend" / "dist"
    # Cotizaciones
    QUOTE_TAX_RATE: float = 0.16
    FOLIO_PREFIX: str = "OCDC"
    FOLIO_START: int = 1
    MAX_UPLOAD_MB: int = 2

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()
