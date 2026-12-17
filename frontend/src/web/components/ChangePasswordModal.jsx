import { useState } from 'react'
import { authApi } from '../../core/api'
import Alert from './Alert'
import Button from './Button'
import Input from './Input'
import Modal from './Modal'

export default function ChangePasswordModal({ open, onClose }) {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' })
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  function close() {
    setForm({ current: '', next: '', confirm: '' })
    setError('')
    setDone(false)
    onClose()
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (form.next !== form.confirm) return setError('Las contraseñas nuevas no coinciden')
    setBusy(true)
    try {
      await authApi.changePassword(form.current, form.next)
      setDone(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title="Cambiar contraseña"
      size="sm"
      footer={
        done ? (
          <Button onClick={close}>Cerrar</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={close}>Cancelar</Button>
            <Button type="submit" form="password-form" disabled={busy}>Guardar</Button>
          </>
        )
      }
    >
      {done ? (
        <Alert tone="success">Tu contraseña se actualizó.</Alert>
      ) : (
        <form id="password-form" onSubmit={submit} className="space-y-4">
          <Input label="Contraseña actual" type="password" autoComplete="current-password" value={form.current} onChange={set('current')} required autoFocus />
          <Input label="Contraseña nueva" type="password" autoComplete="new-password" value={form.next} onChange={set('next')} required hint="Mínimo 8 caracteres." />
          <Input label="Repite la contraseña nueva" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} required />
          <Alert>{error}</Alert>
        </form>
      )}
    </Modal>
  )
}
