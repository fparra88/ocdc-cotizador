import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authApi, setToken, setUnauthorizedHandler } from '../api'
import { storage } from '../storage'

const TOKEN_KEY = 'ocdc.token'
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const logout = useCallback(async () => {
    setToken(null)
    setUser(null)
    await storage.remove(TOKEN_KEY)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    ;(async () => {
      const saved = await storage.get(TOKEN_KEY)
      if (saved) {
        setToken(saved)
        try {
          setUser(await authApi.me())
        } catch {
          await logout()
        }
      }
      setLoading(false)
    })()
  }, [logout])

  const login = useCallback(async (email, password) => {
    const { access_token } = await authApi.login(email, password)
    setToken(access_token)
    await storage.set(TOKEN_KEY, access_token)
    setUser(await authApi.me())
  }, [])

  const isManager = !!user?.is_manager // gerencia y superusuario
  const value = useMemo(() => ({ user, loading, isManager, login, logout }), [user, loading, isManager, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return ctx
}
