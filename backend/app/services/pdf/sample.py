"""Cotización de ejemplo para la vista previa del editor de diseño."""
from datetime import date

SAMPLE_QUOTE = {
    "folio": "OCDC-0000",
    "date": date.today(),
    "validity_text": "5 DIAS",
    "client_name": "CLIENTE DE EJEMPLO S.A. DE C.V.",
    "client_rfc": "XAXX010101000",
    "client_contact": "Juan Pérez",
    "client_phone": "3312345678",
    "client_email": "compras@ejemplo.com",
    "client_address": "Av. Ejemplo 123, Guadalajara, Jal.",
    "agent_name": "OSCAR ANTONIO LOZA GONZALEZ",
    "currency": "MXN",
    "exchange_rate": "1",
    "notes": "Precios sujetos a existencia.",
    "items": [
        {"qty": "1", "sku": "1783-US8T", "description": "Conmutador EtherNet no administrado Stratix 2000 8 PUERTOS 24VDC",
         "note": "EQUIPO SIN CAJA GARANTIZADO ESTETICA 90", "unit_price": "2400", "line_total": "2400.00"},
        {"qty": "1", "sku": "1783-US8T", "description": "Conmutador EtherNet no administrado Stratix 2000 8 PUERTOS 24VDC",
         "note": "EQUIPO NUEVO TIEMPO DE ENTREGA 2-3 DIAS", "unit_price": "4800", "line_total": "4800.00"},
    ],
    "subtotal": "7200.00",
    "tax": "1152.00",
    "total": "8352.00",
}
