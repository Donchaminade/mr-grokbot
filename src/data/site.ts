export const SITE_NAME = 'Mr Grokbot'
export const SITE_URL = ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_SITE_URL ?? 'https://mr-grokbot.vercel.app').replace(/\/$/, '')
export const REPO_URL = 'https://github.com/Donchaminade/mr-grokbot'
export const AUTHOR_URL = 'https://github.com/Donchaminade'
export const TAGLINE = 'Astuces et formations pour tirer le meilleur de Grok Bot.'
export const EXAMPLE_NOTICE =
  'Contenu d’exemple : les exemples de ce site illustrent des usages possibles et ne décrivent pas de résultats mesurés.'
