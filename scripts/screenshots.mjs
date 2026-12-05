// Captures d'écran (desktop 1440×900 et mobile 390×844) avec Chrome headless + puppeteer-core.
// Usage : node scripts/screenshots.mjs [baseUrl] [outDir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const BASE = (process.argv[2] ?? 'http://127.0.0.1:5173').replace(/\/$/, '')
const OUT = process.argv[3] ?? 'docs/screenshots'
mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] })

async function page(w, h) {
  const p = await browser.newPage()
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 500, hasTouch: w < 500 })
  await p.evaluateOnNewDocument(() => { try { sessionStorage.setItem('mg-intro', '1') } catch {} })
  return p
}
const scrollTo = async (p, sel, offset = -90) => {
  await p.evaluate((s, o) => { const el = document.querySelector(s); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + o) }, sel, offset)
  await sleep(1600)
}
const overflow = async (p, label) => {
  const o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }))
  console.log(label, 'scrollWidth', o.sw, 'clientWidth', o.cw, o.sw > o.cw ? 'DÉBORDEMENT' : 'ok')
}

// ---------- Desktop ----------
let p = await page(1440, 900)
await p.goto(BASE + '/', { waitUntil: 'networkidle0' })
await sleep(4500)
await p.screenshot({ path: `${OUT}/desktop-01-accueil-hero-code-rain.png` })
await overflow(p, 'desktop accueil')
await scrollTo(p, '#capacites', -150)
await p.screenshot({ path: `${OUT}/desktop-02-capacites-icones.png` })
await scrollTo(p, '#a-la-une', -150)
await p.screenshot({ path: `${OUT}/desktop-03-astuces-a-la-une.png` })
await p.goto(BASE + '/astuces', { waitUntil: 'networkidle0' }); await sleep(1500)
await scrollTo(p, '#q', -170)
await p.screenshot({ path: `${OUT}/desktop-04-astuces-liste.png` })
await p.goto(BASE + '/astuces/brief-du-matin-avec-une-routine', { waitUntil: 'networkidle0' }); await sleep(1500)
await p.screenshot({ path: `${OUT}/desktop-05-astuce-detail.png` })
await overflow(p, 'desktop astuce')
await p.goto(BASE + '/formations/automatiser-avec-les-routines', { waitUntil: 'networkidle0' }); await sleep(2000)
await p.screenshot({ path: `${OUT}/desktop-06-formation-detail.png` })
// inscription (données de test)
await p.evaluate(() => localStorage.removeItem('mr-grokbot:registrations:v1'))
await p.reload({ waitUntil: 'networkidle0' }); await sleep(1200)
await p.type('#name', 'Exemple Test')
await p.type('#email', 'exemple.test@example.com')
await p.type('#phone', '+228 90 00 00 00')
await p.select('#level', 'Intermédiaire')
await p.type('#motivation', 'Je souhaite automatiser mon brief du matin avec une routine.')
await p.$eval('input[name="consent"]', (el) => el.click())
await p.evaluate(() => document.getElementById('inscription').scrollIntoView({ block: 'center' }))
await sleep(600)
await p.screenshot({ path: `${OUT}/desktop-07-inscription-formulaire.png` })
await p.$eval('button[type="submit"]', (el) => el.click())
await sleep(1600)
await p.evaluate(() => document.getElementById('inscription').scrollIntoView({ block: 'center' }))
await sleep(500)
await p.screenshot({ path: `${OUT}/desktop-08-inscription-succes.png` })
await p.goto(BASE + '/mes-inscriptions', { waitUntil: 'networkidle0' }); await sleep(1200)
await p.screenshot({ path: `${OUT}/desktop-09-mes-inscriptions.png` })
await p.close()

// ---------- Mobile ----------
p = await page(390, 844)
await p.goto(BASE + '/', { waitUntil: 'networkidle0' }); await sleep(4500)
await p.screenshot({ path: `${OUT}/mobile-01-accueil-hero.png` })
await overflow(p, 'mobile accueil')
await scrollTo(p, '#capacites', -150)
await p.screenshot({ path: `${OUT}/mobile-02-capacites.png` })
await p.goto(BASE + '/formations/automatiser-avec-les-routines', { waitUntil: 'networkidle0' }); await sleep(1500)
await overflow(p, 'mobile formation')
await p.evaluate(() => document.getElementById('inscription').scrollIntoView({ block: 'start' }))
await sleep(900)
await p.screenshot({ path: `${OUT}/mobile-03-inscription-formulaire.png` })
await p.goto(BASE + '/astuces', { waitUntil: 'networkidle0' }); await sleep(1200)
await overflow(p, 'mobile astuces')
await p.close()
await browser.close()
