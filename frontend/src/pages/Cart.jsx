import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, formatImageUrl } from '../lib/api'
import { useCart } from '../lib/CartContext'
import { money, priceFor } from '../lib/format'
import { useSite } from '../lib/SiteContext'

export function OrderSummary({ subtotal, children, lines }) {
  const { settings } = useSite()
  const sym = settings?.currency_symbol
  const threshold = Number(settings?.free_delivery_threshold ?? 100)
  const delivery = subtotal >= threshold || subtotal === 0 ? 0 : Number(settings?.delivery_fee || 0)
  return (
    <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-xl font-black">Order summary</h2>
      {lines}
      <div className="mt-6 flex justify-between text-sm"><span>Subtotal</span><b>{money(subtotal, sym)}</b></div>
      <div className="mt-3 flex justify-between text-sm">
        <span>Delivery</span>
        {delivery === 0 ? <b className="text-green-700">Free</b> : <b>{money(delivery, sym)}</b>}
      </div>
      {delivery > 0 && (
        <p className="mt-2 text-xs text-slate-500">Spend {money(threshold - subtotal, sym)} more for free delivery.</p>
      )}
      <div className="mt-5 flex justify-between border-t pt-5 text-lg font-black">
        <span>Total</span><span>{money(subtotal + delivery, sym)}</span>
      </div>
      <p className="mt-1 text-xs text-slate-500">Including VAT</p>
      {children}
    </aside>
  )
}

export default function Cart() {
  const { items, setQty, remove, subtotal, lineKey, replaceAll } = useCart()
  const { settings } = useSite()
  const sym = settings?.currency_symbol
  const [notice, setNotice] = useState('')

  // Refresh saved prices against the live catalogue (the admin may have changed them).
  useEffect(() => {
    if (!items.length) return
    api.products().then((products) => {
      const byId = Object.fromEntries(products.map((p) => [p.id, p]))
      let changed = false
      const fresh = items.flatMap((i) => {
        const p = byId[i.product_id]
        if (!p) { changed = true; return [] }
        const unit_price = priceFor(p, i.storage)
        if (unit_price !== i.unit_price || p.name !== i.name) changed = true
        return [{ ...i, unit_price, name: p.name, image: p.images?.[0] || '', emoji: p.emoji }]
      })
      if (changed) {
        replaceAll(fresh)
        setNotice('Some prices or items in your basket were updated.')
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="mx-auto max-w-7xl px-5 py-12">
      <p className="text-sm font-bold uppercase tracking-widest text-violet-700">Your order</p>
      <h1 className="mt-2 text-4xl font-black">Shopping basket</h1>
      {notice && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{notice}</p>}

      {items.length === 0 ? (
        <div className="mt-9 rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <p className="text-5xl">🛒</p>
          <p className="mt-4 text-slate-600">Your basket is empty.</p>
          <Link to="/mobiles" className="btn mt-6">Shop mobile phones</Link>
        </div>
      ) : (
        <div className="mt-9 grid gap-8 lg:grid-cols-[1fr_350px]">
          <section className="space-y-4">
            {items.map((i) => {
              const key = lineKey(i)
              return (
                <article key={key} className="flex flex-col gap-5 rounded-2xl border bg-white p-5 sm:flex-row sm:items-center">
                  <Link to={`/product/${i.slug}`} className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-5xl">
                    {i.image ? <img src={formatImageUrl(i.image)} alt="" className="h-full w-full object-contain p-2" /> : i.emoji}
                  </Link>
                  <div className="flex-1">
                    <p className="text-xs font-bold uppercase text-violet-700">{i.brand}</p>
                    <h2 className="mt-1 text-lg font-bold">{i.name}{i.colour ? ` - ${i.colour}` : ''}</h2>
                    <p className="mt-2 text-sm text-slate-500">{[i.storage, 'SIM-free', money(i.unit_price, sym) + ' each'].filter(Boolean).join(' · ')}</p>
                    <div className="mt-4 flex items-center gap-3 text-sm">
                      <span>Quantity</span>
                      <button className="rounded border px-3 py-1" onClick={() => setQty(key, i.quantity - 1)}>−</button>
                      <b>{i.quantity}</b>
                      <button className="rounded border px-3 py-1" onClick={() => setQty(key, i.quantity + 1)}>+</button>
                      <button className="ml-3 text-red-600" onClick={() => remove(key)}>Remove</button>
                    </div>
                  </div>
                  <p className="text-xl font-black">{money(i.unit_price * i.quantity, sym)}</p>
                </article>
              )
            })}
          </section>
          <OrderSummary subtotal={subtotal}>
            <Link to="/checkout" className="btn mt-6 w-full py-4 text-base">Proceed to checkout</Link>
          </OrderSummary>
        </div>
      )}
    </div>
  )
}
