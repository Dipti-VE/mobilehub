import { Link, Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { api, getToken, setToken } from '../../lib/api'

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: '📊', end: true },
  { to: '/admin/products', label: 'Mobiles & products', icon: '📱' },
  { to: '/admin/orders', label: 'Orders', icon: '🧾' },
  { to: '/admin/settings', label: 'Site content', icon: '⚙️' },
  { to: '/admin/backup', label: 'Backup & transfer', icon: '💾' },
]

export default function AdminLayout() {
  const navigate = useNavigate()
  if (!getToken()) return <Navigate to="/admin/login" replace />

  const logout = async () => {
    await api.logout().catch(() => {})
    setToken(null)
    navigate('/admin/login')
  }

  return (
    <div className="flex min-h-screen bg-slate-100">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-slate-950 p-5 text-slate-300 md:flex">
        <Link to="/admin" className="text-2xl font-black text-white">
          mobilehub<span className="text-violet-500">.</span>
          <span className="ml-2 rounded bg-violet-700 px-2 py-0.5 align-middle text-xs font-bold">ADMIN</span>
        </Link>
        <nav className="mt-10 flex-1 space-y-1">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}
              className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold ${isActive ? 'bg-violet-700 text-white' : 'hover:bg-slate-800'}`}>
              <span>{n.icon}</span>{n.label}
            </NavLink>
          ))}
        </nav>
        <a href="/" target="_blank" rel="noreferrer" className="rounded-lg px-3 py-2 text-sm hover:bg-slate-800">↗ View website</a>
        <button onClick={logout} className="mt-1 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-800">⎋ Log out</button>
      </aside>

      <div className="flex-1">
        {/* mobile top nav */}
        <div className="flex gap-2 overflow-x-auto bg-slate-950 p-3 md:hidden">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}
              className={({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold ${isActive ? 'bg-violet-700 text-white' : 'text-slate-300'}`}>
              {n.icon} {n.label}
            </NavLink>
          ))}
          <button onClick={logout} className="whitespace-nowrap px-3 text-xs text-slate-300">Log out</button>
        </div>
        <main className="mx-auto max-w-6xl p-5 md:p-10">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-black">{title}</h1>
        {subtitle && <p className="mt-1 text-slate-500">{subtitle}</p>}
      </div>
      <div className="flex gap-3">{children}</div>
    </div>
  )
}

export function Toast({ message, type = 'success' }) {
  if (!message) return null
  return (
    <div className={`fixed bottom-6 right-6 z-50 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-lg ${type === 'error' ? 'bg-red-600' : 'bg-green-600'}`}>
      {message}
    </div>
  )
}
