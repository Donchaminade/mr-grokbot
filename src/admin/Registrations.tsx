import { useState } from 'react'
import { api } from '../lib/api'
import { Badge, ErrorNote, Pager, Panel, SearchBox, SelectBox, Table, Toolbar, fmtDate, qs, statusTone, useDebounced, useResource, PageTitle } from './ui'

interface R { id: number; ref: string; formationSlug: string; formationTitle: string; userName: string; userEmail: string; level: string; phone: string | null; status: string; createdAt: string }
interface List { items: R[]; total: number; page: number; per: number }
interface F { id: number; title: string }

export default function Registrations() {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [formation, setFormation] = useState('')
  const [page, setPage] = useState(1)
  const dq = useDebounced(q)
  const params = { q: dq, status, formation }
  const { data, loading, error, reload } = useResource<List>(`/admin/registrations${qs({ ...params, page })}`)
  const { data: fl } = useResource<{ items: F[] }>('/admin/formations')
  const [err, setErr] = useState('')
  const cancel = async (r: R) => {
    if (!window.confirm(`Annuler l’inscription ${r.ref} (${r.userEmail}) ?`)) return
    setErr('')
    try { await api.del(`/admin/registrations/${r.id}`); reload() } catch (e) { setErr((e as Error).message) }
  }
  return (
    <>
      <PageTitle title="Inscriptions" desc="Toutes les inscriptions aux formations." actions={<button type="button" className="btn btn-ghost" onClick={() => api.download(`/admin/registrations.csv${qs(params)}`, 'inscriptions.csv').catch((e: Error) => setErr(e.message))}>Exporter en CSV</button>} />
      <ErrorNote message={error || err} />
      <Toolbar>
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1) }} placeholder="Nom, e-mail ou référence" />
        <SelectBox label="Statut" value={status} onChange={(v) => { setStatus(v); setPage(1) }} options={[['', 'Tous les statuts'], ['confirmed', 'Confirmées'], ['cancelled', 'Annulées']]} />
        <SelectBox label="Formation" value={formation} onChange={(v) => { setFormation(v); setPage(1) }} options={[['', 'Toutes les formations'], ...(fl?.items ?? []).map((f): [string, string] => [String(f.id), f.title])]} />
      </Toolbar>
      <Panel>
        <Table head={['Référence', 'Participant', 'Formation', 'Niveau', 'Statut', 'Date', '']} loading={loading && !data} empty={data && data.items.length === 0 ? 'Aucune inscription.' : undefined}>
          {(data?.items ?? []).map((r) => (
            <tr key={r.id}>
              <td className="mono text-[12px] text-(--color-green)">{r.ref}</td>
              <td><p className="m-0 font-medium">{r.userName}</p><p className="m-0 break-all text-[13px] text-(--color-muted)">{r.userEmail}{r.phone ? ` · ${r.phone}` : ''}</p></td>
              <td>{r.formationTitle}</td>
              <td>{r.level}</td>
              <td><Badge tone={statusTone(r.status)}>{r.status === 'confirmed' ? 'confirmée' : 'annulée'}</Badge></td>
              <td className="mono whitespace-nowrap text-[12px]">{fmtDate(r.createdAt)}</td>
              <td>{r.status === 'confirmed' && <button type="button" className="btn btn-ghost !min-h-9 !px-3 text-[13px]" onClick={() => void cancel(r)}>Annuler</button>}</td>
            </tr>
          ))}
        </Table>
        {data && <Pager page={data.page} per={data.per} total={data.total} onPage={setPage} />}
      </Panel>
    </>
  )
}
