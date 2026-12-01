import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Loading from '../../components/Loading'
import { api, formatImageUrl } from '../../lib/api'
import { useSite } from '../../lib/SiteContext'
import { PageHeader, Toast } from './AdminLayout'

const EMPTY = {
  name: '', brand: '', category: 'mobiles', price: '', old_price: '', slug: '',
  short_description: 'SIM-free · Brand new', description: '', emoji: '📱', images: [],
  colours: [], storage_options: [{ label: '128GB', price_diff: 0 }],
  specs: [
    { label: 'Network', value: '5G ready' },
    { label: 'Condition', value: 'Brand new' },
    { label: 'Warranty', value: 'Manufacturer warranty' },
  ],
  features: ['Free UK delivery on orders over £100', '14-day returns policy', 'Manufacturer warranty included'],
  condition: 'Brand new', stock: 10, featured: false, active: true,
}

function Section({ title, hint, children }) {
  return (
    <section className="card">
      <h2 className="font-bold">{title}</h2>
      {hint && <p className="mt-1 text-sm text-slate-500">{hint}</p>}
      <div className="mt-5">{children}</div>
    </section>
  )
}

// Editable list of rows, used for storage options, specs, colours and features.
function RowList({ rows, onChange, columns, newRow, addLabel }) {
  const update = (i, key, val) => onChange(rows.map((r, n) => (n === i ? (key === null ? val : { ...r, [key]: val }) : r)))
  const move = (i, d) => {
    const next = [...rows]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    onChange(next)
  }
  return (
    <div className="space-y-2">
      {rows.map((row, i) => (
        <div key={i} className="flex items-center gap-2">
          {columns.map((c) => (
            <input key={c.key ?? 'v'} className={`input ${c.width || 'flex-1'}`} placeholder={c.placeholder} type={c.type || 'text'}
              value={c.key === null ? row : row[c.key] ?? ''}
              onChange={(e) => update(i, c.key, c.type === 'number' ? Number(e.target.value) : e.target.value)} />
          ))}
          <button type="button" title="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="px-1 text-slate-400 disabled:opacity-30">↑</button>
          <button type="button" title="Move down" disabled={i === rows.length - 1} onClick={() => move(i, 1)} className="px-1 text-slate-400 disabled:opacity-30">↓</button>
          <button type="button" title="Remove" onClick={() => onChange(rows.filter((_, n) => n !== i))} className="px-2 text-red-500">✕</button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...rows, newRow])} className="text-sm font-semibold text-violet-700">+ {addLabel}</button>
    </div>
  )
}

