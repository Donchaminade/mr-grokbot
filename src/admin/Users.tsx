import { useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Badge, ErrorNote, Pager, Panel, SearchBox, SelectBox, Table, Toolbar, fmtDate, qs, statusTone, useDebounced, useResource, PageTitle } from './ui'

interface U { id: number; name: string; email: string; role: 'user' | 'admin'; status: 'active' | 'suspended'; emailVerified: boolean; totpEnabled: boolean; createdAt: string; lastLoginAt: string | null; registrations: number }
interface List { items: U[]; total: number; page: number; per: number }

export default function Users() {
  const { user: me } = useAuth()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const dq = useDebounced(q)
  const { data, loading, error, reload } = useResource<List>(`/admin/users${qs({ q: dq, role, status, page })}`)
  const [err, setErr] = useState('')
  const act = async (fn: () => Promise<unknown>, confirm?: string) => {
    if (confirm && !window.confirm(confirm)) return
    setErr('')
    try { await fn(); reload() } catch (e) { setErr((e as Error).message) }
  }
  return (
    <>
      <PageTitle title="Utilisateurs" desc="Comptes de la plateforme. Gérez les rôles, suspendez un compte ou fermez ses sessions." />
      <ErrorNote message={error || err} />
      <Toolbar>
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1) }} placeholder="Nom ou e-mail" />
        <SelectBox label="Rôle" value={role} onChange={(v) => { setRole(v); setPage(1) }} options={[['', 'Tous les rôles'], ['user', 'Utilisateurs'], ['admin', 'Administrateurs']]} />
        <SelectBox label="Statut" value={status} onChange={(v) => { setStatus(v); setPage(1) }} options={[['', 'Tous les statuts'], ['active', 'Actifs'], ['suspended', 'Suspendus']]} />
      </Toolbar>
      <Panel>
        <Table head={['Utilisateur', 'Rôle', 'Statut', 'Inscriptions', 'Créé le', 'Dernière connexion', 'Actions']} loading={loading && !data} empty={data && data.items.length === 0 ? 'Aucun utilisateur.' : undefined}>
          {(data?.items ?? []).map((u) => {
            const self = u.id === me?.id
            return (
              <tr key={u.id}>
                <td><p className="m-0 font-medium">{u.name}{self && <span className="mono ml-2 text-[11px] text-(--color-muted)">(vous)</span>}</p><p className="m-0 break-all text-[13px] text-(--color-muted)">{u.email}{!u.emailVerified && ' · non vérifié'}{u.totpEnabled && ' · 2FA'}</p></td>
                <td><Badge tone={statusTone(u.role)}>{u.role}</Badge></td>
                <td><Badge tone={statusTone(u.status)}>{u.status === 'active' ? 'actif' : 'suspendu'}</Badge></td>
                <td className="mono">{u.registrations}</td>
                <td className="mono whitespace-nowrap text-[12px]">{fmtDate(u.createdAt, false)}</td>
                <td className="mono whitespace-nowrap text-[12px]">{fmtDate(u.lastLoginAt)}</td>
                <td>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={self} className="btn btn-ghost !min-h-9 !px-3 text-[13px]" onClick={() => void act(() => api.patch(`/admin/users/${u.id}`, { role: u.role === 'admin' ? 'user' : 'admin' }), u.role === 'admin' ? `Retirer les droits admin à ${u.email} ?` : `Donner les droits admin à ${u.email} ?`)}>{u.role === 'admin' ? 'Rétrograder' : 'Promouvoir'}</button>
                    <button type="button" disabled={self} className="btn btn-ghost !min-h-9 !px-3 text-[13px]" onClick={() => void act(() => api.patch(`/admin/users/${u.id}`, { status: u.status === 'active' ? 'suspended' : 'active' }), u.status === 'active' ? `Suspendre ${u.email} ?` : undefined)}>{u.status === 'active' ? 'Suspendre' : 'Réactiver'}</button>
                    <button type="button" className="btn btn-ghost !min-h-9 !px-3 text-[13px]" onClick={() => void act(() => api.post(`/admin/users/${u.id}/revoke-sessions`), `Fermer toutes les sessions de ${u.email} ?`)}>Fermer les sessions</button>
                    <button type="button" disabled={self} className="btn btn-ghost !min-h-9 !px-3 text-[13px] !text-(--color-danger)" onClick={() => void act(() => api.del(`/admin/users/${u.id}`), `Supprimer définitivement ${u.email} et ses inscriptions ?`)}>Supprimer</button>
                  </div>
                </td>
              </tr>
            )
          })}
        </Table>
        {data && <Pager page={data.page} per={data.per} total={data.total} onPage={setPage} />}
      </Panel>
    </>
  )
}
