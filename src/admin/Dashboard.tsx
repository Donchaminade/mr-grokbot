import { Link } from 'react-router-dom'
import { Badge, BarChart, ErrorNote, Panel, Stat, Table, fmtDate, statusTone, useResource, PageTitle } from './ui'

interface AuditRow { id: number; actorEmail: string | null; action: string; outcome: string; ip: string | null; createdAt: string }
interface Stats {
  users: { total: number; last7days: number; verified: number; admins: number; suspended: number }
  registrations: { confirmed: number; last7days: number; cancelled: number }
  newsletter: { confirmed: number; pending: number; unsubscribed: number }
  content: { astucesPublished: number; astucesDraft: number; formationsPublished: number; formationsDraft: number; seatsTaken: number; seatsTotal: number }
  security: { deniedLast24h: number; activeSessions: number }
  mail: { driver: string; queued: number; failed: number; logged: number }
  series: { signups: { date: string; count: number }[]; registrations: { date: string; count: number }[] }
  recentAudit: AuditRow[]
}

export default function Dashboard() {
  const { data: s, loading, error } = useResource<Stats>('/admin/stats')
  return (
    <>
      <PageTitle title="Tableau de bord" desc="Vue d’ensemble de la plateforme : utilisateurs, inscriptions, abonnés et sécurité." />
      <ErrorNote message={error} />
      {loading || !s ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-(--color-surface)" />)}</div>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Utilisateurs" value={s.users.total} sub={`+${s.users.last7days} cette semaine · ${s.users.verified} vérifié(s)`} />
            <Stat label="Inscriptions" value={s.registrations.confirmed} sub={`+${s.registrations.last7days} cette semaine · ${s.registrations.cancelled} annulées`} />
            <Stat label="Abonnés aux nouveautés" value={s.newsletter.confirmed} sub={`${s.newsletter.pending} en attente · ${s.newsletter.unsubscribed} désabonnés`} />
            <Stat label="Places occupées" value={`${s.content.seatsTaken}/${s.content.seatsTotal}`} sub={`${s.content.formationsPublished} formations publiées`} />
            <Stat label="Astuces publiées" value={s.content.astucesPublished} sub={`${s.content.astucesDraft} brouillon(s)`} />
            <Stat label="Sessions actives" value={s.security.activeSessions} sub={`${s.users.admins} administrateur(s) · ${s.users.suspended} suspendu(s)`} />
            <Stat label="Refus (24 h)" value={s.security.deniedLast24h} tone={s.security.deniedLast24h > 20 ? 'warn' : undefined} sub="actions refusées ou échouées" />
            <Stat label="E-mails" value={s.mail.driver === 'smtp' ? 'SMTP' : 'Journal'} sub={`${s.mail.queued} en file · ${s.mail.failed} en échec`} tone={s.mail.failed ? 'warn' : undefined} />
          </div>
          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            <Panel title="Nouveaux comptes"><BarChart data={s.series.signups} label="Nouveaux comptes" /></Panel>
            <Panel title="Inscriptions aux formations"><BarChart data={s.series.registrations} label="Inscriptions" /></Panel>
          </div>
          <Panel title="Activité récente" className="mt-6" actions={<Link to="/admin/audit" className="mono text-[12px] uppercase tracking-[0.12em] text-(--color-green)">Tout voir</Link>}>
            <Table head={['Date', 'Acteur', 'Action', 'Résultat', 'IP']} empty={s.recentAudit.length ? undefined : 'Aucune activité.'}>
              {s.recentAudit.map((a) => (
                <tr key={a.id}>
                  <td className="mono whitespace-nowrap text-[12px]">{fmtDate(a.createdAt)}</td>
                  <td className="break-all">{a.actorEmail ?? '—'}</td>
                  <td className="mono text-[12px]">{a.action}</td>
                  <td><Badge tone={statusTone(a.outcome)}>{a.outcome}</Badge></td>
                  <td className="mono text-[12px]">{a.ip ?? '—'}</td>
                </tr>
              ))}
            </Table>
          </Panel>
        </>
      )}
    </>
  )
}
