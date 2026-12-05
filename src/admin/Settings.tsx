import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Alert, SubmitButton } from '../components/forms'
import { ErrorNote, Panel, Toggle, useResource, PageTitle } from './ui'

interface Def { key: string; type: 'string' | 'bool'; label: string; public: boolean; value: string | boolean }
interface Res { settings: Def[]; environment: { mailDriver: string; frontendUrl: string; appEnv: string } }

export default function Settings() {
  const { data, loading, error, reload } = useResource<Res>('/admin/settings')
  const { refresh } = useAuth()
  const [vals, setVals] = useState<Record<string, string | boolean>>({})
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ t: 'ok' | 'error'; m: string } | null>(null)
  useEffect(() => { if (data) setVals(Object.fromEntries(data.settings.map((s) => [s.key, s.value]))) }, [data])
  const save = async () => {
    if (!data) return
    setBusy(true); setMsg(null)
    const changed = Object.fromEntries(data.settings.filter((s) => vals[s.key] !== s.value).map((s) => [s.key, vals[s.key]]))
    if (!Object.keys(changed).length) { setMsg({ t: 'ok', m: 'Aucune modification.' }); setBusy(false); return }
    try { await api.put('/admin/settings', changed); setMsg({ t: 'ok', m: 'Paramètres enregistrés.' }); reload(); void refresh() } catch (e) { setMsg({ t: 'error', m: (e as Error).message }) } finally { setBusy(false) }
  }
  return (
    <>
      <PageTitle title="Paramètres" desc="Réglages de la plateforme. Les réglages publics sont immédiatement visibles sur le site." />
      <ErrorNote message={error} />
      {loading && !data ? <div className="h-64 animate-pulse rounded-xl bg-(--color-surface)" /> : data && (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <Panel title="Réglages">
            <form onSubmit={(e) => { e.preventDefault(); void save() }} className="grid gap-6">
              {data.settings.map((s) => (
                <div key={s.key} className={s.type === 'bool' ? 'flex items-center justify-between gap-6 border-b border-(--color-line) pb-5' : 'field'}>
                  {s.type === 'bool' ? (
                    <>
                      <div><p className="m-0 font-medium">{s.label}</p><p className="mono m-0 mt-1 text-[11px] uppercase tracking-[0.1em] text-(--color-muted)">{s.public ? 'public' : 'interne'}</p></div>
                      <Toggle checked={vals[s.key] === true} onChange={(v) => setVals({ ...vals, [s.key]: v })} label={s.label} />
                    </>
                  ) : (
                    <>
                      <label htmlFor={`s-${s.key}`}>{s.label}</label>
                      <input id={`s-${s.key}`} className="input" value={String(vals[s.key] ?? '')} onChange={(e) => setVals({ ...vals, [s.key]: e.target.value })} />
                    </>
                  )}
                </div>
              ))}
              {msg && <Alert tone={msg.t}>{msg.m}</Alert>}
              <SubmitButton busy={busy} className="sm:w-fit">Enregistrer</SubmitButton>
            </form>
          </Panel>
          <Panel title="Environnement">
            <dl className="mono m-0 grid gap-3 text-[13px]">
              <div><dt className="text-(--color-muted)">Envoi d’e-mails</dt><dd className="m-0">{data.environment.mailDriver === 'smtp' ? 'SMTP configuré' : 'Journal (SMTP non configuré)'}</dd></div>
              <div><dt className="text-(--color-muted)">URL du site</dt><dd className="m-0 break-all">{data.environment.frontendUrl}</dd></div>
              <div><dt className="text-(--color-muted)">Mode</dt><dd className="m-0">{data.environment.appEnv}</dd></div>
            </dl>
            <p className="mt-5 text-[13px] text-(--color-muted)">Les secrets (base de données, SMTP, clé d’application) se règlent uniquement dans le fichier <code className="mono">.env</code> du serveur.</p>
          </Panel>
        </div>
      )}
    </>
  )
}
