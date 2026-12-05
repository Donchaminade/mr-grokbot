import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { GrokIcon, ArrowIcon } from './ui'
import type { IconName } from '../data/capabilities'
import { categoryLabel, type Astuce, type CategoryId } from '../data/astuces'
import { formatDate, formatTime, shortDate, type Formation } from '../data/formations'
import { capacityOf, placesLeft, useRegistrations } from '../lib/storage'

export const CATEGORY_ICON: Record<CategoryId, IconName> = {
  routines: 'pink', mail: 'cube_magenta', agenda: 'orange', drive: 'drop_bleue', notion: 'teal',
  slack: 'drop_violette', memoire: 'mark', pages: 'cube_magenta', pratiques: 'mark',
}

export function Pill({ children, tone = 'dark' }: { children: React.ReactNode; tone?: 'dark' | 'paper' | 'green' }) {
  const cls = tone === 'paper' ? 'border-[#c9c4b4] text-(--color-paper-muted)' : tone === 'green' ? 'border-(--color-green) text-(--color-green)' : 'border-[#3a463f] text-(--color-muted)'
  return <span className={`mono inline-flex items-center rounded-full border px-3 py-1 text-[11px] uppercase tracking-[0.1em] ${cls}`}>{children}</span>
}

/** Carte « polaroid » : cadre papier légèrement incliné, qui se redresse au survol. */
export function AstuceCard({ a, tilt = 0 }: { a: Astuce; tilt?: number }) {
  const icon = CATEGORY_ICON[a.category]
  return (
    <motion.article
      whileHover={{ rotate: 0, y: -8, scale: 1.015 }}
      initial={false}
      style={{ rotate: tilt }}
      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      className="group relative h-full rounded-[10px] bg-white p-3 pb-5 shadow-[0_1px_0_rgba(0,0,0,.06),0_10px_24px_-14px_rgba(0,0,0,.35)]"
    >
      <div className={`flex aspect-[4/3] items-center justify-center overflow-hidden rounded-md ${icon === 'mark' ? 'bg-[#dcd8cc]' : 'bg-[#101412]'}`}>
        <GrokIcon name={icon} size={92} className="transition-transform duration-500 group-hover:rotate-[-8deg] group-hover:scale-110" />
      </div>
      <div className="px-2 pt-4 text-(--color-paper-ink)">
        <div className="mono flex items-center justify-between text-[11px] uppercase tracking-[0.12em] text-(--color-paper-muted)">
          <span>{categoryLabel(a.category)}</span><span>{a.minutes} min</span>
        </div>
        <h3 className="mt-3 text-[1.35rem] leading-[1.12]">
          <Link to={`/astuces/${a.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-offset-4">{a.title}</Link>
        </h3>
        <p className="mt-3 text-[15px] leading-relaxed text-(--color-paper-muted)">{a.summary}</p>
        <p className="mono mt-4 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-[#0b6b35]">Lire l’astuce <ArrowIcon /></p>
      </div>
    </motion.article>
  )
}

export function Places({ f, compact = false }: { f: Formation; compact?: boolean }) {
  const regs = useRegistrations()
  const left = f.placesLeft ?? placesLeft(f.slug, regs)
  const cap = f.capacity ?? capacityOf(f.slug)
  const pct = cap ? ((cap - left) / cap) * 100 : 0
  return (
    <div className={compact ? '' : 'w-full'}>
      <p className="mono text-[12px] uppercase tracking-[0.1em]" aria-live="polite">
        {left === 0 ? <span className="text-(--color-danger)">Complet</span> : <><span className="text-(--color-green)">{left}</span> <span className="text-(--color-muted)">place{left > 1 ? 's' : ''} sur {cap}</span></>}
      </p>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#26302a]" role="presentation">
        <motion.div className="h-full bg-(--color-green)" initial={false} animate={{ width: `${100 - pct}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
      </div>
    </div>
  )
}

export function FormationRow({ f }: { f: Formation }) {
  const [day, mon] = shortDate(f.startISO).split(' ')
  return (
    <motion.article whileHover={{ x: 6 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      className="group relative grid items-center gap-5 border-b border-(--color-line) py-7 md:grid-cols-[110px_1fr_220px_190px]">
      <div className="mono flex items-baseline gap-2 md:block" aria-label={formatDate(f.startISO)}>
        <span className="font-display block text-5xl font-bold leading-none text-(--color-green)">{day}</span>
        <span className="text-[12px] uppercase tracking-[0.14em] text-(--color-muted)">{mon} {new Date(f.startISO).getFullYear()}</span>
      </div>
      <div>
        <div className="flex flex-wrap gap-2"><Pill tone="green">{f.format}</Pill><Pill>{f.level}</Pill><Pill>{f.durationLabel}</Pill></div>
        <h3 className="mt-3 text-[1.55rem]">
          <Link to={`/formations/${f.slug}`} className="after:absolute after:inset-0 after:content-['']">{f.title}</Link>
        </h3>
        <p className="mt-2 max-w-xl text-(--color-muted)">{f.summary}</p>
        <p className="mono mt-2 text-[12px] text-(--color-muted)">{formatTime(f.startISO)} – {formatTime(f.endISO)} · {f.location}</p>
      </div>
      <Places f={f} />
      <span className="btn btn-ghost justify-self-start transition-colors group-hover:border-(--color-green) group-hover:text-(--color-green) md:justify-self-end">Voir et s’inscrire <ArrowIcon /></span>
    </motion.article>
  )
}
