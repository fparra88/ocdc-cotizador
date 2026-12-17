from fastapi import APIRouter, Response, status
from sqlmodel import select

from app.api.deps import CurrentUser, ManagerUser, SessionDep
from app.models import User
from app.schemas.user import UserAdminRead, UserCreate, UserOption, UserUpdate
from app.services import users as svc

router = APIRouter(prefix="/users", tags=["usuarios"])


@router.get("", response_model=list[UserOption])
def list_users(session: SessionDep, _: CurrentUser):
    """Usuarios activos, para elegir el agente de una cotización."""
    return session.exec(select(User).where(User.is_active == True).order_by(User.full_name)).all()  # noqa: E712


# --- Gestión (solo gerencia y superusuario) ---


@router.get("/manage", response_model=list[UserAdminRead])
def manage_list(session: SessionDep, _: ManagerUser):
    return svc.list_users(session)


@router.post("", response_model=UserAdminRead, status_code=status.HTTP_201_CREATED)
def create_user(data: UserCreate, session: SessionDep, actor: ManagerUser):
    user = svc.create_user(session, data, actor)
    return svc.read_many(session, [user])[0]


@router.get("/{user_id}", response_model=UserAdminRead)
def get_user(user_id: int, session: SessionDep, _: ManagerUser):
    return svc.read_many(session, [svc.get_user(session, user_id)])[0]


@router.patch("/{user_id}", response_model=UserAdminRead)
def update_user(user_id: int, data: UserUpdate, session: SessionDep, actor: ManagerUser):
    user = svc.update_user(session, svc.get_user(session, user_id), data, actor)
    return svc.read_many(session, [user])[0]


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user_id: int, session: SessionDep, actor: ManagerUser):
    svc.delete_user(session, svc.get_user(session, user_id), actor)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
