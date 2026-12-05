import type { Registration } from './storage'
import { getFormation } from '../data/formations'

/** Neutralise l'injection de formules tableur (=, +, -, @) et protège les guillemets. */
const cell = (v: string) => {
  let s = String(v ?? '')
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
  return '"' + s.replace(/"/g, '""') + '"'
}

export function registrationsToCsv(items: Registration[]): string {
  const head = ['Référence', 'Formation', 'Nom', 'Email', 'Téléphone', 'Niveau', 'Motivation', 'Consentement', 'Date d’inscription']
  const rows = items.map((r) => [
    r.ref, getFormation(r.formationSlug)?.title ?? r.formationSlug, r.name, r.email, r.phone, r.level,
    r.motivation.replace(/\s+/g, ' '), r.consent ? 'oui' : 'non', r.createdAt,
  ])
  return '\uFEFF' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
}

export function downloadCsv(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
