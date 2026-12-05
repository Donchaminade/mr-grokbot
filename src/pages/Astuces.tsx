import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import PageHeader from '../components/PageHeader'
import { AstuceCard } from '../components/cards'
import { CATEGORIES, type CategoryId } from '../data/astuces'
import { useAstuces } from '../lib/content'
import { CardGridSkeleton } from '../components/Loader'
import { EXAMPLE_NOTICE } from '../data/site'
import { useHead } from '../lib/seo'
import { breadcrumbLd } from '../lib/schema'

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function Astuces() {
  useHead({
    title: 'Astuces Grok Bot',
    description: 'Astuces pratiques pour utiliser Grok Bot : routines, tri du courrier, agenda, Drive, Notion, Slack, mémoire et pages. Filtrez par thème.',
    path: '/astuces',
    jsonLd: [breadcrumbLd([{ name: 'Accueil', path: '/' }, { name: 'Astuces', path: '/astuces' }])],
  })
  const { data: all, loading, fromApi } = useAstuces()
  const [params, setParams] = useSearchParams()
  const cat = (params.get('cat') ?? '') as CategoryId | ''
  const q = params.get('q') ?? ''
  const update = (next: Record<string, string>) => {
    const p = new URLSearchParams(params)
    Object.entries(next).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)))
    setParams(p, { replace: true })
  }
  const list = useMemo(() => {
    const nq = norm(q.trim())
    return all.filter((a) => (!cat || a.category === cat) && (!nq || norm(`${a.title} ${a.summary} ${a.intro}`).includes(nq)))
  }, [all, cat, q])

  return (
    <>
      <PageHeader eyebrow="astuces" title="Des astuces pour mieux utiliser Grok Bot." intro="Méthodes concrètes, consignes prêtes à copier et pièges à éviter." crumbs={[{ to: '/', label: 'Accueil' }, { label: 'Astuces' }]} />
      <section className="py-14" aria-label="Liste des astuces">
        <div className="container-x">
          {!fromApi && <p className="mono mb-8 rounded-lg border border-(--color-line) bg-(--color-surface) px-4 py-3 text-[12px] leading-relaxed text-(--color-muted)">{EXAMPLE_NOTICE}</p>}
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="field w-full max-w-md">
              <label htmlFor="q">Rechercher une astuce</label>
              <input id="q" type="search" className="input" placeholder="Ex. : mail, routine, Slack…" value={q} onChange={(e) => update({ q: e.target.value })} autoComplete="off" />
            </div>
            <div role="group" aria-label="Filtrer par thème" className="flex flex-wrap gap-2">
              {[{ id: '' as const, label: 'Tout' }, ...CATEGORIES].map((c) => {
                const on = cat === c.id
                return (
                  <button key={c.id} type="button" aria-pressed={on} onClick={() => update({ cat: c.id })}
                    className={`mono min-h-10 rounded-full border px-4 text-[12px] uppercase tracking-[0.1em] transition-colors ${on ? 'border-(--color-green) bg-(--color-green) text-[#04110a]' : 'border-[#3a463f] text-(--color-ink) hover:border-(--color-green) hover:text-(--color-green)'}`}>
                    {c.label}
                  </button>
                )
              })}
            </div>
          </div>
          <h2 className="sr-only">Toutes les astuces</h2>
          {loading ? <div className="mt-8"><CardGridSkeleton /></div> : <>
          <p className="mono mt-8 text-[12px] uppercase tracking-[0.12em] text-(--color-muted)" aria-live="polite">{list.length} astuce{list.length > 1 ? 's' : ''}</p>
          <motion.ul layout className="m-0 mt-6 grid list-none gap-8 p-0 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {list.map((a, i) => (
                <motion.li key={a.slug} layout initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }} transition={{ duration: 0.3 }}>
                  <AstuceCard a={a} tilt={[-1, 0.8, -0.6][i % 3]} />
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
          {list.length === 0 && (
            <div className="mt-10 rounded-xl border border-(--color-line) bg-(--color-surface) p-10 text-center">
              <p className="font-display text-2xl font-bold">Aucune astuce ne correspond.</p>
              <button type="button" className="btn btn-ghost mt-6" onClick={() => setParams({}, { replace: true })}>Réinitialiser les filtres</button>
            </div>
          )}
          </>}
        </div>
      </section>
    </>
  )
}
