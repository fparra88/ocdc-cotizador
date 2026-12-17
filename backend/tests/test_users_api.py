from sqlmodel import select

from app.core.config import settings
from app.core.security import verify_password
from app.models import Quote, User
from app.services.users import ensure_superuser

NEW = {"email": "Nuevo@OCDC.mx ", "full_name": "Nuevo Usuario", "password": "clave-segura-1", "role": "user"}


def _login(client, email, password):
    return client.post("/api/auth/login", data={"username": email, "password": password})


# --- Permisos ---

def test_user_no_puede_gestionar_usuarios(client):
    assert client.get("/api/users/manage").status_code == 403
    assert client.post("/api/users", json=NEW).status_code == 403
    assert client.patch("/api/users/1", json={"role": "gerencia"}).status_code == 403
    assert client.delete("/api/users/1").status_code == 403


def test_user_puede_listar_agentes(client):
    r = client.get("/api/users")
    assert r.status_code == 200 and "role" not in r.json()[0]


def test_gerencia_y_superusuario_tienen_los_mismos_privilegios(make_client, manager, superuser):
    for u in (manager, superuser):
        c = make_client(u)
        assert c.get("/api/users/manage").status_code == 200
    assert make_client(manager).post("/api/users", json=NEW).status_code == 201


def test_sin_token_no_hay_acceso(make_client, user):
    c = make_client(user)
    c.headers.pop("Authorization")
    assert c.get("/api/users/manage").status_code == 401


# --- Crear ---

def test_crear_usuario_normaliza_correo_y_audita(make_client, manager):
    c = make_client(manager)
    r = c.post("/api/users", json=NEW)
    assert r.status_code == 201, r.text
    u = r.json()
    assert u["email"] == "nuevo@ocdc.mx" and u["role"] == "user" and u["is_active"] is True
    assert u["created_by_id"] == manager.id and u["created_by_name"] == "Gerente"
    assert "password" not in u and "hashed_password" not in u
    assert _login(c, "nuevo@ocdc.mx", "clave-segura-1").status_code == 200


def test_crear_usuario_correo_duplicado(make_client, manager):
    c = make_client(manager)
    c.post("/api/users", json=NEW)
    r = c.post("/api/users", json={**NEW, "email": "NUEVO@ocdc.mx"})
    assert r.status_code == 409


def test_crear_usuario_validaciones(make_client, manager):
    c = make_client(manager)
    assert c.post("/api/users", json={**NEW, "password": "corta"}).status_code == 422
    assert c.post("/api/users", json={**NEW, "role": "admin"}).status_code == 422
    assert c.post("/api/users", json={**NEW, "email": "no-es-correo"}).status_code == 422
    assert c.post("/api/users", json={**NEW, "full_name": "   "}).status_code == 422
    # No se puede crear un superusuario por la API
    r = c.post("/api/users", json={**NEW, "is_superuser": True})
    assert r.status_code == 201 and r.json()["is_superuser"] is False


# --- Editar ---

def test_editar_nivel_estado_y_contrasena(make_client, manager, user):
    c = make_client(manager)
    r = c.patch(f"/api/users/{user.id}", json={"role": "gerencia", "password": "otra-clave-1"})
    assert r.status_code == 200 and r.json()["role"] == "gerencia"
    assert r.json()["updated_by_name"] == "Gerente" and r.json()["updated_at"]
    assert _login(c, user.email, "otra-clave-1").status_code == 200
    assert _login(c, user.email, "x").status_code == 401


def test_desactivar_usuario_bloquea_login_y_token(make_client, manager, user):
    uc = make_client(user)
    assert uc.get("/api/auth/me").status_code == 200
    make_client(manager).patch(f"/api/users/{user.id}", json={"is_active": False})
    assert uc.get("/api/auth/me").status_code == 401
    assert _login(uc, user.email, "x").status_code == 403


def test_cambio_de_correo_duplicado(make_client, manager, user):
    r = make_client(manager).patch(f"/api/users/{user.id}", json={"email": manager.email.upper()})
    assert r.status_code == 409


def test_no_puede_cambiarse_nivel_ni_desactivarse_a_si_mismo(make_client, manager):
    c = make_client(manager)
    assert c.patch(f"/api/users/{manager.id}", json={"role": "user"}).status_code == 403
    assert c.patch(f"/api/users/{manager.id}", json={"is_active": False}).status_code == 403
    # Editar su propio nombre sí
    assert c.patch(f"/api/users/{manager.id}", json={"full_name": "Otro"}).status_code == 200


def test_superusuario_es_intocable(make_client, manager, superuser):
    c = make_client(manager)
    assert c.patch(f"/api/users/{superuser.id}", json={"is_active": False}).status_code == 403
    assert c.patch(f"/api/users/{superuser.id}", json={"password": "hackeada-123"}).status_code == 403
    assert c.delete(f"/api/users/{superuser.id}").status_code == 403


