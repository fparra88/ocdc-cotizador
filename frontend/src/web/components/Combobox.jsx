import { useEffect, useId, useRef, useState } from 'react'
import { BookUser, PenLine } from 'lucide-react'
import { useDebounced } from '../../core/hooks/useDebounced'
import { fieldClass, labelClass } from './fieldStyles'

/**
 * Campo de texto libre con sugerencias de un catálogo.
 * - value: texto mostrado; onTextChange(texto) se llama al escribir (texto libre)
 * - search(q) → Promise<[]>; renderOption(item) → nodo; onSelect(item)
 * - linked: true si el valor actual viene del catálogo (muestra el indicador)
 */
export default function Combobox({
  label, value, onTextChange, search, renderOption, onSelect, linked, placeholder, clearOnSelect, className = '', ...props
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState([])
  const [active, setActive] = useState(-1)
  const [loading, setLoading] = useState(false)
  const query = useDebounced(value, 250)
  const wrap = useRef(null)

  useEffect(() => {
    if (!open) return
    let cancel = false
    setLoading(true)
    search(query || '')
      .then((r) => { if (!cancel) { setOptions(r); setActive(-1) } })
      .catch(() => { if (!cancel) setOptions([]) })
      .finally(() => { if (!cancel) setLoading(false) })
    return () => { cancel = true }
  }, [query, open, search])

  useEffect(() => {
    const close = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  function choose(item) {
    onSelect(item)
    setOpen(false)
    if (clearOnSelect) onTextChange('')
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, options.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter' && open && active >= 0) { e.preventDefault(); choose(options[active]) }
    else if (e.key === 'Escape') setOpen(false)
  }

  return (
    <div className={`relative ${className}`} ref={wrap}>
      {label && (
        <label htmlFor={id} className={`${labelClass} flex items-center justify-between`}>
          <span>{label}</span>
          {value && (
            <span className={`flex items-center gap-1 text-xs font-normal ${linked ? 'text-brand-600' : 'text-slate-400'}`}>
              {linked ? <><BookUser className="size-3.5" /> Del catálogo</> : <><PenLine className="size-3.5" /> Texto libre</>}
            </span>
          )}
        </label>
      )}
      <input
        id={id}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        className={fieldClass()}
        onChange={(e) => { onTextChange(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        {...props}
      />
      {open && (options.length > 0 || loading) && (
        <ul className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg bg-white py-1 text-sm shadow-lg ring-1 ring-slate-200">
          {loading && options.length === 0 && <li className="px-3 py-2 text-slate-400">Buscando…</li>}
          {options.map((o, i) => (
            <li
              key={o.id}
              onMouseDown={(e) => { e.preventDefault(); choose(o) }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-2 ${i === active ? 'bg-brand-50' : ''}`}
            >
              {renderOption(o)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
