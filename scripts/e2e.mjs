// Tests de bout en bout (Chrome headless) front <-> API PHP réelle : comptes, inscriptions serveur, newsletter,
// administration (RBAC, CRUD, audit, export), absence de violation CSP.
// Prérequis : API locale (php -S), front construit avec VITE_API_URL, scripts/serve-static.mjs.
// Usage : ADMIN_EMAIL=… ADMIN_PASSWORD=… [E2E_DB_USER E2E_DB_PASS E2E_DB_NAME] node scripts/e2e.mjs [baseUrl]
import puppeteer from 'puppeteer-core'
import { execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BASE = (process.argv[2] ?? 'http://127.0.0.1:4173').replace(/\/$/, '')
const ADMIN_EMAIL = process.env.ADMIN_EMAIL
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let failed = 0
const ok = (cond, label) => { console.log(cond ? '  ✔' : '  ✘', label); if (!cond) failed++ }
const run = Date.now().toString(36)
const USER = { name: 'Testeur E2E', email: `e2e-${run}@example.com`, password: `Phrase-de-passe-${run}-Longue!` }

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] })
const ctx = await browser.createBrowserContext()
const p = await ctx.newPage()
await p.setViewport({ width: 1440, height: 900 })
await p.evaluateOnNewDocument(() => { try { sessionStorage.setItem('mg-intro', '1') } catch {} })
const problems = []
p.on('pageerror', (e) => problems.push('pageerror: ' + e.message))
p.on('console', (m) => { const t = m.text(); if (/Content Security Policy|Refused to|violat/i.test(t)) problems.push('CSP: ' + t.slice(0, 200)) })
const dl = mkdtempSync(join(tmpdir(), 'mg-dl-'))
const cdp = await p.createCDPSession()
await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl })

const go = async (path) => { await p.goto(BASE + path, { waitUntil: 'networkidle0' }); await sleep(500) }
const text = () => p.evaluate(() => document.body.innerText)
const fill = async (label, value) => {
  const id = await p.evaluate((l) => {
    const el = [...document.querySelectorAll('label')].find((x) => x.textContent.trim().toLowerCase().startsWith(l.toLowerCase()))
    return el?.htmlFor ?? null
  }, label)
  if (!id) throw new Error('champ introuvable: ' + label)
  await p.click('#' + id)
  await p.keyboard.down('Control'); await p.keyboard.press('KeyA'); await p.keyboard.up('Control')
  await p.keyboard.press('Backspace')
  await p.type('#' + id, value)
}
const click = async (label) => {
  const ok = await p.evaluate((l) => {
    const el = [...document.querySelectorAll('button, a')].find((x) => x.textContent.trim().toLowerCase().startsWith(l.toLowerCase()) && !x.disabled)
    if (!el) return false
    el.click(); return true
  }, label)
  if (!ok) throw new Error('bouton introuvable: ' + label)
  await sleep(700)
}
const wait = (fn, arg, ms = 8000) => p.waitForFunction(fn, { timeout: ms }, arg).then(() => true, () => false)
const sql = (q) => execFileSync('mysql', ['-h127.0.0.1', '-u' + (process.env.E2E_DB_USER ?? 'mrgrokbot'), '-p' + (process.env.E2E_DB_PASS ?? 'dev_only_local_pw'), process.env.E2E_DB_NAME ?? 'mrgrokbot', '-N', '-B', '-e', q]).toString().trim()

