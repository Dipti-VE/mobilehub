import { useEffect, useState } from 'react'
import Loading from '../../components/Loading'
import { api, formatImageUrl, setToken } from '../../lib/api'
import { withDefaults } from '../../lib/defaults'
import { BACKGROUND_COLORS, BUTTON_COLORS, getBackgroundColor, getButtonColor } from '../../lib/themes'
import { useSite } from '../../lib/SiteContext'
import { PageHeader, Toast } from './AdminLayout'

// Editable list of objects (e.g. payment methods). `fields`: [key, placeholder, className, multiline?]
function ListEditor({ rows, onChange, fields, newRow, addLabel }) {
  const update = (i, key, val) => onChange(rows.map((r, n) => (n === i ? { ...r, [key]: val } : r)))
  const move = (i, d) => {
    const next = [...rows]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    onChange(next)
  }
  return (
    <div className="space-y-3">
      {rows.map((row, i) => (
        <div key={i} className="flex items-start gap-2 rounded-xl bg-slate-50 p-3">
          <div className="flex flex-1 flex-wrap gap-2">
            {fields.map(([key, placeholder, cls, multiline]) =>
              multiline ? (
                <textarea key={key} className={`input ${cls}`} placeholder={placeholder} value={row[key] || ''} onChange={(e) => update(i, key, e.target.value)} />
              ) : (
                <input key={key} className={`input ${cls}`} placeholder={placeholder} value={row[key] || ''} onChange={(e) => update(i, key, e.target.value)} />
              ),
            )}
          </div>
          <button type="button" title="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="px-1 pt-3 text-slate-400 disabled:opacity-30">↑</button>
          <button type="button" title="Move down" disabled={i === rows.length - 1} onClick={() => move(i, 1)} className="px-1 pt-3 text-slate-400 disabled:opacity-30">↓</button>
          <button type="button" title="Remove" onClick={() => onChange(rows.filter((_, n) => n !== i))} className="px-2 pt-3 text-red-500">✕</button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...rows, newRow])} className="text-sm font-semibold text-violet-700">+ {addLabel}</button>
    </div>
  )
}

const FIELDS = [
  { group: 'General', items: [
    ['site_name', 'Site name (logo text)'], ['announcement', 'Top announcement bar'], ['footer_text', 'Footer text'],
    ['contact_email', 'Contact email'], ['contact_phone', 'Contact phone'], ['currency_symbol', 'Currency symbol'],
  ] },
  { group: 'Home page hero', items: [
    ['hero_eyebrow', 'Small heading'], ['hero_title', 'Main heading'], ['hero_subtitle', 'Subheading', 'textarea'],
    ['hero_button_visible', 'Show the "Shop" button', 'checkbox'], ['hero_button', '"Shop" button text'],
    ['hero_payment_button_visible', 'Show the "Payment information" button', 'checkbox'], ['hero_payment_button', '"Payment information" button text'],
    ['hero_note', 'Note under button'], ['hero_emoji', 'Hero emoji (if no image)'],
  ] },
  { group: 'Payment information page', items: [
    ['payment_page_title', 'Page title'], ['payment_page_note', 'Help note at the bottom'],
    ['payment_page_intro', 'Introduction', 'textarea'],
  ] },
  { group: 'Delivery', items: [
    ['free_delivery_threshold', 'Free delivery over (£)', 'number'], ['delivery_fee', 'Delivery fee below that (£)', 'number'],
  ] },
]

