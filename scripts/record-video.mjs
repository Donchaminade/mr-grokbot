// Enregistre un parcours 16:9 (1920×1080) des animations avec Chrome headless → .webm puis .mp4 (ffmpeg).
// Usage : node scripts/record-video.mjs [baseUrl] [dossier-sortie]
import puppeteer from 'puppeteer-core'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const BASE = (process.argv[2] ?? 'http://127.0.0.1:4173').replace(/\/$/, '')
const OUT = process.argv[3] ?? 'video'
mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--window-size=1920,1080'] })
const p = await browser.newPage()
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 })
const rec = await p.screencast({ path: `${OUT}/mr-grokbot-animations.webm` })

const wheel = async (total, step = 60, pause = 16) => { for (let i = 0; i < total / step; i++) { await p.mouse.wheel({ deltaY: step }); await sleep(pause) } }
const type = async (sel, text) => { await p.focus(sel); await p.keyboard.type(text, { delay: 35 }) }

await p.goto(BASE + '/', { waitUntil: 'networkidle0' }) // l'intro hexagones joue (première visite)
await sleep(4500)
for (let i = 0; i < 60; i++) { await p.mouse.move(300 + i * 18, 300 + Math.sin(i / 6) * 160); await sleep(30) } // le code réagit au pointeur
await sleep(1200)
await wheel(520, 40, 18); await sleep(900) // glitch RGB à la sortie du hero
await wheel(1200, 70, 16); await sleep(1500) // capacités et icônes Grok Bot
await wheel(1100, 70, 16); await sleep(1500) // compteurs, astuces à la une
await wheel(1400, 70, 16); await sleep(1500) // formations, bannière ASCII
await p.goto(BASE + '/astuces', { waitUntil: 'networkidle0' }); await sleep(2200)
await p.$$eval('button[aria-pressed]', (b) => b.find((x) => x.textContent === 'Mail')?.click()); await sleep(1600)
await p.$$eval('button[aria-pressed]', (b) => b.find((x) => x.textContent === 'Routines')?.click()); await sleep(1600)
await p.goto(BASE + '/formations/automatiser-avec-les-routines', { waitUntil: 'networkidle0' }); await sleep(2200)
await p.evaluate(() => localStorage.removeItem('mr-grokbot:registrations:v1'))
await p.reload({ waitUntil: 'networkidle0' }); await sleep(1500)
await wheel(700, 50, 16); await sleep(600)
await type('#name', 'Exemple Test'); await type('#email', 'exemple.test@example.com')
await p.select('#level', 'Intermédiaire')
await type('#motivation', 'Je souhaite automatiser mon brief du matin.')
await p.$eval('input[name="consent"]', (el) => el.click()); await sleep(500)
await p.$eval('button[type="submit"]', (el) => el.click()); await sleep(3000)
await p.evaluate(() => localStorage.removeItem('mr-grokbot:registrations:v1')) // nettoyage des données de test
await rec.stop()
await browser.close()
execSync(`ffmpeg -loglevel error -y -i ${OUT}/mr-grokbot-animations.webm -c:v libx264 -pix_fmt yuv420p -crf 20 -r 30 -movflags +faststart ${OUT}/mr-grokbot-animations.mp4`)
console.log('vidéo écrite dans', OUT)
