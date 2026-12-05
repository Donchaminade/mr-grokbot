import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Lenis from 'lenis'
import { motion, AnimatePresence } from 'motion/react'
import { GrokIcon, ArrowIcon } from './ui'
import AsciiField from './AsciiField'
import HexIntro from './HexIntro'
import { reducedMotion, scrambleTo } from '../lib/motion'
import { REPO_URL, EXAMPLE_NOTICE } from '../data/site'
import { useAuth } from '../lib/auth'
import { apiConfigured } from '../lib/api'
import { TopProgress } from './Loader'
import NewsletterBlock from './NewsletterBlock'

const LINKS = [
  { to: '/astuces', label: 'Astuces' },
  { to: '/formations', label: 'Formations' },
  { to: '/a-propos', label: 'À propos' },
  { to: '/mes-inscriptions', label: 'Mes inscriptions' },
]

function ScrambleLink({ to, label, onClick }: { to: string; label: string; onClick?: () => void }) {
  const [txt, setTxt] = useState(label)
  const stop = useRef<() => void>(() => {})
  return (
    <NavLink
      to={to}
      onClick={onClick}
      aria-label={label}
      onPointerEnter={() => { if (reducedMotion()) return; stop.current(); stop.current = scrambleTo(label, setTxt, { duration: 380 }) }}
      className={({ isActive }) => `mono relative whitespace-nowrap py-2 text-[12px] uppercase tracking-[0.14em] transition-colors hover:text-(--color-green) ${isActive ? 'text-(--color-green)' : 'text-(--color-ink)'}`}
    >
      {({ isActive }) => (
        <>
          <span aria-hidden="true">{txt}</span>
          {isActive && <motion.span layoutId="nav-underline" className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-(--color-green)" />}
        </>
      )}
    </NavLink>
  )
}

function Nav() {
  const { user, online, logout } = useAuth()
  const showAuth = apiConfigured && online
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [open])
  return (
    <header className="fixed inset-x-0 top-0 z-[100] border-b border-(--color-line) bg-(--color-bg)">
      <div className="container-x flex h-16 items-center justify-between gap-6">
        <Link to="/" aria-label="Mr Grokbot, accueil" className="flex items-center gap-3">
          <GrokIcon name="mark" size={30} className="invert" />
          <span className="font-display text-[1.15rem] font-bold tracking-tight">Mr Grokbot</span>
        </Link>
        <nav aria-label="Navigation principale" className="hidden items-center gap-8 lg:flex">
          {LINKS.map((l) => <ScrambleLink key={l.to} {...l} />)}
        </nav>
        <div className="flex items-center gap-3">
          {showAuth && (user
            ? <><Link to={user.role === 'admin' ? '/admin' : '/compte'} className="mono hidden text-[12px] uppercase tracking-[0.14em] hover:text-(--color-green) md:inline">{user.role === 'admin' ? 'Admin' : 'Mon compte'}</Link>
                <button type="button" onClick={() => void logout()} className="mono hidden text-[12px] uppercase tracking-[0.14em] text-(--color-muted) hover:text-(--color-green) md:inline">Déconnexion</button></>
            : <Link to="/connexion" className="mono hidden text-[12px] uppercase tracking-[0.14em] hover:text-(--color-green) md:inline">Connexion</Link>)}
          <Link to="/formations" className="btn btn-primary hidden !min-h-10 !px-5 sm:inline-flex">S’inscrire</Link>
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-(--color-line) lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}
            onClick={() => setOpen((o) => !o)}
          >
            <span className="relative block h-3.5 w-5">
              <span className={`absolute left-0 h-0.5 w-5 bg-(--color-ink) transition-all ${open ? 'top-1.5 rotate-45' : 'top-0'}`} />
              <span className={`absolute left-0 top-1.5 h-0.5 w-5 bg-(--color-ink) transition-opacity ${open ? 'opacity-0' : ''}`} />
              <span className={`absolute left-0 h-0.5 w-5 bg-(--color-ink) transition-all ${open ? 'top-1.5 -rotate-45' : 'top-3'}`} />
            </span>
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-nav"
            aria-label="Menu mobile"
            className="fixed inset-x-0 top-16 bottom-0 z-[99] overflow-y-auto bg-(--color-bg) px-6 pb-10 pt-6 lg:hidden"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <ul className="m-0 list-none p-0">
              {[{ to: '/', label: 'Accueil' }, ...LINKS, { to: '/faq', label: 'FAQ' }].map((l, i) => (
                <motion.li key={l.to} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 * i }} className="border-b border-(--color-line)">
                  <NavLink to={l.to} end={l.to === '/'} className={({ isActive }) => `font-display block py-5 text-3xl font-bold ${isActive ? 'text-(--color-green)' : ''}`}>{l.label}</NavLink>
                </motion.li>
              ))}
            </ul>
            {showAuth && (
              <div className="mt-6 grid gap-3">
                {user
                  ? <><Link to={user.role === 'admin' ? '/admin' : '/compte'} className="btn btn-ghost w-full">{user.role === 'admin' ? 'Administration' : 'Mon compte'}</Link>
                      <button type="button" className="btn btn-ghost w-full" onClick={() => void logout()}>Se déconnecter</button></>
                  : <Link to="/connexion" className="btn btn-ghost w-full">Connexion</Link>}
              </div>
            )}
            <Link to="/formations" className="btn btn-primary mt-4 w-full">S’inscrire à une formation <ArrowIcon /></Link>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}

