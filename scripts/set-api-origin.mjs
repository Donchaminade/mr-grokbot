// Autorise l'origine de l'API dans la CSP de vercel.json (connect-src et img-src pour les images téléversées).
// Usage : node scripts/set-api-origin.mjs https://api.mon-domaine.tld
import { readFileSync, writeFileSync } from 'node:fs'

const raw = process.argv[2]
if (!raw) { console.error('Usage : node scripts/set-api-origin.mjs https://api.mon-domaine.tld'); process.exit(1) }
let origin
try { const u = new URL(raw); if (u.protocol !== 'https:') throw new Error('https obligatoire'); origin = u.origin } catch (e) { console.error(`Origine invalide : ${e.message}`); process.exit(1) }

const file = new URL('../vercel.json', import.meta.url)
const cfg = JSON.parse(readFileSync(file, 'utf8'))
const h = cfg.headers.flatMap((x) => x.headers).find((x) => x.key === 'Content-Security-Policy')
const set = (csp, directive, base) => csp.split('; ').map((d) => (d.startsWith(directive + ' ') ? `${base} ${origin}` : d)).join('; ')
h.value = set(set(h.value, 'connect-src', "connect-src 'self'"), 'img-src', "img-src 'self' data: blob:")
writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n')
console.log(`CSP mise à jour pour l'API ${origin}`)
