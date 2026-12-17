import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, BookmarkPlus, Copy, Download, FileText, Lock, Save, Send, Trash2 } from 'lucide-react'
import { clientsApi, designApi, exchangeRateApi, quotesApi, usersApi } from '../../core/api'
import { useAuth } from '../../core/hooks/useAuth'
import { useDebounced } from '../../core/hooks/useDebounced'
import { draftToPayload, useQuoteDraft } from '../../core/hooks/useQuoteDraft'
import { formatDateShort } from '../../core/utils/dates'
import { formatMoney } from '../../core/utils/money'
import Alert from '../components/Alert'
import Button from '../components/Button'
import Combobox from '../components/Combobox'
import ConfirmDialog from '../components/ConfirmDialog'
import Input from '../components/Input'
import ItemsEditor from '../components/ItemsEditor'
import PdfPreview from '../components/PdfPreview'
import Select from '../components/Select'
import Spinner from '../components/Spinner'
import StatusBadge from '../components/StatusBadge'
import Textarea from '../components/Textarea'
import { downloadQuotePdf } from '../utils/files'

const CURRENCIES = [{ value: 'MXN', label: 'MXN — Pesos' }, { value: 'USD', label: 'USD — Dólares' }]
const hasContent = (it) => [it.sku, it.description, it.note].some((v) => String(v || '').trim())

// Acciones de estado disponibles según el estado actual
const TRANSITIONS = {
  borrador: [{ to: 'enviada', label: 'Marcar como enviada', icon: Send, primary: true }],
  enviada: [
    { to: 'aceptada', label: 'Aceptada' },
    { to: 'rechazada', label: 'Rechazada' },
    { to: 'borrador', label: 'Regresar a borrador' },
  ],
  aceptada: [{ to: 'borrador', label: 'Regresar a borrador' }],
  rechazada: [{ to: 'borrador', label: 'Regresar a borrador' }],
}