export default function ProductForm() {
  const { id } = useParams()
  const isNew = !id
  const navigate = useNavigate()
  const { categories } = useSite()
  const [p, setP] = useState(isNew ? EMPTY : null)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [toast, setToast] = useState({ message: '' })

  useEffect(() => {
    if (!isNew) api.product(id).then(setP).catch(() => navigate('/admin/products'))
  }, [id, isNew, navigate])

  const flash = (message, type) => { setToast({ message, type }); setTimeout(() => setToast({ message: '' }), 3000) }
  const set = (key) => (e) => setP({ ...p, [key]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e })

  const upload = async (files) => {
    if (!files.length) return
    setUploading(true)
    try {
      const { urls } = await api.upload(files)
      setP((prev) => ({ ...prev, images: [...prev.images, ...urls] }))
    } catch (err) {
      flash(err.message, 'error')
    } finally {
      setUploading(false)
    }
  }

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const body = { ...p, colours: p.colours.filter(Boolean), features: p.features.filter(Boolean),
        specs: p.specs.filter((s) => s.label), storage_options: p.storage_options.filter((s) => s.label) }
      if (isNew) {
        const created = await api.createProduct(body)
        navigate(`/admin/products/${created.id}`, { replace: true })
        flash('Product created')
      } else {
        setP(await api.updateProduct(id, body))
        flash('Changes saved')
      }
    } catch (err) {
      flash(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  if (!p) return <Loading />
  const categoryOptions = [...new Set([...categories.map((c) => c.slug), 'mobiles', 'accessories', p.category])]

  return (
    <form onSubmit={save}>
      <Link to="/admin/products" className="text-sm font-semibold text-violet-700">← All products</Link>
      <PageHeader title={isNew ? 'Add a mobile' : p.name} subtitle={isNew ? 'Fill in the details below.' : `/product/${p.slug}`}>
        {!isNew && <a href={`/product/${p.slug}`} target="_blank" rel="noreferrer" className="btn-outline">View on site ↗</a>}
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Section title="Basic information">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><label className="label">Product name *</label><input className="input" value={p.name} onChange={set('name')} placeholder="iPhone 16 128GB" required /></div>
              <div><label className="label">Brand *</label><input className="input" value={p.brand} onChange={set('brand')} placeholder="Apple" required /></div>
              <div>
                <label className="label">Category</label>
                <select className="input" value={p.category} onChange={set('category')}>
                  {categoryOptions.map((c) => <option key={c} value={c}>{categories.find((x) => x.slug === c)?.name || c}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2"><label className="label">Card subtitle</label><input className="input" value={p.short_description} onChange={set('short_description')} placeholder="SIM-free · Brand new" /></div>
              <div className="sm:col-span-2"><label className="label">Description</label><textarea className="input min-h-32" value={p.description} onChange={set('description')} /></div>
            </div>
          </Section>

          <Section title="Images" hint="The first image is the main one. If no image is uploaded, the emoji is shown instead.">
            <div className="flex flex-wrap gap-3">
              {p.images.map((src, i) => (
                <div key={src} className="group relative h-28 w-28 overflow-hidden rounded-xl border bg-slate-50">
                  <img src={formatImageUrl(src)} alt="" className="h-full w-full object-contain p-1" />
                  {i === 0 && <span className="absolute left-1 top-1 rounded bg-violet-700 px-1.5 text-[10px] font-bold text-white">MAIN</span>}
                  <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/60 px-2 py-1 text-xs text-white opacity-0 transition group-hover:opacity-100">
                    <button type="button" onClick={() => setP({ ...p, images: [src, ...p.images.filter((x) => x !== src)] })}>★ Main</button>
                    <button type="button" onClick={() => setP({ ...p, images: p.images.filter((x) => x !== src) })}>✕</button>
                  </div>
                </div>
              ))}
              <label className="flex h-28 w-28 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed text-sm text-slate-500 hover:border-violet-500">
                <span className="text-2xl">{uploading ? '⏳' : '＋'}</span>{uploading ? 'Uploading' : 'Upload'}
                <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { upload(e.target.files); e.target.value = '' }} />
              </label>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <label className="label mb-0">Fallback emoji</label>
              <input className="input w-20 text-center text-xl" value={p.emoji} onChange={set('emoji')} />
            </div>
          </Section>

          <Section title="Storage options" hint="Extra cost is added to the base price (use 0 for the base model).">
            <RowList rows={p.storage_options} onChange={set('storage_options')} addLabel="Add storage option" newRow={{ label: '', price_diff: 0 }}
              columns={[{ key: 'label', placeholder: 'e.g. 256GB' }, { key: 'price_diff', placeholder: 'Extra £', type: 'number', width: 'w-32' }]} />
          </Section>

          <Section title="Colours">
            <RowList rows={p.colours} onChange={set('colours')} addLabel="Add colour" newRow="" columns={[{ key: null, placeholder: 'e.g. Midnight Black' }]} />
          </Section>

          <Section title="Specifications" hint="Shown in the Product specifications section.">
            <RowList rows={p.specs} onChange={set('specs')} addLabel="Add specification" newRow={{ label: '', value: '' }}
              columns={[{ key: 'label', placeholder: 'e.g. Display', width: 'w-48' }, { key: 'value', placeholder: 'e.g. 6.1-inch OLED' }]} />
          </Section>

          <Section title="Highlights" hint="Ticked list shown under the Add to basket button.">
            <RowList rows={p.features} onChange={set('features')} addLabel="Add highlight" newRow="" columns={[{ key: null, placeholder: 'e.g. 14-day returns policy' }]} />
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Pricing & stock">
            <label className="label">Price (£) *</label>
            <input className="input" type="number" step="0.01" min="0" value={p.price} onChange={set('price')} required />
            <label className="label mt-4">Was price (£)</label>
            <input className="input" type="number" step="0.01" min="0" value={p.old_price ?? ''} onChange={set('old_price')} placeholder="Optional, shows as crossed out" />
            <label className="label mt-4">Stock quantity</label>
            <input className="input" type="number" min="0" value={p.stock} onChange={set('stock')} />
          </Section>
          <Section title="Visibility">
            <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={p.active !== false} onChange={set('active')} /> Visible on website</label>
            <label className="mt-3 flex items-center gap-3 text-sm"><input type="checkbox" checked={!!p.featured} onChange={set('featured')} /> Featured on home page</label>
          </Section>
          <Section title="URL">
            <label className="label">Slug</label>
            <input className="input" value={p.slug} onChange={set('slug')} placeholder="auto from name" />
          </Section>
        </div>
      </div>
      <Toast {...toast} />
    </form>
  )
}
