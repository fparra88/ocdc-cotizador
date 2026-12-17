"""Reglas de la gestión de usuarios: niveles, superusuario del .env, protecciones y auditoría."""
import logging

from fastapi import HTTPException, status
from sqlalchemy import or_, update
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.core.config import settings
from app.core.security import hash_password, verify_password
from app.models import Quote, Role, User
from app.models.base import utcnow
from app.schemas.user import PasswordChange, UserAdminRead, UserCreate, UserUpdate

log = logging.getLogger(__name__)

SUPERUSER_LOCKED = "El superusuario se administra desde el archivo .env"


def normalize_email(email: str) -> str:
    return email.lower().strip()


def _email_taken(session: Session, email: str, exclude_id: int | None = None) -> bool:
    found = session.exec(select(User).where(User.email == email)).first()
    return bool(found and found.id != exclude_id)


def _duplicate() -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, "Ya existe un usuario con ese correo")


def get_user(session: Session, user_id: int) -> User:
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Usuario no encontrado")
    return user


def read_many(session: Session, users: list[User]) -> list[UserAdminRead]:
    """Convierte a la vista de gestión, resolviendo los nombres de quien creó o editó."""
    ids = {i for u in users for i in (u.created_by_id, u.updated_by_id) if i}
    names = {}
    if ids:
        names = {u.id: (u.full_name or u.email) for u in session.exec(select(User).where(User.id.in_(ids))).all()}
    out = []
    for u in users:
        item = UserAdminRead.model_validate(u)
        item.created_by_name = names.get(u.created_by_id)
        item.updated_by_name = names.get(u.updated_by_id)
        out.append(item)
    return out


def list_users(session: Session) -> list[UserAdminRead]:
    users = session.exec(select(User).order_by(User.full_name, User.email)).all()
    return read_many(session, list(users))


def create_user(session: Session, data: UserCreate, actor: User) -> User:
    email = normalize_email(data.email)
    if _email_taken(session, email):
        raise _duplicate()
    user = User(
        email=email,
        full_name=data.full_name,
        hashed_password=hash_password(data.password),
        role=data.role.value,
        created_by_id=actor.id,
    )
    session.add(user)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise _duplicate()
    session.refresh(user)
    return user


def update_user(session: Session, user: User, data: UserUpdate, actor: User) -> User:
    if user.is_superuser:
        raise HTTPException(status.HTTP_403_FORBIDDEN, SUPERUSER_LOCKED)
    changes = data.model_dump(exclude_unset=True)

    if user.id == actor.id:
        if "role" in changes and changes["role"] != user.role:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "No puedes cambiar tu propio nivel")
        if changes.get("is_active") is False:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "No puedes desactivar tu propia cuenta")

    if "email" in changes and changes["email"] is not None:
        email = normalize_email(changes["email"])
        if _email_taken(session, email, exclude_id=user.id):
            raise _duplicate()
        user.email = email
    if changes.get("full_name") is not None:
        user.full_name = changes["full_name"]
    if changes.get("role") is not None:
        user.role = changes["role"].value
    if changes.get("is_active") is not None:
        user.is_active = changes["is_active"]
    if changes.get("password"):
        user.hashed_password = hash_password(changes["password"])

    user.updated_at = utcnow()
    user.updated_by_id = actor.id
    session.add(user)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise _duplicate()
    session.refresh(user)
    return user


def delete_user(session: Session, user: User, actor: User) -> None:
    """Borrado real solo si no tiene cotizaciones; si las tiene, hay que desactivarlo."""
    if user.is_superuser:
        raise HTTPException(status.HTTP_403_FORBIDDEN, SUPERUSER_LOCKED)
    if user.id == actor.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "No puedes eliminar tu propia cuenta")
    has_quotes = session.exec(
        select(Quote.id).where(or_(Quote.created_by_id == user.id, Quote.agent_id == user.id)).limit(1)
    ).first()
    if has_quotes:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "El usuario tiene cotizaciones asociadas y no se puede eliminar; desactívalo en su lugar",
        )
    # Los campos de auditoría de otros usuarios que lo apuntan se limpian
    session.exec(update(User).where(User.created_by_id == user.id).values(created_by_id=None))
    session.exec(update(User).where(User.updated_by_id == user.id).values(updated_by_id=None))
    session.delete(user)
    session.commit()


def change_own_password(session: Session, user: User, data: PasswordChange) -> None:
    if not verify_password(data.current_password, user.hashed_password):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "La contraseña actual no es correcta")
    user.hashed_password = hash_password(data.new_password)
    user.updated_at = utcnow()
    user.updated_by_id = user.id
    session.add(user)
    session.commit()


def ensure_superuser(session: Session) -> User | None:
    """Sincroniza el superusuario del .env con la base. Idempotente; se ejecuta al arrancar."""
    email = normalize_email(settings.SUPERUSER_EMAIL)
    password = settings.SUPERUSER_PASSWORD
    if not email or not password:
        log.warning("SUPERUSER_EMAIL y SUPERUSER_PASSWORD no están definidos: no hay superusuario")
        return None

    # Solo puede haber uno: si cambió el correo del .env, el anterior pierde la marca (queda como gerencia)
    for old in session.exec(select(User).where(User.is_superuser == True, User.email != email)):  # noqa: E712
        old.is_superuser = False
        session.add(old)

    user = session.exec(select(User).where(User.email == email)).first()
    if user is None:
        user = User(email=email, full_name="Superusuario", hashed_password=hash_password(password))
        log.info("Superusuario creado: %s", email)
    elif not user.is_superuser:
        log.info("Usuario existente promovido a superusuario: %s", email)
    user.is_superuser = True
    user.role = Role.gerencia.value
    user.is_active = True
    if not verify_password(password, user.hashed_password):
        user.hashed_password = hash_password(password)
    session.add(user)
    session.commit()
    session.refresh(user)
    return user
