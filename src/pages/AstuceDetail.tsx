import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { Reveal, GrokIcon, ArrowIcon } from '../components/ui'
import { CATEGORY_ICON, Pill } from '../components/cards'
import { categoryLabel } from '../data/astuces'
import { useAstuce, useAstuces } from '../lib/content'
import { PageLoader } from '../components/Loader'
import { EXAMPLE_NOTICE } from '../data/site'
import { useHead } from '../lib/seo'
import { articleLd, breadcrumbLd } from '../lib/schema'
import NotFound from './NotFound'

export default function AstuceDetail() {
  const { slug = '' } = useParams()
  const { data: a, loading, fromApi } = useAstuce(slug)
  const { data: all } = useAstuces()
  const [copied, setCopied] = useState(false)
  useHead(
    a
      ? { title: a.title, description: a.summary, path: `/astuces/${a.slug}`, type: 'article', jsonLd: [articleLd(a), breadcrumbLd([{ name: 'Accueil', path: '/' }, { name: 'Astuces', path: '/astuces' }, { name: a.title, path: `/astuces/${a.slug}` }])] }
      : { title: 'Astuce introuvable', description: 'Cette astuce n’existe pas.', path: `/astuces/${slug}`, noindex: true },
  )
  if (loading) return <PageLoader label="Chargement de l’astuce" />
  if (!a) return <NotFound />
  const related = a.related.map((s) => all.find((x) => x.slug === s)).filter(Boolean) as typeof all
  const copy = async () => {
    try { await navigator.clipboard.writeText(a.prompt); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* ignore */ }
  }
  const icon = CATEGORY_ICON[a.category]

  return (
    <>
      <PageHeader eyebrow={categoryLabel(a.category)} title={a.title} intro={a.summary} crumbs={[{ to: '/', label: 'Accueil' }, { to: '/astuces', label: 'Astuces' }, { label: categoryLabel(a.category) }]} />
      <div className="container-x grid gap-14 py-16 lg:grid-cols-[1fr_320px]">
        <article>
          {!fromApi && <p className="mono rounded-lg border border-(--color-line) bg-(--color-surface) px-4 py-3 text-[12px] leading-relaxed text-(--color-muted)">{EXAMPLE_NOTICE}</p>}
          {a.coverUrl && <img src={a.coverUrl} alt="" width={960} height={540} loading="lazy" decoding="async" className="mt-8 aspect-video w-full rounded-xl border border-(--color-line) object-cover" />}
          <p className="mt-8 text-[1.15rem] leading-relaxed">{a.intro}</p>

          <h2 className="mt-14 text-3xl">La méthode, pas à pas</h2>
          <ol className="m-0 mt-8 list-none space-y-0 p-0">
            {a.steps.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 0.05} className="grid grid-cols-[56px_1fr] gap-4 border-t border-(--color-line) py-6">
                <span className="mono text-2xl font-semibold text-(--color-green)">{String(i + 1).padStart(2, '0')}</span>
                <div><h3 className="text-[1.3rem]">{s.title}</h3><p className="mt-2 text-(--color-muted)">{s.text}</p></div>
              </Reveal>
            ))}
          </ol>

          <h2 className="mt-14 text-3xl">Consigne à copier</h2>
          <figure className="brackets m-0 mt-6">
            <div className="rounded-xl border border-(--color-line) bg-(--color-surface)">
              <div className="flex items-center justify-between border-b border-(--color-line) px-4 py-2.5">
                <figcaption className="mono text-[11px] uppercase tracking-[0.14em] text-(--color-muted)">Exemple de consigne</figcaption>
                <button type="button" onClick={copy} className="mono min-h-9 rounded-full border border-[#3a463f] px-4 text-[11px] uppercase tracking-[0.1em] hover:border-(--color-green) hover:text-(--color-green)" aria-live="polite">{copied ? 'Copié ✔' : 'Copier'}</button>
              </div>
              <pre className="mono m-0 whitespace-pre-wrap px-5 py-5 text-[14px] leading-relaxed text-(--color-green)"><span aria-hidden="true">$ </span>{a.prompt}</pre>
            </div>
            <span className="br-b" />
          </figure>

          <aside className="mt-12 rounded-xl bg-(--color-paper) p-6 text-(--color-paper-ink)" aria-label="Piège à éviter">
            <p className="eyebrow !text-[#0b6b35]">// piège à éviter</p>
            <p className="mt-3 text-[1.05rem]">{a.pitfall}</p>
          </aside>
        </article>

        <aside className="lg:sticky lg:top-24 lg:self-start" aria-label="Informations">
          <div className="rounded-xl border border-(--color-line) bg-(--color-surface) p-6">
            <GrokIcon name={icon} size={72} />
            <dl className="mono m-0 mt-6 space-y-3 text-[13px]">
              <div className="flex justify-between gap-4"><dt className="text-(--color-muted)">Thème</dt><dd className="m-0">{categoryLabel(a.category)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-(--color-muted)">Niveau</dt><dd className="m-0">{a.level}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-(--color-muted)">Lecture</dt><dd className="m-0">{a.minutes} min</dd></div>
            </dl>
            <Link to="/formations" className="btn btn-primary mt-7 w-full">Voir les formations <ArrowIcon /></Link>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="border-t border-(--color-line) py-16" aria-labelledby="liees">
          <div className="container-x">
            <h2 id="liees" className="text-3xl">À lire ensuite</h2>
            <ul className="m-0 mt-8 grid list-none gap-5 p-0 md:grid-cols-2">
              {related.map((r) => (
                <li key={r.slug}>
                  <Link to={`/astuces/${r.slug}`} className="block rounded-xl border border-(--color-line) bg-(--color-surface) p-6 transition-colors hover:border-(--color-green)">
                    <Pill>{categoryLabel(r.category)}</Pill>
                    <p className="font-display mt-4 text-2xl font-bold leading-tight">{r.title}</p>
                    <p className="mt-2 text-(--color-muted)">{r.summary}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  )
}
