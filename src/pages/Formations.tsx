import { useState } from 'react'
import PageHeader from '../components/PageHeader'
import { FormationRow } from '../components/cards'
import { Reveal } from '../components/ui'
import { useFormations } from '../lib/content'
import { RowsSkeleton } from '../components/Loader'
import { EXAMPLE_NOTICE } from '../data/site'
import { useHead } from '../lib/seo'
import { breadcrumbLd, courseLd } from '../lib/schema'

type Fmt = 'Tous' | 'En ligne' | 'Présentiel'

export default function Formations() {
  const { data: all, loading, fromApi } = useFormations()
  useHead({
    title: 'Formations Grok Bot',
    description: 'Formations Grok Bot en ligne ou en présentiel à Lomé : premiers pas, routines, travail d’équipe, Notion et Drive. Inscription en ligne.',
    path: '/formations',
    jsonLd: [breadcrumbLd([{ name: 'Accueil', path: '/' }, { name: 'Formations', path: '/formations' }]), ...all.map(courseLd)],
  })
  const [fmt, setFmt] = useState<Fmt>('Tous')
  const list = all.filter((f) => fmt === 'Tous' || f.format === fmt)
  return (
    <>
      <PageHeader eyebrow="formations" title="Des formations pour passer à la pratique." intro="Sessions courtes, exercices guidés et inscription en ligne." crumbs={[{ to: '/', label: 'Accueil' }, { label: 'Formations' }]} />
      <section className="py-14" aria-label="Liste des formations">
        <div className="container-x">
          {!fromApi && <p className="mono mb-8 rounded-lg border border-(--color-line) bg-(--color-surface) px-4 py-3 text-[12px] leading-relaxed text-(--color-muted)">{EXAMPLE_NOTICE} Les dates, lieux et nombres de places sont fictifs.</p>}
          <div role="group" aria-label="Filtrer par format" className="flex flex-wrap gap-2">
            {(['Tous', 'En ligne', 'Présentiel'] as Fmt[]).map((f) => (
              <button key={f} type="button" aria-pressed={fmt === f} onClick={() => setFmt(f)}
                className={`mono min-h-10 rounded-full border px-4 text-[12px] uppercase tracking-[0.1em] transition-colors ${fmt === f ? 'border-(--color-green) bg-(--color-green) text-[#04110a]' : 'border-[#3a463f] hover:border-(--color-green) hover:text-(--color-green)'}`}>{f}</button>
            ))}
          </div>
          <h2 className="sr-only">Formations disponibles</h2>
          <div className="mt-8 border-t border-(--color-line)">
            {loading ? <RowsSkeleton /> : list.map((f, i) => <Reveal key={f.slug} delay={i * 0.05} y={18}><FormationRow f={f} /></Reveal>)}
            {!loading && list.length === 0 && <p className="py-12 text-(--color-muted)">Aucune formation n’est programmée pour le moment. Abonnez-vous aux nouveautés pour être prévenu.</p>}
          </div>
        </div>
      </section>
    </>
  )
}
