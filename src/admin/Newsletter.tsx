import { useState } from 'react'
import { api } from '../lib/api'
import { Badge, ErrorNote, Pager, Panel, SearchBox, SelectBox, Table, Toolbar, fmtDate, qs, statusTone, useDebounced, useResource, PageTitle } from './ui'

interface S { id: number; email: string; status: string; source: string | null; createdAt: string; confirmedAt: string | null }
interface List { items: S[]; total: number; page: number; per: number }
const LABEL: Record<string, string> = { confirmed: 'confirmé', pending: 'en attente', unsubscribed: 'désabonné' }

export default function Newsletter() {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const dq = useDebounced(q)
  const { data, loading, error, reload } = useResource<List>(`/admin/subscribers${qs({ q: dq, status, page })}`)
  const [err, setErr] = useState('')
  const del = async (s: S) => {
    if (!window.confirm(`Supprimer ${s.email} de la liste ?`)) return
    setErr('')
    try { await api.del(`/admin/subscribers/${s.id}`); reload() } catch (e) { setErr((e as Error).message) }
  }
  return (
    <>
      <PageTitle title="Abonnés aux nouveautés" desc="Personnes à prévenir quand une astuce ou une formation est publiée." actions={<button type="button" className="btn btn-ghost" onClick={() => api.download(`/admin/subscribers.csv${qs({ status })}`, 'abonnes.csv').catch((e: Error) => setErr(e.message))}>Exporter en CSV</button>} />
      <ErrorNote message={error || err} />
      <Toolbar>
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1) }} placeholder="Adresse e-mail" />
        <SelectBox label="Statut" value={status} onChange={(v) => { setStatus(v); setPage(1) }} options={[['', 'Tous les statuts'], ['confirmed', 'Confirmés'], ['pending', 'En attente'], ['unsubscribed', 'Désabonnés']]} />
      </Toolbar>
      <Panel>
        <Table head={['E-mail', 'Statut', 'Source', 'Inscrit le', 'Confirmé le', '']} loading={loading && !data} empty={data && data.items.length === 0 ? 'Aucun abonné.' : undefined}>
          {(data?.items ?? []).map((s) => (
            <tr key={s.id}>
              <td className="break-all">{s.email}</td>
              <td><Badge tone={statusTone(s.status)}>{LABEL[s.status] ?? s.status}</Badge></td>
              <td className="text-(--color-muted)">{s.source ?? '—'}</td>
              <td className="mono whitespace-nowrap text-[12px]">{fmtDate(s.createdAt)}</td>
              <td className="mono whitespace-nowrap text-[12px]">{fmtDate(s.confirmedAt)}</td>
              <td><button type="button" className="btn btn-ghost !min-h-9 !px-3 text-[13px] !text-(--color-danger)" onClick={() => void del(s)}>Supprimer</button></td>
            </tr>
          ))}
        </Table>
        {data && <Pager page={data.page} per={data.per} total={data.total} onPage={setPage} />}
      </Panel>
    </>
  )
}