def test_usuario_inexistente(make_client, manager):
    c = make_client(manager)
    assert c.get("/api/users/999").status_code == 404
    assert c.patch("/api/users/999", json={"full_name": "x"}).status_code == 404
    assert c.delete("/api/users/999").status_code == 404


# --- Eliminar ---

def test_eliminar_usuario_sin_cotizaciones(make_client, manager, user, session):
    c = make_client(manager)
    user_id = user.id
    assert c.delete(f"/api/users/{user_id}").status_code == 204
    session.expire_all()
    assert session.get(User, user_id) is None


def test_eliminar_usuario_con_cotizaciones_es_conflicto(make_client, manager, user, session):
    from tests.conftest import quote_payload

    uc = make_client(user)
    assert uc.post("/api/quotes", json=quote_payload()).status_code == 201
    r = make_client(manager).delete(f"/api/users/{user.id}")
    assert r.status_code == 409 and "desactívalo" in r.json()["detail"]
    assert session.exec(select(Quote)).first() is not None


def test_no_puede_eliminarse_a_si_mismo(make_client, manager):
    assert make_client(manager).delete(f"/api/users/{manager.id}").status_code == 403


def test_eliminar_limpia_referencias_de_auditoria(make_client, manager, session):
    from app.core.security import hash_password

    other = User(email="otro@ocdc.mx", full_name="Otro", hashed_password=hash_password("clave-otro-1"),
                 role="gerencia")
    session.add(other)
    session.commit()
    created = make_client(other).post("/api/users", json=NEW).json()
    assert make_client(manager).delete(f"/api/users/{other.id}").status_code == 204
    r = make_client(manager).get(f"/api/users/{created['id']}")
    assert r.status_code == 200 and r.json()["created_by_id"] is None


# --- Contraseña propia ---

def test_cambiar_contrasena_propia(client, user):
    r = client.patch("/api/auth/me/password", json={"current_password": "x", "new_password": "nueva-clave-1"})
    assert r.status_code == 204
    assert _login(client, user.email, "nueva-clave-1").status_code == 200


def test_cambiar_contrasena_propia_valida_la_actual_y_la_longitud(client):
    r = client.patch("/api/auth/me/password", json={"current_password": "mala", "new_password": "nueva-clave-1"})
    assert r.status_code == 403
    r = client.patch("/api/auth/me/password", json={"current_password": "x", "new_password": "corta"})
    assert r.status_code == 422


def test_me_expone_nivel(make_client, user, manager, superuser):
    assert make_client(user).get("/api/auth/me").json()["is_manager"] is False
    assert make_client(manager).get("/api/auth/me").json()["is_manager"] is True
    me = make_client(superuser).get("/api/auth/me").json()
    assert me["is_superuser"] is True and me["is_manager"] is True


# --- Superusuario del .env ---

def _env(monkeypatch, email, password):
    monkeypatch.setattr(settings, "SUPERUSER_EMAIL", email)
    monkeypatch.setattr(settings, "SUPERUSER_PASSWORD", password)


def test_ensure_superuser_sin_configuracion_no_hace_nada(session, monkeypatch):
    _env(monkeypatch, "", "")
    assert ensure_superuser(session) is None
    assert session.exec(select(User)).first() is None


def test_ensure_superuser_crea_y_es_idempotente(session, monkeypatch):
    _env(monkeypatch, "Root@OCDC.mx", "clave-root-1")
    u = ensure_superuser(session)
    assert u.email == "root@ocdc.mx" and u.is_superuser and u.role == "gerencia" and u.is_active
    ensure_superuser(session)
    assert len(session.exec(select(User)).all()) == 1


def test_ensure_superuser_sincroniza_contrasena_y_reactiva(session, monkeypatch):
    _env(monkeypatch, "root@ocdc.mx", "clave-root-1")
    u = ensure_superuser(session)
    u.is_active = False
    session.add(u)
    session.commit()
    _env(monkeypatch, "root@ocdc.mx", "clave-root-2")
    u = ensure_superuser(session)
    assert u.is_active and verify_password("clave-root-2", u.hashed_password)


def test_ensure_superuser_promueve_usuario_existente(session, user, monkeypatch):
    _env(monkeypatch, user.email, "clave-root-1")
    u = ensure_superuser(session)
    assert u.id == user.id and u.is_superuser


def test_cambiar_correo_del_env_deja_un_solo_superusuario(session, monkeypatch):
    _env(monkeypatch, "uno@ocdc.mx", "clave-root-1")
    ensure_superuser(session)
    _env(monkeypatch, "dos@ocdc.mx", "clave-root-1")
    ensure_superuser(session)
    sup = session.exec(select(User).where(User.is_superuser == True)).all()  # noqa: E712
    assert [u.email for u in sup] == ["dos@ocdc.mx"]
    viejo = session.exec(select(User).where(User.email == "uno@ocdc.mx")).one()
    assert viejo.role == "gerencia" and not viejo.is_superuser
