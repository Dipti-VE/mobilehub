import { Fragment, useEffect, useState } from 'react'
import Loading from '../../components/Loading'
import { api } from '../../lib/api'
import { formatDate, money } from '../../lib/format'
import { PageHeader } from './AdminLayout'

const STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled']
const COLOURS = {
  pending: 'bg-amber-100 text-amber-800', processing: 'bg-blue-100 text-blue-800',
  shipped: 'bg-violet-100 text-violet-800', delivered: 'bg-green-100 text-green-800', cancelled: 'bg-slate-200 text-slate-600',
}

export function StatusBadge({ status }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${COLOURS[status]}`}>{status}</span>
}

export default function Orders() {
  const [orders, setOrders] = useState(null)
  const [open, setOpen] = useState(null)
  const [filter, setFilter] = useState('')

  const load = () => api.orders().then(setOrders)
  useEffect(() => { load() }, [])

  const changeStatus = async (o, status) => { await api.updateOrder(o.id, status); load() }
  const remove = async (o) => {
    if (!confirm(`Delete order ${o.id}? This cannot be undone.`)) return
    await api.deleteOrder(o.id)
    load()
  }

  if (!orders) return <Loading />
  const shown = orders.filter((o) => !filter || o.status === filter)

  return (
    <>
      <PageHeader title="Orders" subtitle={`${orders.length} orders received`}>
        <select className="input" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
        </select>
      </PageHeader>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr><th className="p-4">Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr>
          </thead>
          <tbody>
            {shown.map((o) => (
              <Fragment key={o.id}>
                <tr className="cursor-pointer border-t hover:bg-slate-50" onClick={() => setOpen(open === o.id ? null : o.id)}>
                  <td className="p-4 font-semibold">{open === o.id ? '▾' : '▸'} {o.id}</td>
                  <td className="text-slate-500">{formatDate(o.created_at)}</td>
                  <td>{o.customer.first_name} {o.customer.last_name}</td>
                  <td>{o.items.reduce((n, i) => n + i.quantity, 0)}</td>
                  <td className="font-bold">{money(o.total)}</td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <select className={`rounded-full px-2 py-1 text-xs font-bold capitalize ${COLOURS[o.status]}`} value={o.status} onChange={(e) => changeStatus(o, e.target.value)}>
                      {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
                {open === o.id && (
                  <tr className="bg-slate-50">
                    <td colSpan={6} className="p-5">
                      <div className="grid gap-6 md:grid-cols-3">
                        <div>
                          <p className="text-xs font-bold uppercase text-slate-500">Customer</p>
                          <p className="mt-2">{o.customer.first_name} {o.customer.last_name}</p>
                          <p>{o.customer.email}</p>
                          <p>{o.customer.phone}</p>
                        </div>
                        <div>
                          <p className="text-xs font-bold uppercase text-slate-500">Delivery address</p>
                          <p className="mt-2">{o.customer.address1}</p>
                          {o.customer.address2 && <p>{o.customer.address2}</p>}
                          <p>{o.customer.city} {o.customer.postcode}</p>
                          <p>{o.customer.country}</p>
                        </div>
                        <div>
                          <p className="text-xs font-bold uppercase text-slate-500">Items · paid by {o.payment_method}</p>
                          {o.items.map((i, n) => (
                            <p key={n} className="mt-2 flex justify-between gap-3">
                              <span>{i.name} {[i.colour, i.storage].filter(Boolean).join(' / ')} × {i.quantity}</span>
                              <b>{money(i.unit_price * i.quantity)}</b>
                            </p>
                          ))}
                          <p className="mt-2 flex justify-between border-t pt-2"><span>Delivery</span><b>{money(o.delivery)}</b></p>
                          <p className="flex justify-between font-black"><span>Total</span><span>{money(o.total)}</span></p>
                        </div>
                      </div>
                      <button onClick={() => remove(o)} className="btn-danger mt-5">Delete order</button>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="p-10 text-center text-slate-500">No orders yet. They appear here when customers check out.</p>}
      </div>
    </>
  )
}
