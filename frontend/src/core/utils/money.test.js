import { describe, expect, it } from 'vitest'
import { calcTotals, convert, lineTotal, round } from './money'

// Mismos casos que backend/tests/test_quote_calc.py
describe('money (debe coincidir con el backend)', () => {
  it('totales de la cotización de referencia', () => {
    expect(calcTotals([{ qty: 1, unit_price: 2400 }, { qty: 1, unit_price: 4800 }]))
      .toEqual({ subtotal: 7200, tax: 1152, total: 8352 })
  })

  it('redondeo half-up por línea, sin error de flotantes', () => {
    expect(round(1.005)).toBe(1.01)
    expect(round(1234.005)).toBe(1234.01)
    expect(lineTotal(3, 0.335)).toBe(1.01)
    expect(calcTotals([{ qty: 3, unit_price: 0.335 }, { qty: 2.5, unit_price: 10.333 }]))
      .toEqual({ subtotal: 26.84, tax: 4.29, total: 31.13 })
  })

  it('acepta los textos de los inputs', () => {
    expect(lineTotal('2', '10.50')).toBe(21)
    expect(lineTotal('', '10')).toBe(0)
  })

  it('conversión de moneda con 4 decimales', () => {
    expect(convert(100, 'USD', 'MXN', 18.5)).toBe(1850)
    expect(convert(1850, 'MXN', 'USD', 18.5)).toBe(100)
    expect(convert(10, 'MXN', 'USD', 17.3)).toBe(0.578)
    expect(convert(10, 'MXN', 'USD', 0)).toBe(0)
  })
})
