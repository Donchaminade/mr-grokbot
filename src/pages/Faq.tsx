import PageHeader from '../components/PageHeader'
import { FAQ } from '../data/faq'
import { useHead } from '../lib/seo'
import { faqLd, breadcrumbLd } from '../lib/schema'

export default function Faq() {
  useHead({
    title: 'FAQ',
    description: 'Réponses aux questions fréquentes sur Mr Grokbot : inscriptions, formations, astuces et données conservées.',
    path: '/faq',
    jsonLd: [faqLd(), breadcrumbLd([{ name: 'Accueil', path: '/' }, { name: 'FAQ', path: '/faq' }])],
  })
  return (
    <>
      <PageHeader eyebrow="faq" title="Questions fréquentes" intro="Tout ce qu’il faut savoir avant de s’inscrire." crumbs={[{ to: '/', label: 'Accueil' }, { label: 'FAQ' }]} />
      <section className="py-14"><div className="container-x max-w-3xl">
        {FAQ.map((x) => (
          <details key={x.q} className="group border-b border-(--color-line) py-6">
            <summary className="font-display flex cursor-pointer list-none items-center justify-between gap-6 text-2xl font-semibold [&::-webkit-details-marker]:hidden">
              {x.q}<span className="mono text-(--color-green) transition-transform group-open:rotate-45" aria-hidden="true">+</span>
            </summary>
            <p className="mt-4 text-(--color-muted)">{x.a}</p>
          </details>
        ))}
      </div></section>
    </>
  )
}
