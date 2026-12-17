import { useId } from 'react'
import { fieldClass, labelClass } from './fieldStyles'

export default function Textarea({ label, error, className = '', rows = 3, ...props }) {
  const id = useId()
  return (
    <div className={className}>
      {label && <label htmlFor={id} className={labelClass}>{label}</label>}
      <textarea id={id} rows={rows} className={fieldClass(error)} {...props} />
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}
