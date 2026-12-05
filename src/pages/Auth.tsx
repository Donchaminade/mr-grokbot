import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { useHead } from '../lib/seo'
import { useAuth } from '../lib/auth'
import { api, ApiError, apiConfigured } from '../lib/api'
import { Alert, Check, Field, SubmitButton, fieldErrors } from '../components/forms'
import { GrokIcon } from '../components/ui'
import { PageLoader } from '../components/Loader'

/** Redirection post-connexion : uniquement un chemin interne (pas de redirection ouverte). */
export const safeNext = (n: string | null) => (n && /^\/(?!\/)[\w\-./?=&%]*$/.test(n) ? n : '/')

function Shell({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section className="container-x flex min-h-[calc(100vh-4rem)] items-center justify-center py-16">
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="brackets w-full max-w-md rounded-xl border border-(--color-line) bg-(--color-surface) p-7 sm:p-9">
        <GrokIcon name="mark" size={36} className="invert" />
        <h1 className="mt-6 text-[clamp(1.8rem,5vw,2.4rem)]">{title}</h1>
        {intro && <p className="mt-3 text-(--color-muted)">{intro}</p>}
        <div className="mt-7">{children}</div>
        <span className="br-b" />
      </motion.div>
    </section>
  )
}

function Unavailable() {
  return <Alert tone="info">Le service de comptes n’est pas encore raccordé à cette version du site. Le contenu reste consultable en mode démonstration.</Alert>
}

