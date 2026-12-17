const tones = {
  error: 'bg-red-50 text-red-700 ring-red-200',
  success: 'bg-green-50 text-green-700 ring-green-200',
  info: 'bg-brand-50 text-brand-700 ring-brand-100',
  warning: 'bg-amber-50 text-amber-800 ring-amber-200',
}

export default function Alert({ tone = 'error', children, className = '' }) {
  if (!children) return null
  return <div className={`whitespace-pre-line rounded-lg px-3 py-2 text-sm ring-1 ${tones[tone]} ${className}`}>{children}</div>
}
