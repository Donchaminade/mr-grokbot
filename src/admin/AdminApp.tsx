import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'motion/react'
import { useHead } from '../lib/seo'
import { useAuth } from '../lib/auth'
import { apiConfigured } from '../lib/api'
import { GrokIcon } from '../components/ui'
import { PageLoader, TopProgress } from '../components/Loader'
import Dashboard from './Dashboard'
import Users from './Users'
import { AstucesAdmin, FormationsAdmin } from './Content'
import Registrations from './Registrations'
import Newsletter from './Newsletter'
import Audit from './Audit'
import Settings from './Settings'
import Outbox from './Outbox'

const NAV: { to: string; label: string; d: string; end?: boolean }[] = [
  { to: '/admin', label: 'Tableau de bord', d: 'M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10', end: true },
  { to: '/admin/utilisateurs', label: 'Utilisateurs', d: 'M16 11a4 4 0 10-8 0 4 4 0 008 0zM4 21c0-4 3.5-6 8-6s8 2 8 6' },
  { to: '/admin/astuces', label: 'Astuces', d: 'M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0012 3z' },
  { to: '/admin/formations', label: 'Formations', d: 'M3 7l9-4 9 4-9 4-9-4zM7 9.5V15c0 1.5 2.2 3 5 3s5-1.5 5-3V9.5' },
  { to: '/admin/inscriptions', label: 'Inscriptions', d: 'M5 4h14v16H5zM9 9h6M9 13h6M9 17h3' },
  { to: '/admin/newsletter', label: 'Newsletter', d: 'M3 6h18v12H3zM3 7l9 7 9-7' },
  { to: '/admin/audit', label: 'Journal d’audit', d: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM9 12l2 2 4-4' },
  { to: '/admin/boite-d-envoi', label: 'Boîte d’envoi', d: 'M4 13l2-8h12l2 8M4 13v6h16v-6M4 13h5l1 2h4l1-2h5' },
  { to: '/admin/parametres', label: 'Paramètres', d: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-2-4-2 .5a7 7 0 00-1.5-1L15 4h-4l-.5 2.5a7 7 0 00-1.5 1L7 7l-2 4 2 1a7 7 0 000 2l-2 1 2 4 2-.5a7 7 0 001.5 1L11 20h4l.5-2.5a7 7 0 001.5-1l2 .5 2-4-2-1a7 7 0 000-2z' },
]

function Icon({ d }: { d: string }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
}

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Administration" className="grid gap-1">
      {NAV.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.end} onClick={onNavigate} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-lg px-3 text-[14px] font-medium transition-colors ${isActive ? 'bg-[#16201b] text-(--color-green)' : 'text-(--color-muted) hover:bg-[#121a16] hover:text-(--color-ink)'}`}>
          <Icon d={n.d} />{n.label}
        </NavLink>
      ))}
    </nav>
  )
}

export default function AdminApp() {
  useHead({ title: 'Administration', description: 'Espace d’administration.', path: '/admin', noindex: true })
  const { user, ready, logout, online } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [pathname])

  if (!apiConfigured) return <Gate title="API non configurée">L’administration nécessite le backend. Définissez <code className="mono">VITE_API_URL</code> au déploiement du front.</Gate>
  if (!ready) return <PageLoader label="Vérification de la session" />
  if (!user) return <Navigate to="/connexion?next=/admin" replace />
  if (user.role !== 'admin') return <Gate title="Accès refusé">Ce compte n’a pas les droits d’administration.</Gate>

  return (
    <div className="min-h-screen bg-(--color-bg) text-(--color-ink)">
      <a href="#admin-contenu" className="skip-link">Aller au contenu</a>
      <TopProgress routeKey={pathname} />
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-(--color-line) bg-(--color-surface) p-4 lg:flex">
        <Link to="/admin" className="flex items-center gap-3 px-2 py-3" aria-label="Administration Mr Grokbot">
          <GrokIcon name="mark" size={28} className="invert" />
          <span className="font-display text-lg font-bold">Mr Grokbot</span>
        </Link>
        <p className="eyebrow mb-3 mt-4 px-2">administration</p>
        <SideNav />
        <div className="mt-auto border-t border-(--color-line) pt-4">
          <Link to="/" className="mono block px-2 text-[12px] uppercase tracking-[0.12em] text-(--color-muted) hover:text-(--color-green)">← Voir le site</Link>
        </div>
      </aside>

      <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b border-(--color-line) bg-(--color-bg) px-4 lg:left-60 lg:px-8">
        <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full border border-(--color-line) lg:hidden" aria-label="Ouvrir le menu" aria-expanded={open} onClick={() => setOpen(true)}>
          <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
        <p className="mono hidden text-[12px] text-(--color-muted) lg:block">{online ? 'API connectée' : 'API injoignable'}</p>
        <div className="flex items-center gap-4">
          <span className="mono hidden text-[12px] text-(--color-muted) sm:inline">{user.email}</span>
          <Link to="/compte" className="mono text-[12px] uppercase tracking-[0.12em] hover:text-(--color-green)">Compte</Link>
          <button type="button" className="mono text-[12px] uppercase tracking-[0.12em] text-(--color-muted) hover:text-(--color-green)" onClick={() => void logout()}>Déconnexion</button>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[200] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button type="button" aria-label="Fermer le menu" className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} />
            <motion.div className="relative h-full w-72 max-w-[85vw] border-r border-(--color-line) bg-(--color-surface) p-4" initial={{ x: -24 }} animate={{ x: 0 }} exit={{ x: -24 }}>
              <p className="eyebrow mb-4 px-2 pt-2">administration</p>
              <SideNav onNavigate={() => setOpen(false)} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <main id="admin-contenu" tabIndex={-1} className="px-4 pb-16 pt-24 outline-none lg:ml-60 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="utilisateurs" element={<Users />} />
            <Route path="astuces" element={<AstucesAdmin />} />
            <Route path="formations" element={<FormationsAdmin />} />
            <Route path="inscriptions" element={<Registrations />} />
            <Route path="newsletter" element={<Newsletter />} />
            <Route path="audit" element={<Audit />} />
            <Route path="boite-d-envoi" element={<Outbox />} />
            <Route path="parametres" element={<Settings />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}

function Gate({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex min-h-screen items-center justify-center p-6 text-center">
      <div className="max-w-md">
        <h1 className="text-3xl">{title}</h1>
        <p className="mt-4 text-(--color-muted)">{children}</p>
        <Link to="/" className="btn btn-ghost mt-8">Retour au site</Link>
      </div>
    </section>
  )
}
