// Estado del borrador de una cotización. Lógica pura (sin DOM) reutilizable en React Native.
import { useCallback, useMemo, useReducer } from 'react'
import { calcTotals, convert } from '../utils/money'
import { todayISO } from '../utils/dates'

let seq = 0
const uid = () => `it${Date.now().toString(36)}${(seq++).toString(36)}`

export const emptyItem = () => ({
  key: uid(),
  product_id: null,
  sku: '',
  description: '',
  note: '',
  qty: 1,
  unit_price: 0,
  source_price: null,
  source_currency: null,
})

export function emptyDraft(defaults = {}) {
  return {
    client_id: null,
    client_name: '',
    client_rfc: '',
    client_email: '',
    client_phone: '',
    client_address: '',
    client_contact: '',
    agent_id: null,
    agent_name: '',
    date: todayISO(),
    validity_text: defaults.validity_text ?? '5 DIAS',
    currency: defaults.currency ?? 'MXN',
    exchange_rate: 1,
    notes: '',
    items: [],
  }
}

// Recalcula precios de partidas que vienen del catálogo (tienen source_price) al cambiar moneda o T.C.
function reprice(items, currency, rate) {
  return items.map((it) =>
    it.source_price != null && it.source_currency
      ? { ...it, unit_price: convert(it.source_price, it.source_currency, currency, rate) }
      : it,
  )
}

export function draftReducer(state, action) {
  switch (action.type) {
    case 'load': {
      const q = action.quote
      return {
        ...emptyDraft(),
        ...Object.fromEntries(Object.keys(emptyDraft()).map((k) => [k, q[k] ?? emptyDraft()[k]])),
        exchange_rate: Number(q.exchange_rate) || 1,
        items: (q.items || []).map((it) => ({
          ...emptyItem(),
          ...it,
          key: uid(),
          qty: Number(it.qty),
          unit_price: Number(it.unit_price),
          source_price: it.source_price == null ? null : Number(it.source_price),
        })),
      }
    }
    case 'set':
      return { ...state, ...action.patch }
    case 'setClient':
      // Cliente del catálogo: copia sus datos. Texto libre: client_id = null
      if (action.client) {
        const c = action.client
        return {
          ...state, client_id: c.id, client_name: c.name, client_rfc: c.rfc || '', client_email: c.email || '',
          client_phone: c.phone || '', client_address: c.address || '', client_contact: c.contact_name || '',
        }
      }
      return { ...state, client_id: null, client_name: action.name ?? state.client_name }
    case 'setAgent':
      if (action.user) return { ...state, agent_id: action.user.id, agent_name: action.user.full_name || action.user.email }
      return { ...state, agent_id: null, agent_name: action.name ?? state.agent_name }
    case 'setCurrency': {
      const currency = action.currency
      return { ...state, currency, items: reprice(state.items, currency, state.exchange_rate) }
    }
    case 'setRate': {
      const rate = action.rate
      return { ...state, exchange_rate: rate, items: Number(rate) > 0 ? reprice(state.items, state.currency, rate) : state.items }
    }
    case 'addItem':
      return { ...state, items: [...state.items, { ...emptyItem(), ...action.item }] }
    case 'addProduct': {
      const p = action.product
      const price = Number(p.price) || 0
      return {
        ...state,
        items: [...state.items, {
          ...emptyItem(),
          product_id: p.id,
          sku: p.sku,
          description: p.name + (p.description ? ` ${p.description}` : ''),
          qty: 1,
          source_price: price,
          source_currency: p.currency,
          unit_price: convert(price, p.currency, state.currency, state.exchange_rate),
        }],
      }
    }
    case 'updateItem':
      return {
        ...state,
        items: state.items.map((it) => {
          if (it.key !== action.key) return it
          const next = { ...it, ...action.patch }
          // Si el usuario escribe el precio a mano, deja de seguir al catálogo
          if ('unit_price' in action.patch) {
            next.source_price = null
            next.source_currency = null
          }
          return next
        }),
      }
    case 'removeItem':
      return { ...state, items: state.items.filter((it) => it.key !== action.key) }
    case 'moveItem': {
      const i = state.items.findIndex((it) => it.key === action.key)
      const j = i + action.delta
      if (i < 0 || j < 0 || j >= state.items.length) return state
      const items = [...state.items]
      ;[items[i], items[j]] = [items[j], items[i]]
      return { ...state, items }
    }
    default:
      throw new Error(`Acción desconocida: ${action.type}`)
  }
}

// Cuerpo que espera la API (sin las llaves locales)
export function draftToPayload(draft) {
  return {
    ...draft,
    exchange_rate: Number(draft.exchange_rate) || 1,
    items: draft.items.map(({ key: _key, ...it }) => ({
      ...it,
      qty: Number(it.qty) || 0,
      unit_price: Number(it.unit_price) || 0,
    })),
  }
}

export function useQuoteDraft(initial) {
  const [draft, dispatch] = useReducer(draftReducer, initial ?? emptyDraft())
  const totals = useMemo(() => calcTotals(draft.items), [draft.items])

  const actions = useMemo(() => ({
    load: (quote) => dispatch({ type: 'load', quote }),
    reset: (defaults) => dispatch({ type: 'set', patch: emptyDraft(defaults) }),
    set: (patch) => dispatch({ type: 'set', patch }),
    setClient: (client) => dispatch({ type: 'setClient', client }),
    setClientName: (name) => dispatch({ type: 'setClient', name }),
    setAgent: (user) => dispatch({ type: 'setAgent', user }),
    setAgentName: (name) => dispatch({ type: 'setAgent', name }),
    setCurrency: (currency) => dispatch({ type: 'setCurrency', currency }),
    setRate: (rate) => dispatch({ type: 'setRate', rate }),
    addItem: (item) => dispatch({ type: 'addItem', item }),
    addProduct: (product) => dispatch({ type: 'addProduct', product }),
    updateItem: (key, patch) => dispatch({ type: 'updateItem', key, patch }),
    removeItem: (key) => dispatch({ type: 'removeItem', key }),
    moveItem: (key, delta) => dispatch({ type: 'moveItem', key, delta }),
  }), [])

  const toPayload = useCallback(() => draftToPayload(draft), [draft])
  return { draft, totals, actions, toPayload }
}
