import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Loading from '../components/Loading'
import ProductImage from '../components/ProductImage'
import { api, formatImageUrl } from '../lib/api'
import { useCart } from '../lib/CartContext'
import { money, priceFor } from '../lib/format'
import { useSite } from '../lib/SiteContext'

export default function ProductDetails() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { add } = useCart()
  const { settings } = useSite()
  const sym = settings?.currency_symbol
  const [product, setProduct] = useState(null)
  const [error, setError] = useState('')
  const [colour, setColour] = useState('')
  const [storage, setStorage] = useState('')
  const [qty, setQty] = useState(1)
  const [imgIndex, setImgIndex] = useState(0)

  useEffect(() => {
    setProduct(null)
    setError('')
    api.product(slug)
      .then((p) => {
        setProduct(p)
        setColour(p.colours?.[0] || '')
        setStorage(p.storage_options?.[0]?.label || '')
        setImgIndex(0)
        setQty(1)
      })
      .catch((e) => setError(e.message))
  }, [slug])

  if (error)
    return (
      <div className="py-24 text-center">
        <p className="text-slate-500">{error}</p>
        <Link className="btn mt-6" to="/mobiles">Back to shop</Link>
      </div>
    )
  if (!product) return <Loading />

  const price = priceFor(product, storage)
  const outOfStock = product.stock <= 0 || product.active === false

  const addToBasket = () => {
    add({
      product_id: product.id, slug: product.slug, name: product.name, brand: product.brand,
      emoji: product.emoji, image: product.images?.[0] || '', colour, storage,
      unit_price: price, quantity: qty,
    })
    navigate('/cart')
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-10">
      <Link to="/mobiles" className="text-sm font-semibold text-violet-700">← Back to mobile phones</Link>
      <div className="mt-8 grid gap-12 md:grid-cols-2">
        <div>
          <ProductImage product={product} index={imgIndex} className="min-h-[430px] rounded-3xl" emojiSize="text-[170px]" />
          {product.images?.length > 1 && (
            <div className="mt-4 flex flex-wrap gap-3">
              {product.images.map((src, i) => (
                <button key={src} onClick={() => setImgIndex(i)}
                  className={`h-20 w-20 overflow-hidden rounded-xl border-2 bg-slate-100 ${i === imgIndex ? 'border-violet-700' : 'border-transparent'}`}>
                  <img src={formatImageUrl(src)} alt="" className="h-full w-full object-contain p-1" />
                </button>
              ))}
            </div>
          )}
        </div>

        <section className="py-4">
          <p className="text-sm font-bold uppercase tracking-widest text-violet-700">{product.brand}</p>
          <h1 className="mt-3 text-4xl font-black">{product.name}</h1>
          <p className="mt-4 whitespace-pre-line text-slate-600">{product.description}</p>
          <div className="mt-7 flex items-baseline gap-3">
            <p className="text-3xl font-black">{money(price, sym)}</p>
            {product.old_price > product.price && (
              <p className="text-lg text-slate-400 line-through">{money(product.old_price, sym)}</p>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">Including VAT · {product.short_description} · One-off payment</p>

          {product.colours?.length > 0 && (
            <div className="mt-7">
              <p className="text-sm font-bold">Colour: <span className="font-normal">{colour}</span></p>
              <div className="mt-3 flex flex-wrap gap-3">
                {product.colours.map((c) => (
                  <button key={c} onClick={() => setColour(c)}
                    className={`rounded-full bg-white px-4 py-2 text-sm ${c === colour ? 'border-2 border-violet-700' : 'border'}`}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {product.storage_options?.length > 0 && (
            <div className="mt-6">
              <p className="text-sm font-bold">Storage</p>
              <div className="mt-3 flex flex-wrap gap-3">
                {product.storage_options.map((o) => (
                  <button key={o.label} onClick={() => setStorage(o.label)}
                    className={`rounded-lg bg-white px-4 py-2 text-sm ${o.label === storage ? 'border-2 border-violet-700' : 'border'}`}>
                    {o.label}
                    {Number(o.price_diff) > 0 && <span className="text-slate-500"> +{money(o.price_diff, sym)}</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 flex items-center gap-3 text-sm">
            <span className="font-bold">Quantity</span>
            <button className="rounded border px-3 py-1" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
            <b>{qty}</b>
            <button className="rounded border px-3 py-1" onClick={() => setQty(Math.min(product.stock || 1, qty + 1))}>+</button>
            <span className={`ml-3 ${outOfStock ? 'text-red-600' : product.stock <= 5 ? 'text-amber-600' : 'text-green-700'}`}>
              {outOfStock ? 'Out of stock' : product.stock <= 5 ? `Only ${product.stock} left` : 'In stock'}
            </span>
          </div>

          <button onClick={addToBasket} disabled={outOfStock} className="btn mt-8 w-full py-4 text-base">
            {outOfStock ? 'Out of stock' : 'Add to basket'}
          </button>

          {product.features?.length > 0 && (
            <div className="mt-7 space-y-3 border-t pt-6 text-sm text-slate-600">
              {product.features.map((f) => <p key={f}>✓ {f}</p>)}
            </div>
          )}
        </section>
      </div>

      {product.specs?.length > 0 && (
        <section className="mt-16 border-t pt-10">
          <h2 className="text-2xl font-black">Product specifications</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {product.specs.map((s, i) => (
              <p key={i} className="rounded-lg border border-slate-200 bg-white p-4"><span className="font-semibold">{s.label}:</span> {s.value}</p>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
