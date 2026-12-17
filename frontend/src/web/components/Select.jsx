import { useId } from 'react'
import { fieldClass, labelClass } from './fieldStyles'

// options: [{ value, label }]
export default function Select({ label, options, className = '', ...props }) {
  const id = useId()
  return (
    <div className={className}>
      {label && <label htmlFor={id} className={labelClass}>{label}</label>}
      <select id={id} className={fieldClass()} {...props}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}
