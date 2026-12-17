from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlmodel import Session

from app.core.security import decode_access_token
from app.db import get_session
from app.models import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")

SessionDep = Annotated[Session, Depends(get_session)]


def get_current_user(session: SessionDep, token: Annotated[str, Depends(oauth2_scheme)]) -> User:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Credenciales inválidas o sesión expirada",
        headers={"WWW-Authenticate": "Bearer"},
    )
    sub = decode_access_token(token)
    if not sub or not sub.isdigit():
        raise unauthorized
    user = session.get(User, int(sub))
    if not user or not user.is_active:
        raise unauthorized
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_manager(user: CurrentUser) -> User:
    """Gerencia y superusuario tienen los mismos privilegios."""
    if not user.is_manager:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "No tienes permisos para esta acción")
    return user


ManagerUser = Annotated[User, Depends(require_manager)]
