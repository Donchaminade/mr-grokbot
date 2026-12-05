export interface Formation {
  slug: string
  title: string
  summary: string
  description: string
  startISO: string // date de début (exemple)
  endISO: string
  durationLabel: string
  format: 'En ligne' | 'Présentiel'
  location: string
  level: 'Débutant' | 'Intermédiaire' | 'Avancé'
  capacity: number // places (exemple)
  programme: { title: string; items: string[] }[]
  prerequis: string[]
  objectifs: string[]
  /** Fournis par l'API : places restantes calculées côté serveur, image de couverture. */
  placesLeft?: number
  coverUrl?: string | null
}

/** Dates, lieux et nombres de places sont des valeurs d'exemple pour la maquette. */
export const FORMATIONS: Formation[] = [
  {
    slug: 'premiers-pas-avec-grok-bot',
    title: 'Premiers pas avec Grok Bot',
    summary: 'Les bases pour formuler de bonnes demandes et connecter vos premiers outils.',
    description: 'Une session d’initiation pour comprendre ce que Grok Bot sait faire et prendre de bons réflexes dès le départ : consignes claires, mémoire, validation avant envoi.',
    startISO: '2027-01-16T10:00:00+00:00',
    endISO: '2027-01-16T12:30:00+00:00',
    durationLabel: '2 h 30',
    format: 'En ligne',
    location: 'Visioconférence',
    level: 'Débutant',
    capacity: 40,
    objectifs: ['Formuler une consigne avec contexte, tâche et format', 'Utiliser la mémoire pour fixer ses préférences', 'Adopter la règle « je valide avant tout envoi »'],
    programme: [
      { title: 'Comprendre Grok Bot', items: ['Ce que l’assistant peut faire dans votre espace de travail', 'Limites et bonnes pratiques de confidentialité'] },
      { title: 'Bien demander', items: ['Le cadre contexte, tâche, format', 'Exercices guidés sur des cas du quotidien'] },
      { title: 'Mémoire et préférences', items: ['Ce qui mérite d’être retenu', 'Vérifier et nettoyer la mémoire'] },
    ],
    prerequis: ['Aucun prérequis technique', 'Un ordinateur ou un téléphone avec une connexion stable'],
  },
  {
    slug: 'automatiser-avec-les-routines',
    title: 'Automatiser avec les routines',
    summary: 'Concevoir des routines fiables : brief du jour, veille, rappels et rapports.',
    description: 'Un atelier pratique pour transformer vos tâches répétitives en routines planifiées, et apprendre à les ajuster dans le temps.',
    startISO: '2027-01-30T14:00:00+00:00',
    endISO: '2027-01-30T17:00:00+00:00',
    durationLabel: '3 h',
    format: 'En ligne',
    location: 'Visioconférence',
    level: 'Intermédiaire',
    capacity: 30,
    objectifs: ['Identifier les tâches qui méritent une routine', 'Écrire une consigne de routine stable et testable', 'Mettre en place un suivi hebdomadaire'],
    programme: [
      { title: 'Repérer les bonnes candidates', items: ['Fréquence, durée, valeur', 'Ce qu’il vaut mieux ne pas automatiser'] },
      { title: 'Construire une routine', items: ['Sources, format de sortie, heure et canal', 'Tester puis planifier'] },
      { title: 'Faire vivre ses routines', items: ['Relire les résultats', 'Corriger, fusionner, supprimer'] },
    ],
    prerequis: ['Avoir suivi « Premiers pas avec Grok Bot » ou connaître les bases', 'Un compte Grok Bot actif'],
  },
  {
    slug: 'grok-bot-pour-les-equipes',
    title: 'Grok Bot pour les équipes : mail, agenda et Slack',
    summary: 'Organiser le travail d’équipe : tri du courrier, réunions et résumés de canaux.',
    description: 'Une demi-journée en présentiel pour apprendre à utiliser Grok Bot sur les outils de communication d’une équipe, avec des règles communes de validation.',
    startISO: '2027-02-13T09:00:00+00:00',
    endISO: '2027-02-13T13:00:00+00:00',
    durationLabel: '4 h',
    format: 'Présentiel',
    location: 'Lomé, Togo (lieu à confirmer)',
    level: 'Intermédiaire',
    capacity: 20,
    objectifs: ['Trier et répondre au courrier avec validation', 'Planifier des réunions sans allers-retours', 'Résumer un canal et suivre les actions'],
    programme: [
      { title: 'Courrier', items: ['Classer, résumer, préparer des brouillons', 'Règles d’équipe pour la validation'] },
      { title: 'Agenda', items: ['Trouver des créneaux, préparer l’invitation'] },
      { title: 'Slack', items: ['Résumer un canal avec citations', 'Transformer les décisions en actions'] },
    ],
    prerequis: ['Utiliser déjà le mail, un agenda partagé et Slack', 'Apporter un ordinateur portable'],
  },
  {
    slug: 'atelier-notion-drive-et-pages',
    title: 'Atelier Notion, Drive et Pages',
    summary: 'Centraliser la connaissance : retrouver, structurer et partager l’information.',
    description: 'Un atelier pour relier vos documents à des pages structurées et partageables, avec des modèles de comptes rendus et de synthèses.',
    startISO: '2027-02-27T09:00:00+00:00',
    endISO: '2027-02-27T12:30:00+00:00',
    durationLabel: '3 h 30',
    format: 'Présentiel',
    location: 'Lomé, Togo (lieu à confirmer)',
    level: 'Avancé',
    capacity: 20,
    objectifs: ['Retrouver et résumer des documents en une phrase', 'Produire des comptes rendus Notion homogènes', 'Publier une page de synthèse partageable'],
    programme: [
      { title: 'Retrouver', items: ['Décrire un document par son contenu', 'Extraire dates, montants et décisions'] },
      { title: 'Structurer', items: ['Modèle de compte rendu', 'Suivi des actions'] },
      { title: 'Partager', items: ['Pages de synthèse', 'Ce qu’il ne faut pas publier'] },
    ],
    prerequis: ['Avoir déjà utilisé Notion et un espace de stockage en ligne', 'Avoir suivi une formation précédente ou pratiquer Grok Bot régulièrement'],
  },
]

export const getFormation = (slug: string) => FORMATIONS.find((f) => f.slug === slug)

const dateFmt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'UTC' })
const timeFmt = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'short', timeZone: 'UTC' })
export const formatDate = (iso: string) => dateFmt.format(new Date(iso))
export const formatTime = (iso: string) => timeFmt.format(new Date(iso)).replace(':', ' h ').replace(/ h 00$/, ' h')
export const shortDate = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(new Date(iso)).replace('.', '')
