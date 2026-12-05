import { useSyncExternalStore } from 'react'
import { FORMATIONS } from '../data/formations'

export interface Registration {
  id: string
  ref: string
  formationSlug: string
  name: string
  email: string
  phone: string
  level: 'Débutant' | 'Intermédiaire' | 'Avancé'
  motivation: string
  consent: true
  createdAt: string
}

export interface ContactMessage { id: string; name: string; email: string; message: string; createdAt: string }

/**
 * Couche de persistance de la maquette : localStorage (par navigateur).
 * Les fonctions ci-dessous forment l'interface à remplacer par une base distante (Supabase, KV…) en production.
 */
const KEY = 'mr-grokbot:registrations:v1'
const MSG_KEY = 'mr-grokbot:messages:v1'
const listeners = new Set<() => void>()
let cache: { raw: string | null; value: Registration[] } = { raw: null, value: [] }

const read = (): Registration[] => {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw === cache.raw) return cache.value
    const value = raw ? (JSON.parse(raw) as Registration[]) : []
    cache = { raw, value }
    return value
  } catch {
    return cache.value
  }
}
const write = (items: Registration[]) => {
  const raw = JSON.stringify(items)
  localStorage.setItem(KEY, raw)
  cache = { raw, value: items }
  listeners.forEach((l) => l())
}
const subscribe = (cb: () => void) => {
  listeners.add(cb)
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) cb() }
  window.addEventListener('storage', onStorage)
  return () => { listeners.delete(cb); window.removeEventListener('storage', onStorage) }
}

export const useRegistrations = () => useSyncExternalStore(subscribe, read, () => [])

export const capacityOf = (slug: string) => FORMATIONS.find((f) => f.slug === slug)?.capacity ?? 0
export const placesLeft = (slug: string, regs: Registration[]) =>
  Math.max(0, capacityOf(slug) - regs.filter((r) => r.formationSlug === slug).length)

export type RegisterResult = { ok: true; registration: Registration } | { ok: false; error: 'full' | 'duplicate' | 'unknown' }

const newRef = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return 'MG-' + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

export function register(input: Omit<Registration, 'id' | 'ref' | 'createdAt'>): RegisterResult {
  const items = read()
  if (!FORMATIONS.some((f) => f.slug === input.formationSlug)) return { ok: false, error: 'unknown' }
  if (placesLeft(input.formationSlug, items) <= 0) return { ok: false, error: 'full' }
  const email = input.email.trim().toLowerCase()
  if (items.some((r) => r.formationSlug === input.formationSlug && r.email === email)) return { ok: false, error: 'duplicate' }
  const registration: Registration = { ...input, email, id: crypto.randomUUID(), ref: newRef(), createdAt: new Date().toISOString() }
  write([...items, registration])
  return { ok: true, registration }
}

export const cancelRegistration = (id: string) => write(read().filter((r) => r.id !== id))
export const clearRegistrations = () => write([])

export const saveMessage = (m: Omit<ContactMessage, 'id' | 'createdAt'>) => {
  const list: ContactMessage[] = JSON.parse(localStorage.getItem(MSG_KEY) ?? '[]')
  list.push({ ...m, id: crypto.randomUUID(), createdAt: new Date().toISOString() })
  localStorage.setItem(MSG_KEY, JSON.stringify(list))
}
export const readMessages = (): ContactMessage[] => {
  try { return JSON.parse(localStorage.getItem(MSG_KEY) ?? '[]') } catch { return [] }
}
