import { Link } from 'react-router-dom'
import { Scramble } from './ui'

export default function PageHeader({ eyebrow, title, intro, crumbs }: { eyebrow: string; title: string; intro?: string; crumbs?: { to?: string; label: string }[] }) {
  return (
    <header className="relative border-b border-(--color-line) pb-14 pt-16 md:pt-24">
      <div className="container-x">
        {crumbs && (
          <nav aria-label="Fil d’Ariane" className="mono mb-8 text-[12px] uppercase tracking-[0.12em] text-(--color-muted)">
            <ol className="m-0 flex list-none flex-wrap gap-2 p-0">
              {crumbs.map((c, i) => (
                <li key={c.label} className="flex gap-2">
                  {c.to ? <Link to={c.to} className="hover:text-(--color-green)">{c.label}</Link> : <span aria-current="page" className="text-(--color-ink)">{c.label}</span>}
                  {i < crumbs.length - 1 && <span aria-hidden="true">/</span>}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <p className="eyebrow"><Scramble text={`// ${eyebrow}`} /></p>
        <h1 className="mt-4 max-w-4xl text-[clamp(2.4rem,6.5vw,5rem)]"><Scramble text={title} delay={150} block /></h1>
        {intro && <p className="mt-6 max-w-2xl text-[1.1rem] text-(--color-muted)">{intro}</p>}
      </div>
    </header>
  )
}
