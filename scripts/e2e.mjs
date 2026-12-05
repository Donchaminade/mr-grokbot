// Tests de bout en bout (Chrome headless) : validation, inscription, compteur de places, doublon,
// annulation, formation complète, admin (passcode + CSV), 404.
// Usage : ADMIN_PASSCODE=... node scripts/e2e.mjs [baseUrl]
import puppeteer from 'puppeteer-core'
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BASE = (process.argv[2] ?? 'http://127.0.0.1:5173').replace(/\/$/, '')
const PASS = process.env.ADMIN_PASSCODE
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let failed = 0
const ok = (cond, label) => { console.log(cond ? '  ✔' : '  ✘', label); if (!cond) failed++ }

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] })
const p = await browser.newPage()
await p.setViewport({ width: 1440, height: 900 })
await p.evaluateOnNewDocument(() => { try { sessionStorage.setItem('mg-intro', '1') } catch {} })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
const dl = mkdtempSync(join(tmpdir(), 'mg-dl-'))
const cdp = await p.createCDPSession()
await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl })

const go = async (path) => { await p.goto(BASE + path, { waitUntil: 'networkidle0' }); await sleep(600) }
const click = (sel) => p.$eval(sel, (el) => el.click())
const text = (sel) => p.$eval(sel, (el) => el.textContent)
const fill = async (v) => {
  await p.type('#name', v.name); await p.type('#email', v.email)
  if (v.phone) await p.type('#phone', v.phone)
  await p.select('#level', 'Débutant'); await p.type('#motivation', v.motivation ?? 'Je veux apprendre à utiliser Grok Bot au quotidien.')
  if (v.consent !== false) await click('input[name="consent"]')
}
const SLUG = '/formations/premiers-pas-avec-grok-bot'

console.log('Validation')
await go(SLUG)
await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle0' }); await sleep(600)
await click('button[type="submit"]'); await sleep(300)
let errs = await p.$$eval('.field-error', (n) => n.map((x) => x.textContent))
ok(errs.length === 5, `5 erreurs affichées à l’envoi à vide (${errs.length})`)
ok(await p.evaluate(() => document.activeElement?.id === 'name'), 'le focus va sur le premier champ invalide')
await p.type('#name', 'A'); await p.type('#email', 'pas-un-email'); await p.type('#phone', 'abc'); await p.type('#motivation', 'trop court')
await click('button[type="submit"]'); await sleep(300)
errs = await p.$$eval('.field-error', (n) => n.map((x) => x.textContent))
ok(errs.some((e) => /email invalide/i.test(e)), 'email invalide détecté')
ok(errs.some((e) => /Numéro invalide/.test(e)), 'téléphone invalide détecté')
ok(errs.some((e) => /20 caractères/.test(e)), 'motivation trop courte détectée')
ok((await p.evaluate(() => JSON.parse(localStorage.getItem('mr-grokbot:registrations:v1') ?? '[]').length)) === 0, 'aucune inscription enregistrée tant que le formulaire est invalide')

console.log('Inscription et places')
await go(SLUG)
await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle0' }); await sleep(600)
ok(/40/.test(await text('#inscription [aria-live="polite"]')), 'places initiales : 40')
await fill({ name: 'Exemple Test', email: 'Exemple.Test@Example.com', phone: '+228 90 00 00 00' })
await click('button[type="submit"]'); await sleep(900)
ok((await text('#inscription')).includes('Inscription enregistrée'), 'état de succès affiché')
ok(/39/.test(await text('#inscription [aria-live="polite"]')) || /39 place/i.test(await text('#inscription')), 'compteur décrémenté à 39')
const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('mr-grokbot:registrations:v1')))
ok(stored.length === 1 && stored[0].email === 'exemple.test@example.com' && /^MG-[A-Z2-9]{6}$/.test(stored[0].ref), 'persistance localStorage + référence MG-XXXXXX + email normalisé')

