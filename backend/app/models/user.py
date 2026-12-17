from datetime import datetime
from enum import StrEnum

from sqlmodel import Field, SQLModel

from app.models.base import utcnow


class Role(StrEnum):
    gerencia = "gerencia"
    user = "user"


class User(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    email: str = Field(index=True, unique=True, max_length=255)
    full_name: str = Field(default="", max_length=255)
    hashed_password: str
    is_active: bool = True
    # Nivel de acceso (texto, no ENUM de base de datos). El superusuario lo define el .env.
    role: str = Field(default=Role.user.value, max_length=20)
    is_superuser: bool = False
    created_at: datetime = Field(default_factory=utcnow)
    # Auditoría de la gestión de usuarios
    created_by_id: int | None = Field(default=None, foreign_key="user.id")
    updated_at: datetime | None = None
    updated_by_id: int | None = Field(default=None, foreign_key="user.id")

    @property
    def is_manager(self) -> bool:
        """Gerencia tiene los mismos privilegios que el superusuario."""
        return self.is_superuser or self.role == Role.gerencia.value
