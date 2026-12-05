export type IconName = 'cube_magenta' | 'drop_violette' | 'drop_bleue' | 'teal' | 'orange' | 'pink' | 'mark'

export interface Capability {
  id: string
  label: string
  icon: IconName
  text: string
  prompt: string
}

/** Chaque capacité est illustrée par une icône Grok Bot issue du backdrop du meetup (public/icons). */
export const CAPABILITIES: Capability[] = [
  { id: 'mail', label: 'Mail', icon: 'cube_magenta', text: 'Trier, résumer et préparer des réponses, sans rien envoyer sans votre accord.', prompt: 'Résume mes mails non lus et propose un brouillon pour les 3 plus urgents.' },
  { id: 'agenda', label: 'Agenda', icon: 'orange', text: 'Chercher un créneau, préparer une réunion et garder un calendrier lisible.', prompt: 'Trouve un créneau de 45 minutes jeudi après-midi et prépare l’invitation.' },
  { id: 'drive', label: 'Drive', icon: 'drop_bleue', text: 'Retrouver un document en une phrase et en extraire l’essentiel.', prompt: 'Retrouve le dernier devis client et résume les points clés.' },
  { id: 'notion', label: 'Notion', icon: 'teal', text: 'Transformer des notes en pages structurées et mises à jour.', prompt: 'Crée une page de compte rendu à partir de ces notes.' },
  { id: 'slack', label: 'Slack', icon: 'drop_violette', text: 'Résumer un canal, repérer les décisions et les actions à suivre.', prompt: 'Que s’est-il décidé dans le canal projet cette semaine ?' },
  { id: 'routines', label: 'Routines', icon: 'pink', text: 'Planifier des tâches récurrentes qui s’exécutent seules.', prompt: 'Chaque matin à 7 h, prépare mon brief du jour.' },
  { id: 'memoire', label: 'Mémoire', icon: 'mark', text: 'Retenir vos préférences et votre contexte pour ne plus les répéter.', prompt: 'Retiens que je préfère des réponses courtes, en français.' },
  { id: 'pages', label: 'Pages', icon: 'cube_magenta', text: 'Publier une synthèse claire à partager avec votre équipe.', prompt: 'Fais une page de synthèse du projet, prête à partager.' },
]
