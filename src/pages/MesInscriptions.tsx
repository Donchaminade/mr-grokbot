import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import PageHeader from '../components/PageHeader'
import { Pill } from '../components/cards'
import { ArrowIcon } from '../components/ui'
import { RowsSkeleton } from '../components/Loader'
import { Alert } from '../components/forms'
import { cancelRegistration, useRegistrations } from '../lib/storage'
import { getFormation, formatDate, formatTime } from '../data/formations'
import { useHead } from '../lib/seo'
import { useAuth } from '../lib/auth'
import { api, apiConfigured } from '../lib/api'
import { invalidateContent } from '../lib/content'

interface ServerReg { id: number; ref: string; formationSlug: string; formationTitle: string; startISO: string | null; level: string; phone: string | null; status: 'confirmed' | 'cancelled'; createdAt: string }

function Empty() {
  return (
    <div className="rounded-xl border border-(--color-line) bg-(--color-surface) p-10 text-center">
      <p className="font-display text-2xl font-bold">Vous n’avez pas encore d’inscription.</p>
      <p className="mt-3 text-(--color-muted)">Choisissez une formation pour vous inscrire.</p>
      <Link to="/formations" className="btn btn-primary mt-7">Voir les formations <ArrowIcon /></Link>
    </div>
  )
}

function ServerList() {
  const { user } = useAuth()
  const [items, setItems] = useState<ServerReg[] | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    api.get<{ items: ServerReg[] }>('/me/registrations').then((r) => setItems(r.items)).catch((e: Error) => setError(e.message))
  }, [])
  useEffect(load, [load])
  const cancel = async (r: ServerReg) => {
    if (!window.confirm(`Annuler l’inscription ${r.ref} ? La place sera libérée.`)) return
    try { await api.del(`/registrations/${r.id}`); invalidateContent(); load() } catch (e) { setError((e as Error).message) }
  }
  const shown = (items ?? []).filter((r) => r.status === 'confirmed')
  return (
    <section className="py-14" aria-label="Mes inscriptions">
      <div className="container-x">
        {error && <div className="mb-6"><Alert>{error}</Alert></div>}
        {items === null && !error ? <RowsSkeleton /> : shown.length === 0 ? <Empty /> : (
          <ul className="m-0 grid list-none gap-5 p-0 md:grid-cols-2">
            <AnimatePresence initial={false}>
              {shown.map((r) => (
                <motion.li key={r.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} className="rounded-xl border border-(--color-line) bg-(--color-surface) p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="mono text-[13px] text-(--color-green)">{r.ref}</span>
                    <Pill tone="green">Confirmée</Pill>
                  </div>
                  <h2 className="mt-4 text-2xl"><Link to={`/formations/${r.formationSlug}`} className="hover:text-(--color-green)">{r.formationTitle}</Link></h2>
                  {r.startISO && <p className="mt-2 text-(--color-muted)">{formatDate(r.startISO)} · {formatTime(r.startISO)}</p>}
                  <dl className="mono m-0 mt-5 space-y-1.5 text-[13px]">
                    <div className="flex justify-between gap-4"><dt className="text-(--color-muted)">Nom</dt><dd className="m-0 text-right">{user?.name}</dd></div>
                    <div className="flex justify-between gap-4"><dt className="text-(--color-muted)">E-mail</dt><dd className="m-0 break-all text-right">{user?.email}</dd></div>
                    <div className="flex justify-between gap-4"><dt className="text-(--color-muted)">Niveau</dt><dd className="m-0">{r.level}</dd></div>
                  </dl>
                  <button type="button" className="btn btn-ghost mt-6 !min-h-10" onClick={() => void cancel(r)}>Annuler l’inscription</button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </section>
  )
}

function LocalList() {
  const regs = useRegistrations()
  const sorted = [...regs].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return (
    <section className="py-14" aria-label="Mes inscriptions">
      <div className="container-x">
        {sorted.length === 0 ? <Empty /> : (
          <ul className="m-0 grid list-none gap-5 p-0 md:grid-cols-2">
            <AnimatePresence initial={false}>
              {sorted.map((r) => {
                const f = getFormation(r.formationSlug)
                return (
                  <motion.li key={r.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} className="rounded-xl border border-(--color-line) bg-(--color-surface) p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="mono text-[13px] text-(--color-green)">{r.ref}</span>
                      <Pill tone="green">Confirmée</Pill>
                    </div>
                    <h2 className="mt-4 text-2xl"><Link to={`/formations/${r.formationSlug}`} className="hover:text-(--color-green)">{f?.title ?? r.formationSlug}</Link></h2>
                    {f && <p className="mt-2 text-(--color-muted)">{formatDate(f.startISO)} · {formatTime(f.startISO)} · {f.format}</p>}
                    <dl className="mono m-0 mt-5 space-y-1.5 text-[13px]">
                      <div className="flex justify-between gap-4"><dt className="text-(--color-muted)">Nom</dt><dd className="m-0 text-right">{r.name}</dd></div>
                      <div className="flex justify-between gap-4"><dt className="text-(--color-muted)">E-mail</dt><dd className="m-0 break-all text-right">{r.email}</dd></div>
                      <div className="flex justify-between gap-4"><dt className="text-(--color-muted)">Niveau</dt><dd className="m-0">{r.level}</dd></div>
                    </dl>
                    <button type="button" className="btn btn-ghost mt-6 !min-h-10" onClick={() => { if (window.confirm(`Annuler l’inscription ${r.ref} ? La place sera libérée.`)) cancelRegistration(r.id) }}>Annuler l’inscription</button>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </section>
  )
}

export default function MesInscriptions() {
  useHead({ title: 'Mes inscriptions', description: 'Retrouvez vos inscriptions aux formations Grok Bot.', path: '/mes-inscriptions', noindex: true })
  const { user, ready, online } = useAuth()
  const live = apiConfigured && online
  if (live && ready && !user) return <Navigate to="/connexion?next=/mes-inscriptions" replace />
  return (
    <>
      <PageHeader eyebrow="mon espace" title="Mes inscriptions" intro={live ? 'Vos inscriptions, enregistrées sur votre compte.' : 'Les inscriptions faites depuis cet appareil. En mode démonstration, elles sont stockées dans votre navigateur.'} crumbs={[{ to: '/', label: 'Accueil' }, { label: 'Mes inscriptions' }]} />
      {live ? (ready && user ? <ServerList /> : <section className="py-14"><div className="container-x"><RowsSkeleton /></div></section>) : <LocalList />}
    </>
  )
}
