import { createHmac, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

type Req = IncomingMessage & { body?: unknown }
type Res = ServerResponse & { status: (n: number) => Res; json: (b: unknown) => void }

const TTL_MS = 2 * 60 * 60 * 1000

const safeEqual = (a: string, b: string) => {
  const ba = Buffer.from(a)
  const bb = Buffer.from(b)
  return ba.length === bb.length && timingSafeEqual(ba, bb)
}
const sign = (secret: string, exp: string) => createHmac('sha256', secret).update(`mr-grokbot-admin.${exp}`).digest('base64url')

/**
 * POST { passcode } -> { token }   (le passcode vient de la variable d'environnement ADMIN_PASSCODE)
 * GET  Authorization: Bearer <token> -> { ok: true }
 */
export default function handler(req: Req, res: Res) {
  res.setHeader('Cache-Control', 'no-store')
  const secret = process.env.ADMIN_PASSCODE
  if (!secret) return res.status(503).json({ error: 'Passcode admin non configuré sur ce déploiement.' })

  if (req.method === 'POST') {
    const body = (req.body ?? {}) as { passcode?: unknown }
    const given = typeof body.passcode === 'string' ? body.passcode : ''
    if (!given || !safeEqual(given, secret)) return res.status(401).json({ error: 'Passcode incorrect.' })
    const exp = String(Date.now() + TTL_MS)
    return res.status(200).json({ token: `${exp}.${sign(secret, exp)}`, expiresAt: Number(exp) })
  }

  if (req.method === 'GET') {
    const auth = String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '')
    const [exp, sig] = auth.split('.')
    if (!exp || !sig || Number(exp) < Date.now() || !safeEqual(sig, sign(secret, exp))) {
      return res.status(401).json({ ok: false })
    }
    return res.status(200).json({ ok: true })
  }

  res.setHeader('Allow', 'GET, POST')
  return res.status(405).json({ error: 'Méthode non autorisée.' })
}