console.log('Doublon')
await go(SLUG)
await fill({ name: 'Exemple Test', email: 'exemple.test@example.com' })
await click('button[type="submit"]'); await sleep(500)
ok((await text('#inscription')).includes('déjà inscrite'), 'doublon refusé')

console.log('Mes inscriptions et annulation')
await go('/mes-inscriptions')
ok((await text('main')).includes('Premiers pas avec Grok Bot'), 'inscription visible dans « Mes inscriptions »')
p.once('dialog', (d) => d.accept())
await click('main li button'); await sleep(700)
ok((await p.evaluate(() => JSON.parse(localStorage.getItem('mr-grokbot:registrations:v1')).length)) === 0, 'annulation supprime l’inscription')
await go(SLUG)
ok(/40/.test(await text('#inscription [aria-live="polite"]')), 'places remises à 40 après annulation')

console.log('Formation complète')
await p.evaluate(() => {
  const arr = Array.from({ length: 39 }, (_, i) => ({ id: 'x' + i, ref: 'MG-SEED' + i, formationSlug: 'premiers-pas-avec-grok-bot', name: 'Seed', email: `seed${i}@example.com`, phone: '', level: 'Débutant', motivation: 'seed seed seed seed seed', consent: true, createdAt: new Date().toISOString() }))
  localStorage.setItem('mr-grokbot:registrations:v1', JSON.stringify(arr))
})
await p.reload({ waitUntil: 'networkidle0' }); await sleep(600)
await fill({ name: 'Dernier Inscrit', email: 'dernier@example.com' })
await click('button[type="submit"]'); await sleep(700)
await go(SLUG)
ok((await text('#inscription')).includes('complète'), 'la formation passe à « Complet » à 0 place')
ok(!(await p.$('#inscription button[type="submit"]')), 'le formulaire est désactivé quand c’est complet')

console.log('Admin')
await p.evaluate(() => sessionStorage.removeItem('mr-grokbot:admin-token'))
await go('/admin')
ok(!!(await p.$('#passcode')), 'passcode demandé')
await p.type('#passcode', 'mauvais-passcode'); await click('button[type="submit"]'); await sleep(800)
ok((await text('main')).includes('incorrect'), 'mauvais passcode refusé')
if (PASS) {
  await p.$eval('#passcode', (el) => { el.value = '' })
  await p.click('#passcode', { clickCount: 3 }); await p.type('#passcode', PASS); await click('button[type="submit"]'); await sleep(1200)
  ok((await text('main')).includes('Exporter en CSV'), 'bon passcode : tableau affiché')
  ok(!!(await p.$$eval('tbody tr', (r) => r.length)), 'inscriptions listées')
  const buttons = await p.$$('button')
  for (const b of buttons) if ((await b.evaluate((e) => e.textContent)).includes('Exporter')) await b.evaluate((e) => e.click())
  await sleep(1000)
  const files = readdirSync(dl).filter((f) => f.endsWith('.csv'))
  ok(files.length === 1, `export CSV téléchargé (${files[0]})`)
  if (files.length) {
    const csv = readFileSync(join(dl, files[0]), 'utf8')
    ok(csv.startsWith('\uFEFF"Référence"') && csv.split('\r\n').length === 41, `CSV : en-tête + 40 lignes (${csv.split('\r\n').length - 1})`)
  }
} else console.log('  (ADMIN_PASSCODE absent : test du bon passcode ignoré)')
const noAuth = await p.evaluate(async () => (await fetch('/api/admin-auth', { headers: { Authorization: 'Bearer faux.token' } })).status)
ok(noAuth === 401, 'GET /api/admin-auth avec faux jeton → 401')

console.log('404')
await go('/page-inexistante')
ok((await text('h1')).includes('Page introuvable'), 'page 404 affichée')
await go('/astuces/inconnue')
ok((await text('h1')).includes('Page introuvable'), '404 pour une astuce inconnue')

ok(errors.length === 0, `aucune erreur JS (${errors.join(' | ')})`)
await browser.close()
console.log(failed ? `\n${failed} test(s) en échec` : '\nTous les tests passent')
process.exit(failed ? 1 : 0)
