"""Configuración del diseño del PDF de cotización.

Los valores por defecto reproducen la cotización de referencia (OSC-976), sin los renglones vacíos.
La plantilla Jinja (app/services/pdf/templates) solo lee esta configuración.
Las imágenes se referencian como "default:archivo.png" (incluidas en el proyecto) o
"upload:archivo.png" (subidas desde el portal a STORAGE_DIR/uploads).
"""
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints, field_validator

Color = Annotated[str, StringConstraints(pattern=r"^#[0-9a-fA-F]{6}$")]
AssetRef = Annotated[str, StringConstraints(pattern=r"^(default|upload):[A-Za-z0-9._-]+$")]
ShortText = Annotated[str, StringConstraints(max_length=200)]
LongText = Annotated[str, StringConstraints(max_length=1000)]

LowerBlock = Literal["notes", "bank", "brands", "footer"]
DEFAULT_ORDER: list[str] = ["notes", "bank", "brands", "footer"]


class Colors(BaseModel):
    primary: Color = "#3B4A7F"  # barras, encabezado de tabla, etiquetas
    stripe: Color = "#D6DCEF"  # renglones alternos
    text: Color = "#111827"
    border: Color = "#9AA5CE"


class Page(BaseModel):
    margin_mm: float = Field(12, ge=5, le=30)
    font_size_pt: float = Field(8.5, ge=6, le=12)
    show_bars: bool = True  # barras de color arriba y abajo de cada hoja


class Header(BaseModel):
    logo: AssetRef | None = "default:logo-ocdc.png"
    logo_position: Literal["left", "right"] = "left"
    logo_width_mm: float = Field(34, ge=10, le=90)
    title: ShortText = "EQUIPO PARA CONTROL INDUSTRIAL"
    doc_title: ShortText = "COTIZACIÓN"


class Company(BaseModel):
    show: bool = True
    address: ShortText = "SIERRA DE MAPIMI SUR"
    phone: ShortText = "3326085075"
    email: ShortText = "oscar_componentesdecontrol@outlook.com"
    show_agent: bool = True


class ClientBox(BaseModel):
    label: ShortText = "CLIENTE"
    show_rfc: bool = True
    show_contact: bool = True
    show_email: bool = True
    show_phone: bool = True
    show_address: bool = True


class TableCfg(BaseModel):
    show_sku: bool = True
    stripes: bool = True
    label_qty: ShortText = "CANT."
    label_sku: ShortText = "MODELO"
    label_description: ShortText = "DESCRIPCION DEL PRODUCTO"
    label_unit_price: ShortText = "P. UNITARIO"
    label_total: ShortText = "TOTAL"


class Totals(BaseModel):
    label_subtotal: ShortText = "SUBTOTAL"
    label_tax: ShortText = "IVA"
    label_total: ShortText = "TOTAL"


class Terms(BaseModel):
    show: bool = True
    intro: LongText = "Esta cotización está sujeta a los términos y condiciones que se enuncian a continuacion:"
    items: list[LongText] = Field(
        default_factory=lambda: [
            "Duración de la oferta 5 días",
            "Para entrega de material mandar comprobante de pago",
            "Entregado el material no hay devoluciones, solo por defecto de fabrica",
            "Para entregas a domicilio compras mayores a 1200 pesos solo zona metropolitana",
            "Para garantias es necesario revisar el equipo y solo aplicara cuando es por defecto de fabrica",
        ],
        max_length=20,
    )


class BankField(BaseModel):
    label: ShortText
    value: ShortText


class Bank(BaseModel):
    show: bool = True
    title: ShortText = "DATOS BANCARIOS OSCAR LOZA"
    bank_name: ShortText = "BANCO BANAMEX"
    logo: AssetRef | None = "default:banamex.png"
    fields: list[BankField] = Field(
        default_factory=lambda: [
            BankField(label="RAZON SOCIAL", value="Oscar Antonio Loza Gonzalez"),
            BankField(label="RFC", value="LOGO89051966A"),
            BankField(label="CUENTA CLAVE", value="002320701810597515"),
            BankField(label="CUENTA BANAMEX", value="1059751"),
            BankField(label="Correo", value="Oscar_componentesdecontrol@outlook.com"),
        ],
        max_length=12,
    )


class Brands(BaseModel):
    show: bool = True
    title: ShortText = "CONTAMOS CON ALGUNOS PRODUCTOS DE LA SIGUIENTES MARCAS"
    logos: list[AssetRef] = Field(
        default_factory=lambda: [
            "default:marca-delta.png",
            "default:marca-schneider.png",
            "default:marca-siemens.png",
            "default:marca-allen-bradley.png",
            "default:marca-autonics.png",
            "default:marca-keyence.png",
        ],
        max_length=16,
    )
    logo_height_mm: float = Field(8, ge=4, le=25)


class Footer(BaseModel):
    show: bool = True
    contact_text: LongText = (
        "Si usted tiene alguna pregunta sobre esta cotización, por favor, póngase en contacto con nosotros"
    )
    whatsapp: ShortText = "3326085075"
    show_whatsapp_icon: bool = True
    thanks: ShortText = "Gracias por su preferencia!"


class NotesBlock(BaseModel):
    show: bool = True
    title: ShortText = "OBSERVACIONES"


class QuoteDefaults(BaseModel):
    """Valores con los que inicia una cotización nueva."""

    validity_text: ShortText = "5 DIAS"
    currency: Literal["MXN", "USD"] = "MXN"


class DesignConfig(BaseModel):
    colors: Colors = Field(default_factory=Colors)
    page: Page = Field(default_factory=Page)
    header: Header = Field(default_factory=Header)
    company: Company = Field(default_factory=Company)
    client_box: ClientBox = Field(default_factory=ClientBox)
    table: TableCfg = Field(default_factory=TableCfg)
    totals: Totals = Field(default_factory=Totals)
    terms: Terms = Field(default_factory=Terms)
    notes: NotesBlock = Field(default_factory=NotesBlock)
    bank: Bank = Field(default_factory=Bank)
    brands: Brands = Field(default_factory=Brands)
    footer: Footer = Field(default_factory=Footer)
    # Orden de los bloques debajo de la tabla y los totales
    order: list[LowerBlock] = Field(default_factory=lambda: list(DEFAULT_ORDER))
    defaults: QuoteDefaults = Field(default_factory=QuoteDefaults)

    @field_validator("order")
    @classmethod
    def complete_order(cls, v: list[str]) -> list[str]:
        # Sin duplicados y con todos los bloques presentes
        seen: list[str] = []
        for b in v + DEFAULT_ORDER:
            if b not in seen:
                seen.append(b)
        return seen
