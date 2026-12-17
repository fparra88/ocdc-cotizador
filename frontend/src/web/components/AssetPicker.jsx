import { useRef, useState } from 'react'
import { Check, ImagePlus, Trash2 } from 'lucide-react'
import { designApi } from '../../core/api'
import AssetImage from './AssetImage'
import Alert from './Alert'
import Modal from './Modal'
import Spinner from './Spinner'

/**
 * Elige una imagen de la biblioteca (incluidas + subidas) o sube una nueva.
 * assets / reloadAssets vienen del editor de diseño para compartir la lista.
 */
export default function AssetPicker({ open, onClose, onPick, assets, reloadAssets, selected }) {
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function upload(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const { ref } = await designApi.uploadAsset(file, file.name)
      await reloadAssets()
      onPick(ref)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function remove(a) {
    setError('')
    try {
      await designApi.deleteAsset(a.name)
      await reloadAssets()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Elegir imagen" size="lg">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">PNG, JPG o SVG de hasta 2 MB.</p>
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
        >
          {busy ? <Spinner className="size-4 border-white/40 border-t-white" /> : <ImagePlus className="size-4" />} Subir imagen
        </button>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/svg+xml" className="hidden" onChange={upload} />
      </div>
      <Alert className="mb-3">{error}</Alert>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {assets.map((a) => (
          <div key={a.ref} className={`group relative rounded-lg p-2 ring-1 ${selected?.includes(a.ref) ? 'ring-2 ring-brand-500' : 'ring-slate-200 hover:ring-brand-300'}`}>
            <button type="button" onClick={() => onPick(a.ref)} className="block w-full">
              <AssetImage refId={a.ref} className="h-16 w-full" />
              <p className="mt-1 truncate text-xs text-slate-500">{a.kind === 'default' ? a.name.replace(/\.\w+$/, '') : 'Subida'}</p>
            </button>
            {selected?.includes(a.ref) && <Check className="absolute right-1.5 top-1.5 size-4 rounded-full bg-brand-600 p-0.5 text-white" />}
            {a.kind === 'upload' && (
              <button type="button" onClick={() => remove(a)} title="Eliminar imagen"
                      className="absolute bottom-1.5 right-1.5 hidden rounded bg-white p-1 text-red-600 shadow group-hover:block">
                <Trash2 className="size-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
    </Modal>
  )
}
