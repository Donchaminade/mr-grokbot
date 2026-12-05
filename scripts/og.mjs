// Génère public/og.png (1200×630) avec Chrome headless.
import puppeteer from 'puppeteer-core'
import { readFileSync } from 'node:fs'
const mark = readFileSync(new URL('../public/icons/mark.svg', import.meta.url), 'utf8')
const icons = ['orange', 'teal', 'drop_bleue', 'cube_magenta', 'pink'].map((n) => readFileSync(new URL(`../public/icons/${n}.svg`, import.meta.url), 'utf8'))
const code = ['routine.every("weekday", "07:00")', 'mail.triage(unread)', 'await approval(draft)', 'agenda.find_slot(minutes=45)', 'memory.save("langue", "français")', 'notion.page.create(title)', 'slack.digest("#projet")', 'page.publish(summary)']
const html = `<!doctype html><html><style>svg{width:100%;height:auto;display:block}</style><body style="margin:0;width:1200px;height:630px;background:#0a0c0b;color:#eef3ee;font-family:'Space Grotesk Variable','Inter',system-ui,sans-serif;position:relative;overflow:hidden">
<div style="position:absolute;inset:0;font:15px 'JetBrains Mono Variable',monospace;color:#1f8a4c;line-height:34px;padding:10px 40px;white-space:pre;opacity:.9">${Array.from({ length: 19 }, (_, i) => code[(i * 3) % code.length] + '      ' + code[(i * 5 + 1) % code.length] + '      ' + code[(i * 2 + 2) % code.length]).join('\n')}</div>
<div style="position:absolute;inset:0;background:#0a0c0b;opacity:.82"></div>
<div style="position:absolute;left:72px;top:70px;display:flex;align-items:center;gap:18px"><div style="width:54px;filter:invert(1)">${mark}</div><span style="font-size:34px;font-weight:700">Mr Grokbot</span></div>
<div style="position:absolute;left:72px;top:210px;font-size:92px;font-weight:700;line-height:.98;letter-spacing:-0.03em;width:900px">Grok Bot,<br><span style="color:#35f27b">mode d’emploi.</span></div>
<div style="position:absolute;left:72px;top:470px;font-size:30px;color:#a3b0a7;width:700px">Astuces et formations pour tirer le meilleur de Grok Bot.</div>
<div style="position:absolute;right:72px;bottom:70px;display:flex;gap:18px;align-items:flex-end">${icons.map((s, i) => `<div style="width:${[70, 64, 54, 76, 66][i]}px">${s}</div>`).join('')}</div>
</body></html>`
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] })
const p = await b.newPage()
await p.setViewport({ width: 1200, height: 630 })
await p.setContent(html, { waitUntil: 'load' })
await new Promise((r) => setTimeout(r, 500))
await p.screenshot({ path: new URL('../public/og.png', import.meta.url).pathname })
await b.close()
