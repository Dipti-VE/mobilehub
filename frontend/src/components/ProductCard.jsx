import { Link } from 'react-router-dom'
import ProductImage from './ProductImage'
import { money } from '../lib/format'
import { useSite } from '../lib/SiteContext'

export default function ProductCard({ product, cta = 'View details' }) {
  const { settings } = useSite()
  const symbol = settings?.currency_symbol
  return (
    <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 transition hover:shadow-lg">
      <Link to={`/product/${product.slug}`}>
        <ProductImage product={product} />
      </Link>
      <p className="mt-4 text-xs font-bold uppercase text-violet-700">{product.brand}</p>
      <h2 className="mt-1 font-bold">
        <Link to={`/product/${product.slug}`}>{product.name}</Link>
      </h2>
      <p className="mt-2 text-sm text-slate-500">{product.short_description}</p>
      <div className="mt-4 flex items-baseline gap-2">
        <p className="text-xl font-black">{money(product.price, symbol)}</p>
        {product.old_price > product.price && (
          <p className="text-sm text-slate-400 line-through">{money(product.old_price, symbol)}</p>
        )}
      </div>
      {product.stock <= 0 && <p className="mt-1 text-xs font-semibold text-red-600">Out of stock</p>}
      <div className="mt-auto pt-4">
        <Link
          to={`/product/${product.slug}`}
          className="block rounded-full bg-violet-700 px-4 py-3 text-center text-sm font-bold text-white hover:bg-violet-800"
        >
          {cta}
        </Link>
      </div>
    </article>
  )
}