export default function Settings() {
  const site = useSite()
  const [settings, setSettings] = useState(null)
  const [categories, setCategories] = useState([])
  const [account, setAccount] = useState({ username: '', current_password: '', new_password: '' })
  const [toast, setToast] = useState({ message: '' })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.settings().then((d) => { setSettings(withDefaults(d.settings)); setCategories(d.categories) })
  }, [])

  const flash = (message, type) => { setToast({ message, type }); setTimeout(() => setToast({ message: '' }), 3000) }

  const save = async () => {
    setBusy(true)
    try {
      const s = { ...settings, free_delivery_threshold: Number(settings.free_delivery_threshold), delivery_fee: Number(settings.delivery_fee) }
      await api.saveSettings({ settings: s, categories })
      site.reload()
      flash('Site content saved')
    } catch (err) {
      flash(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const uploadHero = async (file) => {
    if (!file) return
    try {
      const { urls } = await api.upload([file])
      setSettings({ ...settings, hero_image: urls[0] })
    } catch (err) { flash(err.message, 'error') }
  }

  const saveAccount = async (e) => {
    e.preventDefault()
    try {
      const res = await api.changeCredentials(account)
      if (res.token) setToken(res.token) // other sessions are signed out; this one stays in
      setAccount({ username: '', current_password: '', new_password: '' })
      flash('Login details updated')
    } catch (err) { flash(err.message, 'error') }
  }

  const setCat = (i, key, val) => setCategories(categories.map((c, n) => (n === i ? { ...c, [key]: val } : c)))

  const selectedBg = getBackgroundColor(settings?.theme_color)
  const selectedBtn = getButtonColor(settings?.button_color)

  if (!settings) return <Loading />
  return (
    <>
      <PageHeader title="Site content" subtitle="Text and settings shown across the website.">
        <button onClick={save} className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      </PageHeader>

      <div className="space-y-6">
        <section className="card">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-bold">Theme &amp; colours</h2>
              <p className="mt-1 text-sm text-slate-500">Choose the storefront background colour and button colour independently.</p>
            </div>
            <button type="button" onClick={save} className="btn-outline" disabled={busy}>
              {busy ? 'Saving…' : 'Apply & save'}
            </button>
          </div>
          <div className="mt-5 grid items-end gap-5 sm:grid-cols-3">
            <div>
              <label htmlFor="theme-color-select" className="label">Background colour</label>
              <select
                id="theme-color-select"
                className="input"
                value={selectedBg.id}
                onChange={(e) => setSettings({ ...settings, theme_color: e.target.value })}
              >
                {BACKGROUND_COLORS.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="button-color-select" className="label">Button colour</label>
              <select
                id="button-color-select"
                className="input"
                value={selectedBtn.id}
                onChange={(e) => setSettings({ ...settings, button_color: e.target.value })}
              >
                {BUTTON_COLORS.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <span className="label">Preview</span>
              <div
                className="flex items-center justify-between rounded-xl border border-slate-300 p-3"
                style={{ backgroundColor: selectedBg.bg }}
              >
                <span className="text-xs font-semibold text-slate-800">{selectedBg.label}</span>
                <span className="rounded-full px-3.5 py-1.5 text-xs font-bold text-white" style={{ backgroundColor: selectedBtn.bg }}>
                  {selectedBtn.label.split(' ')[0]}
                </span>
              </div>
            </div>
          </div>
        </section>

        {FIELDS.map(({ group, items }) => (
          <section key={group} className="card">
            <h2 className="font-bold">{group}</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {items.map(([key, label, type]) => (
                <div key={key} className={type === 'textarea' ? 'sm:col-span-2' : ''}>
                  {type !== 'checkbox' && <label className="label">{label}</label>}
                  {type === 'checkbox' ? (
                    <label className="flex h-full cursor-pointer items-center gap-3 pt-6 text-sm font-semibold text-slate-700">
                      <input type="checkbox" className="h-4 w-4 accent-violet-700" checked={settings[key] !== false}
                        onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })} />
                      {label}
                    </label>
                  ) : type === 'textarea' ? (
                    <textarea className="input" value={settings[key] ?? ''} onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} />
                  ) : (
                    <input className="input" type={type || 'text'} step="0.01" value={settings[key] ?? ''} onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} />
                  )}
                </div>
              ))}
              {group === 'Payment information page' && (
                <>
                  <div className="sm:col-span-2">
                    <label className="label">Accepted payment methods</label>
                    <ListEditor rows={settings.payment_methods || []} addLabel="Add payment method"
                      newRow={{ icon: '💳', name: '', description: '' }}
                      onChange={(rows) => setSettings({ ...settings, payment_methods: rows })}
                      fields={[['icon', 'Emoji', 'w-16 text-center'], ['name', 'Name, e.g. PayPal', 'w-56 flex-none'], ['description', 'Short description', 'min-w-48 flex-1']]} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Information sections (questions &amp; answers)</label>
                    <ListEditor rows={settings.payment_sections || []} addLabel="Add section"
                      newRow={{ title: '', body: '' }}
                      onChange={(rows) => setSettings({ ...settings, payment_sections: rows })}
                      fields={[['title', 'Heading, e.g. Refunds', 'w-full'], ['body', 'Text', 'w-full min-h-20', true]]} />
                  </div>
                  <a href="/payment-info" target="_blank" rel="noreferrer" className="text-sm font-semibold text-violet-700">Preview the payment page ↗</a>
                </>
              )}
              {group === 'Home page hero' && (
                <div className="sm:col-span-2">
                  <label className="label">Hero image (replaces the emoji)</label>
                  <div className="flex items-center gap-4">
                    {settings.hero_image && <img src={formatImageUrl(settings.hero_image)} alt="" className="h-20 rounded-lg border bg-slate-50 object-contain p-1" />}
                    <label className="btn-outline cursor-pointer">
                      Upload image
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadHero(e.target.files[0])} />
                    </label>
                    {settings.hero_image && <button className="text-sm text-red-600" onClick={() => setSettings({ ...settings, hero_image: '' })}>Remove</button>}
                  </div>
                </div>
              )}
            </div>
          </section>
        ))}

        <section className="card">
          <h2 className="font-bold">Home page categories</h2>
          <p className="mt-1 text-sm text-slate-500">The slug is also used as a product category. The link is where the tile goes when clicked.</p>
          <div className="mt-5 space-y-3">
            {categories.map((c, i) => (
              <div key={i} className="grid items-center gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-[60px_1fr_1fr_2fr_1.3fr_auto]">
                <input className="input text-center" value={c.emoji} onChange={(e) => setCat(i, 'emoji', e.target.value)} title="Emoji" />
                <input className="input" value={c.name} onChange={(e) => setCat(i, 'name', e.target.value)} placeholder="Name" />
                <input className="input" value={c.slug} onChange={(e) => setCat(i, 'slug', e.target.value)} placeholder="slug" />
                <input className="input" value={c.description} onChange={(e) => setCat(i, 'description', e.target.value)} placeholder="Description" />
                <input className="input" value={c.link || ''} onChange={(e) => setCat(i, 'link', e.target.value)} placeholder="/mobiles?category=…" />
                <button className="px-2 text-red-500" onClick={() => setCategories(categories.filter((_, n) => n !== i))}>✕</button>
              </div>
            ))}
            <button className="text-sm font-semibold text-violet-700"
              onClick={() => setCategories([...categories, { slug: '', name: '', emoji: '📦', description: '', link: '' }])}>
              + Add category
            </button>
          </div>
        </section>

        <form onSubmit={saveAccount} className="card">
          <h2 className="font-bold">Admin login</h2>
          <p className="mt-1 text-sm text-slate-500">Change the admin username and/or password. The default is admin / admin123, so change it.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div><label className="label">New username (optional)</label><input className="input" value={account.username} onChange={(e) => setAccount({ ...account, username: e.target.value })} /></div>
            <div><label className="label">New password (optional)</label><input className="input" type="password" value={account.new_password} onChange={(e) => setAccount({ ...account, new_password: e.target.value })} /></div>
            <div><label className="label">Current password *</label><input className="input" type="password" required value={account.current_password} onChange={(e) => setAccount({ ...account, current_password: e.target.value })} /></div>
          </div>
          <button className="btn mt-5">Update login</button>
        </form>
      </div>
      <Toast {...toast} />
    </>
  )
}
