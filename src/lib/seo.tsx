import { useEffect } from 'react'
import { SITE_NAME, SITE_URL } from '../data/site'

export interface HeadSpec {
  title: string
  description: string
  path: string
  type?: 'website' | 'article'
  noindex?: boolean
  jsonLd?: object[]
}

export const fullTitle = (t: string) => (t === SITE_NAME ? t : `${t} | ${SITE_NAME}`)
export const OG_IMAGE = `${SITE_URL}/og.png`

function setMeta(sel: string, attr: 'name' | 'property', key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(sel)
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el) }
  el.setAttribute('content', value)
}

/** Met à jour title, meta, canonical, Open Graph, Twitter et JSON-LD à chaque changement de page. */
export function useHead(spec: HeadSpec) {
  const json = JSON.stringify(spec.jsonLd ?? [])
  useEffect(() => {
    const title = fullTitle(spec.title)
    document.title = title
    const url = SITE_URL + (spec.path === '/' ? '/' : spec.path)
    setMeta('meta[name="description"]', 'name', 'description', spec.description)
    setMeta('meta[name="robots"]', 'name', 'robots', spec.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large')
    setMeta('meta[property="og:title"]', 'property', 'og:title', title)
    setMeta('meta[property="og:description"]', 'property', 'og:description', spec.description)
    setMeta('meta[property="og:url"]', 'property', 'og:url', url)
    setMeta('meta[property="og:type"]', 'property', 'og:type', spec.type ?? 'website')
    setMeta('meta[property="og:image"]', 'property', 'og:image', OG_IMAGE)
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title)
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', spec.description)
    setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', OG_IMAGE)
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link) }
    link.href = url
    document.head.querySelectorAll('script[data-jsonld]').forEach((n) => n.remove())
    for (const obj of JSON.parse(json) as object[]) {
      const s = document.createElement('script')
      s.type = 'application/ld+json'
      s.setAttribute('data-jsonld', '')
      s.textContent = JSON.stringify(obj)
      document.head.appendChild(s)
    }
  }, [spec.title, spec.description, spec.path, spec.type, spec.noindex, json])
}
