import { useEffect, useState } from 'react'
import { api, apiConfigured } from './api'
import { ASTUCES, type Astuce } from '../data/astuces'
import { FORMATIONS, type Formation } from '../data/formations'

/** Contenu : API si configurée et joignable, sinon contenu de démonstration embarqué (repli gracieux). */
type Entry<T> = { at: number; data: T }
const cache = new Map<string, Entry<unknown>>()
const inflight = new Map<string, Promise<unknown>>()
const TTL = 20_000

async function load<T>(key: string, fetcher: () => Promise<T>, force = false): Promise<T> {
  const hit = cache.get(key) as Entry<T> | undefined
  if (hit && !force && Date.now() - hit.at < TTL) return hit.data
  const p = (inflight.get(key) as Promise<T> | undefined) ?? fetcher().finally(() => inflight.delete(key))
  inflight.set(key, p)
  const data = await p
  cache.set(key, { at: Date.now(), data })
  return data
}

export const invalidateContent = () => cache.clear()

export interface Remote<T> { data: T; loading: boolean; fromApi: boolean; error: boolean }

function useRemote<T>(key: string, fetcher: () => Promise<T>, fallback: T, deps: unknown[] = []): Remote<T> {
  const cached = (cache.get(key) as Entry<T> | undefined)?.data
  const [state, setState] = useState<Remote<T>>(() => ({
    data: cached ?? fallback, loading: apiConfigured && cached === undefined, fromApi: cached !== undefined, error: false,
  }))
  useEffect(() => {
    if (!apiConfigured) { setState({ data: fallback, loading: false, fromApi: false, error: false }); return }
    let alive = true
    load(key, fetcher)
      .then((data) => alive && setState({ data, loading: false, fromApi: true, error: false }))
      .catch(() => alive && setState({ data: fallback, loading: false, fromApi: false, error: true }))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ...deps])
  return state
}

export function useAstuces(): Remote<Astuce[]> {
  return useRemote('astuces', async () => (await api.get<{ items: Astuce[] }>('/astuces')).items, ASTUCES)
}

export function useAstuce(slug: string): Remote<Astuce | null> {
  const fb = ASTUCES.find((a) => a.slug === slug) ?? null
  return useRemote(`astuce:${slug}`, async () => (await api.get<{ item: Astuce }>(`/astuces/${encodeURIComponent(slug)}`)).item, fb)
}

export function useFormations(): Remote<Formation[]> {
  return useRemote('formations', async () => (await api.get<{ items: Formation[] }>('/formations')).items, FORMATIONS)
}

export function useFormation(slug: string): Remote<Formation | null> {
  const fb = FORMATIONS.find((f) => f.slug === slug) ?? null
  return useRemote(`formation:${slug}`, async () => (await api.get<{ item: Formation }>(`/formations/${encodeURIComponent(slug)}`)).item, fb)
}
