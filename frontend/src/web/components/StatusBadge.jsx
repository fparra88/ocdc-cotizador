import { QUOTE_STATUS } from '../../core/api'

const tones = {
  slate: 'bg-slate-100 text-slate-700',
  blue: 'bg-blue-100 text-blue-700',
  green: 'bg-green-100 text-green-700',
  red: 'bg-red-100 text-red-700',
}

export default function StatusBadge({ status }) {
  const s = QUOTE_STATUS[status] || { label: status, tone: 'slate' }
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${tones[s.tone]}`}>{s.label}</span>
}
