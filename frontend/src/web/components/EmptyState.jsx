export default function EmptyState({ icon: Icon, title, text }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
      {Icon && <Icon className="mx-auto size-10 text-slate-400" strokeWidth={1.5} />}
      <h3 className="mt-3 font-medium text-slate-900">{title}</h3>
      {text && <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
    </div>
  )
}
