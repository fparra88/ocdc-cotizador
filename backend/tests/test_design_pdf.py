import pytest

from app.schemas.design import DesignConfig
from app.services.pdf import renderer
from app.services.pdf.sample import SAMPLE_QUOTE

PNG_1PX = bytes.fromhex(
    "89504e470d0a1a0a0000000d4948445200000001000000010806000000"
    "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082")


def test_diseno_por_defecto_y_guardado(client):
    cfg = client.get("/api/design").json()
    assert cfg["header"]["title"] == "EQUIPO PARA CONTROL INDUSTRIAL"
    assert len(cfg["terms"]["items"]) == 5
    cfg["order"] = ["footer"]
    saved = client.put("/api/design", json=cfg).json()
    assert saved["order"] == ["footer", "notes", "bank", "brands"]  # completa los bloques faltantes
    assert client.post("/api/design/reset").json()["order"] == ["notes", "bank", "brands", "footer"]


def test_diseno_invalido(client):
    cfg = client.get("/api/design").json()
    cfg["colors"]["primary"] = "red; background:url(http://x)"
    assert client.put("/api/design", json=cfg).status_code == 422
    cfg = client.get("/api/design").json()
    cfg["header"]["logo"] = "file:../../.env"
    assert client.put("/api/design", json=cfg).status_code == 422


def test_preview_diseno(client):
    r = client.post("/api/design/preview", json=client.get("/api/design").json())
    assert r.status_code == 200 and r.content.startswith(b"%PDF")


def test_subir_y_borrar_imagen(client):
    r = client.post("/api/assets", files={"file": ("logo.png", PNG_1PX, "image/png")})
    assert r.status_code == 201
    ref = r.json()["ref"]
    name = ref.split(":", 1)[1]
    assert client.get(f"/api/assets/upload/{name}").content == PNG_1PX
    cfg = client.get("/api/design").json()
    cfg["header"]["logo"] = ref
    client.put("/api/design", json=cfg)
    assert client.delete(f"/api/assets/upload/{name}").status_code == 409  # en uso
    client.post("/api/design/reset")
    assert client.delete(f"/api/assets/upload/{name}").status_code == 204


@pytest.mark.parametrize("data", [
    b"no soy una imagen",
    b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    b'<svg xmlns="http://www.w3.org/2000/svg"><image href="http://169.254.169.254/x"/></svg>',
])
def test_imagenes_rechazadas(client, data):
    assert client.post("/api/assets", files={"file": ("x", data)}).status_code == 422


def test_assets_no_salen_de_su_carpeta(client):
    assert client.get("/api/assets/default/..%2F..%2Frenderer.py").status_code == 404
    assert client.get("/api/assets/otro/logo-ocdc.png").status_code == 404


def test_fetcher_bloquea_urls_externas():
    f = renderer.AssetOnlyFetcher()
    for url in ("http://example.com/x.png", "file:///C:/Windows/win.ini", "data:image/png;base64,AAAA",
                "asset:default:../config.py"):
        with pytest.raises(ValueError):
            f.fetch(url)
    assert f.fetch("asset:default:logo-ocdc.png").read().startswith(b"\x89PNG")


def test_html_escapa_texto():
    q = dict(SAMPLE_QUOTE, client_name="<img src=http://evil/x.png>")
    html = renderer.render_html(q, DesignConfig().model_dump(mode="json"))
    assert "<img src=http://evil" not in html and "&lt;img" in html


def test_sin_renglones_vacios():
    html = renderer.render_html(SAMPLE_QUOTE, DesignConfig().model_dump(mode="json"))
    # 2 partidas con nota → 2 renglones de partida + 2 de nota, nada más
    assert html.count('<tbody class="grp">') == 2
    assert html.count("<tr class=\"note") == 2
