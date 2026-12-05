import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'motion/react'
import { register, useRegistrations, placesLeft, type Registration } from '../lib/storage'
import { validateRegistration, type FormErrors, type FormValues } from '../lib/validate'
import { formatDate, formatTime, type Formation } from '../data/formations'
import { ArrowIcon } from './ui'
import { Places } from './cards'
import { useAuth } from '../lib/auth'
import { api, apiConfigured } from '../lib/api'
import { invalidateContent } from '../lib/content'
import { Alert, Check, Field, Select, SubmitButton, TextArea, fieldErrors } from './forms'

const empty: FormValues = { name: '', email: '', phone: '', level: '', motivation: '', consent: false }

function LocalForm({ f }: { f: Formation }) {
  const regs = useRegistrations()
  const left = placesLeft(f.slug, regs)
  const [v, setV] = useState<FormValues>(empty)
  const [errors, setErrors] = useState<FormErrors>({})
  const [touched, setTouched] = useState<Partial<Record<keyof FormValues, boolean>>>({})
  const [serverError, setServerError] = useState('')
  const [done, setDone] = useState<Registration | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const set = <K extends keyof FormValues>(k: K, val: FormValues[K]) => {
    const next = { ...v, [k]: val }
    setV(next)
    if (touched[k]) setErrors(validateRegistration(next))
  }
  const blur = (k: keyof FormValues) => { setTouched((t) => ({ ...t, [k]: true })); setErrors(validateRegistration(v)) }
  const show = (k: keyof FormValues) => (touched[k] ? errors[k] : undefined)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setServerError('')
    const errs = validateRegistration(v)
    setErrors(errs)
    setTouched({ name: true, email: true, phone: true, level: true, motivation: true, consent: true })
    const first = Object.keys(errs)[0]
    if (first) { formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus(); return }
    const res = register({ formationSlug: f.slug, name: v.name.trim(), email: v.email, phone: v.phone.trim(), level: v.level as Registration['level'], motivation: v.motivation.trim(), consent: true })
    if (res.ok) { setDone(res.registration); return }
    setServerError(res.error === 'full' ? 'Cette formation est complète.' : res.error === 'duplicate' ? 'Cette adresse email est déjà inscrite à cette formation.' : 'Formation introuvable.')
  }

  const err = (k: keyof FormValues) => (show(k) ? `${k}-err` : undefined)
  const Err = ({ k }: { k: keyof FormValues }) => (show(k) ? <p id={`${k}-err`} className="field-error" role="alert">{show(k)}</p> : null)

  return (
    <div id="inscription" className="brackets rounded-xl border border-(--color-line) bg-(--color-surface) p-6 sm:p-8">
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.div key="ok" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="status" aria-live="polite">
            <motion.svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true">
              <motion.circle cx="28" cy="28" r="25" stroke="#35f27b" strokeWidth="3" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6 }} />
              <motion.path d="M17 29.5l7.5 7.5L39 21" stroke="#35f27b" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.5 }} />
            </motion.svg>
            <h2 className="mt-6 text-3xl">Inscription enregistrée</h2>
            <p className="mt-3 text-(--color-muted)">Merci {done.name.split(' ')[0]}, votre place est réservée pour « {f.title} ».</p>
            <dl className="mono mt-6 space-y-2 rounded-lg border border-(--color-line) bg-(--color-bg) p-4 text-[13px]">
              <div className="flex justify-between gap-4"><dt className="text-(--color-muted)">Référence</dt><dd className="m-0 text-(--color-green)">{done.ref}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-(--color-muted)">Date</dt><dd className="m-0 text-right">{formatDate(f.startISO)}, {formatTime(f.startISO)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-(--color-muted)">Email</dt><dd className="m-0 break-all text-right">{done.email}</dd></div>
            </dl>
            <p className="mt-4 text-[14px] text-(--color-muted)">Maquette : l’inscription est conservée dans ce navigateur et aucun email n’est envoyé.</p>
            <div className="mt-6"><Places f={f} /></div>
            <Link to="/mes-inscriptions" className="btn btn-primary mt-7 w-full">Voir mes inscriptions <ArrowIcon /></Link>
          </motion.div>
        ) : (
          <motion.form key="form" ref={formRef} onSubmit={submit} noValidate initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-label={`Inscription à ${f.title}`}>
            <h2 className="text-3xl">S’inscrire</h2>
            <div className="mt-5"><Places f={f} /></div>
            {left === 0 ? (
              <p className="mt-6 rounded-lg border border-(--color-danger) p-4 text-(--color-danger)" role="status">Cette formation est complète. Consultez les autres sessions.</p>
            ) : (
              <div className="mt-7 grid gap-5">
                <div className="field">
                  <label htmlFor="name">Nom complet *</label>
                  <input id="name" name="name" className="input" autoComplete="name" value={v.name} onChange={(e) => set('name', e.target.value)} onBlur={() => blur('name')} aria-invalid={!!show('name')} aria-describedby={err('name')} required />
                  <Err k="name" />
                </div>
                <div className="field">
                  <label htmlFor="email">Email *</label>
                  <input id="email" name="email" type="email" inputMode="email" className="input" autoComplete="email" value={v.email} onChange={(e) => set('email', e.target.value)} onBlur={() => blur('email')} aria-invalid={!!show('email')} aria-describedby={err('email')} required />
                  <Err k="email" />
                </div>
                <div className="field">
                  <label htmlFor="phone">Téléphone (facultatif)</label>
                  <input id="phone" name="phone" type="tel" inputMode="tel" className="input" autoComplete="tel" placeholder="+228 90 00 00 00" value={v.phone} onChange={(e) => set('phone', e.target.value)} onBlur={() => blur('phone')} aria-invalid={!!show('phone')} aria-describedby={err('phone')} />
                  <Err k="phone" />
                </div>
                <div className="field">
                  <label htmlFor="level">Votre niveau *</label>
                  <select id="level" name="level" className="input" value={v.level} onChange={(e) => set('level', e.target.value)} onBlur={() => blur('level')} aria-invalid={!!show('level')} aria-describedby={err('level')} required>
                    <option value="">Choisir…</option>
                    <option>Débutant</option><option>Intermédiaire</option><option>Avancé</option>
                  </select>
                  <Err k="level" />
                </div>
                <div className="field">
                  <label htmlFor="motivation">Motivation *</label>
                  <textarea id="motivation" name="motivation" rows={4} className="input resize-y" placeholder="Ce que vous attendez de cette formation" value={v.motivation} onChange={(e) => set('motivation', e.target.value)} onBlur={() => blur('motivation')} aria-invalid={!!show('motivation')} aria-describedby={err('motivation')} required />
                  <p className="mono mt-1 text-right text-[11px] text-(--color-muted)">{v.motivation.trim().length}/500</p>
                  <Err k="motivation" />
                </div>
                <div>
                  <label className="flex cursor-pointer items-start gap-3 text-[15px] leading-snug">
                    <input type="checkbox" name="consent" className="mt-1 h-5 w-5 shrink-0 accent-[#35f27b]" checked={v.consent} onChange={(e) => set('consent', e.target.checked)} onBlur={() => blur('consent')} aria-invalid={!!show('consent')} aria-describedby={err('consent')} />
                    <span>J’accepte que mes informations soient enregistrées dans ce navigateur pour gérer mon inscription (maquette, aucune donnée envoyée à un serveur). *</span>
                  </label>
                  <Err k="consent" />
                </div>
                {serverError && <p className="field-error rounded-lg border border-(--color-danger) p-3" role="alert">{serverError}</p>}
                <button type="submit" className="btn btn-primary w-full">Confirmer mon inscription <ArrowIcon /></button>
                <p className="text-[13px] text-(--color-muted)">* champs obligatoires</p>
              </div>
            )}
          </motion.form>
        )}
      </AnimatePresence>
      <span className="br-b" />
    </div>
  )
}