export function Login() {
  useHead({ title: 'Connexion', description: 'Connectez-vous à votre compte Mr Grokbot.', path: '/connexion', noindex: true })
  const { login, user, ready } = useAuth()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [needOtp, setNeedOtp] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const next = safeNext(params.get('next'))
  if (!apiConfigured) return <Shell title="Connexion"><Unavailable /></Shell>
  if (!ready) return <PageLoader />
  if (user) return <Navigate to={user.role === 'admin' && next === '/' ? '/admin' : next} replace />
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError(''); setBusy(true)
    try {
      const r = await login(email.trim(), password, needOtp ? otp : undefined)
      if (r.needOtp) setNeedOtp(true)
      else nav(next, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError && err.status === 429 ? 'Trop de tentatives. Patientez quelques minutes avant de réessayer.' : fieldErrors(err).message)
      if (needOtp) setOtp('')
    } finally { setBusy(false) }
  }
  return (
    <Shell title="Connexion" intro="Retrouvez vos inscriptions et gérez votre compte.">
      <form onSubmit={submit} noValidate className="grid gap-5">
        <Field label="Adresse e-mail" type="email" name="email" autoComplete="username" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} disabled={needOtp} />
        <Field label="Mot de passe" type="password" name="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} disabled={needOtp} />
        {needOtp && <Field label="Code de double authentification" name="otp" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9 ]*" maxLength={7} required autoFocus value={otp} onChange={(e) => setOtp(e.target.value)} hint="Code à 6 chiffres de votre application d’authentification." />}
        {error && <Alert>{error}</Alert>}
        <SubmitButton busy={busy}>{needOtp ? 'Valider le code' : 'Se connecter'}</SubmitButton>
      </form>
      <div className="mt-6 flex flex-wrap justify-between gap-3 text-[14px]">
        <Link to="/mot-de-passe-oublie" className="text-(--color-muted) hover:text-(--color-green)">Mot de passe oublié ?</Link>
        <Link to={`/creer-un-compte${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} className="text-(--color-green)">Créer un compte</Link>
      </div>
    </Shell>
  )
}

export function Signup() {
  useHead({ title: 'Créer un compte', description: 'Créez votre compte Mr Grokbot pour vous inscrire aux formations.', path: '/creer-un-compte', noindex: true })
  const { register, user, ready, settings } = useAuth()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const [f, setF] = useState({ name: '', email: '', password: '', terms: false })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const next = safeNext(params.get('next'))
  if (!apiConfigured) return <Shell title="Créer un compte"><Unavailable /></Shell>
  if (!ready) return <PageLoader />
  if (user) return <Navigate to={next} replace />
  if (!settings.signups_open) return <Shell title="Créer un compte"><Alert tone="info">La création de compte est momentanément fermée.</Alert></Shell>
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError(''); setErrors({})
    const local: Record<string, string> = {}
    if (f.name.trim().length < 2) local.name = 'Indiquez votre nom (2 caractères minimum).'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) local.email = 'Adresse e-mail invalide.'
    if (f.password.length < 10) local.password = 'Au moins 10 caractères.'
    if (!f.terms) local.terms = 'Vous devez accepter les conditions.'
    if (Object.keys(local).length) { setErrors(local); return }
    setBusy(true)
    try {
      await register({ name: f.name.trim(), email: f.email.trim(), password: f.password, acceptTerms: true })
      nav(next, { replace: true })
    } catch (err) {
      const { fields, message } = fieldErrors(err)
      setErrors({ ...fields, ...(fields.acceptTerms ? { terms: fields.acceptTerms } : {}) }); setError(Object.keys(fields).length ? '' : message)
    } finally { setBusy(false) }
  }
  const strength = Math.min(4, (f.password.length >= 10 ? 1 : 0) + (/[A-Z]/.test(f.password) && /[a-z]/.test(f.password) ? 1 : 0) + (/\d/.test(f.password) ? 1 : 0) + (/[^A-Za-z0-9]/.test(f.password) || f.password.length >= 16 ? 1 : 0))
  return (
    <Shell title="Créer un compte" intro="Un compte suffit pour vous inscrire aux formations et suivre vos inscriptions.">
      <form onSubmit={submit} noValidate className="grid gap-5">
        <Field label="Nom complet" name="name" autoComplete="name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} error={errors.name} />
        <Field label="Adresse e-mail" type="email" name="email" autoComplete="email" inputMode="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} error={errors.email} />
        <div>
          <Field label="Mot de passe" type="password" name="password" autoComplete="new-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} error={errors.password} hint="10 caractères minimum. Une phrase de passe longue est idéale." />
          <div className="mt-2 flex gap-1.5" aria-hidden="true">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < strength ? 'bg-(--color-green)' : 'bg-[#26302a]'}`} />)}</div>
        </div>
        <Check name="terms" checked={f.terms} onChange={(e) => setF({ ...f, terms: e.target.checked })} error={errors.terms} label={<>J’accepte que mes informations soient utilisées pour gérer mon compte et mes inscriptions. <Link to="/a-propos" className="text-(--color-green) underline">En savoir plus</Link></>} />
        {error && <Alert>{error}</Alert>}
        <SubmitButton busy={busy}>Créer mon compte</SubmitButton>
      </form>
      <p className="mt-6 text-[14px] text-(--color-muted)">Déjà un compte ? <Link to={`/connexion${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`} className="text-(--color-green)">Se connecter</Link></p>
    </Shell>
  )
}

export function ForgotPassword() {
  useHead({ title: 'Mot de passe oublié', description: 'Recevez un lien pour réinitialiser votre mot de passe.', path: '/mot-de-passe-oublie', noindex: true })
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState('')
  const [error, setError] = useState('')
  if (!apiConfigured) return <Shell title="Mot de passe oublié"><Unavailable /></Shell>
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError(''); setBusy(true)
    try { setDone((await api.post<{ message: string }>('/auth/forgot-password', { email: email.trim() })).message) }
    catch (err) { setError(fieldErrors(err).message) } finally { setBusy(false) }
  }
  return (
    <Shell title="Mot de passe oublié" intro="Indiquez votre adresse e-mail : si un compte existe, vous recevrez un lien valable une heure.">
      {done ? <Alert tone="ok">{done}</Alert> : (
        <form onSubmit={submit} noValidate className="grid gap-5">
          <Field label="Adresse e-mail" type="email" name="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          {error && <Alert>{error}</Alert>}
          <SubmitButton busy={busy}>Envoyer le lien</SubmitButton>
        </form>
      )}
      <p className="mt-6 text-[14px]"><Link to="/connexion" className="text-(--color-green)">Retour à la connexion</Link></p>
    </Shell>
  )
}

