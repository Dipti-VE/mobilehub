import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Loading from '../../components/Loading'
import { api } from '../../lib/api'
import { formatDate, money } from '../../lib/format'
import { PageHeader } from './AdminLayout'
import { StatusBadge } from './Orders'

function Stat({ label, value, to }) {
  return (
    <Link to={to} className="card transition hover:border-violet-400">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-black">{value}</p>
    </Link>
  )
}

export default function Dashboard() {
  const [stats, setStats] = useState(null)
  useEffect(() => { api.stats().then(setStats) }, [])
  if (!stats) return <Loading />

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`An overview of your store · data stored in ${stats.storage === 'postgres' ? 'PostgreSQL database' : 'local files'}`}
      >
        <Link to="/admin/products/new" className="btn">+ Add mobile</Link>
      </PageHeader>
      {stats.storage_is_temporary && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <b>Warning: your data is not being saved permanently.</b> This server has no <code>DATABASE_URL</code>, so
          products, orders and images will be lost on the next restart. Add your Neon database URL in Render →
          Environment, then restore a backup.
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Products" value={`${stats.active_products} / ${stats.products}`} to="/admin/products" />
        <Stat label="Orders" value={stats.orders} to="/admin/orders" />
        <Stat label="Pending orders" value={stats.pending_orders} to="/admin/orders" />
        <Stat label="Revenue" value={money(stats.revenue)} to="/admin/orders" />
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1fr_320px]">
        <section className="card">
          <h2 className="font-bold">Recent orders</h2>
          {stats.recent_orders.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No orders yet.</p>
          ) : (
            <table className="mt-4 w-full text-sm">
              <tbody>
                {stats.recent_orders.map((o) => (
                  <tr key={o.id} className="border-t">
                    <td className="py-3 font-semibold">{o.id}</td>
                    <td>{o.customer.first_name} {o.customer.last_name}</td>
                    <td className="text-slate-500">{formatDate(o.created_at)}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td className="text-right font-bold">{money(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="card">
          <h2 className="font-bold">Low stock (≤ 5)</h2>
          {stats.low_stock.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">All products are well stocked.</p>
          ) : (
            <ul className="mt-4 space-y-2 text-sm">
              {stats.low_stock.map((p) => (
                <li key={p.id} className="flex justify-between">
                  <Link className="hover:text-violet-700" to={`/admin/products/${p.id}`}>{p.name}</Link>
                  <b className={p.stock === 0 ? 'text-red-600' : 'text-amber-600'}>{p.stock}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
