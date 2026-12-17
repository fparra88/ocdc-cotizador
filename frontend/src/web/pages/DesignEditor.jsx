import { useCallback, useEffect, useMemo, useState } from 'react'
import { useBlocker } from 'react-router-dom'
import { ArrowDown, ArrowUp, ChevronDown, ImagePlus, Plus, RotateCcw, Save, Trash2, Undo2, X } from 'lucide-react'
import { designApi } from '../../core/api'
import { useDebounced } from '../../core/hooks/useDebounced'
import Alert from '../components/Alert'
import AssetImage from '../components/AssetImage'
import AssetPicker from '../components/AssetPicker'
import Button from '../components/Button'
import ConfirmDialog from '../components/ConfirmDialog'
import Input from '../components/Input'
import PdfPreview from '../components/PdfPreview'
import Select from '../components/Select'
import Spinner from '../components/Spinner'
import Textarea from '../components/Textarea'
import Toggle from '../components/Toggle'

const BLOCK_LABELS = { notes: 'Observaciones', bank: 'Datos bancarios', brands: 'Logos de marcas', footer: 'Pie (contacto y agradecimiento)' }

// Actualiza un valor anidado por ruta ("header.title") sin mutar el objeto
function setIn(obj, path, value) {
  const [k, ...rest] = path.split('.')
  return { ...obj, [k]: rest.length ? setIn(obj[k], rest.join('.'), value) : value }
}
const getIn = (obj, path) => path.split('.').reduce((o, k) => o?.[k], obj)
const move = (list, i, d) => {
  const j = i + d
  if (j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

export default function DesignEditor() {
  const [cfg, setCfg] = useState(null)
  const [saved, setSaved] = useState(null)
  const [assets, setAssets] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [picker, setPicker] = useState(null) // { path, multiple }
  const [confirmReset, setConfirmReset] = useState(false)
  const [tab, setTab] = useState('diseno')

  const reloadAssets = useCallback(() => designApi.assets().then(setAssets), [])

  useEffect(() => {
    Promise.all([designApi.get(), reloadAssets()])
      .then(([c]) => { setCfg(c); setSaved(JSON.stringify(c)) })
      .catch((e) => setError(e.message))
  }, [reloadAssets])

  const json = useMemo(() => (cfg ? JSON.stringify(cfg) : null), [cfg])
  const dirty = !!cfg && json !== saved
  const previewKey = useDebounced(json, 700)
  const loadPreview = useCallback(
    (signal) => designApi.preview(JSON.parse(previewKey), { signal }),
    [previewKey],
  )

  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (!dirty) return
    const h = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const val = (path) => getIn(cfg, path)
  const update = (path, value) => { setNotice(''); setCfg((c) => setIn(c, path, value)) }
  const text = (path) => ({ value: val(path) ?? '', onChange: (e) => update(path, e.target.value) })
  const num = (path) => ({ type: 'number', value: val(path), onChange: (e) => update(path, e.target.value === '' ? '' : Number(e.target.value)) })
  const toggle = (path, label) => <Toggle label={label} checked={!!val(path)} onChange={(v) => update(path, v)} />

  async function save() {
    setBusy(true)
    setError('')
    try {
      const c = await designApi.save(cfg)
      setCfg(c)
      setSaved(JSON.stringify(c))
      setNotice('Diseño guardado. Las cotizaciones en borrador ya usan este diseño; las enviadas conservan su PDF.')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function reset() {
    setConfirmReset(false)
    setBusy(true)
    try {
      const c = await designApi.reset()
      setCfg(c)
      setSaved(JSON.stringify(c))
      setNotice('Se restauró el diseño original.')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  function pick(ref) {
    if (picker.multiple) update(picker.path, [...val(picker.path), ref])
    else update(picker.path, ref)
    setPicker(null)
  }

  if (!cfg) return error ? <Alert>{error}</Alert> : <div className="py-20 text-center"><Spinner /></div>

  return (
    <div className="-mx-4 -my-4 sm:-mx-6 sm:-my-6 lg:-mx-8 lg:-my-8">
      <div className="sticky -top-4 z-20 flex flex-wrap sm:-top-6 lg:-top-8 items-center gap-2 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mr-auto">
          <h1 className="text-lg font-semibold text-slate-900">Diseño del PDF</h1>
          <p className="text-xs text-slate-500">{dirty ? <span className="text-amber-600">Cambios sin guardar</span> : 'Vista previa con datos de ejemplo'}</p>
        </div>
        {busy && <Spinner className="size-5" />}
        <Button variant="ghost" onClick={() => setConfirmReset(true)} disabled={busy} title="Restaurar diseño original">
          <RotateCcw className="size-4" /><span className="hidden sm:inline">Original</span>
        </Button>
        {dirty && (
          <Button variant="secondary" onClick={() => setCfg(JSON.parse(saved))} disabled={busy}>
            <Undo2 className="size-4" /> Descartar
          </Button>
        )}
        <Button onClick={save} disabled={busy || !dirty}><Save className="size-4" /> Guardar</Button>
      </div>

      <div className="flex border-b border-slate-200 bg-white lg:hidden">
        {[['diseno', 'Ajustes'], ['pdf', 'Vista previa']].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
                  className={`flex-1 py-2.5 text-sm font-medium ${tab === k ? 'border-b-2 border-brand-600 text-brand-700' : 'text-slate-500'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-[minmax(0,26rem)_1fr]">
        <div className={`space-y-3 p-4 sm:p-6 ${tab === 'diseno' ? '' : 'hidden lg:block'}`}>
          <Alert>{error}</Alert>
          <Alert tone="success">{notice}</Alert>

          <Panel title="Encabezado y logo" open>
            <AssetField label="Logo" value={val('header.logo')} onPick={() => setPicker({ path: 'header.logo' })} onClear={() => update('header.logo', null)} />
            <div>
              <span className="mb-1 block text-sm font-medium text-slate-700">Posición del logo</span>
              <Segmented value={val('header.logo_position')} onChange={(v) => update('header.logo_position', v)}
                         options={[{ value: 'left', label: 'Izquierda' }, { value: 'right', label: 'Derecha' }]} />
            </div>
            <Range label="Ancho del logo" unit="mm" min={15} max={70} step={1} {...num('header.logo_width_mm')} />
            <Input label="Título" {...text('header.title')} />
            <Input label="Tipo de documento" {...text('header.doc_title')} />
          </Panel>

          <Panel title="Colores y página">
            <div className="grid grid-cols-2 gap-3">
              <ColorField label="Principal" {...text('colors.primary')} />
              <ColorField label="Renglones alternos" {...text('colors.stripe')} />
              <ColorField label="Texto" {...text('colors.text')} />
              <ColorField label="Bordes de recuadros" {...text('colors.border')} />
            </div>
            <Range label="Tamaño de letra" unit="pt" min={6} max={12} step={0.5} {...num('page.font_size_pt')} />
            <Range label="Márgenes" unit="mm" min={5} max={30} step={1} {...num('page.margin_mm')} />
            {toggle('page.show_bars', 'Barras de color arriba y abajo')}
          </Panel>

          <Panel title="Datos de la empresa">
            {toggle('company.show', 'Mostrar bloque')}
            <Input label="Dirección" {...text('company.address')} />
            <Input label="Teléfono" {...text('company.phone')} />
            <Input label="Correo" {...text('company.email')} />
            {toggle('company.show_agent', 'Mostrar agente')}
          </Panel>

          <Panel title="Recuadro del cliente">
            <Input label="Etiqueta" {...text('client_box.label')} />
            {toggle('client_box.show_rfc', 'RFC')}
            {toggle('client_box.show_contact', 'Contacto / atención')}
            {toggle('client_box.show_phone', 'Teléfono')}
            {toggle('client_box.show_email', 'Correo')}
            {toggle('client_box.show_address', 'Dirección')}
          </Panel>

          <Panel title="Tabla de partidas y totales">
            {toggle('table.show_sku', 'Mostrar columna de modelo')}
            {toggle('table.stripes', 'Renglones alternos de color')}
            <div className="grid grid-cols-2 gap-3">
              <Input label="Cantidad" {...text('table.label_qty')} />
              <Input label="Modelo" {...text('table.label_sku')} />
              <Input label="Descripción" {...text('table.label_description')} className="col-span-2" />
              <Input label="Precio unitario" {...text('table.label_unit_price')} />
              <Input label="Total" {...text('table.label_total')} />
              <Input label="Subtotal" {...text('totals.label_subtotal')} />
              <Input label="IVA" {...text('totals.label_tax')} />
              <Input label="Total general" {...text('totals.label_total')} />
            </div>
          </Panel>

          <Panel title="Términos y condiciones">
            {toggle('terms.show', 'Mostrar bloque')}
            <Textarea label="Introducción" rows={2} {...text('terms.intro')} />
            <StringList label="Condiciones" items={val('terms.items')} onChange={(v) => update('terms.items', v)} placeholder="Nueva condición" />
          </Panel>

          <Panel title="Datos bancarios">
            {toggle('bank.show', 'Mostrar bloque')}
            <Input label="Título" {...text('bank.title')} />
            <Input label="Banco" {...text('bank.bank_name')} />
            <AssetField label="Logo del banco" value={val('bank.logo')} onPick={() => setPicker({ path: 'bank.logo' })} onClear={() => update('bank.logo', null)} />
            <PairList items={val('bank.fields')} onChange={(v) => update('bank.fields', v)} />
          </Panel>

          <Panel title="Logos de marcas">
            {toggle('brands.show', 'Mostrar bloque')}
            <Input label="Título" {...text('brands.title')} />
            <Range label="Altura máxima" unit="mm" min={4} max={25} step={0.5} {...num('brands.logo_height_mm')} />
            <div className="grid grid-cols-3 gap-2">
              {val('brands.logos').map((ref, i, list) => (
                <div key={`${ref}-${i}`} className="relative rounded-lg p-1.5 ring-1 ring-slate-200">
                  <AssetImage refId={ref} className="h-10 w-full" />
                  <div className="mt-1 flex justify-center gap-0.5 text-slate-500">
                    <SmallBtn title="Mover a la izquierda" disabled={i === 0} onClick={() => update('brands.logos', move(list, i, -1))}><ArrowUp className="size-3.5 -rotate-90" /></SmallBtn>
                    <SmallBtn title="Mover a la derecha" disabled={i === list.length - 1} onClick={() => update('brands.logos', move(list, i, 1))}><ArrowDown className="size-3.5 -rotate-90" /></SmallBtn>
                    <SmallBtn title="Quitar" danger onClick={() => update('brands.logos', list.filter((_, j) => j !== i))}><X className="size-3.5" /></SmallBtn>
                  </div>
                </div>
              ))}
              {val('brands.logos').length < 16 && (
                <button type="button" onClick={() => setPicker({ path: 'brands.logos', multiple: true })}
                        className="grid min-h-20 place-items-center rounded-lg border border-dashed border-slate-300 text-slate-500 hover:border-brand-400 hover:text-brand-600">
                  <ImagePlus className="size-5" />
                </button>
              )}
            </div>
          </Panel>

          <Panel title="Pie de página">
            {toggle('footer.show', 'Mostrar bloque')}
            <Textarea label="Texto de contacto" rows={2} {...text('footer.contact_text')} />
            <Input label="WhatsApp / teléfono" {...text('footer.whatsapp')} />
            {toggle('footer.show_whatsapp_icon', 'Icono de WhatsApp')}
            <Input label="Mensaje final" {...text('footer.thanks')} />
          </Panel>

          <Panel title="Observaciones de la cotización">
            {toggle('notes.show', 'Mostrar cuando la cotización tenga observaciones')}
            <Input label="Título" {...text('notes.title')} />
          </Panel>

          <Panel title="Orden de los bloques inferiores">
            <p className="text-xs text-slate-500">Bloques debajo de la tabla, los términos y los totales.</p>
            <ol className="space-y-1.5">
              {val('order').map((b, i, list) => (
                <li key={b} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm ring-1 ring-slate-200">
                  <span className="w-5 text-slate-400">{i + 1}.</span>
                  <span className="flex-1">{BLOCK_LABELS[b]}</span>
                  <SmallBtn title="Subir" disabled={i === 0} onClick={() => update('order', move(list, i, -1))}><ArrowUp className="size-4" /></SmallBtn>
                  <SmallBtn title="Bajar" disabled={i === list.length - 1} onClick={() => update('order', move(list, i, 1))}><ArrowDown className="size-4" /></SmallBtn>
                </li>
              ))}
            </ol>
          </Panel>

          <Panel title="Valores para cotizaciones nuevas">
            <Input label="Vencimiento" {...text('defaults.validity_text')} />
            <Select label="Moneda" {...text('defaults.currency')} options={[{ value: 'MXN', label: 'MXN' }, { value: 'USD', label: 'USD' }]} />
          </Panel>
        </div>

        <div className={`p-4 sm:p-6 lg:sticky lg:top-[33px] lg:h-[calc(100vh-65px)] lg:border-l lg:border-slate-200 lg:bg-slate-100 ${tab === 'pdf' ? '' : 'hidden lg:block'}`}>
          <PdfPreview load={loadPreview} version={previewKey} className="h-[75vh] lg:h-full" />
        </div>
      </div>

      <AssetPicker
        open={!!picker}
        onClose={() => setPicker(null)}
        onPick={pick}
        assets={assets}
        reloadAssets={reloadAssets}
        selected={picker ? [].concat(val(picker.path) || []) : []}
      />
      <ConfirmDialog
        open={confirmReset}
        title="Restaurar diseño original"
        message="Se reemplaza el diseño guardado por el original (basado en la cotización de referencia). Las imágenes que subiste se conservan en la biblioteca."
        confirmLabel="Restaurar"
        danger
        onConfirm={reset}
        onClose={() => setConfirmReset(false)}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Cambios sin guardar"
        message="Tienes cambios sin guardar en el diseño. ¿Salir de todos modos?"
        confirmLabel="Salir sin guardar"
        danger
        onConfirm={() => blocker.proceed()}
        onClose={() => blocker.reset()}
      />
    </div>
  )
}

function Panel({ title, open, children }) {
  return (
    <details open={open} className="group rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-slate-800">
        {title}
        <ChevronDown className="size-4 text-slate-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-slate-100 px-4 py-4">{children}</div>
    </details>
  )
}

function AssetField({ label, value, onPick, onClear }) {
  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      <div className="flex items-center gap-3">
        <div className="flex h-16 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-50 p-1.5 ring-1 ring-slate-200">
          {value ? <AssetImage refId={value} className="h-[52px] w-full" /> : <span className="text-xs text-slate-400">Sin imagen</span>}
        </div>
        <Button variant="secondary" onClick={onPick} className="!px-3 !py-1.5">Cambiar</Button>
        {value && <Button variant="ghost" onClick={onClear} className="!px-2 !py-1.5" title="Quitar"><Trash2 className="size-4" /></Button>}
      </div>
    </div>
  )
}

function ColorField({ label, value, onChange }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-slate-700">{label}</span>
      <span className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-2 py-1.5">
        <input type="color" value={value} onChange={onChange} className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0" />
        <input value={value} onChange={onChange} maxLength={7} className="w-full font-mono text-xs uppercase outline-none" />
      </span>
    </label>
  )
}

function Range({ label, unit, ...props }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 flex justify-between font-medium text-slate-700">
        {label} <span className="font-normal tabular-nums text-slate-500">{props.value} {unit}</span>
      </span>
      <input {...props} type="range" className="w-full accent-brand-600" />
    </label>
  )
}

function Segmented({ value, onChange, options }) {
  return (
    <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)}
                className={`rounded-md px-3 py-1 text-sm ${value === o.value ? 'bg-white font-medium text-slate-900 shadow-sm' : 'text-slate-600'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

function StringList({ label, items, onChange, placeholder }) {
  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      <ol className="space-y-2">
        {items.map((t, i) => (
          <li key={i} className="flex items-start gap-1.5">
            <span className="mt-2 w-5 text-right text-xs text-slate-400">{i + 1}.</span>
            <textarea rows={2} value={t} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
                      className="min-w-0 flex-1 resize-y rounded-md border border-slate-300 px-2 py-1.5 text-sm outline-none focus:border-brand-500" />
            <div className="flex flex-col">
              <SmallBtn title="Subir" disabled={i === 0} onClick={() => onChange(move(items, i, -1))}><ArrowUp className="size-3.5" /></SmallBtn>
              <SmallBtn title="Bajar" disabled={i === items.length - 1} onClick={() => onChange(move(items, i, 1))}><ArrowDown className="size-3.5" /></SmallBtn>
              <SmallBtn title="Quitar" danger onClick={() => onChange(items.filter((_, j) => j !== i))}><X className="size-3.5" /></SmallBtn>
            </div>
          </li>
        ))}
      </ol>
      {items.length < 20 && (
        <button type="button" onClick={() => onChange([...items, ''])} className="mt-2 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">
          <Plus className="size-4" /> {placeholder}
        </button>
      )}
    </div>
  )
}

function PairList({ items, onChange }) {
  const set = (i, k, v) => onChange(items.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  const cls = 'min-w-0 rounded-md border border-slate-300 px-2 py-1.5 text-sm outline-none focus:border-brand-500'
  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-slate-700">Renglones</span>
      <ul className="space-y-2">
        {items.map((f, i) => (
          <li key={i} className="flex items-center gap-1.5">
            <input value={f.label} onChange={(e) => set(i, 'label', e.target.value)} placeholder="Etiqueta" className={`${cls} w-28`} />
            <input value={f.value} onChange={(e) => set(i, 'value', e.target.value)} placeholder="Valor" className={`${cls} flex-1`} />
            <SmallBtn title="Subir" disabled={i === 0} onClick={() => onChange(move(items, i, -1))}><ArrowUp className="size-3.5" /></SmallBtn>
            <SmallBtn title="Quitar" danger onClick={() => onChange(items.filter((_, j) => j !== i))}><X className="size-3.5" /></SmallBtn>
          </li>
        ))}
      </ul>
      {items.length < 12 && (
        <button type="button" onClick={() => onChange([...items, { label: '', value: '' }])} className="mt-2 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">
          <Plus className="size-4" /> Agregar renglón
        </button>
      )}
    </div>
  )
}

function SmallBtn({ danger, ...props }) {
  return (
    <button type="button"
            className={`rounded p-1 text-slate-500 disabled:opacity-30 ${danger ? 'hover:bg-red-50 hover:text-red-600' : 'hover:bg-slate-100 hover:text-slate-700'}`}
            {...props} />
  )
}