export function ResetPassword() {
  useHead({ title: 'Nouveau mot de passe', description: 'Choisissez un nouveau mot de passe.', path: '/reinitialiser-mot-de-passe', noindex: true })
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [fieldError, setFieldError] = useState('')
  if (!apiConfigured) return <Shell title="Nouveau mot de passe"><Unavailable /></Shell>
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError(''); setFieldError(''); setBusy(true)
    try { await api.post('/auth/reset-password', { token, password }); setDone(true) }
    catch (err) { const { fields, message } = fieldErrors(err); setFieldError(fields.password ?? ''); setError(fields.password ? '' : message) } finally { setBusy(false) }
  }
  return (
    <Shell title="Nouveau mot de passe">
      {done ? (<><Alert tone="ok">Mot de passe mis à jour. Toutes vos sessions ont été fermées.</Alert><Link to="/connexion" className="btn btn-primary mt-6 w-full">Se connecter</Link></>) : !token ? <Alert>Lien invalide.</Alert> : (
        <form onSubmit={submit} noValidate className="grid gap-5">
          <Field label="Nouveau mot de passe" type="password" name="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} error={fieldError} hint="10 caractères minimum." />
          {error && <Alert>{error}</Alert>}
          <SubmitButton busy={busy}>Enregistrer</SubmitButton>
        </form>
      )}
    </Shell>
  )
}

/** Page à usage unique : confirme un jeton reçu par e-mail (vérification, newsletter) ou désabonne. */
function TokenAction({ title, endpoint, okText, path, description }: { title: string; endpoint: string; okText: string; path: string; description: string }) {
  useHead({ title, description, path, noindex: true })
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [state, setState] = useState<'idle' | 'busy' | 'ok' | 'error'>(apiConfigured && token ? 'busy' : 'error')
  const [msg, setMsg] = useState('Lien invalide ou service indisponible.')
  const { refresh } = useAuth()
  useEffect(() => {
    if (!apiConfigured || !token) return
    let alive = true
    api.post(endpoint, { token }).then(() => { if (alive) { setState('ok'); void refresh() } }).catch((e) => { if (alive) { setMsg(fieldErrors(e).message); setState('error') } })
    return () => { alive = false }
  }, [endpoint, token, refresh])
  return (
    <Shell title={title}>
      {state === 'busy' ? <p role="status" className="mono text-(--color-muted)">Traitement en cours…</p> : state === 'ok' ? <Alert tone="ok">{okText}</Alert> : <Alert>{msg}</Alert>}
      <Link to="/" className="btn btn-ghost mt-6 w-full">Retour à l’accueil</Link>
    </Shell>
  )
}
export const VerifyEmail = () => <TokenAction title="Vérification de l’e-mail" endpoint="/auth/verify-email" okText="Votre adresse e-mail est confirmée. Merci !" path="/verification-email" description="Confirmation de votre adresse e-mail." />
export const NewsletterConfirm = () => <TokenAction title="Abonnement aux nouveautés" endpoint="/newsletter/confirm" okText="Abonnement confirmé : vous serez prévenu des prochaines nouveautés." path="/newsletter/confirmation" description="Confirmation de votre abonnement aux nouveautés." />
export const NewsletterUnsubscribe = () => <TokenAction title="Désabonnement" endpoint="/newsletter/unsubscribe" okText="Vous êtes désabonné. Vous ne recevrez plus nos e-mails de nouveautés." path="/newsletter/desinscription" description="Désabonnement des nouveautés." />
