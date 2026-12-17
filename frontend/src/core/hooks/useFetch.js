import { useCallback, useEffect, useRef, useState } from 'react'

// Ejecuta fn() al montar (y cuando cambian deps). Devuelve { data, error, loading, reload, setData }.
// Si llega una respuesta vieja (p. ej. al escribir rápido en un buscador) se descarta.
export function useFetch(fn, deps = []) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const lastCall = useRef(0)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(fn, deps)

  const reload = useCallback(async () => {
    const call = ++lastCall.current
    setLoading(true)
    setError(null)
    try {
      const result = await load()
      if (call === lastCall.current) setData(result)
    } catch (e) {
      if (call === lastCall.current) setError(e)
    } finally {
      if (call === lastCall.current) setLoading(false)
    }
  }, [load])

  useEffect(() => { reload() }, [reload])
  return { data, error, loading, reload, setData }
}
