from decimal import Decimal

from app.services import quote_calc as qc


def test_totales_como_la_referencia():
    assert qc.compute_totals([(1, 2400), (1, 4800)]) == (Decimal("7200.00"), Decimal("1152.00"), Decimal("8352.00"))


def test_redondeo_por_linea_half_up():
    # 3 × 0.335 = 1.005 → 1.01 (no 1.00 como con flotantes)
    assert qc.line_total(Decimal("3"), Decimal("0.335")) == Decimal("1.01")
    sub, tax, total = qc.compute_totals([(Decimal("3"), Decimal("0.335")), (Decimal("2.5"), Decimal("10.333"))])
    assert sub == Decimal("26.84")  # 1.01 + 25.83
    assert tax == Decimal("4.29")
    assert total == Decimal("31.13")


def test_conversion_moneda():
    assert qc.convert_price("100", "USD", "MXN", "18.5") == Decimal("1850.0000")
    assert qc.convert_price("1850", "MXN", "USD", "18.5") == Decimal("100.0000")
    assert qc.convert_price("10", "MXN", "MXN", "18.5") == Decimal("10.0000")


def test_formato_folio():
    assert qc.format_folio(1) == "OCDC-0001"
    assert qc.format_folio(12345) == "OCDC-12345"