function Footer() {
  const { user, online } = useAuth()
  const live = apiConfigured && online
  return (
    <footer className="relative z-10 border-t border-(--color-line) bg-(--color-bg)">
      <div className="container-x grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <GrokIcon name="mark" size={34} className="invert" />
            <span className="font-display text-2xl font-bold">Mr Grokbot</span>
          </div>
          <p className="mt-4 max-w-sm text-(--color-muted)">Astuces et formations pour tirer le meilleur de Grok Bot.</p>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="btn btn-ghost mt-6">⭐ Star &amp; Fork sur GitHub</a>
        </div>
        <nav aria-label="Pied de page">
          <p className="eyebrow">Explorer</p>
          <ul className="m-0 mt-4 list-none space-y-2 p-0">
            {[['/astuces', 'Astuces'], ['/formations', 'Formations'], ['/mes-inscriptions', 'Mes inscriptions'], ['/a-propos', 'À propos et contact'], ['/faq', 'FAQ']].map(([to, l]) => (
              <li key={to}><Link to={to} className="text-(--color-muted) hover:text-(--color-green)">{l}</Link></li>
            ))}
          </ul>
        </nav>
        <div>
          {live ? <NewsletterBlock compact /> : <><p className="eyebrow">Maquette</p><p className="mt-4 text-[15px] text-(--color-muted)">{EXAMPLE_NOTICE}</p></>}
          {user?.role === 'admin' && <Link to="/admin" className="mono mt-4 inline-block text-[12px] uppercase tracking-[0.14em] text-(--color-muted) hover:text-(--color-green)">Administration</Link>}
        </div>
      </div>
      <div className="border-t border-(--color-line)">
        <div className="container-x flex flex-wrap items-center justify-between gap-3 py-5 text-[13px] text-(--color-muted)">
          <span>© 2026 Mr Grokbot. Tous droits réservés.</span>
          <span className="mono">Grok Bot et ses icônes appartiennent à leurs propriétaires respectifs.</span>
        </div>
      </div>
    </footer>
  )
}

/** Balayage de transition entre les pages : un trait vert descend et révèle la nouvelle page. */
function RouteWipe() {
  const { pathname } = useLocation()
  const first = useRef(true)
  const [key, setKey] = useState(0)
  useEffect(() => { if (first.current) { first.current = false; return } if (!reducedMotion()) setKey((k) => k + 1) }, [pathname])
  if (!key) return null
  return (
    <motion.div key={key} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[250] origin-top bg-(--color-bg)"
      initial={{ opacity: 1, scaleY: 1 }} animate={{ opacity: 0, scaleY: 1 }} transition={{ duration: 0.45, ease: 'easeOut' }}>
      <motion.div className="absolute inset-x-0 h-0.5 bg-(--color-green)" initial={{ top: 0 }} animate={{ top: '100%' }} transition={{ duration: 0.45, ease: 'easeInOut' }} />
    </motion.div>
  )
}

function Announcement() {
  const { settings, online } = useAuth()
  const [closed, setClosed] = useState(() => { try { return sessionStorage.getItem('mg-ann') === settings.announcement } catch { return false } })
  if (!apiConfigured || !online || !settings.announcement || closed) return null
  return (
    <div role="status" className="border-b border-(--color-line) bg-(--color-surface)">
      <div className="container-x flex items-center justify-between gap-4 py-2.5 text-[14px]">
        <p className="m-0"><span className="mono mr-3 text-[11px] uppercase tracking-[0.14em] text-(--color-green)">info</span>{settings.announcement}</p>
        <button type="button" aria-label="Masquer l’annonce" className="mono min-h-9 px-2 text-(--color-muted) hover:text-(--color-green)" onClick={() => { try { sessionStorage.setItem('mg-ann', settings.announcement) } catch { /* ignoré */ } setClosed(true) }}>×</button>
      </div>
    </div>
  )
}

export default function Layout() {
  const { pathname, hash } = useLocation()
  const lenis = useRef<Lenis | null>(null)

  useEffect(() => {
    if (reducedMotion()) return
    const l = new Lenis({ duration: 1.1, smoothWheel: true })
    lenis.current = l
    let raf = 0
    const loop = (t: number) => { l.raf(t); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); l.destroy(); lenis.current = null }
  }, [])

  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1))
      if (el) { setTimeout(() => (lenis.current ? lenis.current.scrollTo(el, { offset: -80 }) : el.scrollIntoView()), 60); return }
    }
    if (lenis.current) lenis.current.scrollTo(0, { immediate: true })
    else window.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <>
      <a href="#contenu" className="skip-link">Aller au contenu</a>
      <HexIntro />
      <AsciiField />
      <Nav />
      <TopProgress routeKey={pathname} />
      <RouteWipe />
      <main id="contenu" className="relative z-10 flex-1 pt-16" tabIndex={-1}>
        <Announcement />
        <Outlet />
      </main>
      <Footer />
    </>
  )
}
