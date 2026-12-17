import { useState } from 'react'
import { Pencil, Plus, ShieldCheck, Trash2, UserCog } from 'lucide-react'
import { ROLES, usersApi } from '../../core/api'
import { useAuth } from '../../core/hooks/useAuth'
import { useFetch } from '../../core/hooks/useFetch'
import { formatDateShort as formatDate } from '../../core/utils/dates'
import Alert from '../components/Alert'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import EmptyState from '../components/EmptyState'
import Input from '../components/Input'
import Modal from '../components/Modal'
import PageHeader from '../components/PageHeader'
import Select from '../components/Select'
import Spinner from '../components/Spinner'
import Toggle from '../components/Toggle'

const EMPTY = { email: '', full_name: '', password: '', role: 'user', is_active: true }
const ROLE_OPTIONS = Object.entries(ROLES).map(([value, { label }]) => ({ value, label }))

function Badge({ tone = 'slate', children }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    blue: 'bg-blue-100 text-blue-700',
    amber: 'bg-amber-100 text-amber-800',
    red: 'bg-red-100 text-red-700',
  }
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>
}

export default function Users() {
  const { user: me } = useAuth()
  const { data, loading, error, reload } = useFetch(() => usersApi.manage(), [])
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [pageError, setPageError] = useState('')

  const isSelf = editing?.id === me?.id

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setFormError('')
    try {
      if (editing.id) {
        const body = { email: editing.email, full_name: editing.full_name, role: editing.role, is_active: editing.is_active }
        if (editing.password) body.password = editing.password
        await usersApi.update(editing.id, body)
      } else {
        await usersApi.create({ email: editing.email, full_name: editing.full_name, password: editing.password, role: editing.role })
      }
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
    setPageError('')
    try {
      await usersApi.remove(deleting.id)
      reload()
    } catch (err) {
      setPageError(err.message)
    } finally {
      setDeleting(null)
      setBusy(false)
    }
  }

  const set = (k) => (e) => setEditing({ ...editing, [k]: e.target.value })
  const items = data || []

  return (
    <>
      <PageHeader
        title="Usuarios"
        subtitle={data ? `${items.length} usuario${items.length === 1 ? '' : 's'}` : ' '}
        actions={<Button onClick={() => { setFormError(''); setEditing({ ...EMPTY }) }}><Plus className="size-4" /> Nuevo usuario</Button>}
      />
      <Alert>{error?.message}</Alert>
      <Alert className="mb-4">{pageError}</Alert>

      {loading && !data ? (
        <div className="py-12 text-center"><Spinner /></div>
      ) : items.length === 0 ? (
        <EmptyState icon={UserCog} title="Aún no hay usuarios" text="Crea el primer usuario del portal." />
      ) : (
        <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
          <ul className="divide-y divide-slate-100">
            {items.map((u) => (
              <li key={u.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-medium text-slate-900">{u.full_name || u.email}</p>
                    {u.is_superuser ? (
                      <Badge tone="amber"><ShieldCheck className="mr-1 size-3" /> Superusuario</Badge>
                    ) : (
                      <Badge tone={u.role === 'gerencia' ? 'blue' : 'slate'}>{ROLES[u.role]?.label || u.role}</Badge>
                    )}
                    {!u.is_active && <Badge tone="red">Inactivo</Badge>}
                    {u.id === me?.id && <Badge>Tú</Badge>}
                  </div>
                  <p className="truncate text-sm text-slate-500">{u.email}</p>
                  <p className="truncate text-xs text-slate-400">
                    Creado {formatDate(u.created_at)}{u.created_by_name ? ` por ${u.created_by_name}` : ''}
                    {u.updated_at ? ` · Editado ${formatDate(u.updated_at)}${u.updated_by_name ? ` por ${u.updated_by_name}` : ''}` : ''}
                  </p>
                </div>
                {u.is_superuser ? (
                  <span className="text-xs text-slate-400">Se administra en el .env</span>
                ) : (
                  <>
                    <button onClick={() => { setFormError(''); setEditing({ ...u, password: '' }) }} className="rounded p-2 text-slate-500 hover:bg-slate-100" title="Editar">
                      <Pencil className="size-4" />
                    </button>
                    {u.id !== me?.id && (
                      <button onClick={() => setDeleting(u)} className="rounded p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" title="Eliminar">
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Editar usuario' : 'Nuevo usuario'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button type="submit" form="user-form" disabled={busy}>Guardar</Button>
          </>
        }
      >
        {editing && (
          <form id="user-form" onSubmit={save} className="space-y-4">
            <Input label="Nombre *" value={editing.full_name} onChange={set('full_name')} required autoFocus />
            <Input label="Correo *" type="email" value={editing.email} onChange={set('email')} required autoComplete="off" />
            <Input
              label={editing.id ? 'Nueva contraseña' : 'Contraseña *'}
              type="password"
              value={editing.password}
              onChange={set('password')}
              required={!editing.id}
              autoComplete="new-password"
              hint={editing.id ? 'Déjala vacía para conservar la actual. Mínimo 8 caracteres.' : 'Mínimo 8 caracteres.'}
            />
            <Select label="Nivel" value={editing.role} onChange={set('role')} options={ROLE_OPTIONS} disabled={isSelf} />
            {editing.id && (
              isSelf ? (
                <p className="text-xs text-slate-500">No puedes cambiar tu propio nivel ni desactivar tu cuenta.</p>
              ) : (
                <Toggle label="Usuario activo" checked={editing.is_active} onChange={(v) => setEditing({ ...editing, is_active: v })} />
              )
            )}
            <Alert>{formError}</Alert>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Eliminar usuario"
        message={`¿Eliminar a "${deleting?.full_name || deleting?.email}"? Si tiene cotizaciones no se podrá eliminar; en ese caso desactívalo.`}
        confirmLabel="Eliminar"
        danger
        busy={busy}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </>
  )
}
