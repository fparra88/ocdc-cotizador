export default function Spinner({ className = '' }) {
  return (
    <span
      role="status"
      aria-label="Cargando"
      className={`inline-block size-6 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600 ${className}`}
    />
  )
}
