import { useState } from 'react'
import { Package, Pencil, Plus, Trash2 } from 'lucide-react'
import { productsApi } from '../../core/api'
import { useDebounced } from '../../core/hooks/useDebounced'
import { useFetch } from '../../core/hooks/useFetch'
import { formatMoney } from '../../core/utils/money'
import Alert from '../components/Alert'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import EmptyState from '../components/EmptyState'
import Input from '../components/Input'
import Modal from '../components/Modal'
import PageHeader from '../components/PageHeader'
import SearchBar from '../components/SearchBar'
import Select from '../components/Select'
import Spinner from '../components/Spinner'
import Textarea from '../components/Textarea'
import Toggle from '../components/Toggle'

const EMPTY = { sku: '', name: '', description: '', unit: 'PZA', price: '', currency: 'MXN', active: true }
const CURRENCIES = [{ value: 'MXN', label: 'MXN' }, { value: 'USD', label: 'USD' }]

export default function Products() {
  const [q, setQ] = useState('')
  const query = useDebounced(q, 300)
  const { data, loading, error, reload } = useFetch(() => productsApi.list({ q: query, limit: 200 }), [query])
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')

  const set = (k) => (e) => setEditing({ ...editing, [k]: e.target.value })

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setFormError('')
    try {
      const { id, created_at: _createdAt, ...body } = editing
      body.price = Number(body.price) || 0
      if (id) await productsApi.update(id, body)
      else await productsApi.create(body)
      setEditing(null)
      reload()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function confirmDelete() {
    setBusy(true)
    try {
      await productsApi.remove(deleting.id)
      setDeleting(null)
      reload()
    } finally {
      setBusy(false)
    }
  }

  const items = data?.items || []
  return (
    <>
      <PageHeader
        title="Productos"
        subtitle={data ? `${data.total} producto${data.total === 1 ? '' : 's'}` : ' '}
        actions={<Button onClick={() => { setFormError(''); setEditing({ ...EMPTY }) }}><Plus className="size-4" /> Nuevo producto</Button>}
      />
      <SearchBar value={q} onChange={setQ} placeholder="Buscar por modelo, nombre o descripción" className="mb-4 max-w-md" />
      <Alert>{error?.message}</Alert>

      {loading && !data ? (
        <div className="py-12 text-center"><Spinner /></div>
      ) : items.length === 0 ? (
        <EmptyState icon={Package} title={q ? 'Sin resultados' : 'Aún no hay productos'}
                    text={q ? 'Prueba con otra búsqueda.' : 'Agrega productos al catálogo o escríbelos directamente al cotizar.'} />
      ) : (
        <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
          <ul className="divide-y divide-slate-100">
            {items.map((p) => (
              <li key={p.id} className={`flex items-center gap-3 px-4 py-3 ${p.active ? '' : 'opacity-60'}`}>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">
                    <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-600">{p.sku}</span>
                    {p.name}
                    {!p.active && <span className="ml-2 text-xs text-slate-500">(inactivo)</span>}
                  </p>
                  {p.description && <p className="truncate text-sm text-slate-500">{p.description}</p>}
                </div>
                <div className="text-right text-sm">
                  <p className="font-medium text-slate-900">{formatMoney(p.price, p.currency)}</p>
                  <p className="text-xs text-slate-500">{p.currency} / {p.unit}</p>
                </div>
                <button onClick={() => { setFormError(''); setEditing({ ...p }) }} className="rounded p-2 text-slate-500 hover:bg-slate-100" title="Editar">
                  <Pencil className="size-4" />
                </button>
                <button onClick={() => setDeleting(p)} className="rounded p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Eliminar">
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Editar producto' : 'Nuevo producto'}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button type="submit" form="product-form" disabled={busy}>Guardar</Button>
          </>
        }
      >
        {editing && (
          <form id="product-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <Input label="Modelo / SKU *" value={editing.sku} onChange={set('sku')} required autoFocus />
            <Input label="Unidad" value={editing.unit} onChange={set('unit')} />
            <Input label="Nombre *" value={editing.name} onChange={set('name')} required className="sm:col-span-2" />
            <Textarea label="Descripción" value={editing.description} onChange={set('description')} rows={2} className="sm:col-span-2" />
            <Input label="Precio" type="number" min="0" step="0.0001" value={editing.price} onChange={set('price')} />
            <Select label="Moneda" options={CURRENCIES} value={editing.currency} onChange={set('currency')} />
            <Toggle label="Activo (aparece al cotizar)" checked={editing.active} onChange={(v) => setEditing({ ...editing, active: v })} className="sm:col-span-2" />
            <Alert className="sm:col-span-2">{formError}</Alert>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Eliminar producto"
        message={`¿Eliminar "${deleting?.sku} ${deleting?.name}"? Las cotizaciones donde aparece conservan sus datos. Si solo quieres ocultarlo al cotizar, márcalo como inactivo.`}
        confirmLabel="Eliminar"
        danger
        busy={busy}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </>
  )
}