interface ServerReg { id: number; ref: string }

function ServerForm({ f }: { f: Formation }) {
  const { user } = useAuth()
  const [v, setV] = useState({ level: '', phone: '', motivation: '', consent: false })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<ServerReg | null>(null)
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError(''); setErrors({})
    const local: Record<string, string> = {}
    if (!v.level) local.level = 'Choisissez votre niveau.'
    if (v.phone.trim() && !/^[0-9+() .-]{6,30}$/.test(v.phone.trim())) local.phone = 'Numéro de téléphone invalide.'
    if (!v.consent) local.consent = 'Le consentement est requis.'
    if (Object.keys(local).length) { setErrors(local); return }
    setBusy(true)
    try {
      const r = await api.post<{ registration: ServerReg }>(`/formations/${encodeURIComponent(f.slug)}/register`, { level: v.level, phone: v.phone.trim() || undefined, motivation: v.motivation.trim() || undefined, consent: true })
      invalidateContent()
      setDone(r.registration)
    } catch (err) {
      const { fields, message } = fieldErrors(err)
      setErrors(fields); setError(Object.keys(fields).length ? '' : message)
    } finally { setBusy(false) }
  }
  return (
    <div id="inscription" className="brackets rounded-xl border border-(--color-line) bg-(--color-surface) p-6 sm:p-8">
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.div key="ok" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} role="status" aria-live="polite">
            <motion.svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true">
              <motion.circle cx="28" cy="28" r="25" stroke="#35f27b" strokeWidth="3" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6 }} />
              <motion.path d="M17 29.5l7.5 7.5L39 21" stroke="#35f27b" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.5 }} />
            </motion.svg>
            <h2 className="mt-6 text-3xl">Inscription confirmée</h2>
            <p className="mt-3 text-(--color-muted)">Merci {user?.name.split(' ')[0]}, votre place est réservée pour « {f.title} ». Un e-mail de confirmation vous est envoyé.</p>
            <dl className="mono mt-6 space-y-2 rounded-lg border border-(--color-line) bg-(--color-bg) p-4 text-[13px]">
              <div className="flex justify-between gap-4"><dt className="text-(--color-muted)">Référence</dt><dd className="m-0 text-(--color-green)">{done.ref}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-(--color-muted)">Date</dt><dd className="m-0 text-right">{formatDate(f.startISO)}, {formatTime(f.startISO)}</dd></div>
            </dl>
            <Link to="/mes-inscriptions" className="btn btn-primary mt-7 w-full">Voir mes inscriptions <ArrowIcon /></Link>
          </motion.div>
        ) : (
          <motion.form key="form" onSubmit={submit} noValidate initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-label={`Inscription à ${f.title}`}>
            <h2 className="text-3xl">S’inscrire</h2>
            <div className="mt-5"><Places f={f} /></div>
            {f.placesLeft === 0 ? (
              <p className="mt-6 rounded-lg border border-(--color-danger) p-4 text-(--color-danger)" role="status">Cette formation est complète. Consultez les autres sessions.</p>
            ) : (
              <div className="mt-7 grid gap-5">
                <p className="mono rounded-lg border border-(--color-line) bg-(--color-bg) p-3 text-[13px] text-(--color-muted)">Inscription au nom de <span className="text-(--color-ink)">{user?.name}</span> ({user?.email})</p>
                <Select label="Votre niveau *" name="level" value={v.level} onChange={(e) => setV({ ...v, level: e.target.value })} error={errors.level} required>
                  <option value="">Choisir…</option><option>Débutant</option><option>Intermédiaire</option><option>Avancé</option>
                </Select>
                <Field label="Téléphone (facultatif)" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+228 90 00 00 00" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} error={errors.phone} />
                <TextArea label="Motivation (facultatif)" name="motivation" rows={4} maxLength={1000} placeholder="Ce que vous attendez de cette formation" value={v.motivation} onChange={(e) => setV({ ...v, motivation: e.target.value })} error={errors.motivation} />
                <Check name="consent" checked={v.consent} onChange={(e) => setV({ ...v, consent: e.target.checked })} error={errors.consent} label="J’accepte que ces informations soient enregistrées pour gérer mon inscription. *" />
                {error && <Alert>{error}</Alert>}
                <SubmitButton busy={busy}>Confirmer mon inscription <ArrowIcon /></SubmitButton>
              </div>
            )}
          </motion.form>
        )}
      </AnimatePresence>
      <span className="br-b" />
    </div>
  )
}

