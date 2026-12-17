import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { FileText, KeyRound, LayoutDashboard, LogOut, Menu, Package, Palette, UserCog, Users, X } from 'lucide-react'
import { useAuth } from '../../core/hooks/useAuth'
import ChangePasswordModal from './ChangePasswordModal'
import Imagotipo from './Imagotipo'

const nav = [
  { to: '/', label: 'Inicio', icon: LayoutDashboard, end: true },
  { to: '/cotizaciones', label: 'Cotizaciones', icon: FileText },
  { to: '/clientes', label: 'Clientes', icon: Users },
  { to: '/productos', label: 'Productos', icon: Package },
  { to: '/diseno', label: 'Diseño PDF', icon: Palette },
  { to: '/usuarios', label: 'Usuarios', icon: UserCog, managerOnly: true },
]

function Sidebar({ onNavigate }) {
  const { user, isManager, logout } = useAuth()
  const [changingPassword, setChangingPassword] = useState(false)
  return (
    <div className="flex h-full flex-col bg-brand-900 text-slate-200">
      <div className="flex justify-center px-5 pb-2 pt-7">
        <Imagotipo className="size-24" />
      </div>
      <nav className="flex-1 space-y-1 px-3 py-4">
        {nav.filter((n) => !n.managerOnly || isManager).map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isActive ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            <Icon className="size-5" strokeWidth={1.75} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-white/10 p-4">
        <p className="truncate text-sm font-medium text-white">{user?.full_name || user?.email}</p>
        <p className="truncate text-xs text-slate-400">{user?.email}</p>
        <button
          onClick={() => setChangingPassword(true)}
          className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-300 hover:bg-white/5 hover:text-white"
        >
          <KeyRound className="size-4" /> Cambiar contraseña
        </button>
        <button
          onClick={logout}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-300 hover:bg-white/5 hover:text-white"
        >
          <LogOut className="size-4" /> Cerrar sesión
        </button>
      </div>
      <ChangePasswordModal open={changingPassword} onClose={() => setChangingPassword(false)} />
    </div>
  )
}

export default function Layout() {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex h-full">
      {/* Escritorio */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <Sidebar />
      </aside>

      {/* Móvil */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 shadow-xl">
            <button
              onClick={() => setOpen(false)}
              className="absolute right-3 top-4 rounded p-1 text-slate-300 hover:text-white"
              aria-label="Cerrar menú"
            >
              <X className="size-5" />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 bg-brand-900 px-4 lg:hidden">
          <button onClick={() => setOpen(true)} className="rounded p-1 text-slate-200" aria-label="Abrir menú">
            <Menu className="size-6" />
          </button>
          <Imagotipo className="size-8" />
          <span className="font-semibold text-white">OCDC Cotizador</span>
        </header>
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
