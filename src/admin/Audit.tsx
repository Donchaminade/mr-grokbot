import { useState } from 'react'
import { api } from '../lib/api'
import { Badge, ErrorNote, Modal, Pager, Panel, SearchBox, SelectBox, Table, Toolbar, fmtDate, qs, statusTone, useDebounced, useResource, PageTitle } from './ui'

interface A { id: number; actorEmail: string | null; actorId: number | null; action: string; outcome: string; targetType: string | null; targetId: string | null; ip: string | null; userAgent: string | null; meta: Record<string, unknown> | null; createdAt: string }
interface List { items: A[]; total: number; page: number; per: number }
const OUTCOME: Record<string, string> = { allowed: 'autorisé', denied: 'refusé', failure: 'échec' }

export default function Audit() {
  const [q, setQ] = useState('')
  const [outcome, setOutcome] = useState('')
  const [action, setAction] = useState('')
  const [page, setPage] = useState(1)
  const [sel, setSel] = useState<A | null>(null)
  const [err, setErr] = useState('')
  const dq = useDebounced(q)
  const da = useDebounced(action)
  const params = { q: dq, outcome, action: da }
  const { data, loading, error } = useResource<List>(`/admin/audit${qs({ ...params, page })}`)
  return (
    <>
      <PageTitle title="Journal d’audit" desc="Chaque action sensible, autorisée ou refusée, avec son auteur, l’horodatage et l’adresse IP." actions={<button type="button" className="btn btn-ghost" onClick={() => api.download(`/admin/audit.csv${qs(params)}`, 'audit.csv').catch((e: Error) => setErr(e.message))}>Exporter en CSV</button>} />
      <ErrorNote message={error || err} />
      <Toolbar>
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1) }} placeholder="E-mail, IP ou cible" />
        <SearchBox value={action} onChange={(v) => { setAction(v); setPage(1) }} placeholder="Action (ex. auth.login)" />
        <SelectBox label="Résultat" value={outcome} onChange={(v) => { setOutcome(v); setPage(1) }} options={[['', 'Tous les résultats'], ['allowed', 'Autorisés'], ['denied', 'Refusés'], ['failure', 'Échecs']]} />
      </Toolbar>
      <Panel>
        <Table head={['Date', 'Acteur', 'Action', 'Résultat', 'Cible', 'IP', '']} loading={loading && !data} empty={data && data.items.length === 0 ? 'Aucune entrée.' : undefined}>
          {(data?.items ?? []).map((a) => (
            <tr key={a.id}>
              <td className="mono whitespace-nowrap text-[12px]">{fmtDate(a.createdAt)}</td>
              <td className="break-all">{a.actorEmail ?? <span className="text-(--color-muted)">anonyme</span>}</td>
              <td className="mono text-[12px]">{a.action}</td>
              <td><Badge tone={statusTone(a.outcome)}>{OUTCOME[a.outcome] ?? a.outcome}</Badge></td>
              <td className="mono text-[12px]">{a.targetType ? `${a.targetType}#${a.targetId ?? ''}` : '—'}</td>
              <td className="mono text-[12px]">{a.ip ?? '—'}</td>
              <td><button type="button" className="btn btn-ghost !min-h-9 !px-3 text-[13px]" onClick={() => setSel(a)}>Détails</button></td>
            </tr>
          ))}
        </Table>
        {data && <Pager page={data.page} per={data.per} total={data.total} onPage={setPage} />}
      </Panel>
      <Modal open={!!sel} title={sel ? `Entrée #${sel.id}` : ''} onClose={() => setSel(null)}>
        {sel && (
          <dl className="mono m-0 grid gap-3 text-[13px]">
            {([['Date', fmtDate(sel.createdAt)], ['Acteur', sel.actorEmail ?? 'anonyme'], ['Action', sel.action], ['Résultat', OUTCOME[sel.outcome] ?? sel.outcome], ['Cible', sel.targetType ? `${sel.targetType} ${sel.targetId ?? ''}` : '—'], ['IP', sel.ip ?? '—'], ['Navigateur', sel.userAgent ?? '—']] as [string, string][]).map(([k, v]) => (
              <div key={k} className="grid gap-1 sm:grid-cols-[110px_1fr]"><dt className="text-(--color-muted)">{k}</dt><dd className="m-0 break-all">{v}</dd></div>
            ))}
            <div><dt className="text-(--color-muted)">Détails</dt><dd className="m-0 mt-1"><pre className="m-0 overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-(--color-line) bg-(--color-bg) p-3">{sel.meta ? JSON.stringify(sel.meta, null, 2) : '—'}</pre></dd></div>
          </dl>
        )}
      </Modal>
    </>
  )
}
