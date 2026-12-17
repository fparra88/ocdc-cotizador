import { api, request } from './client'

export const designApi = {
  get: () => api.get('/design'),
  save: (cfg) => api.put('/design', cfg),
  reset: () => api.post('/design/reset'),
  defaults: () => api.get('/design/defaults'),
  preview: (cfg, { signal } = {}) =>
    request('/design/preview', { method: 'POST', body: cfg, responseType: 'blob', signal }),
  assets: () => api.get('/assets'),
  uploadAsset: (file, name) => api.upload('/assets', file, name),
  deleteAsset: (name) => api.del(`/assets/upload/${name}`),
  // ref "default:logo.png" → Blob de la imagen
  assetBlob: (ref) => {
    const [kind, name] = ref.split(':')
    return api.blob(`/assets/${kind}/${encodeURIComponent(name)}`)
  },
}
