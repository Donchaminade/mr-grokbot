import { SITE_NAME, SITE_URL, REPO_URL } from '../data/site'
import type { Formation } from '../data/formations'
import { FAQ } from '../data/faq'
import type { Astuce } from '../data/astuces'

export const organizationLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE_NAME,
  url: SITE_URL + '/',
  logo: SITE_URL + '/favicon.svg',
  description: 'Astuces et formations pour utiliser Grok Bot.',
  sameAs: [REPO_URL],
})

export const courseLd = (f: Formation) => ({
  '@context': 'https://schema.org',
  '@type': 'Course',
  name: f.title,
  description: f.description,
  url: `${SITE_URL}/formations/${f.slug}`,
  inLanguage: 'fr',
  educationalLevel: f.level,
  provider: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL + '/' },
  hasCourseInstance: {
    '@type': 'CourseInstance',
    courseMode: f.format === 'En ligne' ? 'online' : 'onsite',
    startDate: f.startISO,
    endDate: f.endISO,
    instructor: { '@type': 'Person', name: 'Mr Grokbot' },
    location:
      f.format === 'En ligne'
        ? { '@type': 'VirtualLocation', url: `${SITE_URL}/formations/${f.slug}` }
        : { '@type': 'Place', name: f.location, address: { '@type': 'PostalAddress', addressLocality: 'Lomé', addressCountry: 'TG' } },
  },
})

export const faqLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })),
})

export const articleLd = (a: Astuce) => ({
  '@context': 'https://schema.org',
  '@type': 'Article',
  headline: a.title,
  description: a.summary,
  inLanguage: 'fr',
  mainEntityOfPage: `${SITE_URL}/astuces/${a.slug}`,
  author: { '@type': 'Person', name: 'Mr Grokbot' },
  publisher: { '@type': 'Organization', name: SITE_NAME },
})

export const breadcrumbLd = (items: { name: string; path: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: SITE_URL + it.path })),
})
