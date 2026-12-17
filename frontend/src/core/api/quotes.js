import { api, request } from './client'

export const quotesApi = {
  list: (params) => api.get('/quotes', params),
  get: (id) => api.get(`/quotes/${id}`),
  create: (data) => api.post('/quotes', data),
  update: (id, data) => api.put(`/quotes/${id}`, data),
  remove: (id) => api.del(`/quotes/${id}`),
  duplicate: (id) => api.post(`/quotes/${id}/duplicate`),
  setStatus: (id, status) => api.post(`/quotes/${id}/status`, { status }),
  // PDF guardado (congelado si fue enviada) → Blob
  pdf: (id, { download = false } = {}) => api.blob(`/quotes/${id}/pdf`, { params: { download } }),
  // PDF de un borrador sin guardar → Blob
  preview: (data, { quoteId, signal } = {}) =>
    request(`/quotes/preview${quoteId ? `?quote_id=${quoteId}` : ''}`, {
      method: 'POST', body: data, responseType: 'blob', signal,
    }),
}

export const QUOTE_STATUS = {
  borrador: { label: 'Borrador', tone: 'slate' },
  enviada: { label: 'Enviada', tone: 'blue' },
  aceptada: { label: 'Aceptada', tone: 'green' },
  rechazada: { label: 'Rechazada', tone: 'red' },
}
