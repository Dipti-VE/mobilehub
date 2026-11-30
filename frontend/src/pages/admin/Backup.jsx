import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, setToken } from '../../lib/api'
import { PageHeader, Toast } from './AdminLayout'

async function download(res, fallbackName) {
  const blob = await res.blob()
  const name = res.headers.get('Content-Disposition')?.match(/filename="?([^";]+)"?/)?.[1] || fallbackName
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name })
  a.click()
  URL.revokeObjectURL(a.href)
}

export default function Backup() {
  const navigate = useNavigate()
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState('')
  const [toast, setToast] = useState({ message: '' })
  const flash = (message, type) => { setToast({ message, type }); setTimeout(() => setToast({ message: '' }), 4000) }

  const run = async (kind, fn) => {
    setBusy(kind)
    try { await fn() } catch (err) { flash(err.message, 'error') } finally { setBusy('') }
  }

  const restore = () => run('restore', async () => {
    if (!confirm('Restoring replaces ALL current products, orders, settings and the admin login with the backup. Download a backup of the current data first if you might need it. Continue?')) return
    const r = await api.restore(file)
    alert(`Restored ${r.products} products and ${r.orders} orders. Please sign in again (with the login stored in the backup).`)
    setToken(null)
    navigate('/admin/login')
  })

  return (
    <>
      <PageHeader title="Backup & transfer" subtitle="Move your whole website to another computer or server, or keep a safe copy." />
      <div className="grid gap-6 md:grid-cols-2">
        <section className="card">
          <p className="text-3xl">⬇️</p>
          <h2 className="mt-3 text-lg font-bold">Download full backup</h2>
          <p className="mt-2 text-sm text-slate-600">
            One <b>.zip</b> file with every product, image, order, site setting and the admin login. Keep it safe.
          </p>
          <button className="btn mt-5" disabled={!!busy} onClick={() => run('zip', async () => download(await api.backup(), 'mobilehub-backup.zip'))}>
            {busy === 'zip' ? 'Preparing…' : 'Download backup (.zip)'}
          </button>
          <button className="btn-outline ml-3 mt-5" disabled={!!busy} onClick={() => run('json', async () => download(await api.exportJson(), 'mobilehub-data.json'))}>
            Data only (.json)
          </button>
        </section>

        <section className="card">
          <p className="text-3xl">⬆️</p>
          <h2 className="mt-3 text-lg font-bold">Restore from backup</h2>
          <p className="mt-2 text-sm text-slate-600">Upload a backup .zip to replace this site's data with it.</p>
          <input type="file" accept=".zip" className="mt-5 block text-sm" onChange={(e) => setFile(e.target.files[0])} />
          <button className="btn-danger mt-4" disabled={!file || !!busy} onClick={restore}>
            {busy === 'restore' ? 'Restoring…' : 'Restore backup'}
          </button>
        </section>
      </div>

      <section className="card mt-6 text-sm text-slate-600">
        <h2 className="text-lg font-bold text-slate-900">How to move the website to a new server</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5">
          <li>Here, click <b>Download backup (.zip)</b>.</li>
          <li>Set up the new site (see <code>README.md</code>, e.g. deploy to Render with a Neon database).</li>
          <li>Sign in to the new site's admin, open <b>Backup &amp; transfer</b> and restore the .zip.</li>
        </ol>
        <p className="mt-3">
          The same steps copy what you built on your own computer to the live website. Download regular backups:
          they are your copy of everything, wherever the site is hosted.
        </p>
      </section>
      <Toast {...toast} />
    </>
  )
}