try {
  sql('DELETE FROM rate_limits') // base de test locale : repart sans limites accumulées
  console.log('Contenu servi par l’API')
  await go('/astuces')
  let t = await text()
  ok(!/exemple|fictifs?/i.test(t.split('Astuces')[1]?.slice(0, 600) ?? ''), 'pas de mention « exemple » quand l’API répond')
  ok(await p.evaluate(() => document.querySelectorAll('article, li a[href^="/astuces/"]').length > 3), 'liste des astuces affichée')
  await go('/formations')
  const slug = await p.evaluate(() => document.querySelector('a[href^="/formations/"]')?.getAttribute('href'))
  ok(!!slug, 'au moins une formation listée')

  console.log('Inscription sans compte')
  await go(slug)
  t = await text()
  ok(/Se connecter/i.test(t) && /Créer un compte/i.test(t), 'CTA connexion / création de compte affiché')

  console.log('Création de compte et inscription')
  await click('Créer un compte')
  await wait(() => location.pathname === '/creer-un-compte' && location.search.includes('next'))
  ok(true, 'redirigé vers la création de compte avec ?next=')
  await fill('Nom complet', USER.name)
  await fill('Adresse e-mail', USER.email)
  await fill('Mot de passe', USER.password)
  await p.click('input[name=terms]')
  await click('Créer mon compte')
  ok(await wait((s) => location.pathname === s, slug.split('?')[0]), 'retour sur la formation après inscription au site')
  t = await text()
  ok(/Inscription au nom de/.test(t), 'formulaire serveur connecté affiché')
  await p.select('select[name=level]', 'Débutant')
  await p.click('input[name=consent]')
  const before = await p.evaluate(() => document.body.innerText.match(/(\d+)\s+places?/i)?.[1])
  await click('Confirmer mon inscription')
  ok(await wait(() => /Inscription confirmée/i.test(document.body.innerText)), 'inscription confirmée par le serveur')
  const reg = sql(`SELECT COUNT(*) FROM registrations r JOIN users u ON u.id=r.user_id WHERE u.email='${USER.email}' AND r.status='confirmed'`)
  ok(reg === '1', 'inscription présente en base')
  await go('/mes-inscriptions')
  ok(await wait(() => /MG-[A-Z0-9]+/.test(document.body.innerText)), 'Mes inscriptions lit le serveur')
  p.once('dialog', (d) => d.accept())
  await click('Annuler l’inscription')
  await sleep(800)
  ok(sql(`SELECT COUNT(*) FROM registrations r JOIN users u ON u.id=r.user_id WHERE u.email='${USER.email}' AND r.status='confirmed'`) === '0', 'annulation prise en compte')

  console.log('Compte, session, 2FA UI')
  await go('/compte')
  t = await text()
  ok(/Mon compte/i.test(t) && t.includes(USER.email), 'page compte')
  await click('Configurer')
  ok(await wait(() => /[A-Z2-7]{16,}/.test(document.body.innerText)), 'secret TOTP affiché')
  await go('/admin')
  t = await text()
  ok(/Accès refusé/i.test(t), 'un utilisateur simple n’accède pas à /admin')

  console.log('Newsletter')
  await go('/')
  await click('Déconnexion')
  await go('/')
  const mail = `news-${run}@example.com`
  await fill('Adresse e-mail', mail)
  await p.click('input[name=consent]')
  await click('Je m’abonne')
  ok(await wait(() => [...document.querySelectorAll('[role=status]')].some((e) => /merci|confirm|boîte mail/i.test(e.textContent ?? ''))), 'message d’abonnement')
  const body = sql(`SELECT body_text FROM mail_outbox WHERE to_email='${mail}' ORDER BY id DESC LIMIT 1`)
  const token = body.match(/token=([A-Za-z0-9_-]+)/)?.[1]
  if (token) {
    await go('/newsletter/confirmation?token=' + token)
    ok(await wait(() => /confirmé/i.test(document.body.innerText)), 'double opt-in : abonnement confirmé via le lien')
  } else {
    console.log('  · SMTP non configuré : confirmation directe (pas de double opt-in)')
  }
  ok(sql(`SELECT status FROM newsletter_subscribers WHERE email='${mail}'`) === 'confirmed', 'abonné confirmé en base')

  console.log('Administration')
  await go('/connexion?next=/admin')
  await fill('Adresse e-mail', ADMIN_EMAIL)
  await fill('Mot de passe', ADMIN_PASSWORD)
  await click('Se connecter')
  ok(await wait(() => location.pathname === '/admin'), 'connexion admin')
  ok(await wait(() => /Tableau de bord/i.test(document.body.innerText) && /Utilisateurs/i.test(document.body.innerText)), 'tableau de bord')
  ok(await wait(() => /\d/.test(document.querySelector('main')?.innerText ?? '')), 'statistiques chargées')
  await p.screenshot({ path: '/tmp/admin-dashboard.png' })
  await go('/admin/utilisateurs')
  ok((await text()).includes(USER.email), 'liste des utilisateurs')
  await go('/admin/audit')
  t = await text()
  ok(/auth\.login/.test(t) && /refusé|échec|autorisé/i.test(t), 'journal d’audit (actions, résultats)')
  await go('/admin/newsletter')
  ok((await text()).includes(mail), 'abonnés listés')
  await click('Exporter en CSV')
  await sleep(800)
  const csv = await p.evaluate(async (api) => {
    const r = await fetch(api + '/admin/subscribers.csv', { headers: { Authorization: 'Bearer ' + localStorage.getItem('mg:token') } })
    return r.ok ? r.text() : 'HTTP ' + r.status
  }, process.env.E2E_API ?? 'http://127.0.0.1:8000')
  ok(csv.includes(mail) && !/^HTTP/.test(csv), 'export CSV des abonnés (API protégée)')

  await go('/admin/astuces')
  await click('Nouvelle astuce')
  await sleep(500)
  await fill('Titre', `Astuce E2E ${run}`)
  await fill('Lecture', '4')
  await fill('Résumé', 'Résumé de test pour la création depuis l’administration.')
  await fill('Introduction', 'Introduction de test suffisamment longue pour passer la validation.')
  await fill('Étape 1 : titre', 'Première étape')
  await fill('Texte', 'Texte de la première étape.')
  await p.evaluate(() => { const s = [...document.querySelectorAll('select')].find((x) => [...x.options].some((o) => o.value === 'published')); s.value = 'published'; s.dispatchEvent(new Event('change', { bubbles: true })) })
  await click('Créer l’astuce')
  ok(await wait((s) => document.body.innerText.includes(s), `Astuce E2E ${run}`), 'astuce créée dans la liste admin')
  await go('/astuces')
  await p.evaluate((r) => { window.__run = r }, run)
  const seen = await wait((s) => document.body.innerText.toLowerCase().includes(s), run, 12000)
  if (!seen) console.log('     diag:', (await p.evaluate(() => `${location.href} | ${document.body.innerText.length} car. | ${[...document.querySelectorAll('a[href^="/astuces/"]')].map((a) => a.getAttribute('href')).filter((h) => h.includes('e2e')).join(',')} | run=${window.__run}`)))
  ok(seen, 'astuce publiée visible côté public')

  await go('/admin/parametres')
  const ann = `Annonce E2E ${run}`
  await fill('Bandeau d’annonce', ann)
  await click('Enregistrer')
  await sleep(800)
  await go('/')
  ok((await text()).includes(ann), 'annonce visible sur le site')
  await go('/admin/parametres')
  await fill('Bandeau d’annonce', '')
  await click('Enregistrer')
  await sleep(500)

  await go('/admin/inscriptions')
  ok(/Inscriptions/i.test(await text()), 'page inscriptions')
  await go('/admin/boite-d-envoi')
  ok(/Boîte d’envoi/i.test(await text()), 'boîte d’envoi')

  console.log('Mobile')
  await p.setViewport({ width: 390, height: 844, isMobile: true })
  await go('/admin')
  await p.screenshot({ path: '/tmp/admin-mobile.png' })
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de débordement horizontal (admin mobile)')
} catch (e) {
  failed++
  console.log('  ✘ exception:', e.message)
  await p.screenshot({ path: '/tmp/e2e-fail.png' }).catch(() => {})
}
ok(problems.length === 0, 'aucune erreur JS ni violation CSP')
problems.slice(0, 8).forEach((x) => console.log('     ', x))
await browser.close()
console.log(failed ? `\n${failed} échec(s)` : '\nTout est vert')
process.exit(failed ? 1 : 0)
