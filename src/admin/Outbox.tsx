import { useState } from 'react'
import { api } from '../lib/api'
import { Badge, ErrorNote, Modal, Pager, Panel, Table, fmtDate, qs, statusTone, useResource, PageTitle } from './ui'

interface M { id: number; to: string; subject: string; kind: string; status: string; attempts: number; error: string | null; createdAt: string; sentAt: string | null; preview: string | null }
interface List { items: M[]; total: number; page: number; per: number; driver: string }
const LABEL: Record<string, string> = { sent: 'envoyé', queued: 'en file', failed: 'échec', logged: 'journalisé' }

export default function Outbox() {
  const [page, setPage] = useState(1)
  const [sel, setSel] = useState<M | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const { data, loading, error, reload } = useResource<List>(`/admin/outbox${qs({ page })}`)
  const flush = async () => {
    setBusy(true); setNote('')
    try { const r = await api.post<{ processed: number }>('/admin/outbox/flush'); setNote(`${r.processed} message(s) traité(s).`); reload() } catch (e) { setNote((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <>
      <PageTitle title="Boîte d’envoi" desc={data ? (data.driver === 'smtp' ? 'Les e-mails sont envoyés via SMTP. Les messages en échec sont retentés.' : 'SMTP non configuré : les e-mails sont journalisés ici sans être envoyés.') : undefined} actions={<button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void flush()}>Traiter la file</button>} />
      <ErrorNote message={error} />
      {note && <p role="status" className="mb-4 text-[14px] text-(--color-green)">{note}</p>}
      <Panel>
        <Table head={['Date', 'Destinataire', 'Objet', 'Type', 'Statut', 'Essais', '']} loading={loading && !data} empty={data && data.items.length === 0 ? 'Aucun message.' : undefined}>
          {(data?.items ?? []).map((m) => (
            <tr key={m.id}>
              <td className="mono whitespace-nowrap text-[12px]">{fmtDate(m.createdAt)}</td>
              <td className="break-all">{m.to}</td>
              <td>{m.subject}</td>
              <td className="mono text-[12px]">{m.kind}</td>
              <td><Badge tone={statusTone(m.status)}>{LABEL[m.status] ?? m.status}</Badge></td>
              <td className="mono">{m.attempts}</td>
              <td>{(m.preview || m.error) && <button type="button" className="btn btn-ghost !min-h-9 !px-3 text-[13px]" onClick={() => setSel(m)}>Voir</button>}</td>
            </tr>
          ))}
        </Table>
        {data && <Pager page={data.page} per={data.per} total={data.total} onPage={setPage} />}
      </Panel>
      <Modal open={!!sel} title={sel?.subject ?? ''} onClose={() => setSel(null)} wide>
        {sel?.error && <p className="mb-4 text-(--color-danger)">{sel.error}</p>}
        {sel?.preview && <pre className="m-0 overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-(--color-line) bg-(--color-bg) p-4 text-[13px]">{sel.preview}</pre>}
      </Modal>
    </>
  )
}
