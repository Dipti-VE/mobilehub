import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Loading from '../components/Loading'
import ProductCard from '../components/ProductCard'
import { api } from '../lib/api'
import { useSite } from '../lib/SiteContext'

const PRICE_RANGES = [
  { id: 'u300', min: 0, max: 300, label: (s) => `Under ${s}300` },
  { id: '300-600', min: 300, max: 600, label: (s) => `${s}300–${s}600` },
  { id: '600-900', min: 600, max: 900, label: (s) => `${s}600–${s}900` },
  { id: 'o900', min: 900, max: Infinity, label: (s) => `Over ${s}900` },
]

const toggle = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export default function Mobiles() {
  const { settings, categories } = useSite()
  const sym = settings?.currency_symbol || '£'
  const [params, setParams] = useSearchParams()
  const category = params.get('category') || ''
  const [products, setProducts] = useState(null)
  const [brands, setBrands] = useState([])
  const [prices, setPrices] = useState([])
  const [sort, setSort] = useState('featured')
  const [search, setSearch] = useState('')

  useEffect(() => {
    api.products()
      .then(setProducts)
      .catch((err) => {
        console.error('Failed to load products:', err)
        setProducts([])
      })
  }, [])

  const inCategory = useMemo(
    () => (products || []).filter((p) => !category || p.category === category),
    [products, category],
  )
  const allBrands = useMemo(() => [...new Set(inCategory.map((p) => p.brand))].sort(), [inCategory])
  const productCategories = useMemo(() => [...new Set((products || []).map((p) => p.category))], [products])

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = inCategory.filter(
      (p) =>
        (!brands.length || brands.includes(p.brand)) &&
        (!prices.length || PRICE_RANGES.some((r) => prices.includes(r.id) && p.price >= r.min && p.price < r.max)) &&
        (!q || `${p.brand} ${p.name}`.toLowerCase().includes(q)),
    )
    if (sort === 'asc') list = [...list].sort((a, b) => a.price - b.price)
    if (sort === 'desc') list = [...list].sort((a, b) => b.price - a.price)
    if (sort === 'featured') list = [...list].sort((a, b) => Number(b.featured) - Number(a.featured))
    return list
  }, [inCategory, brands, prices, sort, search])

  const categoryName = (slug) => categories.find((c) => c.slug === slug)?.name || slug
  const title = category ? categoryName(category) : 'All products'

  return (
    <div className="mx-auto max-w-7xl px-5 py-12">
      <p className="text-sm font-bold uppercase tracking-widest text-violet-700">Our collection</p>
      <h1 className="mt-2 text-4xl font-black">{title}</h1>
      <p className="mt-3 text-slate-600">Browse SIM-free smartphones. Prices are shown in GBP and include VAT.</p>

      <div className="mt-9 grid gap-8 md:grid-cols-[220px_1fr]">
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-bold">Filter products</h2>
          <input className="input mt-4" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />

          <p className="mt-5 text-sm font-semibold">Category</p>
          <select className="input mt-2" value={category}
            onChange={(e) => { setBrands([]); setParams(e.target.value ? { category: e.target.value } : {}) }}>
            <option value="">All</option>
            {productCategories.map((c) => <option key={c} value={c}>{categoryName(c)}</option>)}
          </select>

          <p className="mt-5 text-sm font-semibold">Brand</p>
          <div className="mt-3 space-y-2 text-sm text-slate-600">
            {allBrands.map((b) => (
              <label key={b} className="block cursor-pointer">
                <input type="checkbox" checked={brands.includes(b)} onChange={() => setBrands(toggle(brands, b))} /> {b}
              </label>
            ))}
          </div>

          <p className="mt-6 border-t pt-5 text-sm font-semibold">Price range</p>
          <div className="mt-3 space-y-2 text-sm text-slate-600">
            {PRICE_RANGES.map((r) => (
              <label key={r.id} className="block cursor-pointer">
                <input type="checkbox" checked={prices.includes(r.id)} onChange={() => setPrices(toggle(prices, r.id))} /> {r.label(sym)}
              </label>
            ))}
          </div>
          {(brands.length > 0 || prices.length > 0 || search) && (
            <button className="mt-5 text-sm font-semibold text-violet-700" onClick={() => { setBrands([]); setPrices([]); setSearch('') }}>
              Clear filters
            </button>
          )}
        </aside>

        <section>
          <div className="mb-5 flex items-center justify-between text-sm">
            <span className="text-slate-500">Showing {shown.length} products</span>
            <label>
              Sort by{' '}
              <select className="rounded-lg border p-2" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="featured">Featured</option>
                <option value="asc">Price: low to high</option>
                <option value="desc">Price: high to low</option>
              </select>
            </label>
          </div>
          {!products ? (
            <Loading />
          ) : shown.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500">No products match your filters.</p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
