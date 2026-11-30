import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Loading from '../../components/Loading'
import ProductImage from '../../components/ProductImage'
import { api } from '../../lib/api'
import { money } from '../../lib/format'
import { PageHeader, Toast } from './AdminLayout'

export default function Products() {
  const [products, setProducts] = useState(null)
  const [search, setSearch] = useState('')
  const [toast, setToast] = useState('')

  const load = () => api.allProducts().then(setProducts)
  useEffect(() => { load() }, [])

  const flash = (msg) => { setToast(msg); setTimeout(() => setToast(''), 2500) }

  const shown = useMemo(() => {
    const q = search.toLowerCase()
    return (products || []).filter((p) => `${p.brand} ${p.name} ${p.category}`.toLowerCase().includes(q))
  }, [products, search])

  const quickUpdate = async (p, patch) => {
    await api.updateProduct(p.id, patch)
    flash('Saved')
    load()
  }

  const remove = async (p) => {
    if (!confirm(`Delete "${p.name}"? This cannot be undone.`)) return
    await api.deleteProduct(p.id)
    flash('Product deleted')
    load()
  }

  if (!products) return <Loading />
  return (
    <>
      <PageHeader title="Mobiles & products" subtitle={`${products.length} products in your catalogue`}>
        <Link to="/admin/products/new" className="btn">+ Add mobile</Link>
      </PageHeader>
      <input className="input mb-5 max-w-sm" placeholder="Search by name, brand or category…" value={search} onChange={(e) => setSearch(e.target.value)} />

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="p-4">Product</th><th>Category</th><th>Price</th><th>Stock</th>
              <th className="text-center">Featured</th><th className="text-center">Visible</th><th></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => (
              <tr key={p.id} className="border-t">
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    <ProductImage product={p} className="h-12 w-12 shrink-0" emojiSize="text-2xl" />
                    <div>
                      <p className="text-xs font-bold uppercase text-violet-700">{p.brand}</p>
                      <Link to={`/admin/products/${p.id}`} className="font-semibold hover:text-violet-700">{p.name}</Link>
                    </div>
                  </div>
                </td>
                <td className="capitalize">{p.category}</td>
                <td className="font-semibold">{money(p.price)}</td>
                <td className={p.stock <= 0 ? 'font-bold text-red-600' : p.stock <= 5 ? 'font-bold text-amber-600' : ''}>{p.stock}</td>
                <td className="text-center">
                  <input type="checkbox" checked={!!p.featured} onChange={(e) => quickUpdate(p, { featured: e.target.checked })} />
                </td>
                <td className="text-center">
                  <input type="checkbox" checked={p.active !== false} onChange={(e) => quickUpdate(p, { active: e.target.checked })} />
                </td>
                <td className="whitespace-nowrap pr-4 text-right">
                  <Link to={`/admin/products/${p.id}`} className="font-semibold text-violet-700">Edit</Link>
                  <button onClick={() => remove(p)} className="ml-4 font-semibold text-red-600">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="p-10 text-center text-slate-500">No products found.</p>}
      </div>
      <Toast message={toast} />
    </>
  )
}
