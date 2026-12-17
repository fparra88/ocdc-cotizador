import { api } from './client'

export const exchangeRateApi = {
  // Último FIX de Banxico: { rate, date, source }. refresh=true ignora la caché del servidor.
  get: ({ refresh = false } = {}) => api.get('/exchange-rate', refresh ? { refresh: true } : undefined),
}
