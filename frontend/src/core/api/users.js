import { api } from './client'

export const ROLES = {
  gerencia: { label: 'Gerencia' },
  user: { label: 'Usuario' },
}

export const usersApi = {
  // Usuarios activos (para elegir agente en una cotización)
  list: () => api.get('/users'),
  // Gestión (solo gerencia y superusuario)
  manage: () => api.get('/users/manage'),
  get: (id) => api.get(`/users/${id}`),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.patch(`/users/${id}`, data),
  remove: (id) => api.del(`/users/${id}`),
}
