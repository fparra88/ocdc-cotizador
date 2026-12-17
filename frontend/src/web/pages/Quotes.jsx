import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Copy, Download, FileText, Plus } from 'lucide-react'
import { QUOTE_STATUS, quotesApi } from '../../core/api'
import { useDebounced } from '../../core/hooks/useDebounced'
import { useFetch } from '../../core/hooks/useFetch'
import { formatDateShort } from '../../core/utils/dates'
import { formatMoney } from '../../core/utils/money'
import Alert from '../components/Alert'
import Button from '../components/Button'
import EmptyState from '../components/EmptyState'
import PageHeader from '../components/PageHeader'
import SearchBar from '../components/SearchBar'
import Spinner from '../components/Spinner'
import StatusBadge from '../components/StatusBadge'
import { downloadQuotePdf } from '../utils/files'

const FILTERS = [{ value: '', label: 'Todas' }, ...Object.entries(QUOTE_STATUS).map(([value, s]) => ({ value, label: s.label }))]

export default function Quotes() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const query = useDebounced(q, 300)
  const { data, loading, error } = useFetch(() => quotesApi.list({ q: query, status, limit: 200 }), [query, status])
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState(null)

  async function run(id, fn) {
    setBusyId(id)
    setActionError('')
    try {
      await fn()
    } catch (e) {
      setActionError(e.message)
    } finally {
      setBusyId(null)
    }
  }

  const duplicate = (quote) => run(quote.id, async () => {
    const copy = await quotesApi.duplicate(quote.id)
    navigate(`/cotizaciones/${copy.id}`)
  })
  const download = (quote) => run(quote.id, () => downloadQuotePdf(quote))

  const items = data?.items || []
  return (
    <>
      <PageHeader
        title="Cotizaciones"
        subtitle={data ? `${data.total} cotización${data.total === 1 ? '' : 'es'}` : ' '}
        actions={<Button onClick={() => navigate('/cotizaciones/nueva')}><Plus className="size-4" /> Nueva cotización</Button>}
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchBar value={q} onChange={setQ} placeholder="Buscar por folio, cliente o agente" className="sm:max-w-sm sm:flex-1" />
        <div className="flex gap-1 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setStatus(f.value)}
              className={`whitespace-nowrap rounded-full px-3 py-1 text-sm ${status === f.value ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
      <Alert className="mb-3">{error?.message || actionError}</Alert>

      {loading && !data ? (
        <div className="py-12 text-center"><Spinner /></div>
      ) : items.length === 0 ? (
        <EmptyState icon={FileText} title={q || status ? 'Sin resultados' : 'Aún no hay cotizaciones'}
                    text={q || status ? 'Prueba con otra búsqueda o filtro.' : 'Crea tu primera cotización con el botón "Nueva cotización".'} />
      ) : (
        <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
          {/* Escritorio */}
          <table className="hidden w-full text-sm md:table">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Folio</th>
                <th className="px-4 py-2.5">Fecha</th>
                <th className="px-4 py-2.5">Cliente</th>
                <th className="px-4 py-2.5">Agente</th>
                <th className="px-4 py-2.5 text-right">Total</th>
                <th className="px-4 py-2.5">Estado</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((quote) => (
                <tr key={quote.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium">
                    <Link to={`/cotizaciones/${quote.id}`} className="text-brand-700 hover:underline">{quote.folio}</Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDateShort(quote.date)}</td>
                  <td className="max-w-56 truncate px-4 py-3">{quote.client_name}</td>
                  <td className="max-w-40 truncate px-4 py-3 text-slate-600">{quote.agent_name}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums">{formatMoney(quote.total, quote.currency)}</td>
                  <td className="px-4 py-3"><StatusBadge status={quote.status} /></td>
                  <td className="px-4 py-3">
                    <RowActions quote={quote} busy={busyId === quote.id} onDownload={download} onDuplicate={duplicate} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {/* Móvil */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {items.map((quote) => (
              <li key={quote.id} className="flex items-center gap-3 px-4 py-3">
                <Link to={`/cotizaciones/${quote.id}`} className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-brand-700">{quote.folio}</span>
                    <StatusBadge status={quote.status} />
                  </div>
                  <p className="truncate text-sm text-slate-900">{quote.client_name}</p>
                  <p className="text-xs text-slate-500">
                    {formatDateShort(quote.date)} · {formatMoney(quote.total, quote.currency)}
                  </p>
                </Link>
                <RowActions quote={quote} busy={busyId === quote.id} onDownload={download} onDuplicate={duplicate} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}

function RowActions({ quote, busy, onDownload, onDuplicate }) {
  if (busy) return <Spinner className="size-4" />
  return (
    <div className="flex justify-end gap-1">
      <button onClick={() => onDownload(quote)} className="rounded p-2 text-slate-500 hover:bg-slate-100" title="Descargar PDF">
        <Download className="size-4" />
      </button>
      <button onClick={() => onDuplicate(quote)} className="rounded p-2 text-slate-500 hover:bg-slate-100" title="Duplicar">
        <Copy className="size-4" />
      </button>
    </div>
  )
}
