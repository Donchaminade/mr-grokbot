import { useState, type FormEvent } from 'react'
import { api, apiConfigured } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Alert, Check, Field, SubmitButton, fieldErrors } from './forms'

/** Abonnement aux nouveautés (double opt-in côté serveur si l'e-mail est configuré). Masqué sans API. */
export default function NewsletterBlock({ compact = false }: { compact?: boolean }) {
  const { settings, online } = useAuth()
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  if (!apiConfigured || !online || !settings.newsletter_enabled) return null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setMsg(null); setErrors({}); setBusy(true)
    try {
      const r = await api.post<{ message: string }>('/newsletter/subscribe', { email: email.trim(), consent, source: compact ? 'footer' : 'accueil' })
      setMsg({ tone: 'ok', text: r.message }); setEmail(''); setConsent(false)
    } catch (err) {
      const { fields, message } = fieldErrors(err)
      setErrors(fields); setMsg({ tone: 'error', text: message })
    } finally { setBusy(false) }
  }

  return (
    <section aria-labelledby={compact ? undefined : 'newsletter-titre'} className={compact ? '' : 'border-t border-(--color-line) py-20'}>
      <div className={compact ? '' : 'container-x grid gap-10 md:grid-cols-[1fr_440px] md:items-center'}>
        <div>
          {compact ? <p className="eyebrow">Nouveautés</p> : <p className="eyebrow">// restez informé</p>}
          {compact
            ? <p className="mt-3 text-[15px] text-(--color-muted)">Recevez un e-mail à chaque nouvelle astuce ou formation.</p>
            : <><h2 id="newsletter-titre" className="mt-4 text-[clamp(1.8rem,4vw,2.8rem)]">Soyez prévenu des nouveautés.</h2>
              <p className="mt-4 max-w-xl text-(--color-muted)">Une nouvelle astuce, une formation qui ouvre : un seul e-mail, sans bruit. Désabonnement en un clic.</p></>}
        </div>
        <form onSubmit={submit} noValidate className="grid gap-4" aria-label="S’abonner aux nouveautés">
          <Field label="Adresse e-mail" type="email" name="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
          <Check name="consent" checked={consent} onChange={(e) => setConsent(e.target.checked)} error={errors.consent} label="J’accepte de recevoir les nouveautés de Mr Grokbot par e-mail. Je peux me désabonner à tout moment." />
          {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
          <SubmitButton busy={busy}>Je m’abonne</SubmitButton>
        </form>
      </div>
    </section>
  )
}
