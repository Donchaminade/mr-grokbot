import { Link, useParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import RegistrationForm from '../components/RegistrationForm'
import { Pill } from '../components/cards'
import { GrokIcon, Reveal } from '../components/ui'
import { formatDate, formatTime } from '../data/formations'
import { useFormation } from '../lib/content'
import { PageLoader } from '../components/Loader'
import { EXAMPLE_NOTICE } from '../data/site'
import { useHead } from '../lib/seo'
import { courseLd, breadcrumbLd } from '../lib/schema'
import NotFound from './NotFound'

export default function FormationDetail() {
  const { slug = '' } = useParams()
  const { data: f, loading, fromApi } = useFormation(slug)
  useHead(
    f
      ? { title: f.title, description: `${f.summary} ${f.format}, ${f.durationLabel}, niveau ${f.level.toLowerCase()}.`, path: `/formations/${f.slug}`, jsonLd: [courseLd(f), breadcrumbLd([{ name: 'Accueil', path: '/' }, { name: 'Formations', path: '/formations' }, { name: f.title, path: `/formations/${f.slug}` }])] }
      : { title: 'Formation introuvable', description: 'Cette formation n’existe pas.', path: `/formations/${slug}`, noindex: true },
  )
  if (loading) return <PageLoader label="Chargement de la formation" />
  if (!f) return <NotFound />
  return (
    <>
      <PageHeader eyebrow={`formation · ${f.format.toLowerCase()}`} title={f.title} intro={f.description} crumbs={[{ to: '/', label: 'Accueil' }, { to: '/formations', label: 'Formations' }, { label: f.title }]} />
      <div className="container-x grid gap-14 py-16 lg:grid-cols-[1fr_440px]">
        <div>
          {!fromApi && <p className="mono rounded-lg border border-(--color-line) bg-(--color-surface) px-4 py-3 text-[12px] leading-relaxed text-(--color-muted)">{EXAMPLE_NOTICE} Dates, lieu et places sont fictifs.</p>}
          <dl className="mt-8 grid gap-px overflow-hidden rounded-xl border border-(--color-line) bg-(--color-line) sm:grid-cols-2">
            {[
              ['Date', formatDate(f.startISO)],
              ['Horaire', `${formatTime(f.startISO)} – ${formatTime(f.endISO)} (heure de Lomé)`],
              ['Format', f.format],
              ['Lieu', f.location],
              ['Niveau', f.level],
              ['Durée', f.durationLabel],
            ].map(([k, val]) => (
              <div key={k} className="bg-(--color-surface) p-5"><dt className="mono text-[11px] uppercase tracking-[0.14em] text-(--color-muted)">{k}</dt><dd className="m-0 mt-1.5 font-medium">{val}</dd></div>
            ))}
          </dl>

          <h2 className="mt-14 text-3xl">Objectifs</h2>
          <ul className="m-0 mt-6 list-none space-y-3 p-0">
            {f.objectifs.map((o) => <li key={o} className="flex gap-3"><span className="mono text-(--color-green)" aria-hidden="true">&gt;</span><span>{o}</span></li>)}
          </ul>

          <h2 className="mt-14 text-3xl">Programme</h2>
          <ol className="m-0 mt-6 list-none p-0">
            {f.programme.map((p, i) => (
              <Reveal as="li" key={p.title} delay={i * 0.05} className="grid grid-cols-[56px_1fr] gap-4 border-t border-(--color-line) py-6">
                <span className="mono text-2xl font-semibold text-(--color-green)">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h3 className="text-[1.3rem]">{p.title}</h3>
                  <ul className="m-0 mt-3 list-disc space-y-1 pl-5 text-(--color-muted)">{p.items.map((it) => <li key={it}>{it}</li>)}</ul>
                </div>
              </Reveal>
            ))}
          </ol>

          <h2 className="mt-14 text-3xl">Prérequis</h2>
          <ul className="m-0 mt-6 list-none space-y-3 p-0">
            {f.prerequis.map((o) => <li key={o} className="flex gap-3"><span className="mono text-(--color-green)" aria-hidden="true">&gt;</span><span>{o}</span></li>)}
          </ul>

          <h2 className="mt-14 text-3xl">Formateur</h2>
          <div className="mt-6 flex items-center gap-5 rounded-xl bg-(--color-paper) p-6 text-(--color-paper-ink)">
            <GrokIcon name="orange" size={72} />
            <div>
              <p className="font-display text-2xl font-bold">Mr Grokbot</p>
              <p className="mt-1 text-(--color-paper-muted)">Anime les formations et partage ses astuces sur la plateforme.</p>
              <div className="mt-3 flex gap-2"><Pill tone="paper">{f.format}</Pill><Pill tone="paper">{f.level}</Pill></div>
            </div>
          </div>
          <p className="mt-10"><Link to="/formations" className="mono text-[12px] uppercase tracking-[0.12em] text-(--color-green)">← Toutes les formations</Link></p>
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start" aria-label="Inscription"><RegistrationForm f={f} /></aside>
      </div>
    </>
  )
}
