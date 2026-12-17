import { Link } from 'react-router-dom'
import { DollarSign, FileText, Package, Users } from 'lucide-react'
import { exchangeRateApi } from '../../core/api'
import { useAuth } from '../../core/hooks/useAuth'
import { useFetch } from '../../core/hooks/useFetch'
import { formatDateShort } from '../../core/utils/dates'
import PageHeader from '../components/PageHeader'

const cards = [
  { to: '/cotizaciones', label: 'Cotizaciones', icon: FileText, text: 'Crear y descargar cotizaciones en PDF' },
  { to: '/clientes', label: 'Clientes', icon: Users, text: 'Directorio de clientes' },
  { to: '/productos', label: 'Productos', icon: Package, text: 'Catálogo y precios' },
]

export default function Dashboard() {
  const { user } = useAuth()
  const { data: fx, loading } = useFetch(() => exchangeRateApi.get().catch(() => null), [])
  return (
    <>
      <PageHeader title={`Hola, ${user?.full_name?.split(' ')[0] || ''}`} subtitle="Resumen del portal" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <DollarSign className="size-4" /> Tipo de cambio FIX
          </div>
          <p className={`mt-2 text-2xl font-semibold ${fx ? 'text-slate-900' : 'text-slate-400'}`}>
            {fx ? `$${Number(fx.rate).toFixed(4)}` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {fx ? `MXN por USD · Banxico ${formatDateShort(fx.date)}` : loading ? 'Consultando Banxico…' : 'No disponible: captúralo a mano en la cotización'}
          </p>
        </div>
        {cards.map(({ to, label, icon: Icon, text }) => (
          <Link key={to} to={to} className="group rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200 transition hover:ring-brand-500">
            <Icon className="size-6 text-brand-600" strokeWidth={1.75} />
            <p className="mt-3 font-medium text-slate-900 group-hover:text-brand-700">{label}</p>
            <p className="mt-1 text-sm text-slate-500">{text}</p>
          </Link>
        ))}
      </div>
    </>
  )
}
