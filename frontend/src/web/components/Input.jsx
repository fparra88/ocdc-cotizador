import { useId } from 'react'
import { fieldClass, labelClass } from './fieldStyles'

export default function Input({ label, error, hint, className = '', inputClassName = '', ...props }) {
  const id = useId()
  return (
    <div className={className}>
      {label && <label htmlFor={id} className={labelClass}>{label}</label>}
      <input id={id} className={`${fieldClass(error)} ${inputClassName}`} {...props} />
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}
