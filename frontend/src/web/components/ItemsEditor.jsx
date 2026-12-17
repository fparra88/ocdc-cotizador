import { useCallback, useState } from 'react'
import { ArrowDown, ArrowUp, BookOpen, Plus, Trash2 } from 'lucide-react'
import { productsApi } from '../../core/api'
import { formatMoney, formatNumber, lineTotal } from '../../core/utils/money'
import Button from './Button'
import Combobox from './Combobox'

const cell = 'block w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50'

export default function ItemsEditor({ items, currency, actions, readOnly }) {
  const [productQuery, setProductQuery] = useState('')
  const searchProducts = useCallback(
    (q) => productsApi.list({ q, active: true, limit: 20 }).then((r) => r.items),
    [],
  )

  return (
    <div>
      {items.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
          Sin partidas. Agrega un producto del catálogo o una línea libre.
        </p>
      )}

      <ol className="space-y-3">
        {items.map((it, i) => {
          const set = (patch) => actions.updateItem(it.key, patch)
          const converted = it.source_currency && it.source_currency !== currency
          return (
            <li key={it.key} className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
              <div className="mb-2 flex items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-700">#{i + 1}</span>
                {it.product_id && (
                  <span className="inline-flex items-center gap-1 rounded bg-brand-50 px-1.5 py-0.5 text-brand-700">
                    <BookOpen className="size-3" /> Catálogo
                  </span>
                )}
                {converted && it.source_price != null && (
                  <span title="Precio convertido con el tipo de cambio de la cotización">
                    {formatMoney(it.source_price, it.source_currency)} {it.source_currency} convertido
                  </span>
                )}
                {!readOnly && (
                  <span className="ml-auto flex gap-0.5">
                    <IconBtn title="Subir" disabled={i === 0} onClick={() => actions.moveItem(it.key, -1)}><ArrowUp className="size-4" /></IconBtn>
                    <IconBtn title="Bajar" disabled={i === items.length - 1} onClick={() => actions.moveItem(it.key, 1)}><ArrowDown className="size-4" /></IconBtn>
                    <IconBtn title="Quitar partida" danger onClick={() => actions.removeItem(it.key)}><Trash2 className="size-4" /></IconBtn>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-6 gap-2 sm:grid-cols-12">
                <Field label="Cant." className="col-span-2 sm:col-span-2">
                  <input type="number" min="0" step="any" inputMode="decimal" className={`${cell} text-right`} disabled={readOnly}
                         value={it.qty} onChange={(e) => set({ qty: e.target.value })} />
                </Field>
                <Field label="Modelo" className="col-span-4 sm:col-span-3">
                  <input className={cell} disabled={readOnly} value={it.sku} maxLength={64}
                         onChange={(e) => set({ sku: e.target.value })} />
                </Field>
                <Field label={`P. unitario (${currency})`} className="col-span-3 sm:col-span-4">
                  <input type="number" min="0" step="any" inputMode="decimal" className={`${cell} text-right`} disabled={readOnly}
                         value={it.unit_price} onChange={(e) => set({ unit_price: e.target.value })} />
                </Field>
                <Field label="Total" className="col-span-3 sm:col-span-3">
                  <div className="py-1.5 text-right text-sm font-medium tabular-nums text-slate-900">
                    {formatNumber(lineTotal(it.qty, it.unit_price))}
                  </div>
                </Field>
                <Field label="Descripción" className="col-span-6 sm:col-span-12">
                  <textarea rows={2} className={`${cell} resize-y`} disabled={readOnly} value={it.description}
                            onChange={(e) => set({ description: e.target.value })} />
                </Field>
                <Field label="Nota (sub-renglón sin precio, opcional)" className="col-span-6 sm:col-span-12">
                  <input className={cell} disabled={readOnly} value={it.note} placeholder="Ej. EQUIPO NUEVO TIEMPO DE ENTREGA 2-3 DIAS"
                         onChange={(e) => set({ note: e.target.value })} />
                </Field>
              </div>
            </li>
          )
        })}
      </ol>

      {!readOnly && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
          <Combobox
            className="flex-1"
            value={productQuery}
            onTextChange={setProductQuery}
            search={searchProducts}
            onSelect={(p) => actions.addProduct(p)}
            clearOnSelect
            placeholder="Agregar producto del catálogo: busca por modelo o nombre…"
            renderOption={(p) => (
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate"><b className="font-mono text-xs">{p.sku}</b> {p.name}</span>
                <span className="shrink-0 text-xs text-slate-500">{formatMoney(p.price, p.currency)} {p.currency}</span>
              </div>
            )}
          />
          <Button variant="secondary" onClick={() => actions.addItem()}>
            <Plus className="size-4" /> Línea libre
          </Button>
        </div>
      )}
    </div>
  )
}

function Field({ label, className = '', children }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-0.5 block text-xs text-slate-500">{label}</span>
      {children}
    </label>
  )
}

function IconBtn({ danger, ...props }) {
  return (
    <button
      type="button"
      className={`rounded p-1 disabled:opacity-30 ${danger ? 'hover:bg-red-50 hover:text-red-600' : 'hover:bg-slate-200 hover:text-slate-700'}`}
      {...props}
    />
  )
}
