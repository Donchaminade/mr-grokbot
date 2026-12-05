import { useState, type FormEvent } from 'react'
import PageHeader from '../components/PageHeader'
import { GrokIcon, Reveal, ArrowIcon } from '../components/ui'
import { saveMessage } from '../lib/storage'
import { validateContact } from '../lib/validate'
import { useHead } from '../lib/seo'
import { organizationLd, breadcrumbLd } from '../lib/schema'
import { AUTHOR_URL, REPO_URL } from '../data/site'

const VALUES = [
  { icon: 'orange' as const, title: 'Concret', text: 'Chaque astuce part d’un besoin réel et donne la consigne exacte à utiliser.' },
  { icon: 'teal' as const, title: 'Prudent', text: 'On garde la main : brouillons relus, validation avant tout envoi, pas de promesses de résultat.' },
  { icon: 'drop_bleue' as const, title: 'Accessible', text: 'Des formations courtes, en ligne ou en présentiel, pour tous les niveaux.' },
]

export default function About() {
  useHead({
    title: 'À propos et contact',
    description: 'Mr Grokbot partage des astuces et anime des formations pour utiliser Grok Bot au quotidien. Contactez-nous.',
    path: '/a-propos',
    jsonLd: [organizationLd(), breadcrumbLd([{ name: 'Accueil', path: '/' }, { name: 'À propos', path: '/a-propos' }])],
  })
  const [v, setV] = useState({ name: '', email: '', message: '' })
  const [errs, setErrs] = useState<ReturnType<typeof validateContact>>({})
  const [sent, setSent] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const er = validateContact(v)
    setErrs(er)
    if (Object.keys(er).length) return
    saveMessage({ name: v.name.trim(), email: v.email.trim(), message: v.message.trim() })
    setSent(true)
  }
  return (
    <>
      <PageHeader eyebrow="à propos" title="Mr Grokbot, astuces et formations." intro="Une plateforme pour apprendre à travailler avec Grok Bot, pas à pas." crumbs={[{ to: '/', label: 'Accueil' }, { label: 'À propos' }]} />
      <section className="py-16" aria-labelledby="mission">
        <div className="container-x grid gap-12 lg:grid-cols-[1fr_1fr]">
          <div>
            <h2 id="mission" className="text-3xl">Notre approche</h2>
            <p className="mt-5 text-[1.05rem] text-(--color-muted)">Mr Grokbot rassemble des astuces simples et des formations pratiques pour utiliser Grok Bot dans le travail de tous les jours : courrier, agenda, documents, notes, équipes et routines.</p>
            <p className="mt-4 text-[1.05rem] text-(--color-muted)">Les contenus de cette maquette sont des exemples. Ils seront remplacés par les contenus définitifs lors de la mise en ligne.</p>
          </div>
          <ul className="m-0 grid list-none gap-4 p-0">
            {VALUES.map((x, i) => (
              <Reveal as="li" key={x.title} delay={i * 0.07} className="flex items-start gap-5 rounded-xl border border-(--color-line) bg-(--color-surface) p-6">
                <GrokIcon name={x.icon} size={52} />
                <div><h3 className="text-2xl">{x.title}</h3><p className="mt-1 text-(--color-muted)">{x.text}</p></div>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>
      <section id="contact" className="border-t border-(--color-line) py-16" aria-labelledby="contact-title">
        <div className="container-x grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 id="contact-title" className="text-3xl">Contact</h2>
            <p className="mt-5 text-(--color-muted)">Une question sur une formation ou une astuce ? Écrivez-nous. Dans cette maquette, le message est conservé dans votre navigateur et visible dans l’espace d’administration.</p>
            <p className="mt-6 text-[15px] text-(--color-muted)">Le projet est open source : <a className="text-(--color-green) underline underline-offset-4" href={REPO_URL} target="_blank" rel="noopener noreferrer">dépôt GitHub</a> · <a className="text-(--color-green) underline underline-offset-4" href={AUTHOR_URL} target="_blank" rel="noopener noreferrer">auteur</a>.</p>
          </div>
          {sent ? (
            <div className="rounded-xl border border-(--color-green) p-8" role="status"><p className="font-display text-2xl font-bold">Message enregistré.</p><p className="mt-2 text-(--color-muted)">Merci, votre message a été conservé dans cette maquette.</p></div>
          ) : (
            <form onSubmit={submit} noValidate className="grid gap-5 rounded-xl border border-(--color-line) bg-(--color-surface) p-6 sm:p-8" aria-label="Formulaire de contact">
              {(['name', 'email'] as const).map((k) => (
                <div key={k} className="field">
                  <label htmlFor={`c-${k}`}>{k === 'name' ? 'Nom *' : 'Email *'}</label>
                  <input id={`c-${k}`} className="input" type={k === 'email' ? 'email' : 'text'} autoComplete={k === 'email' ? 'email' : 'name'} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} aria-invalid={!!errs[k]} aria-describedby={errs[k] ? `c-${k}-err` : undefined} />
                  {errs[k] && <p id={`c-${k}-err`} className="field-error" role="alert">{errs[k]}</p>}
                </div>
              ))}
              <div className="field">
                <label htmlFor="c-message">Message *</label>
                <textarea id="c-message" rows={5} className="input resize-y" value={v.message} onChange={(e) => setV({ ...v, message: e.target.value })} aria-invalid={!!errs.message} aria-describedby={errs.message ? 'c-message-err' : undefined} />
                {errs.message && <p id="c-message-err" className="field-error" role="alert">{errs.message}</p>}
              </div>
              <button type="submit" className="btn btn-primary justify-self-start">Envoyer <ArrowIcon /></button>
            </form>
          )}
        </div>
      </section>
    </>
  )
}
