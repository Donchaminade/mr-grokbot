import { useEffect, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'motion/react'
import { GrokIcon } from './ui'
import { subscribePending } from '../lib/api'
import { useScramble } from '../lib/motion'

const LINES = ['$ grokbot --init', 'chargement des astuces…', 'synchronisation des formations…', 'vérification de la session…', 'prêt.']

/** Terminal de chargement : lignes de code qui s'écrivent en boucle (arrêt net avec prefers-reduced-motion). */
export function CodeLoader({ label = 'Chargement' }: { label?: string }) {
  const rm = useReducedMotion()
  const [n, setN] = useState(rm ? LINES.length - 1 : 0)
  useEffect(() => {
    if (rm) return
    const t = setInterval(() => setN((v) => (v + 1) % LINES.length), 520)
    return () => clearInterval(t)
  }, [rm])
  return (
    <div role="status" aria-live="polite" className="mx-auto w-full max-w-sm rounded-xl border border-(--color-line) bg-(--color-surface) p-5">
      <span className="sr-only">{label}…</span>
      <div className="mb-4 flex items-center gap-3">
        <motion.span aria-hidden="true" className="block" animate={rm ? undefined : { rotate: [0, 0, 90, 90, 180, 180, 270, 270, 360] }} transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}>
          <GrokIcon name="mark" size={28} className="invert" />
        </motion.span>
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#26302a]" aria-hidden="true">
          <motion.div className="h-full w-1/3 rounded-full bg-(--color-green)" animate={rm ? { x: '100%' } : { x: ['-100%', '300%'] }} transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }} />
        </div>
      </div>
      <div aria-hidden="true" className="mono space-y-1 text-[12px] leading-relaxed text-(--color-muted)">
        {LINES.slice(0, n + 1).slice(-4).map((l, i, arr) => (
          <p key={l} className={i === arr.length - 1 ? 'text-(--color-green)' : ''}>{l}{i === arr.length - 1 && <span className="ml-0.5 inline-block h-3 w-1.5 translate-y-0.5 animate-pulse bg-(--color-green)" />}</p>
        ))}
      </div>
    </div>
  )
}

/** Remplissage des pages chargées en différé (Suspense) et premier chargement des données. */
export function PageLoader({ label = 'Chargement' }: { label?: string }) {
  const [txt] = useScramble(`${label}…`, true, { duration: 700 })
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-8 px-6 py-20">
      <CodeLoader label={label} />
      <p className="mono text-[12px] uppercase tracking-[0.18em] text-(--color-muted)" aria-hidden="true">{txt}</p>
    </div>
  )
}

/** Blocs « squelette » : pulsation d'opacité sur surface unie (pas de dégradé). */
export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`block animate-pulse rounded-md bg-[#1b221e] ${className}`} />
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-label="Chargement des contenus" className="m-0 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-xl border border-(--color-line) bg-(--color-surface) p-6">
          <Skeleton className="h-3 w-24" /><Skeleton className="mt-5 h-6 w-4/5" /><Skeleton className="mt-3 h-6 w-3/5" />
          <Skeleton className="mt-6 h-3 w-full" /><Skeleton className="mt-2 h-3 w-5/6" />
        </div>
      ))}
    </div>
  )
}

export function RowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Chargement" className="space-y-px">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-6 border-b border-(--color-line) py-7">
          <Skeleton className="h-12 w-20" />
          <div className="flex-1"><Skeleton className="h-5 w-2/5" /><Skeleton className="mt-3 h-3 w-4/5" /></div>
          <Skeleton className="hidden h-8 w-40 md:block" />
        </div>
      ))}
    </div>
  )
}

/** Barre de progression en haut de page : s'allume pour chaque requête réseau et chaque changement de route. */
export function TopProgress({ routeKey }: { routeKey: string }) {
  const rm = useReducedMotion()
  const [pending, setPending] = useState(0)
  const [routeBusy, setRouteBusy] = useState(false)
  useEffect(() => subscribePending(setPending), [])
  useEffect(() => {
    setRouteBusy(true)
    const t = setTimeout(() => setRouteBusy(false), 450)
    return () => clearTimeout(t)
  }, [routeKey])
  const active = pending > 0 || routeBusy
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[300] h-0.5">
      <AnimatePresence>
        {active && (
          <motion.div key="bar" className="h-full origin-left bg-(--color-green)" initial={{ scaleX: 0, opacity: 1 }}
            animate={{ scaleX: rm ? 1 : [0.05, 0.6, 0.85], opacity: 1 }} exit={{ scaleX: 1, opacity: 0 }}
            transition={{ duration: rm ? 0.2 : 1.6, ease: 'easeOut' }} />
        )}
      </AnimatePresence>
    </div>
  )
}
