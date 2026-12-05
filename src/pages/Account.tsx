import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { Alert, Field, SubmitButton, fieldErrors } from '../components/forms'
import { PageLoader } from '../components/Loader'
import { useHead } from '../lib/seo'
import { useAuth } from '../lib/auth'
import { api, apiConfigured } from '../lib/api'

function Card({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="rounded-xl border border-(--color-line) bg-(--color-surface) p-6 sm:p-8">
      <h2 id={`${id}-t`} className="text-2xl">{title}</h2>
      <div className="mt-6">{children}</div>
    </section>
  )
}

function Profile() {
  const { user, setUser } = useAuth()
  const [name, setName] = useState(user?.name ?? '')
  const [msg, setMsg] = useState<{ t: 'ok' | 'error'; m: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    try { const r = await api.patch<{ user: NonNullable<typeof user> }>('/auth/profile', { name: name.trim() }); setUser(r.user); setMsg({ t: 'ok', m: 'Profil mis à jour.' }) }
    catch (err) { setMsg({ t: 'error', m: fieldErrors(err).message }) } finally { setBusy(false) }
  }
  const resend = async () => {
    try { await api.post('/auth/resend-verification'); setMsg({ t: 'ok', m: 'E-mail de vérification envoyé.' }) } catch (err) { setMsg({ t: 'error', m: fieldErrors(err).message }) }
  }
  return (
    <Card title="Profil" id="profil">
      <form onSubmit={save} className="grid max-w-md gap-5" noValidate>
        <Field label="Nom complet" name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        <Field label="Adresse e-mail" value={user?.email ?? ''} readOnly disabled hint={user?.emailVerified ? 'Adresse vérifiée.' : 'Adresse non vérifiée.'} />
        {!user?.emailVerified && <button type="button" className="btn btn-ghost w-fit" onClick={() => void resend()}>Renvoyer l’e-mail de vérification</button>}
        {msg && <Alert tone={msg.t}>{msg.m}</Alert>}
        <SubmitButton busy={busy} className="sm:w-fit">Enregistrer</SubmitButton>
      </form>
    </Card>
  )
}

function Password() {
  const [f, setF] = useState({ currentPassword: '', newPassword: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState<{ t: 'ok' | 'error'; m: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null); setErrors({})
    try { await api.post('/auth/change-password', f); setF({ currentPassword: '', newPassword: '' }); setMsg({ t: 'ok', m: 'Mot de passe modifié. Vos autres sessions ont été fermées.' }) }
    catch (err) { const { fields, message } = fieldErrors(err); setErrors(fields); setMsg(Object.keys(fields).length ? null : { t: 'error', m: message }) } finally { setBusy(false) }
  }
  return (
    <Card title="Mot de passe" id="mot-de-passe">
      <form onSubmit={save} className="grid max-w-md gap-5" noValidate>
        <Field label="Mot de passe actuel" type="password" name="current" autoComplete="current-password" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} error={errors.currentPassword} />
        <Field label="Nouveau mot de passe" type="password" name="new" autoComplete="new-password" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} error={errors.newPassword} hint="10 caractères minimum." />
        {msg && <Alert tone={msg.t}>{msg.m}</Alert>}
        <SubmitButton busy={busy} className="sm:w-fit">Modifier</SubmitButton>
      </form>
    </Card>
  )
}

