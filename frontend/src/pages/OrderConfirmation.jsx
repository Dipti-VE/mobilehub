import { Link, useLocation, useParams } from 'react-router-dom'
import { money } from '../lib/format'
import { useSite } from '../lib/SiteContext'

export default function OrderConfirmation() {
  const { id } = useParams()
  const { state } = useLocation()
  const { settings } = useSite()
  const order = state?.order
  const sym = settings?.currency_symbol

  return (
    <div className="mx-auto max-w-2xl px-5 py-16 text-center">
      <div className="text-6xl">✅</div>
      <h1 className="mt-6 text-4xl font-black">Thank you for your order!</h1>
      <p className="mt-4 text-slate-600">
        Your order number is <b className="text-slate-900">{id}</b>.
        {order?.customer?.email && <> A confirmation will be sent to <b>{order.customer.email}</b>.</>}
      </p>
      {order && (
        <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 text-left">
          {order.items.map((i, n) => (
            <div key={n} className="flex justify-between py-2 text-sm">
              <span>{i.name} {[i.colour, i.storage].filter(Boolean).join(' / ')} × {i.quantity}</span>
              <b>{money(i.unit_price * i.quantity, sym)}</b>
            </div>
          ))}
          <div className="mt-3 flex justify-between border-t pt-3 text-sm"><span>Delivery</span><b>{order.delivery ? money(order.delivery, sym) : 'Free'}</b></div>
          <div className="mt-2 flex justify-between text-lg font-black"><span>Total</span><span>{money(order.total, sym)}</span></div>
        </div>
      )}
      <Link to="/mobiles" className="btn mt-10">Continue shopping</Link>
    </div>
  )
}
