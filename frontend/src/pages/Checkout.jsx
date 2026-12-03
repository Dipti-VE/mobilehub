import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useCart } from '../lib/CartContext'
import { money } from '../lib/format'
import { useSite } from '../lib/SiteContext'
import { OrderSummary } from './Cart'

const PAYMENT_METHODS = [
  { id: 'card', label: 'Credit / debit card' },
  { id: 'paypal', label: 'PayPal' },
  { id: 'applepay', label: 'Apple Pay' },
]

function Field({ label, name, form, setForm, className = '', ...props }) {
  return (
    <label className={`text-sm font-medium ${className}`}>
      {label}
      <input className="input mt-2" value={form[name] || ''} onChange={(e) => setForm({ ...form, [name]: e.target.value })} {...props} />
    </label>
  )
}

export default function Checkout() {
  const { items, subtotal, clear } = useCart()
  const { settings } = useSite()
  const navigate = useNavigate()
  const [form, setForm] = useState({ country: 'United Kingdom' })
  const [payment, setPayment] = useState('card')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!items.length) return <Navigate to="/cart" replace />

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const order = await api.placeOrder({
        customer: form,
        payment_method: payment,
        items: items.map(({ product_id, colour, storage, quantity }) => ({ product_id, colour, storage, quantity })),
      })
      clear()
      navigate(`/order/${order.id}`, { state: { order } })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const f = { form, setForm }
  return (
    <div className="mx-auto max-w-7xl px-5 py-12">
      <Link to="/cart" className="text-sm font-semibold text-violet-700">← Back to basket</Link>
      <p className="mt-6 text-sm font-bold uppercase tracking-widest text-violet-700">Almost there</p>
      <h1 className="mt-2 text-4xl font-black">Checkout</h1>
      <form onSubmit={submit} className="mt-9 grid gap-8 lg:grid-cols-[1fr_350px]">
        <div className="space-y-6">
          <section className="rounded-2xl border bg-white p-6">
            <h2 className="text-xl font-black">Contact details</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="First name" name="first_name" placeholder="Alex" required {...f} />
              <Field label="Last name" name="last_name" placeholder="Taylor" required {...f} />
              <Field label="Email address" name="email" type="email" placeholder="alex@example.co.uk" required className="sm:col-span-2" {...f} />
              <Field label="UK phone number" name="phone" type="tel" placeholder="+44 7700 900000" className="sm:col-span-2" {...f} />
            </div>
          </section>

          <section className="rounded-2xl border bg-white p-6">
            <h2 className="text-xl font-black">Delivery address</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Address line 1" name="address1" placeholder="House number and street" required className="sm:col-span-2" {...f} />
              <Field label="Address line 2 (optional)" name="address2" className="sm:col-span-2" {...f} />
              <Field label="Town / City" name="city" placeholder="London" required {...f} />
              <Field label="Postcode" name="postcode" placeholder="SW1A 1AA" required {...f} />
              <label className="text-sm font-medium sm:col-span-2">
                Country
                <select className="input mt-2" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })}>
                  <option>United Kingdom</option>
                </select>
              </label>
            </div>
          </section>

          <section className="rounded-2xl border bg-white p-6">
            <h2 className="text-xl font-black">Payment method</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {PAYMENT_METHODS.map((m) => (
                <button type="button" key={m.id} onClick={() => setPayment(m.id)}
                  className={`rounded-lg p-4 text-left text-sm font-semibold ${payment === m.id ? 'border-2 border-violet-700 bg-violet-50' : 'border'}`}>
                  {m.label}
                </button>
              ))}
            </div>
            <p className="mt-4 text-xs text-slate-500">Payment section placeholder. No payment processing is included.</p>
          </section>

          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button className="btn px-8 py-4 text-base" disabled={busy}>{busy ? 'Placing order…' : 'Place order'}</button>
        </div>

        <OrderSummary
          subtotal={subtotal}
          lines={items.map((i) => (
            <div key={`${i.product_id}${i.colour}${i.storage}`} className="mt-5 flex justify-between gap-4 text-sm">
              <span>{i.name}{i.colour ? ` (${i.colour})` : ''} × {i.quantity}</span>
              <b>{money(i.unit_price * i.quantity, settings?.currency_symbol)}</b>
            </div>
          ))}
        />
      </form>
    </div>
  )
}
