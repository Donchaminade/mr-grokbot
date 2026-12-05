// Crawler SEO (Chrome headless) : suit les liens internes depuis la page d'accueil et contrôle chaque page rendue.
// Vérifie : statut HTTP, title, meta description, canonical, lang, H1 unique, ordre des titres, images sans alt,
// Open Graph / Twitter, JSON-LD valide, liens internes cassés, plus robots.txt et sitemap.xml.
// Usage : [VERCEL_BYPASS=secret] node scripts/seo-crawl.mjs https://url-du-site [fichier-rapport.json] [bypass-query]
import puppeteer from 'puppeteer-core'
import { writeFileSync } from 'node:fs'

const BASE = (process.argv[2] ?? 'http://127.0.0.1:4173').replace(/\/$/, '')
const REPORT = process.argv[3]
const SUFFIX = process.argv[4] ?? '' // ex. "?_vercel_share=..." pour un aperçu protégé
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const withQ = (u) => (SUFFIX ? u + (u.includes('?') ? '&' + SUFFIX.replace(/^\?/, '') : SUFFIX) : u)

const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] })
const queue = ['/']
const seen = new Set()
const pages = []
const broken = []

while (queue.length) {
  const path = queue.shift()
  if (seen.has(path)) continue
  seen.add(path)
  const p = await browser.newPage()
  await p.evaluateOnNewDocument(() => { try { sessionStorage.setItem('mg-intro', '1') } catch {} })
  const res = await p.goto(withQ(BASE + path), { waitUntil: 'networkidle0' })
  await sleep(500)
  const status = res?.status() ?? 0
  const d = await p.evaluate(() => {
    const q = (s) => document.querySelector(s)
    const hs = [...document.querySelectorAll('h1,h2,h3,h4')].map((h) => +h.tagName[1])
    let skip = false
    for (let i = 1; i < hs.length; i++) if (hs[i] - hs[i - 1] > 1) skip = true
    const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => { try { return JSON.parse(s.textContent)['@type'] } catch { return 'INVALIDE' } })
    return {
      title: document.title,
      description: q('meta[name="description"]')?.content ?? '',
      canonical: q('link[rel="canonical"]')?.href ?? '',
      lang: document.documentElement.lang,
      robots: q('meta[name="robots"]')?.content ?? '',
      h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim()),
      headingSkip: skip,
      imgNoAlt: [...document.images].filter((i) => !i.hasAttribute('alt')).length,
      og: ['og:title', 'og:description', 'og:image', 'og:url'].every((k) => q(`meta[property="${k}"]`)?.content),
      tw: ['twitter:card', 'twitter:title', 'twitter:image'].every((k) => q(`meta[name="${k}"]`)?.content),
      jsonld: ld,
      links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')).filter((h) => h.startsWith('/') && !h.startsWith('//')).map((h) => h.split('#')[0]).filter(Boolean),
      textLen: document.body.innerText.length,
    }
  })
  const issues = []
  if (status !== 200) issues.push(`HTTP ${status}`)
  if (!d.title || d.title.length > 65) issues.push(`title (${d.title.length} car.)`)
  if (d.description.length < 50 || d.description.length > 170) issues.push(`meta description (${d.description.length} car.)`)
  if (!d.canonical) issues.push('canonical manquant')
  if (d.lang !== 'fr') issues.push(`lang=${d.lang}`)
  if (d.h1.length !== 1) issues.push(`${d.h1.length} h1`)
  if (d.headingSkip) issues.push('saut de niveau de titre')
  if (d.imgNoAlt) issues.push(`${d.imgNoAlt} image(s) sans attribut alt`)
  if (!d.og) issues.push('Open Graph incomplet')
  if (!d.tw) issues.push('Twitter card incomplète')
  if (d.jsonld.includes('INVALIDE')) issues.push('JSON-LD invalide')
  pages.push({ path, status, ...d, links: undefined, issues })
  for (const l of d.links) if (!seen.has(l) && !queue.includes(l)) queue.push(l)
  await p.close()
}

// Liens cassés : chaque lien interne trouvé a été visité ; un statut ≠ 200 ou une page 404 rendue est signalé.
for (const pg of pages) {
  if (pg.status !== 200 || /introuvable/i.test(pg.h1[0] ?? '')) broken.push(pg.path)
}

const get = async (u) => { try { const r = await fetch(BASE + u, { headers: process.env.VERCEL_BYPASS ? { 'x-vercel-protection-bypass': process.env.VERCEL_BYPASS } : {} }); return { status: r.status, text: await r.text() } } catch (e) { return { status: 0, text: String(e) } } }
const robots = await get('/robots.txt')
const sitemap = await get('/sitemap.xml')
const smUrls = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
const notCrawled = smUrls.map((u) => new URL(u).pathname).filter((u) => !seen.has(u) && !seen.has(u.replace(/\/$/, '') || '/'))

console.log(`\nCrawl SEO de ${BASE} : ${pages.length} pages\n`)
for (const pg of pages) console.log(`${pg.issues.length ? '✘' : '✔'} ${pg.path.padEnd(52)} ${pg.status} h1=${pg.h1.length} ld=[${pg.jsonld.join(',')}] ${pg.issues.join(' ; ')}`)
console.log(`\nrobots.txt : ${robots.status} · sitemap.xml : ${sitemap.status} (${smUrls.length} URL)`)
console.log(`URL du sitemap non atteintes par le crawl : ${notCrawled.length ? notCrawled.join(', ') : 'aucune'}`)
console.log(`Liens cassés / 404 : ${broken.length ? broken.join(', ') : 'aucun'}`)
const total = pages.reduce((n, p) => n + p.issues.length, 0)
console.log(`Problèmes détectés : ${total}`)
if (REPORT) writeFileSync(REPORT, JSON.stringify({ base: BASE, pages, broken, sitemap: smUrls, robotsStatus: robots.status }, null, 2))
await browser.close()
process.exit(total || broken.length ? 1 : 0)
