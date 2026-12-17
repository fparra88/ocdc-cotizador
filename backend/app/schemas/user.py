from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.config import settings
from app.models.user import Role


def validate_password(value: str) -> str:
    if len(value) < settings.MIN_PASSWORD_LENGTH:
        raise ValueError(f"La contraseña debe tener al menos {settings.MIN_PASSWORD_LENGTH} caracteres")
    if len(value.encode()) > 72:  # límite de bcrypt
        raise ValueError("La contraseña es demasiado larga (máximo 72 bytes)")
    return value


class UserOption(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    full_name: str
    email: str


class UserAdminRead(BaseModel):
    """Vista completa para la gestión de usuarios (nunca incluye la contraseña)."""

    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    full_name: str
    role: Role
    is_active: bool
    is_superuser: bool
    created_at: datetime
    created_by_id: int | None = None
    created_by_name: str | None = None
    updated_at: datetime | None = None
    updated_by_id: int | None = None
    updated_by_name: str | None = None


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=1, max_length=255)
    password: str
    role: Role = Role.user

    _check_password = field_validator("password")(validate_password)

    @field_validator("full_name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Indica el nombre del usuario")
        return v


class UserUpdate(BaseModel):
    email: EmailStr | None = None
    full_name: str | None = Field(default=None, min_length=1, max_length=255)
    password: str | None = None
    role: Role | None = None
    is_active: bool | None = None

    @field_validator("password")
    @classmethod
    def _check_password(cls, v: str | None) -> str | None:
        return None if v in (None, "") else validate_password(v)

    @field_validator("full_name")
    @classmethod
    def _strip_name(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = v.strip()
        if not v:
            raise ValueError("Indica el nombre del usuario")
        return v


class PasswordChange(BaseModel):
    current_password: str
    new_password: str

    _check_password = field_validator("new_password")(validate_password)
