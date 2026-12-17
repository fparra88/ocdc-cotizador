import { useState } from 'react'
import { Pencil, Plus, Trash2, Users } from 'lucide-react'
import { clientsApi } from '../../core/api'
import { useDebounced } from '../../core/hooks/useDebounced'
import { useFetch } from '../../core/hooks/useFetch'
import Alert from '../components/Alert'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import EmptyState from '../components/EmptyState'
import Input from '../components/Input'
import Modal from '../components/Modal'
import PageHeader from '../components/PageHeader'
import SearchBar from '../components/SearchBar'
import Spinner from '../components/Spinner'
import Textarea from '../components/Textarea'

const EMPTY = { name: '', rfc: '', email: '', phone: '', address: '', contact_name: '', notes: '' }

export function ClientForm({ value, onChange }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Input label="Nombre o razón social *" value={value.name} onChange={set('name')} className="sm:col-span-2" required autoFocus />
      <Input label="RFC" value={value.rfc} onChange={set('rfc')} maxLength={13} inputClassName="uppercase" />
      <Input label="Contacto" value={value.contact_name} onChange={set('contact_name')} />
      <Input label="Correo" type="email" value={value.email} onChange={set('email')} />
      <Input label="Teléfono" value={value.phone} onChange={set('phone')} />
      <Textarea label="Dirección" value={value.address} onChange={set('address')} rows={2} className="sm:col-span-2" />
      <Textarea label="Notas internas" value={value.notes} onChange={set('notes')} rows={2} className="sm:col-span-2" />
    </div>
  )
}

export default function Clients() {
  const [q, setQ] = useState('')
  const query = useDebounced(q, 300)
  const { data, loading, error, reload } = useFetch(() => clientsApi.list({ q: query, limit: 200 }), [query])
  const [editing, setEditing] = useState(null) // objeto del formulario
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setFormError('')
    try {
      const { id, created_at: _createdAt, ...body } = editing
      if (id) await clientsApi.update(id, body)
      else await clientsApi.create(body)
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
      await clientsApi.remove(deleting.id)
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
        title="Clientes"
        subtitle={data ? `${data.total} cliente${data.total === 1 ? '' : 's'}` : ' '}
        actions={<Button onClick={() => { setFormError(''); setEditing({ ...EMPTY }) }}><Plus className="size-4" /> Nuevo cliente</Button>}
      />
      <SearchBar value={q} onChange={setQ} placeholder="Buscar por nombre, RFC, correo o contacto" className="mb-4 max-w-md" />
      <Alert>{error?.message}</Alert>

      {loading && !data ? (
        <div className="py-12 text-center"><Spinner /></div>
      ) : items.length === 0 ? (
        <EmptyState icon={Users} title={q ? 'Sin resultados' : 'Aún no hay clientes'}
                    text={q ? 'Prueba con otra búsqueda.' : 'Agrega tu primer cliente o escríbelo directamente al cotizar.'} />
      ) : (
        <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
          <ul className="divide-y divide-slate-100">
            {items.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">{c.name}</p>
                  <p className="truncate text-sm text-slate-500">
                    {[c.rfc, c.contact_name, c.phone, c.email].filter(Boolean).join(' · ') || 'Sin datos de contacto'}
                  </p>
                </div>
                <button onClick={() => { setFormError(''); setEditing({ ...c }) }} className="rounded p-2 text-slate-500 hover:bg-slate-100" title="Editar">
                  <Pencil className="size-4" />
                </button>
                <button onClick={() => setDeleting(c)} className="rounded p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Eliminar">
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
        title={editing?.id ? 'Editar cliente' : 'Nuevo cliente'}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button type="submit" form="client-form" disabled={busy}>Guardar</Button>
          </>
        }
      >
        {editing && (
          <form id="client-form" onSubmit={save} className="space-y-4">
            <ClientForm value={editing} onChange={setEditing} />
            <Alert>{formError}</Alert>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Eliminar cliente"
        message={`¿Eliminar a "${deleting?.name}"? Las cotizaciones donde aparece conservan sus datos.`}
        confirmLabel="Eliminar"
        danger
        busy={busy}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </>
  )
}
