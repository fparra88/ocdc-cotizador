import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../core/hooks/useAuth'
import Layout from './components/Layout'
import Spinner from './components/Spinner'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Clients from './pages/Clients'
import Products from './pages/Products'
import Quotes from './pages/Quotes'
import QuoteEditor from './pages/QuoteEditor'
import DesignEditor from './pages/DesignEditor'
import Users from './pages/Users'

function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="grid h-full place-items-center"><Spinner /></div>
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  return <Outlet />
}

// Solo gerencia y superusuario. La API valida los permisos; esto solo evita mostrar la pantalla.
function RequireManager() {
  const { isManager } = useAuth()
  return isManager ? <Outlet /> : <Navigate to="/" replace />
}

export const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <Layout />,
        children: [
          { index: true, element: <Dashboard /> },
          { path: 'cotizaciones', element: <Quotes /> },
          { path: 'cotizaciones/nueva', element: <QuoteEditor /> },
          { path: 'cotizaciones/:id', element: <QuoteEditor /> },
          { path: 'diseno', element: <DesignEditor /> },
          { path: 'clientes', element: <Clients /> },
          { path: 'productos', element: <Products /> },
          { element: <RequireManager />, children: [{ path: 'usuarios', element: <Users /> }] },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
