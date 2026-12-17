import { config } from '../config'

let token = null
let onUnauthorized = () => {}

export const setToken = (t) => { token = t }
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn }

export class ApiError extends Error {
  constructor(status, message, data) {
    super(message)
    this.status = status
    this.data = data
  }
}

// Convierte los errores de validación de FastAPI (422) en un texto legible
function errorMessage(data, status) {
  if (typeof data?.detail === 'string') return data.detail
  if (Array.isArray(data?.detail) && data.detail.length) {
    return data.detail
      .map((d) => {
        const field = (d.loc || []).filter((p) => p !== 'body').join(' › ')
        const msg = (d.msg || '').replace(/^Value error, /, '')
        return field ? `${field}: ${msg}` : msg
      })
      .join('\n')
  }
  return `Error ${status}`
}

/**
 * body → JSON, form → x-www-form-urlencoded, formData → multipart.
 * responseType: 'json' (por defecto) | 'blob' | 'raw'
 */
export async function request(path, { method = 'GET', body, form, formData, headers = {}, responseType = 'json', signal } = {}) {
  const h = { ...headers }
  if (token) h.Authorization = `Bearer ${token}`
  let payload
  if (formData) {
    payload = formData
  } else if (form) {
    h['Content-Type'] = 'application/x-www-form-urlencoded'
    payload = new URLSearchParams(form).toString()
  } else if (body !== undefined) {
    h['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  let res
  try {
    res = await fetch(`${config.apiUrl}/api${path}`, { method, headers: h, body: payload, signal })
  } catch (e) {
    if (e?.name === 'AbortError') throw e
    throw new ApiError(0, 'No se pudo conectar con el servidor')
  }

  if (res.status === 401 && token) onUnauthorized()
  if (!res.ok) {
    const data = await res.json().catch(() => null)
    throw new ApiError(res.status, errorMessage(data, res.status), data)
  }
  if (responseType === 'raw') return res
  if (responseType === 'blob') return res.blob()
  if (res.status === 204) return null
  return res.json()
}

const qs = (params = {}) => {
  const p = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  return p.length ? `?${new URLSearchParams(p).toString()}` : ''
}

export const api = {
  get: (p, params) => request(p + qs(params)),
  post: (p, body) => request(p, { method: 'POST', body }),
  put: (p, body) => request(p, { method: 'PUT', body }),
  patch: (p, body) => request(p, { method: 'PATCH', body }),
  del: (p) => request(p, { method: 'DELETE' }),
  // Descarga binaria (PDF, imágenes). opts: { method, body, params, signal }
  blob: (p, { params, ...opts } = {}) => request(p + qs(params), { ...opts, responseType: 'blob' }),
  // Sube un archivo como multipart (campo "file")
  upload: (p, file, name) => {
    const fd = new FormData()
    fd.append('file', file, name)
    return request(p, { method: 'POST', formData: fd })
  },
}
