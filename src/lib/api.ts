/**
 * Client de l'API (PHP). Configuré au build par VITE_API_URL (ex. https://api.mon-domaine.tld).
 * Sans cette variable, le site fonctionne en mode démonstration autonome (contenu embarqué, inscriptions locales).
 * Authentification : jeton Bearer (défaut, fonctionne même quand le site et l'API sont sur des domaines différents,
 * Safari/iOS inclus) ou cookie httpOnly + CSRF (VITE_AUTH_MODE=cookie, si l'API est sur le même site que le front).
 */
const env = (import.meta as unknown as { env: Record<string, string | undefined> }).env
export const API_URL = (env.VITE_API_URL ?? '').trim().replace(/\/$/, '')
export const apiConfigured = API_URL !== ''
export const authMode: 'token' | 'cookie' = env.VITE_AUTH_MODE === 'cookie' ? 'cookie' : 'token'

export class ApiError extends Error {
  status: number
  code: string
  fields: Record<string, string>
  retryAfter?: number
  constructor(status: number, code: string, message: string, fields: Record<string, string> = {}, retryAfter?: number) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
    this.retryAfter = retryAfter
  }
  get isNetwork() { return this.status === 0 }
}

const TOKEN_KEY = 'mg:token'
let token: string | null = null
let csrf: string | null = null
try { token = localStorage.getItem(TOKEN_KEY) } catch { /* stockage indisponible */ }

export function setCredentials(c: { token?: string | null; csrf?: string | null }) {
  if ('token' in c) {
    token = c.token ?? null
    try { token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY) } catch { /* ignore */ }
  }
  if ('csrf' in c) csrf = c.csrf ?? null
}
export const hasToken = () => token !== null

type Opts = { signal?: AbortSignal; raw?: boolean }

/** Compteur de requêtes en cours (alimente la barre de progression globale). */
let pending = 0
const watchers = new Set<(n: number) => void>()
export const subscribePending = (cb: (n: number) => void) => { watchers.add(cb); return () => { watchers.delete(cb) } }
const track = (d: number) => { pending += d; watchers.forEach((w) => w(pending)) }

async function request<T>(method: string, path: string, body?: unknown, opts: Opts = {}): Promise<T> {
  track(1)
  try { return await doRequest<T>(method, path, body, opts) } finally { track(-1) }
}

async function doRequest<T>(method: string, path: string, body?: unknown, opts: Opts = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  let payload: BodyInit | undefined
  if (body instanceof FormData) payload = body
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body) }
  if (authMode === 'token' && token) headers.Authorization = `Bearer ${token}`
  if (authMode === 'cookie' && csrf && method !== 'GET') headers['X-CSRF-Token'] = csrf
  let res: Response
  try {
    res = await fetch(API_URL + path, { method, headers, body: payload, credentials: authMode === 'cookie' ? 'include' : 'omit', signal: opts.signal })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError(0, 'network', 'Le service est momentanément injoignable. Vérifiez votre connexion puis réessayez.')
  }
  if (opts.raw) {
    if (!res.ok) throw new ApiError(res.status, 'error', 'Téléchargement impossible.')
    return (await res.blob()) as T
  }
  if (res.status === 204) return undefined as T
  let data: Record<string, unknown> = {}
  try { data = await res.json() } catch { /* corps vide ou non JSON */ }
  if (!res.ok) {
    throw new ApiError(res.status, String(data.error ?? 'error'), String(data.message ?? 'Une erreur est survenue.'), (data.fields as Record<string, string>) ?? {}, typeof data.retryAfter === 'number' ? data.retryAfter : undefined)
  }
  return data as T
}

export const api = {
  get: <T>(p: string, o?: Opts) => request<T>('GET', p, undefined, o),
  post: <T>(p: string, b?: unknown, o?: Opts) => request<T>('POST', p, b ?? {}, o),
  put: <T>(p: string, b: unknown) => request<T>('PUT', p, b),
  patch: <T>(p: string, b: unknown) => request<T>('PATCH', p, b),
  del: <T = void>(p: string, b?: unknown) => request<T>('DELETE', p, b),
  upload: <T>(p: string, form: FormData) => request<T>('POST', p, form),
  /** Télécharge un fichier protégé (export CSV) avec l'authentification courante. */
  async download(path: string, filename: string) {
    const blob = await request<Blob>('GET', path, undefined, { raw: true })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  },
}

export const authBody = () => (authMode === 'token' ? { tokenMode: true } : {})
