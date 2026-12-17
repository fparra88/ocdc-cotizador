// Debe coincidir con backend/app/services/quote_calc.py:
// línea = redondeo(cant × precio, 2); subtotal = Σ líneas; IVA = redondeo(subtotal × tasa, 2). Redondeo half-up.
export const IVA = 0.16

// Redondeo half-up decimal, sin el error de los flotantes (1.005 → 1.01)
export function round(value, decimals = 2) {
  const n = Number(Number(value || 0).toFixed(10))
  const sign = n < 0 ? -1 : 1
  return sign * Number(`${Math.round(Number(`${Math.abs(n)}e${decimals}`))}e-${decimals}`)
}
export const round2 = (v) => round(v, 2)

export function formatMoney(amount, currency = 'MXN') {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency }).format(Number(amount) || 0)
}

export function formatNumber(amount, decimals = 2) {
  return new Intl.NumberFormat('es-MX', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    .format(Number(amount) || 0)
}

// Convierte un precio entre MXN y USD; rate = MXN por 1 USD. Precios con 4 decimales.
export function convert(amount, from, to, rate) {
  const n = Number(amount) || 0
  const r = Number(rate) || 0
  if (from === to) return round(n, 4)
  if (from === 'USD' && to === 'MXN') return round(n * r, 4)
  if (from === 'MXN' && to === 'USD') return r ? round(n / r, 4) : 0
  throw new Error(`Conversión no soportada: ${from} → ${to}`)
}

export const lineTotal = (qty, unitPrice) => round2((Number(qty) || 0) * (Number(unitPrice) || 0))

// items: [{ qty, unit_price }] en la moneda de la cotización
export function calcTotals(items, taxRate = IVA) {
  const subtotal = round2(items.reduce((s, it) => s + lineTotal(it.qty, it.unit_price), 0))
  const tax = round2(subtotal * taxRate)
  return { subtotal, tax, total: round2(subtotal + tax) }
}
