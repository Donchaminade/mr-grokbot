export interface FormValues { name: string; email: string; phone: string; level: string; motivation: string; consent: boolean }
export type FormErrors = Partial<Record<keyof FormValues, string>>

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE = /^\+?[0-9][0-9\s().-]{6,17}$/

export function validateRegistration(v: FormValues): FormErrors {
  const e: FormErrors = {}
  const name = v.name.trim()
  if (name.length < 2) e.name = 'Indiquez votre nom (2 caractères minimum).'
  else if (name.length > 80) e.name = '80 caractères maximum.'
  if (!v.email.trim()) e.email = 'Indiquez votre adresse email.'
  else if (!EMAIL.test(v.email.trim())) e.email = 'Adresse email invalide (exemple : nom@domaine.com).'
  if (v.phone.trim() && !PHONE.test(v.phone.trim())) e.phone = 'Numéro invalide (exemple : +228 90 00 00 00).'
  if (!['Débutant', 'Intermédiaire', 'Avancé'].includes(v.level)) e.level = 'Choisissez votre niveau.'
  const m = v.motivation.trim()
  if (m.length < 20) e.motivation = `Décrivez votre motivation en 20 caractères minimum (${m.length}/20).`
  else if (m.length > 500) e.motivation = '500 caractères maximum.'
  if (!v.consent) e.consent = 'Votre consentement est nécessaire pour enregistrer l’inscription.'
  return e
}

export function validateContact(v: { name: string; email: string; message: string }) {
  const e: Partial<Record<'name' | 'email' | 'message', string>> = {}
  if (v.name.trim().length < 2) e.name = 'Indiquez votre nom.'
  if (!EMAIL.test(v.email.trim())) e.email = 'Adresse email invalide.'
  if (v.message.trim().length < 10) e.message = 'Votre message est trop court (10 caractères minimum).'
  return e
}
