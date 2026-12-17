import { describe, expect, it } from 'vitest'
import { draftReducer, draftToPayload, emptyDraft } from './useQuoteDraft'

const product = { id: 7, sku: '1783-US8T', name: 'Conmutador', description: 'Stratix', price: 100, currency: 'USD' }

describe('draftReducer', () => {
  it('agrega producto USD a cotización MXN convirtiendo con el tipo de cambio', () => {
    let s = draftReducer({ ...emptyDraft(), exchange_rate: 18 }, { type: 'addProduct', product })
    expect(s.items[0]).toMatchObject({ product_id: 7, sku: '1783-US8T', unit_price: 1800, source_price: 100, source_currency: 'USD' })
    s = draftReducer(s, { type: 'setRate', rate: 20 })
    expect(s.items[0].unit_price).toBe(2000)
    s = draftReducer(s, { type: 'setCurrency', currency: 'USD' })
    expect(s.items[0].unit_price).toBe(100)
  })

  it('un precio escrito a mano deja de seguir al catálogo', () => {
    let s = draftReducer({ ...emptyDraft(), exchange_rate: 18 }, { type: 'addProduct', product })
    s = draftReducer(s, { type: 'updateItem', key: s.items[0].key, patch: { unit_price: '1500' } })
    s = draftReducer(s, { type: 'setRate', rate: 25 })
    expect(s.items[0]).toMatchObject({ unit_price: '1500', source_price: null })
  })

  it('cliente del catálogo copia datos; escribir lo vuelve texto libre', () => {
    let s = draftReducer(emptyDraft(), { type: 'setClient', client: { id: 3, name: 'ACME', rfc: 'AAA010101AAA', contact_name: 'Ana' } })
    expect(s).toMatchObject({ client_id: 3, client_name: 'ACME', client_rfc: 'AAA010101AAA', client_contact: 'Ana' })
    s = draftReducer(s, { type: 'setClient', name: 'ACME Norte' })
    expect(s).toMatchObject({ client_id: null, client_name: 'ACME Norte', client_rfc: 'AAA010101AAA' })
  })

  it('mover y quitar partidas; el payload no lleva llaves locales', () => {
    let s = emptyDraft()
    s = draftReducer(s, { type: 'addItem', item: { description: 'A' } })
    s = draftReducer(s, { type: 'addItem', item: { description: 'B', qty: '2', unit_price: '5' } })
    s = draftReducer(s, { type: 'moveItem', key: s.items[1].key, delta: -1 })
    expect(s.items.map((i) => i.description)).toEqual(['B', 'A'])
    const p = draftToPayload(s)
    expect(p.items[0]).toEqual(expect.objectContaining({ description: 'B', qty: 2, unit_price: 5 }))
    expect(p.items[0].key).toBeUndefined()
    s = draftReducer(s, { type: 'removeItem', key: s.items[0].key })
    expect(s.items.map((i) => i.description)).toEqual(['A'])
  })
})
