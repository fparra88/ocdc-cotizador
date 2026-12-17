import { api, request } from './client'

export const authApi = {
  login: (email, password) =>
    request('/auth/login', { method: 'POST', form: { username: email, password } }),
  me: () => api.get('/auth/me'),
  changePassword: (current_password, new_password) =>
    api.patch('/auth/me/password', { current_password, new_password }),
}
