from tests.conftest import quote_payload


def test_crear_cotizacion_texto_libre_y_folio_consecutivo(client):
    r = client.post("/api/quotes", json=quote_payload())
    assert r.status_code == 201, r.text
    q = r.json()
    assert q["folio"] == "OCDC-0001"
    assert q["subtotal"] == "7200.00" and q["tax"] == "1152.00" and q["total"] == "8352.00"
    assert [i["position"] for i in q["items"]] == [0, 1]
    assert q["items"][0]["note"] == "EQUIPO SIN CAJA GARANTIZADO ESTETICA 90"
    assert client.post("/api/quotes", json=quote_payload()).json()["folio"] == "OCDC-0002"


def test_cliente_y_agente_del_catalogo_se_copian(client, user):
    c = client.post("/api/clients", json={"name": "Industrias ACME", "rfc": "aaa010101aaa", "phone": "33"}).json()
    q = client.post("/api/quotes", json=quote_payload(client_id=c["id"], client_name="", agent_id=user.id,
                                                      agent_name="")).json()
    assert q["client_name"] == "Industrias ACME" and q["client_rfc"] == "AAA010101AAA"
    assert q["agent_name"] == "Oscar Loza"
    # Editar o borrar el cliente no cambia la cotización
    client.put(f"/api/clients/{c['id']}", json={"name": "Otro nombre"})
    client.delete(f"/api/clients/{c['id']}")
    q2 = client.get(f"/api/quotes/{q['id']}").json()
    assert q2["client_name"] == "Industrias ACME" and q2["client_id"] is None


def test_sin_cliente_es_error(client):
    r = client.post("/api/quotes", json=quote_payload(client_name="  "))
    assert r.status_code == 422


def test_partida_vacia_es_error(client):
    r = client.post("/api/quotes", json=quote_payload(items=[{"qty": "1", "unit_price": "5"}]))
    assert r.status_code == 422


def test_referencias_inexistentes(client):
    assert client.post("/api/quotes", json=quote_payload(client_id=999)).status_code == 422
    assert client.post("/api/quotes", json=quote_payload(
        items=[{"product_id": 999, "description": "x", "unit_price": "1"}])).status_code == 422


def test_enviada_congela_pdf_y_bloquea_edicion(client, tmp_path):
    q = client.post("/api/quotes", json=quote_payload()).json()
    r = client.post(f"/api/quotes/{q['id']}/status", json={"status": "enviada"})
    assert r.status_code == 200 and r.json()["has_frozen_pdf"]
    frozen = tmp_path / "quotes" / "OCDC-0001.pdf"
    assert frozen.read_bytes().startswith(b"%PDF")

    # Cambiar el diseño no altera el PDF enviado
    cfg = client.get("/api/design").json()
    cfg["header"]["title"] = "OTRO TITULO"
    client.put("/api/design", json=cfg)
    assert client.get(f"/api/quotes/{q['id']}/pdf").content == frozen.read_bytes()

    assert client.put(f"/api/quotes/{q['id']}", json=quote_payload()).status_code == 409
    assert client.delete(f"/api/quotes/{q['id']}").status_code == 409

    # Aceptada conserva el PDF; regresar a borrador lo descarta y permite editar
    client.post(f"/api/quotes/{q['id']}/status", json={"status": "aceptada"})
    assert frozen.exists()
    r = client.post(f"/api/quotes/{q['id']}/status", json={"status": "borrador"})
    assert not r.json()["has_frozen_pdf"] and not frozen.exists()
    assert client.put(f"/api/quotes/{q['id']}", json=quote_payload(notes="editada")).status_code == 200


def test_no_se_envia_sin_partidas(client):
    q = client.post("/api/quotes", json=quote_payload(items=[])).json()
    assert client.post(f"/api/quotes/{q['id']}/status", json={"status": "enviada"}).status_code == 422


def test_duplicar_crea_borrador_con_folio_nuevo(client):
    q = client.post("/api/quotes", json=quote_payload()).json()
    client.post(f"/api/quotes/{q['id']}/status", json={"status": "enviada"})
    d = client.post(f"/api/quotes/{q['id']}/duplicate").json()
    assert d["folio"] == "OCDC-0002" and d["status"] == "borrador" and len(d["items"]) == 2


def test_pdf_y_preview(client):
    q = client.post("/api/quotes", json=quote_payload(client_name="Ñandú & <Cía>")).json()
    r = client.get(f"/api/quotes/{q['id']}/pdf?download=true")
    assert r.status_code == 200 and r.content.startswith(b"%PDF")
    assert r.headers["content-disposition"].startswith("attachment;")
    r = client.post("/api/quotes/preview", json=quote_payload(client_name=""))
    assert r.status_code == 200 and r.content.startswith(b"%PDF")


def test_buscar_y_filtrar(client):
    client.post("/api/quotes", json=quote_payload(client_name="Alfa"))
    client.post("/api/quotes", json=quote_payload(client_name="Beta"))
    r = client.get("/api/quotes?q=beta").json()
    assert r["total"] == 1 and r["items"][0]["client_name"] == "Beta"
    assert client.get("/api/quotes?status=enviada").json()["total"] == 0


def test_requiere_sesion(client):
    del client.headers["Authorization"]
    assert client.get("/api/quotes").status_code == 401
    assert client.get("/api/design").status_code == 401
