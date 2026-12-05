import { Link } from 'react-router-dom'
import { useHead } from '../lib/seo'
import AsciiBanner from '../components/AsciiBanner'
import { ArrowIcon } from '../components/ui'

export default function NotFound() {
  useHead({ title: 'Page introuvable', description: 'Cette page n’existe pas ou a été déplacée.', path: '/404', noindex: true })
  return (
    <section className="container-x py-24 text-center md:py-32">
      <AsciiBanner text="404" cols={44} maxPx={16} className="mx-auto" />
      <h1 className="mt-10 text-[clamp(2rem,5vw,3.4rem)]">Page introuvable</h1>
      <p className="mx-auto mt-5 max-w-md text-(--color-muted)">La page demandée n’existe pas ou a été déplacée. Retournez à l’accueil ou parcourez les astuces.</p>
      <div className="mt-9 flex flex-wrap justify-center gap-4">
        <Link to="/" className="btn btn-primary">Retour à l’accueil <ArrowIcon /></Link>
        <Link to="/astuces" className="btn btn-ghost">Voir les astuces</Link>
      </div>
    </section>
  )
}
