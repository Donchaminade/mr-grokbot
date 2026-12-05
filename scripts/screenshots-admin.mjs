// Captures de l'administration et des pages de compte (API locale requise, voir README).
// Usage : ADMIN_EMAIL=… ADMIN_PASSWORD=… node scripts/screenshots-admin.mjs http://localhost:4173 docs/screenshots
import puppeteer from 'puppeteer-core'
const BASE = (process.argv[2] ?? 'http://localhost:4173').replace(/\/$/, '')
const OUT = process.argv[3] ?? 'docs/screenshots'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] })
const p = await b.newPage()
await p.evaluateOnNewDocument(() => { try { sessionStorage.setItem('mg-intro', '1') } catch {} })
await p.setViewport({ width: 1440, height: 900 })
const shot = async (path, name, full = false) => { await p.goto(BASE + path, { waitUntil: 'networkidle0' }); await sleep(1800); await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full }); console.log(name) }
await shot('/connexion', 'desktop-13-connexion')
await shot('/creer-un-compte', 'desktop-14-creer-un-compte')
await p.goto(BASE + '/connexion?next=/admin', { waitUntil: 'networkidle0' })
await p.type('input[name=email]', process.env.ADMIN_EMAIL)
await p.type('input[name=password]', process.env.ADMIN_PASSWORD)
await p.keyboard.press('Enter')
await sleep(2500)
await shot('/admin', 'desktop-15-admin-tableau-de-bord')
await shot('/admin/utilisateurs', 'desktop-16-admin-utilisateurs')
await shot('/admin/audit', 'desktop-17-admin-audit')
await shot('/admin/formations', 'desktop-18-admin-formations')
await shot('/admin/parametres', 'desktop-19-admin-parametres')
await p.setViewport({ width: 390, height: 844, isMobile: true })
await shot('/admin', 'mobile-05-admin')
await b.close()
