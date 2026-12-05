import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { api } from '../lib/api'

export const fmtDate = (iso?: string | null, time = true) => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Africa/Lome', day: '2-digit', month: 'short', year: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}) }).format(d)
}

/** Charge une ressource admin ; `reload` relance, `key` change => rechargement. */
export function useResource<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (path === null) return
    let alive = true
    setLoading(true)
    api.get<T>(path).then((d) => { if (alive) { setData(d); setError('') } }).catch((e: Error) => { if (alive) setError(e.message) }).finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [path, tick])
  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { data, loading, error, reload }
}

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}

export const qs = (o: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== '') p.set(k, String(v))
  const s = p.toString()
  return s ? `?${s}` : ''
}

export function PageTitle({ title, desc, actions }: { title: string; desc?: string; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[clamp(1.6rem,3vw,2.2rem)]">{title}</h1>
        {desc && <p className="mt-2 max-w-2xl text-(--color-muted)">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </div>
  )
}

export function Panel({ title, children, actions, className = '' }: { title?: string; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-(--color-line) bg-(--color-surface) ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-(--color-line) px-5 py-4">
          {title && <h2 className="font-display text-lg font-bold">{title}</h2>}
          {actions}
        </header>
      )}
      <div className="p-5">{children}</div>
    </section>
  )
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'warn' }) {
  return (
    <div className="rounded-xl border border-(--color-line) bg-(--color-surface) p-5">
      <p className="mono text-[11px] uppercase tracking-[0.14em] text-(--color-muted)">{label}</p>
      <p className={`font-display mt-2 text-4xl font-bold leading-none ${tone === 'warn' ? 'text-(--color-danger)' : ''}`}>{value}</p>
      {sub && <p className="mt-2 text-[13px] text-(--color-muted)">{sub}</p>}
    </div>
  )
}

const BADGE: Record<string, string> = {
  green: 'border-(--color-green) text-(--color-green)',
  red: 'border-(--color-danger) text-(--color-danger)',
  amber: 'border-[#d9a441] text-[#d9a441]',
  gray: 'border-(--color-line) text-(--color-muted)',
}
export function Badge({ tone = 'gray', children }: { tone?: keyof typeof BADGE; children: ReactNode }) {
  return <span className={`mono inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] uppercase tracking-[0.08em] ${BADGE[tone]}`}>{children}</span>
}
export const statusTone = (s: string): keyof typeof BADGE =>
  ({ published: 'green', confirmed: 'green', allowed: 'green', active: 'green', sent: 'green', admin: 'green', draft: 'gray', pending: 'amber', queued: 'amber', logged: 'gray', cancelled: 'gray', unsubscribed: 'gray', user: 'gray', denied: 'red', failure: 'red', failed: 'red', suspended: 'red' } as Record<string, keyof typeof BADGE>)[s] ?? 'gray'

export function Table({ head, children, empty, loading }: { head: string[]; children: ReactNode; empty?: string; loading?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-[14px]">
        <thead>
          <tr className="border-b border-(--color-line)">
            {head.map((h) => <th key={h} scope="col" className="mono whitespace-nowrap px-3 py-3 text-[11px] font-medium uppercase tracking-[0.12em] text-(--color-muted)">{h}</th>)}
          </tr>
        </thead>
        <tbody className="[&_td]:px-3 [&_td]:py-3 [&_td]:align-middle [&_tr:not(:last-child)]:border-b [&_tr]:border-(--color-line)">
          {loading ? Array.from({ length: 5 }, (_, i) => <tr key={i}><td colSpan={head.length}><div className="h-5 animate-pulse rounded bg-[#1b241f]" /></td></tr>) : children}
        </tbody>
      </table>
      {!loading && empty && <p className="px-3 py-10 text-center text-(--color-muted)">{empty}</p>}
    </div>
  )
}

export function Pager({ page, per, total, onPage }: { page: number; per: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / per))
  return (
    <div className="mono mt-4 flex items-center justify-between gap-3 text-[12px] text-(--color-muted)">
      <span>{total} résultat{total > 1 ? 's' : ''}</span>
      <div className="flex items-center gap-2">
        <button type="button" className="btn btn-ghost !min-h-9 !px-4" disabled={page <= 1} onClick={() => onPage(page - 1)}>Précédent</button>
        <span>{page} / {pages}</span>
        <button type="button" className="btn btn-ghost !min-h-9 !px-4" disabled={page >= pages} onClick={() => onPage(page + 1)}>Suivant</button>
      </div>
    </div>
  )
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="mb-5 flex flex-wrap items-end gap-3 [&_.input]:min-h-10 [&_.input]:py-2">{children}</div>
}

export function SearchBox({ value, onChange, placeholder = 'Rechercher…' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <input type="search" aria-label={placeholder} className="input !w-full sm:!w-64" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
}

export function SelectBox({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: [string, string][]; label: string }) {
  return (
    <select aria-label={label} className="input !w-auto" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  )
}

export function ErrorNote({ message }: { message: string }) {
  return message ? <p role="alert" className="mb-4 rounded-lg border border-(--color-danger) p-3 text-[14px] text-(--color-danger)">{message}</p> : null
}

export function Modal({ open, title, onClose, children, wide }: { open: boolean; title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; prev?.focus() }
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[300] flex items-start justify-center overflow-y-auto bg-black/70 p-4 sm:p-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 8, opacity: 0 }} className={`w-full rounded-xl border border-(--color-line) bg-(--color-surface) outline-none ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
            <header className="flex items-center justify-between border-b border-(--color-line) px-6 py-4">
              <h2 className="font-display text-xl font-bold">{title}</h2>
              <button type="button" aria-label="Fermer" className="mono min-h-9 min-w-9 text-(--color-muted) hover:text-(--color-green)" onClick={onClose}>✕</button>
            </header>
            <div className="p-6">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Mini histogramme SVG accessible (30 jours). */
export function BarChart({ data, label }: { data: { date: string; count: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.count))
  const total = data.reduce((s, d) => s + d.count, 0)
  const w = 600, h = 120, gap = 4, bw = (w - gap * (data.length - 1)) / data.length
  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-32 w-full" role="img" aria-label={`${label} : ${total} sur 30 jours`} preserveAspectRatio="none">
        {data.map((d, i) => {
          const bh = d.count === 0 ? 2 : Math.max(4, (d.count / max) * (h - 4))
          return <rect key={d.date} x={i * (bw + gap)} y={h - bh} width={bw} height={bh} rx={2} fill={d.count ? '#35f27b' : '#26302a'}><title>{`${d.date} : ${d.count}`}</title></rect>
        })}
      </svg>
      <figcaption className="mono mt-2 flex justify-between text-[11px] text-(--color-muted)"><span>{data[0]?.date.slice(5)}</span><span>{total} sur 30 jours</span><span>{data[data.length - 1]?.date.slice(5)}</span></figcaption>
    </figure>
  )
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors ${checked ? 'border-(--color-green) bg-(--color-green)' : 'border-(--color-line) bg-[#1b241f]'} disabled:opacity-50`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full transition-all ${checked ? 'left-[26px] bg-(--color-bg)' : 'left-0.5 bg-(--color-muted)'}`} />
    </button>
  )
}
