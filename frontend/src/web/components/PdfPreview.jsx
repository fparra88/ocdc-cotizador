import { useEffect, useRef, useState } from 'react'
import { ExternalLink, FileWarning } from 'lucide-react'
import Spinner from './Spinner'

/**
 * Muestra un PDF obtenido con load(signal) → Promise<Blob>. Se recarga cuando cambia `version`.
 * En pantallas chicas los navegadores móviles no muestran PDFs en iframe: se ofrece abrirlo.
 */
export default function PdfPreview({ load, version, className = '' }) {
  const [url, setUrl] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const urlRef = useRef(null)

  useEffect(() => {
    const ctrl = new AbortController()
    setLoading(true)
    setError('')
    load(ctrl.signal)
      .then((blob) => {
        const next = URL.createObjectURL(blob)
        if (urlRef.current) URL.revokeObjectURL(urlRef.current)
        urlRef.current = next
        setUrl(next)
      })
      .catch((e) => { if (e?.name !== 'AbortError') setError(e.message || 'No se pudo generar la vista previa') })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false) })
    return () => ctrl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version])

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current) }, [])

  return (
    <div className={`relative flex flex-col overflow-hidden rounded-xl bg-slate-200 ring-1 ring-slate-300 ${className}`}>
      {loading && (
        <div className="absolute right-3 top-3 z-10 flex items-center gap-2 rounded-full bg-white/90 px-3 py-1 text-xs text-slate-600 shadow">
          <Spinner className="size-3.5" /> Actualizando…
        </div>
      )}
      {error && (
        <div className="m-3 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          <FileWarning className="mt-0.5 size-4 shrink-0" /> <span className="whitespace-pre-line">{error}</span>
        </div>
      )}
      {url && (
        <>
          <iframe title="Vista previa del PDF" src={`${url}#toolbar=0&navpanes=0&view=FitH`} className="hidden min-h-0 w-full flex-1 bg-white md:block" />
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center md:hidden">
            <p className="text-sm text-slate-600">La vista previa se abre en una pestaña nueva en el celular.</p>
            <a href={url} target="_blank" rel="noreferrer"
               className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white">
              <ExternalLink className="size-4" /> Abrir PDF
            </a>
          </div>
        </>
      )}
      {!url && !error && <div className="grid flex-1 place-items-center"><Spinner /></div>}
    </div>
  )
}
