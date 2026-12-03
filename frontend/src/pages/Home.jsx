import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Loading from '../components/Loading'
import ProductCard from '../components/ProductCard'
import { api, formatImageUrl } from '../lib/api'
import { useSite } from '../lib/SiteContext'

export default function Home() {
  const { settings: s, categories, error, reload } = useSite()
  const [products, setProducts] = useState([])

  useEffect(() => {
    api.products()
      .then((all) => {
        const featured = all.filter((p) => p.featured)
        setProducts((featured.length ? featured : all).slice(0, 6))
      })
      .catch(() => {})
  }, [])

  if (!s) {
    if (error) {
      return (
        <div className="mx-auto max-w-xl px-5 py-24 text-center">
          <p className="text-slate-600">Could not connect to the store server. It may still be waking up.</p>
          <button onClick={reload} className="btn mt-5">Try again</button>
        </div>
      )
    }
    return <Loading text="Loading store… (if the server was sleeping, this can take up to a minute)" />
  }
  const customBg = s.theme_color && s.theme_color !== 'default'
  return (
    <>
      <section className={customBg ? '' : 'bg-violet-50'}>
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-20 md:grid-cols-2">
          <div>
            <p className="font-bold uppercase tracking-widest text-violet-700">{s.hero_eyebrow}</p>
            <h1 className="mt-4 text-5xl font-black leading-tight md:text-6xl">{s.hero_title}</h1>
            <p className="mt-6 max-w-lg text-lg text-slate-600">{s.hero_subtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3 empty:hidden">
              {s.hero_button_visible !== false && s.hero_button && (
                <Link to="/mobiles" className="btn px-7 py-4 text-base">{s.hero_button}</Link>
              )}
              {s.hero_payment_button_visible !== false && s.hero_payment_button && (
                <Link to="/payment-info" className="btn-outline border-2 border-violet-700 bg-white px-7 py-4 text-base font-bold text-violet-700 hover:bg-violet-50">
                  {s.hero_payment_button}
                </Link>
              )}
            </div>
            <p className="mt-6 text-sm text-slate-500">{s.hero_note}</p>
          </div>
          <div className="flex min-h-80 items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-br from-violet-200 to-fuchsia-50 text-9xl">
            {s.hero_image ? <img src={formatImageUrl(s.hero_image)} alt="" className="max-h-96 object-contain" /> : s.hero_emoji}
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 py-16">
          <h2 className="text-3xl font-black">Shop by category</h2>
          <div className="mt-7 grid gap-5 sm:grid-cols-3">
            {categories.map((c) => (
              <Link key={c.slug} to={c.link || `/mobiles?category=${c.slug}`} className={`rounded-2xl p-7 transition hover:bg-violet-100 ${customBg ? 'bg-white' : 'bg-slate-100'}`}>
                <div className="text-4xl">{c.emoji}</div>
                <h3 className="mt-4 text-xl font-bold">{c.name}</h3>
                <p className="mt-2 text-sm text-slate-600">{c.description}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className={customBg ? '' : 'bg-slate-50'}>
        <div className="mx-auto max-w-7xl px-5 py-16">
          <h2 className="text-3xl font-black">Popular phones</h2>
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => <ProductCard key={p.id} product={p} cta="View product" />)}
          </div>
        </div>
      </section>
    </>
  )
}
