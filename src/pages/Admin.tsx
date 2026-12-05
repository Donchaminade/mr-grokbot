import { useEffect, useMemo, useState, type FormEvent } from 'react'
import PageHeader from '../components/PageHeader'
import { ArrowIcon } from '../components/ui'
import { clearRegistrations, readMessages, useRegistrations } from '../lib/storage'
import { downloadCsv, registrationsToCsv } from '../lib/csv'
import { FORMATIONS, getFormation } from '../data/formations'
import { useHead } from '../lib/seo'

const TOKEN_KEY = 'mr-grokbot:admin-token'

export default function Admin() {
  useHead({ title: 'Administration', description: 'Espace d’administration de démonstration : liste des inscriptions et export CSV.', path: '/admin', noindex: true })
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem(TOKEN_KEY))
  const [checking, setChecking] = useState(!!token)
  const [pass, setPass] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!token) return
    fetch('/api/admin-auth', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => { if (!r.ok) throw new Error(); })
      .catch(() => { sessionStorage.removeItem(TOKEN_KEY); setToken(null) })
      .finally(() => setChecking(false))
  }, [token])

  const login = async (e: FormEvent) => {
    e.preventDefault()
    setError(''); setBusy(true)
    try {
      const r = await fetch('/api/admin-auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passcode: pass }) })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(data.error ?? 'Accès refusé.')
      sessionStorage.setItem(TOKEN_KEY, data.token)
      setChecking(false); setToken(data.token); setPass('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Accès refusé.')
    } finally { setBusy(false) }
  }

  return (
    <>
      <PageHeader eyebrow="administration" title="Inscriptions" intro="Espace de démonstration protégé par un passcode (variable d’environnement côté serveur)." crumbs={[{ to: '/', label: 'Accueil' }, { label: 'Administration' }]} />
      <section className="py-14" aria-label="Administration">
        <div className="container-x">
          {checking ? <p className="mono text-(--color-muted)" role="status">Vérification de l’accès…</p> : token ? <Dashboard onLogout={() => { sessionStorage.removeItem(TOKEN_KEY); setToken(null) }} /> : (
            <form onSubmit={login} className="brackets max-w-md rounded-xl border border-(--color-line) bg-(--color-surface) p-8" aria-label="Accès administrateur">
              <h2 className="text-3xl">Accès restreint</h2>
              <div className="field mt-6">
                <label htmlFor="passcode">Passcode</label>
                <input id="passcode" type="password" className="input" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} aria-invalid={!!error} aria-describedby={error ? 'pass-err' : undefined} required />
                {error && <p id="pass-err" className="field-error" role="alert">{error}</p>}
              </div>
              <button type="submit" className="btn btn-primary mt-6 w-full" disabled={busy || !pass}>{busy ? 'Vérification…' : <>Entrer <ArrowIcon /></>}</button>
              <span className="br-b" />
            </form>
          )}
        </div>
      </section>
    </>
  )
}

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const regs = useRegistrations()
  const [slug, setSlug] = useState('')
  const rows = useMemo(() => regs.filter((r) => !slug || r.formationSlug === slug).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [regs, slug])
  const messages = readMessages()
  return (
    <div>
      <p className="mono rounded-lg border border-(--color-line) bg-(--color-surface) px-4 py-3 text-[12px] leading-relaxed text-(--color-muted)">
        Maquette : les inscriptions sont stockées dans le navigateur (localStorage). Cette vue affiche celles de cet appareil. Une base distante remplacera ce stockage en production.
      </p>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div className="field">
          <label htmlFor="f">Formation</label>
          <select id="f" className="input min-w-64" value={slug} onChange={(e) => setSlug(e.target.value)}>
            <option value="">Toutes ({regs.length})</option>
            {FORMATIONS.map((f) => <option key={f.slug} value={f.slug}>{f.title} ({regs.filter((r) => r.formationSlug === f.slug).length})</option>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-primary" disabled={!rows.length} onClick={() => downloadCsv(`inscriptions-${new Date().toISOString().slice(0, 10)}.csv`, registrationsToCsv(rows))}>Exporter en CSV</button>
          <button type="button" className="btn btn-ghost" disabled={!regs.length} onClick={() => { if (window.confirm('Supprimer toutes les inscriptions de ce navigateur ?')) clearRegistrations() }}>Vider</button>
          <button type="button" className="btn btn-ghost" onClick={onLogout}>Se déconnecter</button>
        </div>
      </div>
      <div className="mt-8 overflow-x-auto rounded-xl border border-(--color-line)">
        <table className="w-full min-w-[820px] border-collapse text-left text-[14px]">
          <caption className="sr-only">Liste des inscriptions</caption>
          <thead className="mono bg-(--color-surface) text-[11px] uppercase tracking-[0.12em] text-(--color-muted)">
            <tr>{['Réf.', 'Formation', 'Nom', 'Email', 'Téléphone', 'Niveau', 'Inscrit le'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-(--color-muted)">Aucune inscription pour le moment.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-(--color-line)">
                <td className="mono px-4 py-3 text-(--color-green)">{r.ref}</td>
                <td className="px-4 py-3">{getFormation(r.formationSlug)?.title}</td>
                <td className="px-4 py-3">{r.name}</td>
                <td className="px-4 py-3 break-all">{r.email}</td>
                <td className="px-4 py-3">{r.phone || '—'}</td>
                <td className="px-4 py-3">{r.level}</td>
                <td className="mono px-4 py-3 text-[12px] text-(--color-muted)">{new Date(r.createdAt).toLocaleString('fr-FR', { timeZone: 'UTC' })} UTC</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="mt-14 text-2xl">Messages de contact ({messages.length})</h2>
      {messages.length === 0 ? <p className="mt-3 text-(--color-muted)">Aucun message.</p> : (
        <ul className="m-0 mt-5 list-none space-y-3 p-0">
          {messages.map((m) => <li key={m.id} className="rounded-lg border border-(--color-line) bg-(--color-surface) p-4"><p className="mono text-[12px] text-(--color-muted)">{m.name} · {m.email}</p><p className="mt-2 whitespace-pre-wrap">{m.message}</p></li>)}
        </ul>
      )}
    </div>
  )
}