export default function QuoteEditor() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { draft, totals, actions } = useQuoteDraft()
  const [quote, setQuote] = useState(null) // registro guardado (folio, estado…)
  const [savedJson, setSavedJson] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [tab, setTab] = useState('datos') // móvil: datos | pdf
  const [confirm, setConfirm] = useState(null) // { kind: 'delete' | 'status', to }
  const [rateInfo, setRateInfo] = useState(null) // último FIX de Banxico: { rate, date, source }
  const [rateBusy, setRateBusy] = useState(false)
  const allowLeave = useRef(false) // navegación propia tras guardar/eliminar: no pedir confirmación

  const payload = useMemo(() => draftToPayload(draft), [draft])
  const payloadJson = useMemo(() => JSON.stringify(payload), [payload])
  const dirty = savedJson !== null && payloadJson !== savedJson
  const readOnly = !!quote && quote.status !== 'borrador'

  // Carga inicial
  useEffect(() => {
    let alive = true
    allowLeave.current = false
    setLoading(true)
    setError('')
    ;(async () => {
      try {
        if (id) {
          const q = await quotesApi.get(id)
          if (!alive) return
          actions.load(q)
          setQuote(q)
        } else {
          const [cfg, fx] = await Promise.all([
            designApi.get().catch(() => null),
            exchangeRateApi.get().catch(() => null), // sin Banxico se captura a mano
          ])
          if (!alive) return
          actions.reset(cfg?.defaults)
          if (fx) { actions.setRate(Number(fx.rate)); setRateInfo(fx) }
          if (user) actions.setAgent(user)
          setQuote(null)
        }
      } catch (e) {
        if (alive) setError(e.message)
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => { alive = false }
  }, [id, actions, user])

  // Marca el estado recién cargado como "guardado" para detectar cambios
  useEffect(() => {
    if (!loading) setSavedJson(payloadJson)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, quote])

  // Avisar antes de salir con cambios sin guardar
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    !allowLeave.current && dirty && !readOnly && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (!dirty || readOnly) return
    const onBeforeUnload = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty, readOnly])

  // Vista previa: el borrador se envía sin guardar; una cotización cerrada muestra su PDF guardado
  const previewPayload = useMemo(() => ({ ...payload, items: payload.items.filter(hasContent) }), [payload])
  const previewKey = useDebounced(readOnly ? `saved-${quote?.id}-${quote?.status}` : JSON.stringify(previewPayload), 700)
  const loadPreview = useCallback(
    (signal) => (readOnly ? quotesApi.pdf(quote.id) : quotesApi.preview(previewPayload, { quoteId: quote?.id, signal })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [previewKey],
  )

  async function refreshRate() {
    setRateBusy(true)
    setError('')
    try {
      const fx = await exchangeRateApi.get({ refresh: true })
      actions.setRate(Number(fx.rate))
      setRateInfo(fx)
    } catch (e) {
      setError(e.message)
    } finally {
      setRateBusy(false)
    }
  }

  function validate() {
    if (!draft.client_name.trim()) return 'Indica el cliente.'
    const empty = draft.items.findIndex((it) => !hasContent(it))
    if (empty >= 0) return `La partida #${empty + 1} está vacía: escribe modelo, descripción o nota, o quítala.`
    if (!(Number(draft.exchange_rate) > 0)) return 'El tipo de cambio debe ser mayor a 0.'
    return ''
  }

  async function save() {
    const msg = validate()
    if (msg) { setError(msg); return null }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const saved = quote ? await quotesApi.update(quote.id, payload) : await quotesApi.create(payload)
      setSavedJson(payloadJson)
      setQuote(saved)
      setNotice(`Cotización ${saved.folio} guardada.`)
      if (!quote) {
        allowLeave.current = true
        navigate(`/cotizaciones/${saved.id}`, { replace: true })
      }
      return saved
    } catch (e) {
      setError(e.message)
      return null
    } finally {
      setBusy(false)
    }
  }

  async function changeStatus(to) {
    setConfirm(null)
    let current = quote
    if (!readOnly && (dirty || !current)) {
      current = await save()
      if (!current) return
    }
    setBusy(true)
    setError('')
    try {
      const updated = await quotesApi.setStatus(current.id, to)
      actions.load(updated)
      setQuote(updated)
      setNotice(to === 'enviada' ? `${updated.folio} marcada como enviada. Su PDF quedó guardado tal como está.` : '')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    try {
      await quotesApi.remove(quote.id)
      allowLeave.current = true
      navigate('/cotizaciones', { replace: true })
    } catch (e) {
      setError(e.message)
      setBusy(false)
      setConfirm(null)
    }
  }

  async function duplicate() {
    setBusy(true)
    try {
      const copy = await quotesApi.duplicate(quote.id)
      navigate(`/cotizaciones/${copy.id}`)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function download() {
    if (dirty && !readOnly) {
      const saved = await save()
      if (!saved) return
      return downloadQuotePdf(saved)
    }
    try { await downloadQuotePdf(quote) } catch (e) { setError(e.message) }
  }

  async function saveClientToCatalog() {
    setBusy(true)
    setError('')
    try {
      const c = await clientsApi.create({
        name: draft.client_name, rfc: draft.client_rfc, email: draft.client_email, phone: draft.client_phone,
        address: draft.client_address, contact_name: draft.client_contact,
      })
      actions.setClient(c)
      setNotice(`"${c.name}" se agregó al catálogo de clientes.`)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const searchClients = useCallback((q) => clientsApi.list({ q, limit: 20 }).then((r) => r.items), [])
  const searchUsers = useCallback(async (q) => {
    const users = await usersApi.list()
    const t = q.toLowerCase()
    return users.filter((u) => `${u.full_name} ${u.email}`.toLowerCase().includes(t))
  }, [])

  if (loading) return <div className="py-20 text-center"><Spinner /></div>
  if (!loading && id && !quote) {
    return (
      <div className="space-y-4">
        <Alert>{error || 'No se encontró la cotización.'}</Alert>
        <Link to="/cotizaciones" className="text-sm text-brand-700 hover:underline">← Volver a cotizaciones</Link>
      </div>
    )
  }

  const status = quote?.status || 'borrador'
  const set = (k) => (e) => actions.set({ [k]: e.target.value })

  return (
    <div className="-mx-4 -my-4 sm:-mx-6 sm:-my-6 lg:-mx-8 lg:-my-8">
      {/* Barra superior */}
      <div className="sticky -top-4 z-20 flex flex-wrap sm:-top-6 lg:-top-8 items-center gap-2 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
        <Link to="/cotizaciones" className="rounded p-1.5 text-slate-500 hover:bg-slate-100" title="Volver"><ArrowLeft className="size-5" /></Link>
        <div className="mr-auto min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-lg font-semibold text-slate-900">{quote?.folio || 'Nueva cotización'}</h1>
            <StatusBadge status={status} />
            {dirty && !readOnly && <span className="text-xs text-amber-600">Sin guardar</span>}
          </div>
          <p className="text-xs text-slate-500">{formatMoney(totals.total, draft.currency)} · {draft.items.length} partida{draft.items.length === 1 ? '' : 's'}</p>
        </div>
        {busy && <Spinner className="size-5" />}
        {!readOnly && (
          <Button variant="secondary" onClick={save} disabled={busy}><Save className="size-4" /> Guardar</Button>
        )}
        {(quote || !readOnly) && (
          <Button variant="secondary" onClick={download} disabled={busy} title="Descargar PDF"><Download className="size-4" /><span className="hidden sm:inline">PDF</span></Button>
        )}
        {quote && (
          <Button variant="ghost" onClick={duplicate} disabled={busy} title="Duplicar"><Copy className="size-4" /></Button>
        )}
        {quote && status === 'borrador' && (
          <Button variant="ghost" onClick={() => setConfirm({ kind: 'delete' })} disabled={busy} title="Eliminar"><Trash2 className="size-4" /></Button>
        )}
        {TRANSITIONS[status].map((t) => (
          <Button key={t.to} variant={t.primary ? 'primary' : 'secondary'} disabled={busy}
                  onClick={() => (t.to === 'enviada' ? setConfirm({ kind: 'status', to: t.to }) : changeStatus(t.to))}>
            {t.icon && <t.icon className="size-4" />} {t.label}
          </Button>
        ))}
      </div>

      {/* Pestañas móvil */}
      <div className="flex border-b border-slate-200 bg-white lg:hidden">
        {[['datos', 'Datos'], ['pdf', 'Vista previa']].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
                  className={`flex-1 py-2.5 text-sm font-medium ${tab === k ? 'border-b-2 border-brand-600 text-brand-700' : 'text-slate-500'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-2">
        {/* Formulario */}
        <div className={`space-y-4 p-4 sm:p-6 ${tab === 'datos' ? '' : 'hidden lg:block'}`}>
          <Alert>{error}</Alert>
          <Alert tone="success">{notice}</Alert>
          {readOnly && (
            <Alert tone="info">
              <span className="inline-flex items-center gap-1.5"><Lock className="size-4" /> Esta cotización está {status}: no se puede modificar y su PDF quedó guardado. Regrésala a borrador para editarla.</span>
            </Alert>
          )}

          <Section title="Cliente">
            <Combobox
              label="Cliente *"
              value={draft.client_name}
              linked={!!draft.client_id}
              onTextChange={actions.setClientName}
              search={searchClients}
              onSelect={actions.setClient}
              placeholder="Busca en el catálogo o escribe el nombre"
              disabled={readOnly}
              renderOption={(c) => (
                <div><p className="font-medium">{c.name}</p>{(c.rfc || c.contact_name) && <p className="text-xs text-slate-500">{[c.rfc, c.contact_name].filter(Boolean).join(' · ')}</p>}</div>
              )}
            />
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Input label="RFC" value={draft.client_rfc} onChange={set('client_rfc')} maxLength={13} inputClassName="uppercase" disabled={readOnly} />
              <Input label="Atención / contacto" value={draft.client_contact} onChange={set('client_contact')} disabled={readOnly} />
              <Input label="Teléfono" value={draft.client_phone} onChange={set('client_phone')} disabled={readOnly} />
              <Input label="Correo" type="email" value={draft.client_email} onChange={set('client_email')} disabled={readOnly} />
              <Input label="Dirección" value={draft.client_address} onChange={set('client_address')} className="sm:col-span-2" disabled={readOnly} />
            </div>
            {!readOnly && !draft.client_id && draft.client_name.trim() && (
              <button type="button" onClick={saveClientToCatalog} disabled={busy}
                      className="mt-3 inline-flex items-center gap-1.5 text-sm text-brand-700 hover:underline">
                <BookmarkPlus className="size-4" /> Guardar este cliente en el catálogo
              </button>
            )}
          </Section>

          <Section title="Datos de la cotización">
            <div className="grid gap-3 sm:grid-cols-2">
              <Combobox
                label="Agente"
                className="sm:col-span-2"
                value={draft.agent_name}
                linked={!!draft.agent_id}
                onTextChange={actions.setAgentName}
                search={searchUsers}
                onSelect={actions.setAgent}
                placeholder="Usuario del portal o nombre libre"
                disabled={readOnly}
                renderOption={(u) => <div><p className="font-medium">{u.full_name || u.email}</p><p className="text-xs text-slate-500">{u.email}</p></div>}
              />
              <Input label="Fecha" type="date" value={draft.date} onChange={set('date')} required disabled={readOnly} />
              <Input label="Vencimiento" value={draft.validity_text} onChange={set('validity_text')} placeholder="5 DIAS" maxLength={60} disabled={readOnly} />
              <Select label="Moneda" options={CURRENCIES} value={draft.currency} onChange={(e) => actions.setCurrency(e.target.value)} disabled={readOnly} />
              <Input label="Tipo de cambio (MXN por 1 USD)" type="number" min="0" step="any" value={draft.exchange_rate}
                     onChange={(e) => actions.setRate(e.target.value)} disabled={readOnly}
                     hint={rateInfo
                       ? `Banxico FIX del ${formatDateShort(rateInfo.date)}: ${rateInfo.rate}. Convierte productos del catálogo con otra moneda.`
                       : 'Convierte productos del catálogo con otra moneda.'} />
              {!readOnly && (
                <div className="sm:col-span-2">
                  <Button type="button" variant="secondary" onClick={refreshRate} disabled={rateBusy}>
                    {rateBusy ? 'Consultando Banxico…' : 'Usar tipo de cambio de Banxico'}
                  </Button>
                </div>
              )}
            </div>
          </Section>

          <Section title="Partidas">
            <ItemsEditor items={draft.items} currency={draft.currency} actions={actions} readOnly={readOnly} />
            <dl className="ml-auto mt-4 w-full max-w-xs space-y-1 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd className="tabular-nums">{formatMoney(totals.subtotal, draft.currency)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">IVA 16 %</dt><dd className="tabular-nums">{formatMoney(totals.tax, draft.currency)}</dd></div>
              <div className="flex justify-between border-t border-slate-200 pt-1 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{formatMoney(totals.total, draft.currency)} <span className="text-xs font-normal text-slate-500">{draft.currency}</span></dd></div>
            </dl>
          </Section>

          <Section title="Observaciones">
            <Textarea value={draft.notes} onChange={set('notes')} rows={3} placeholder="Aparecen en el PDF debajo de los términos (opcional)" disabled={readOnly} />
          </Section>
        </div>

        {/* Vista previa */}
        <div className={`p-4 sm:p-6 lg:sticky lg:top-[33px] lg:h-[calc(100vh-65px)] lg:border-l lg:border-slate-200 lg:bg-slate-100 ${tab === 'pdf' ? '' : 'hidden lg:block'}`}>
          <div className="mb-2 flex items-center gap-2 text-sm text-slate-600">
            <FileText className="size-4" /> {readOnly ? 'PDF guardado' : 'Vista previa (sin guardar)'}
          </div>
          <PdfPreview load={loadPreview} version={previewKey} className="h-[75vh] lg:h-[calc(100%-1.75rem)]" />
        </div>
      </div>

      <ConfirmDialog
        open={confirm?.kind === 'status'}
        title="Marcar como enviada"
        message="Se guardará el PDF tal como está ahora y la cotización ya no se podrá editar, a menos que la regreses a borrador."
        confirmLabel="Marcar como enviada"
        busy={busy}
        onConfirm={() => changeStatus(confirm.to)}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm?.kind === 'delete'}
        title="Eliminar cotización"
        message={`¿Eliminar ${quote?.folio}? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        danger
        busy={busy}
        onConfirm={remove}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Cambios sin guardar"
        message="Tienes cambios sin guardar en esta cotización. ¿Salir de todos modos?"
        confirmLabel="Salir sin guardar"
        danger
        onConfirm={() => blocker.proceed()}
        onClose={() => blocker.reset()}
      />
    </div>
  )
}

function Section({ title, children }) {
  return (
    <section className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
      {children}
    </section>
  )
}