export default function RegistrationForm({ f }: { f: Formation }) {
  const { user, ready, online, settings } = useAuth()
  const loc = useLocation()
  if (!apiConfigured || !online) return <LocalForm f={f} />
  if (!ready) return <div id="inscription" className="rounded-xl border border-(--color-line) bg-(--color-surface) p-8"><div className="h-6 w-40 animate-pulse rounded bg-[#1b241f]" /><div className="mt-6 h-32 animate-pulse rounded bg-[#1b241f]" /></div>
  if (!settings.registrations_open) return <div id="inscription" className="rounded-xl border border-(--color-line) bg-(--color-surface) p-8"><h2 className="text-3xl">Inscriptions fermées</h2><p className="mt-3 text-(--color-muted)">Les inscriptions sont momentanément fermées. Abonnez-vous aux nouveautés pour être prévenu.</p></div>
  if (!user) {
    const next = encodeURIComponent(loc.pathname)
    return (
      <div id="inscription" className="brackets rounded-xl border border-(--color-line) bg-(--color-surface) p-6 sm:p-8">
        <h2 className="text-3xl">S’inscrire</h2>
        <div className="mt-5"><Places f={f} /></div>
        <p className="mt-6 text-(--color-muted)">Connectez-vous ou créez un compte gratuit pour réserver votre place et retrouver vos inscriptions.</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Link to={`/connexion?next=${next}`} className="btn btn-primary">Se connecter</Link>
          <Link to={`/creer-un-compte?next=${next}`} className="btn btn-ghost">Créer un compte</Link>
        </div>
        <span className="br-b" />
      </div>
    )
  }
  return <ServerForm f={f} />
}
