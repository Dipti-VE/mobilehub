import { Link, NavLink, Outlet } from 'react-router-dom'
import { useCart } from '../lib/CartContext'
import { useSite } from '../lib/SiteContext'
import { getBackgroundColor, getButtonColor } from '../lib/themes'

export default function Layout() {
  const { count } = useCart()
  const { settings } = useSite()
  const name = settings?.site_name || 'mobilehub'
  const navClass = ({ isActive }) => (isActive ? 'text-violet-700' : 'hover:text-violet-700')
  const bg = getBackgroundColor(settings?.theme_color)
  const btn = getButtonColor(settings?.button_color)

  return (
    <div
      className="flex min-h-screen flex-col transition-colors duration-300"
      style={{ backgroundColor: bg.bg, '--btn-bg': btn.bg, '--btn-hover': btn.hover }}
    >
      {settings?.announcement && (
        <div className="bg-slate-950 px-4 py-2 text-center text-xs text-white">{settings.announcement}</div>
      )}
      <header className="border-b">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5">
          <Link to="/" className="text-2xl font-black">
            {name}<span className="text-violet-600">.</span>
          </Link>
          <div className="flex gap-5 text-sm font-semibold">
            <NavLink to="/mobiles" className={navClass}>Mobile phones</NavLink>
            <NavLink to="/cart" className={navClass}>Basket ({count})</NavLink>
          </div>
        </nav>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="mt-16 bg-slate-950 px-5 py-8 text-center text-sm text-slate-400">
        <p>{settings?.footer_text}</p>
        {(settings?.contact_email || settings?.contact_phone) && (
          <p className="mt-2">{[settings.contact_email, settings.contact_phone].filter(Boolean).join(' · ')}</p>
        )}
      </footer>
    </div>
  )
}
