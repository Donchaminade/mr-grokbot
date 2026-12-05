// Serveur statique de test qui applique les en-têtes de vercel.json (CSP incluse) et le repli SPA.
// Usage : node scripts/serve-static.mjs [port] [origineApiAutorisee]
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'

const port = Number(process.argv[2] ?? 4173)
const apiOrigin = process.argv[3]
const root = new URL('../dist/', import.meta.url).pathname
const cfg = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain', '.json': 'application/json', '.webp': 'image/webp' }

const headersFor = (path) => {
  const out = {}
  for (const rule of cfg.headers) {
    if (new RegExp('^' + rule.source.replace(/\(\.\*\)/g, '.*') + '$').test(path)) for (const h of rule.headers) out[h.key] = h.value
  }
  if (out['Content-Security-Policy']) {
    // En test local : pas de mise à niveau https, et l'API (http) est autorisée.
    let csp = out['Content-Security-Policy'].replace('; upgrade-insecure-requests', '')
    if (apiOrigin) csp = csp.replace("connect-src 'self'", `connect-src 'self' ${apiOrigin}`).replace("img-src 'self' data: blob:", `img-src 'self' data: blob: ${apiOrigin}`)
    out['Content-Security-Policy'] = csp
    delete out['Strict-Transport-Security']
  }
  return out
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  let p = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '')
  let file = join(root, p)
  try {
    const s = await stat(file)
    if (s.isDirectory()) file = join(file, 'index.html')
  } catch {
    if (!extname(p)) file = join(root, 'index.html')
  }
  try {
    const body = await readFile(file)
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', ...headersFor(url.pathname) })
    res.end(body)
  } catch {
    res.writeHead(404).end('not found')
  }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`))
