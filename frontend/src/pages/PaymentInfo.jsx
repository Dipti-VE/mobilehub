import { Link } from 'react-router-dom'
import Loading from '../components/Loading'
import { useSite } from '../lib/SiteContext'

// Payment information page. All content is managed in Admin → Site content.
export default function PaymentInfo() {
  const { settings: s } = useSite()
  if (!s) return <Loading />

  const methods = (s.payment_methods || []).filter((m) => m.name)
  const sections = (s.payment_sections || []).filter((x) => x.title)

  const customBg = s.theme_color && s.theme_color !== 'default'

  return (
    <>
      <section className={customBg ? '' : 'bg-violet-50'}>
        <div className="mx-auto max-w-4xl px-5 py-16">
          <p className="text-sm font-bold uppercase tracking-widest text-violet-700">Paying with us</p>
          <h1 className="mt-3 text-4xl font-black md:text-5xl">{s.payment_page_title}</h1>
          {s.payment_page_intro && <p className="mt-5 max-w-2xl whitespace-pre-line text-lg text-slate-600">{s.payment_page_intro}</p>}
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-5 py-14">
        {methods.length > 0 && (
          <section>
            <h2 className="text-2xl font-black">Accepted payment methods</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {methods.map((m, i) => (
                <div key={i} className="flex gap-4 rounded-2xl border bg-white p-5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-2xl">{m.icon || '💳'}</div>
                  <div>
                    <h3 className="font-bold">{m.name}</h3>
                    {m.description && <p className="mt-1 text-sm text-slate-600">{m.description}</p>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {sections.length > 0 && (
          <section className="mt-14 space-y-4">
            <h2 className="text-2xl font-black">Good to know</h2>
            {sections.map((x, i) => (
              <div key={i} className="rounded-2xl border border-slate-200 bg-white p-6">
                <h3 className="font-bold">{x.title}</h3>
                <p className="mt-2 whitespace-pre-line text-slate-600">{x.body}</p>
              </div>
            ))}
          </section>
        )}

        {(s.payment_page_note || s.contact_email || s.contact_phone) && (
          <section className="mt-14 rounded-2xl border border-violet-200 bg-violet-50 p-6">
            {s.payment_page_note && <p className="font-semibold">{s.payment_page_note}</p>}
            {(s.contact_email || s.contact_phone) && (
              <p className="mt-2 text-sm text-slate-600">
                {s.contact_email && <a className="font-semibold text-violet-700" href={`mailto:${s.contact_email}`}>{s.contact_email}</a>}
                {s.contact_email && s.contact_phone && ' · '}
                {s.contact_phone}
              </p>
            )}
          </section>
        )}

        <Link to="/mobiles" className="btn mt-10">Shop mobile phones</Link>
      </div>
    </>
  )
}
