import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, apiConfigured, authBody, setCredentials, ApiError } from './api'

export interface User { id: number; name: string; email: string; role: 'user' | 'admin'; emailVerified: boolean; totpEnabled: boolean; createdAt: string }
export interface PublicSettings { site_name: string; contact_email: string; announcement: string; registrations_open: boolean; signups_open: boolean; newsletter_enabled: boolean }
const DEFAULT_SETTINGS: PublicSettings = { site_name: 'Mr Grokbot', contact_email: '', announcement: '', registrations_open: true, signups_open: true, newsletter_enabled: true }

interface AuthCtx {
  user: User | null
  ready: boolean
  /** true si l'API est configurée ET joignable. */
  online: boolean
  settings: PublicSettings
  login: (email: string, password: string, otp?: string) => Promise<{ needOtp: boolean }>
  register: (d: { name: string; email: string; password: string; acceptTerms: boolean }) => Promise<void>
  logout: () => Promise<void>
  refresh: () => Promise<void>
  setUser: (u: User) => void
}

const Ctx = createContext<AuthCtx | null>(null)
type MeResponse = { user: User | null; csrfToken: string | null; settings: PublicSettings }
type SessionResponse = { user: User; csrfToken: string; token?: string | null }

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null)
  const [ready, setReady] = useState(!apiConfigured)
  const [online, setOnline] = useState(apiConfigured)
  const [settings, setSettings] = useState<PublicSettings>(DEFAULT_SETTINGS)

  const refresh = useCallback(async () => {
    if (!apiConfigured) return
    try {
      const me = await api.get<MeResponse>('/auth/me')
      setUserState(me.user)
      setCredentials({ csrf: me.csrfToken })
      if (!me.user) setCredentials({ token: null })
      setSettings({ ...DEFAULT_SETTINGS, ...me.settings })
      setOnline(true)
    } catch (e) {
      if (e instanceof ApiError && e.isNetwork) setOnline(false)
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  const adopt = (r: SessionResponse) => {
    setCredentials({ token: r.token ?? null, csrf: r.csrfToken })
    setUserState(r.user)
  }

  const value = useMemo<AuthCtx>(() => ({
    user, ready, online, settings,
    async login(email, password, otp) {
      const r = await api.post<SessionResponse & { needOtp?: boolean }>('/auth/login', { email, password, ...(otp ? { otp } : {}), ...authBody() })
      if (r.needOtp) return { needOtp: true }
      adopt(r)
      return { needOtp: false }
    },
    async register(d) { adopt(await api.post<SessionResponse>('/auth/register', { ...d, ...authBody() })) },
    async logout() {
      try { await api.post('/auth/logout') } catch { /* la session locale est supprimée dans tous les cas */ }
      setCredentials({ token: null, csrf: null })
      setUserState(null)
    },
    refresh,
    setUser: setUserState,
  }), [user, ready, online, settings, refresh])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth doit être utilisé dans AuthProvider')
  return c
}
