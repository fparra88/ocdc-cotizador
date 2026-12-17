"""HTML (Jinja2 en sandbox) → PDF (WeasyPrint).

Seguridad: la plantilla corre en SandboxedEnvironment con autoescape, y WeasyPrint solo puede
leer imágenes con el esquema propio "asset:" resuelto por app.services.assets. Cualquier otra URL
(http, file, data…) se rechaza, para que el PDF nunca haga peticiones a la red ni lea otros archivos.
"""
from datetime import date
from decimal import Decimal
from pathlib import Path

from jinja2 import FileSystemLoader, StrictUndefined, select_autoescape
from jinja2.sandbox import SandboxedEnvironment
from weasyprint import HTML
from weasyprint.urls import URLFetcher, URLFetcherResponse

from app.services import assets

TEMPLATES_DIR = Path(__file__).resolve().parent / "templates"
MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre",
          "octubre", "noviembre", "diciembre"]


def fmt_money(value) -> str:
    return f"{Decimal(str(value or 0)):,.2f}"


def fmt_qty(value) -> str:
    d = Decimal(str(value or 0))
    return f"{d.normalize():f}" if d == d.to_integral() else f"{d.normalize():f}"


def fmt_long_date(value: date | str | None) -> str:
    if not value:
        return ""
    if isinstance(value, str):
        value = date.fromisoformat(value)
    return f"{value.day} de {MONTHS[value.month - 1]} de {value.year}"


def asset_url(ref: str | None) -> str:
    return f"asset:{ref}" if ref else ""


class AssetOnlyFetcher(URLFetcher):
    def fetch(self, url, headers=None):
        if not url.startswith("asset:"):
            raise ValueError(f"URL no permitida en el PDF: {url[:60]}")
        path = assets.resolve(url[len("asset:"):])
        if not path:
            raise ValueError(f"Imagen no encontrada: {url[:60]}")
        return URLFetcherResponse(url, body=path.read_bytes(), headers={"Content-Type": assets.mime_for(path)})


_env = SandboxedEnvironment(
    loader=FileSystemLoader(TEMPLATES_DIR),
    autoescape=select_autoescape(["html", "j2"]),
    undefined=StrictUndefined,
    trim_blocks=True,
    lstrip_blocks=True,
)
_env.filters.update(money=fmt_money, qty=fmt_qty, long_date=fmt_long_date, asset=asset_url)


def render_html(quote: dict, design: dict) -> str:
    return _env.get_template("quote.html.j2").render(q=quote, cfg=design)


def render_pdf(quote: dict, design: dict) -> bytes:
    html = render_html(quote, design)
    return HTML(string=html, base_url="asset:/", url_fetcher=AssetOnlyFetcher()).write_pdf()
