// Post-build : génère une page HTML statique par route (title, meta, canonical, JSON-LD, contenu <noscript>),
// sitemap.xml et robots.txt. L'application React hydrate ensuite le contenu côté client.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'

const SITE_URL = (process.env.VITE_SITE_URL || process.env.SITE_URL || 'https://mr-grokbot.vercel.app').replace(/\/$/, '')
const dist = new URL('../dist/', import.meta.url).pathname

const { ASTUCES } = await import('../src/data/astuces.ts')
const { FORMATIONS } = await import('../src/data/formations.ts')
const { FAQ } = await import('../src/data/faq.ts')

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const org = { '@context': 'https://schema.org', '@type': 'Organization', name: 'Mr Grokbot', url: SITE_URL + '/', logo: SITE_URL + '/favicon.svg', description: 'Astuces et formations pour utiliser Grok Bot.' }
const faq = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) }
const crumbs = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: SITE_URL + it.path })) })
const course = (f) => ({
  '@context': 'https://schema.org', '@type': 'Course', name: f.title, description: f.description, url: `${SITE_URL}/formations/${f.slug}`, inLanguage: 'fr', educationalLevel: f.level,
  provider: { '@type': 'Organization', name: 'Mr Grokbot', url: SITE_URL + '/' },
  hasCourseInstance: { '@type': 'CourseInstance', courseMode: f.format === 'En ligne' ? 'online' : 'onsite', startDate: f.startISO, endDate: f.endISO, instructor: { '@type': 'Person', name: 'Mr Grokbot' },
    location: f.format === 'En ligne' ? { '@type': 'VirtualLocation', url: `${SITE_URL}/formations/${f.slug}` } : { '@type': 'Place', name: f.location, address: { '@type': 'PostalAddress', addressLocality: 'Lomé', addressCountry: 'TG' } } },
})
const article = (a) => ({ '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.summary, inLanguage: 'fr', mainEntityOfPage: `${SITE_URL}/astuces/${a.slug}`, author: { '@type': 'Person', name: 'Mr Grokbot' }, publisher: { '@type': 'Organization', name: 'Mr Grokbot' } })

const routes = [
  { path: '/', title: 'Mr Grokbot', description: 'Astuces et formations pour utiliser Grok Bot : routines, mail, agenda, Drive, Notion, Slack. Inscrivez-vous en ligne.', h1: 'Grok Bot, mode d’emploi.', body: `<p>Des astuces concrètes et des formations pour automatiser votre travail avec Grok Bot.</p>`, ld: [org, faq] },
  { path: '/astuces', title: 'Astuces Grok Bot', description: 'Astuces pratiques pour utiliser Grok Bot : routines, tri du courrier, agenda, Drive, Notion, Slack, mémoire et pages. Filtrez par thème.', h1: 'Des astuces pour mieux utiliser Grok Bot.', body: `<ul>${ASTUCES.map((a) => `<li><a href="/astuces/${a.slug}">${esc(a.title)}</a></li>`).join('')}</ul>`, ld: [crumbs([{ name: 'Accueil', path: '/' }, { name: 'Astuces', path: '/astuces' }])] },
  { path: '/formations', title: 'Formations Grok Bot', description: 'Formations Grok Bot en ligne ou en présentiel à Lomé : premiers pas, routines, travail d’équipe, Notion et Drive. Inscription en ligne.', h1: 'Des formations pour passer à la pratique.', body: `<ul>${FORMATIONS.map((f) => `<li><a href="/formations/${f.slug}">${esc(f.title)}</a></li>`).join('')}</ul>`, ld: [crumbs([{ name: 'Accueil', path: '/' }, { name: 'Formations', path: '/formations' }]), ...FORMATIONS.map(course)] },
  { path: '/a-propos', title: 'À propos et contact', description: 'Mr Grokbot partage des astuces et anime des formations pour utiliser Grok Bot au quotidien. Contactez-nous.', h1: 'Mr Grokbot, astuces et formations.', body: '<p>Une plateforme pour apprendre à travailler avec Grok Bot, pas à pas.</p>', ld: [org, crumbs([{ name: 'Accueil', path: '/' }, { name: 'À propos', path: '/a-propos' }])] },
  { path: '/faq', title: 'FAQ', description: 'Réponses aux questions fréquentes sur Mr Grokbot : inscriptions, formations, astuces et données conservées.', h1: 'Questions fréquentes', body: `<dl>${FAQ.map((x) => `<dt>${esc(x.q)}</dt><dd>${esc(x.a)}</dd>`).join('')}</dl>`, ld: [faq, crumbs([{ name: 'Accueil', path: '/' }, { name: 'FAQ', path: '/faq' }])] },
  { path: '/mes-inscriptions', title: 'Mes inscriptions', description: 'Retrouvez vos inscriptions aux formations Grok Bot enregistrées dans ce navigateur.', h1: 'Mes inscriptions', body: '', ld: [], noindex: true },
  { path: '/admin', title: 'Administration', description: 'Espace d’administration.', h1: 'Administration', body: '', ld: [], noindex: true },
  ...[['/compte', 'Mon compte'], ['/connexion', 'Connexion'], ['/creer-un-compte', 'Créer un compte'], ['/mot-de-passe-oublie', 'Mot de passe oublié'], ['/reinitialiser-mot-de-passe', 'Nouveau mot de passe'], ['/verification-email', 'Vérification de l’e-mail'], ['/newsletter/confirmation', 'Abonnement aux nouveautés'], ['/newsletter/desinscription', 'Désabonnement']].map(([path, title]) => ({ path, title, description: 'Page de compte Mr Grokbot.', h1: title, body: '', ld: [], noindex: true })),
  ...ASTUCES.map((a) => ({ path: `/astuces/${a.slug}`, title: a.title, description: a.summary, h1: a.title, type: 'article', body: `<p>${esc(a.intro)}</p><ol>${a.steps.map((s) => `<li><strong>${esc(s.title)}</strong> ${esc(s.text)}</li>`).join('')}</ol>`, ld: [article(a), crumbs([{ name: 'Accueil', path: '/' }, { name: 'Astuces', path: '/astuces' }, { name: a.title, path: `/astuces/${a.slug}` }])] })),
  ...FORMATIONS.map((f) => ({ path: `/formations/${f.slug}`, title: f.title, description: `${f.summary} ${f.format}, ${f.durationLabel}, niveau ${f.level.toLowerCase()}.`, h1: f.title, body: `<p>${esc(f.description)}</p><ul>${f.objectifs.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>`, ld: [course(f), crumbs([{ name: 'Accueil', path: '/' }, { name: 'Formations', path: '/formations' }, { name: f.title, path: `/formations/${f.slug}` }])] })),
]

const template = await readFile(join(dist, 'index.html'), 'utf8')

for (const r of routes) {
  const title = r.title === 'Mr Grokbot' ? r.title : `${r.title} | Mr Grokbot`
  const url = SITE_URL + (r.path === '/' ? '/' : r.path)
  let html = template
    .replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(r.description)}$2`)
    .replace(/(<meta name="robots" content=")[^"]*(")/, `$1${r.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'}$2`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(title)}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(r.description)}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<meta property="og:type" content=")[^"]*(")/, `$1${r.type ?? 'website'}$2`)
    .replace(/(<meta property="og:image" content=")[^"]*(")/, `$1${SITE_URL}/og.png$2`)
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${esc(title)}$2`)
    .replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${esc(r.description)}$2`)
    .replace(/(<meta name="twitter:image" content=")[^"]*(")/, `$1${SITE_URL}/og.png$2`)
  const ld = r.ld.map((o) => `<script type="application/ld+json" data-jsonld>${JSON.stringify(o)}</script>`).join('\n    ')
  html = html.replace('</head>', `    ${ld}\n  </head>`)
  html = html.replace(/<noscript>[\s\S]*?<\/noscript>/, `<noscript><main style="padding:48px;font-family:sans-serif;color:#eef3ee;background:#0a0c0b"><h1>${esc(r.h1)}</h1>${r.body}<p><a href="/">Mr Grokbot</a> · JavaScript est nécessaire pour l’inscription.</p></main></noscript>`)
  if (r.path === '/') { await writeFile(join(dist, 'index.html'), html); continue }
  const dir = join(dist, r.path)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'index.html'), html)
}

const urls = routes.filter((r) => !r.noindex).map((r) => r.path)
const today = new Date().toISOString().slice(0, 10)
await writeFile(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((p) => `  <url><loc>${SITE_URL}${p === '/' ? '/' : p}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`)
await writeFile(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /mes-inscriptions\nDisallow: /compte\nDisallow: /connexion\nDisallow: /creer-un-compte\nDisallow: /mot-de-passe-oublie\nDisallow: /reinitialiser-mot-de-passe\nDisallow: /verification-email\nDisallow: /newsletter/\nDisallow: /api/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`)
console.log(`postbuild: ${routes.length} pages statiques, sitemap (${urls.length} URL) et robots.txt pour ${SITE_URL}`)