function TwoFactor() {
  const { user, refresh } = useAuth()
  const [setup, setSetup] = useState<{ secret: string; otpauthUri: string } | null>(null)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<{ t: 'ok' | 'error'; m: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const start = async () => {
    setMsg(null); setBusy(true)
    try { setSetup(await api.post<{ secret: string; otpauthUri: string }>('/auth/2fa/setup')) } catch (err) { setMsg({ t: 'error', m: fieldErrors(err).message }) } finally { setBusy(false) }
  }
  const enable = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    try { await api.post('/auth/2fa/enable', { code }); setSetup(null); setCode(''); await refresh(); setMsg({ t: 'ok', m: 'Double authentification activée.' }) }
    catch (err) { setMsg({ t: 'error', m: fieldErrors(err).message }) } finally { setBusy(false) }
  }
  const disable = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    try { await api.post('/auth/2fa/disable', { password, code }); setPassword(''); setCode(''); await refresh(); setMsg({ t: 'ok', m: 'Double authentification désactivée.' }) }
    catch (err) { setMsg({ t: 'error', m: fieldErrors(err).message }) } finally { setBusy(false) }
  }
  return (
    <Card title="Double authentification" id="2fa">
      <p className="max-w-xl text-(--color-muted)">Ajoutez un code à usage unique (application d’authentification) à votre connexion.{user?.role === 'admin' && ' Fortement recommandé pour un compte administrateur.'}</p>
      <div className="mt-6 grid max-w-md gap-5">
        {user?.totpEnabled ? (
          <form onSubmit={disable} className="grid gap-5" noValidate>
            <p className="mono text-[13px] text-(--color-green)">Statut : activée</p>
            <Field label="Mot de passe" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <Field label="Code à 6 chiffres" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} />
            <SubmitButton busy={busy} className="sm:w-fit">Désactiver</SubmitButton>
          </form>
        ) : setup ? (
          <form onSubmit={enable} className="grid gap-5" noValidate>
            <p className="text-[15px]">Dans votre application, ajoutez un compte avec cette clé (type : temporel, 6 chiffres, 30 s) :</p>
            <code className="mono block break-all rounded-lg border border-(--color-line) bg-(--color-bg) p-3 text-[14px] tracking-widest text-(--color-green)">{setup.secret}</code>
            <a href={setup.otpauthUri} className="text-[14px] text-(--color-green) underline">Ouvrir dans l’application (mobile)</a>
            <Field label="Code à 6 chiffres" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} />
            <SubmitButton busy={busy} className="sm:w-fit">Activer</SubmitButton>
          </form>
        ) : (
          <button type="button" className="btn btn-ghost w-fit" onClick={() => void start()} disabled={busy}>Configurer</button>
        )}
        {msg && <Alert tone={msg.t}>{msg.m}</Alert>}
      </div>
    </Card>
  )
}

function Danger() {
  const { logout } = useAuth()
  const nav = useNavigate()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const del = async (e: FormEvent) => {
    e.preventDefault()
    if (!window.confirm('Supprimer définitivement votre compte et vos inscriptions ?')) return
    setBusy(true); setError('')
    try { await api.del('/auth/account', { password }); await logout(); nav('/', { replace: true }) } catch (err) { setError(fieldErrors(err).message) } finally { setBusy(false) }
  }
  return (
    <Card title="Supprimer mon compte" id="suppression">
      <form onSubmit={del} className="grid max-w-md gap-5" noValidate>
        <p className="text-(--color-muted)">Action irréversible : votre compte, vos sessions et vos inscriptions sont supprimés.</p>
        <Field label="Mot de passe" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <Alert>{error}</Alert>}
        <button type="submit" disabled={busy || !password} className="btn btn-ghost w-fit !border-(--color-danger) !text-(--color-danger) disabled:opacity-50">Supprimer mon compte</button>
      </form>
    </Card>
  )
}

export default function Account() {
  useHead({ title: 'Mon compte', description: 'Gérez votre profil et votre sécurité.', path: '/compte', noindex: true })
  const { user, ready, logout } = useAuth()
  if (!apiConfigured) return <Navigate to="/" replace />
  if (!ready) return <PageLoader />
  if (!user) return <Navigate to="/connexion?next=/compte" replace />
  return (
    <>
      <PageHeader eyebrow="mon espace" title="Mon compte" intro={`Connecté en tant que ${user.email}.`} crumbs={[{ to: '/', label: 'Accueil' }, { label: 'Mon compte' }]} />
      <div className="container-x grid gap-8 py-14">
        <div className="flex flex-wrap gap-3">
          <Link to="/mes-inscriptions" className="btn btn-ghost">Mes inscriptions</Link>
          {user.role === 'admin' && <Link to="/admin" className="btn btn-ghost">Administration</Link>}
          <button type="button" className="btn btn-ghost" onClick={() => void logout()}>Se déconnecter</button>
        </div>
        <Profile /><Password /><TwoFactor /><Danger />
      </div>
    </>
  )
}
