export type CategoryId = 'routines' | 'mail' | 'agenda' | 'drive' | 'notion' | 'slack' | 'memoire' | 'pages' | 'pratiques'

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'routines', label: 'Routines' },
  { id: 'mail', label: 'Mail' },
  { id: 'agenda', label: 'Agenda' },
  { id: 'drive', label: 'Drive' },
  { id: 'notion', label: 'Notion' },
  { id: 'slack', label: 'Slack' },
  { id: 'memoire', label: 'Mémoire' },
  { id: 'pages', label: 'Pages' },
  { id: 'pratiques', label: 'Bonnes pratiques' },
]

export interface Astuce {
  slug: string
  title: string
  category: CategoryId
  level: 'Débutant' | 'Intermédiaire' | 'Avancé'
  minutes: number
  summary: string
  intro: string
  steps: { title: string; text: string }[]
  prompt: string
  pitfall: string
  featured?: boolean
  related: string[]
  coverUrl?: string | null
}

export const ASTUCES: Astuce[] = [
  {
    slug: 'brief-du-matin-avec-une-routine',
    title: 'Un brief du matin qui se prépare tout seul',
    category: 'routines',
    level: 'Débutant',
    minutes: 4,
    summary: 'Programmez une routine qui rassemble agenda, mails importants et tâches du jour avant même que vous ouvriez votre ordinateur.',
    intro: 'Une routine est une consigne que Grok Bot exécute à intervalle régulier. Le brief du matin est le cas d’usage le plus simple : une consigne claire, une heure, un format de sortie.',
    steps: [
      { title: 'Choisissez les sources', text: 'Listez ce que le brief doit regarder : l’agenda du jour, les mails marqués importants, les tâches échues.' },
      { title: 'Fixez le format', text: 'Demandez une liste courte : trois priorités, les réunions avec l’heure, un point d’attention. Un format stable se lit en trente secondes.' },
      { title: 'Planifiez la routine', text: 'Précisez l’heure et les jours (par exemple du lundi au vendredi à 7 h) et le canal où recevoir le résultat.' },
      { title: 'Ajustez après une semaine', text: 'Relisez les briefs reçus, retirez le bruit, ajoutez ce qui manque. La consigne s’améliore par petites touches.' },
    ],
    prompt: 'Chaque jour ouvré à 7 h, prépare mon brief : 1) mes réunions du jour avec l’heure, 2) les 3 mails qui demandent une réponse aujourd’hui, 3) une priorité à ne pas oublier. Format : liste de 8 lignes maximum, en français.',
    pitfall: 'Une consigne trop large (« tout ce qui est important ») produit un brief trop long. Limitez le nombre de lignes dès le départ.',
    featured: true,
    related: ['trier-sa-boite-mail', 'memoire-preferences'],
  },
  {
    slug: 'trier-sa-boite-mail',
    title: 'Trier sa boîte mail en dix minutes',
    category: 'mail',
    level: 'Débutant',
    minutes: 5,
    summary: 'Faites classer vos mails en trois groupes (répondre, lire, ignorer) et validez les brouillons avant tout envoi.',
    intro: 'Le tri n’a de valeur que si vous gardez la main sur ce qui part. Demandez un classement et des brouillons, relisez, puis décidez.',
    steps: [
      { title: 'Demandez un classement', text: 'Trois groupes suffisent : à répondre aujourd’hui, à lire plus tard, sans action.' },
      { title: 'Faites préparer des brouillons', text: 'Pour les mails à répondre, demandez un brouillon court dans votre ton. Ne demandez pas l’envoi.' },
      { title: 'Relisez et validez', text: 'Vous corrigez le brouillon puis vous donnez le feu vert explicite, mail par mail.' },
    ],
    prompt: 'Classe mes mails non lus de la semaine en trois groupes : à répondre aujourd’hui, à lire plus tard, sans action. Pour le premier groupe, prépare un brouillon de 4 lignes maximum. N’envoie rien.',
    pitfall: 'Ne déléguez jamais l’envoi d’un message sensible sans relecture : un brouillon relu vaut mieux qu’un envoi automatique.',
    featured: true,
    related: ['valider-avant-denvoyer', 'brief-du-matin-avec-une-routine'],
  },
  {
    slug: 'planifier-une-reunion-sans-allers-retours',
    title: 'Planifier une réunion sans allers-retours',
    category: 'agenda',
    level: 'Débutant',
    minutes: 3,
    summary: 'Donnez durée, plage et contraintes : Grok Bot propose des créneaux et prépare l’invitation.',
    intro: 'La plupart des échanges de planification viennent d’une consigne incomplète. Donnez tout dès le départ.',
    steps: [
      { title: 'Précisez la durée et la plage', text: 'Exemple : 45 minutes, entre mardi et jeudi, de préférence l’après-midi.' },
      { title: 'Ajoutez les contraintes', text: 'Fuseau horaire des participants, pause déjeuner, temps de trajet.' },
      { title: 'Faites préparer l’invitation', text: 'Titre, ordre du jour en trois lignes, lien de visio. Vous confirmez avant l’envoi.' },
    ],
    prompt: 'Propose-moi trois créneaux de 45 minutes entre mardi et jeudi après 14 h, hors de ma pause déjeuner. Prépare l’invitation avec un ordre du jour de trois lignes.',
    pitfall: 'Pensez aux fuseaux horaires quand les participants sont dans plusieurs pays : indiquez-les explicitement.',
    related: ['brief-du-matin-avec-une-routine', 'ecrire-de-meilleures-consignes'],
  },
  {
    slug: 'retrouver-un-document-dans-drive',
    title: 'Retrouver un document dans Drive en une phrase',
    category: 'drive',
    level: 'Débutant',
    minutes: 3,
    summary: 'Décrivez le document comme vous le feriez à un collègue : sujet, période, auteur. Demandez ensuite un résumé.',
    intro: 'Inutile de se souvenir du nom exact du fichier. Décrivez-le par son contenu et son contexte.',
    steps: [
      { title: 'Décrivez le contenu', text: 'Sujet, type de document (devis, compte rendu, présentation), période approximative.' },
      { title: 'Demandez un résumé', text: 'Quelques lignes suffisent pour confirmer que c’est le bon fichier avant de l’ouvrir.' },
      { title: 'Extrayez ce qui compte', text: 'Dates, montants, décisions : demandez-les sous forme de liste.' },
    ],
    prompt: 'Retrouve le devis envoyé au client le mois dernier pour le projet de site. Donne-moi le lien, un résumé en 3 lignes, et les dates clés.',
    pitfall: 'Vérifiez toujours le fichier source avant d’utiliser un chiffre extrait : le résumé est une aide, pas une pièce justificative.',
    related: ['page-de-synthese-partageable', 'notes-de-reunion-vers-notion'],
  },
  {
    slug: 'notes-de-reunion-vers-notion',
    title: 'Des notes de réunion à une page Notion propre',
    category: 'notion',
    level: 'Intermédiaire',
    minutes: 6,
    summary: 'Collez vos notes brutes, demandez une structure fixe (décisions, actions, questions ouvertes) et créez la page.',
    intro: 'Une structure fixe rend les comptes rendus comparables d’une réunion à l’autre et simples à relire.',
    steps: [
      { title: 'Fixez la structure', text: 'Décisions, actions (qui, quoi, pour quand), questions ouvertes. Gardez toujours le même ordre.' },
      { title: 'Collez les notes brutes', text: 'Pas besoin de les nettoyer : demandez à Grok Bot de les ranger.' },
      { title: 'Créez la page', text: 'Indiquez la base ou le dossier de destination, puis relisez la page créée.' },
      { title: 'Suivez les actions', text: 'Ajoutez une routine hebdomadaire qui liste les actions en retard.' },
    ],
    prompt: 'Voici mes notes de réunion. Range-les en trois sections : décisions, actions (responsable, échéance), questions ouvertes. Crée une page dans ma base « Comptes rendus ».',
    pitfall: 'Si une échéance n’est pas dans les notes, demandez à Grok Bot de la laisser vide plutôt que de la deviner.',
    featured: true,
    related: ['resumer-un-canal-slack', 'page-de-synthese-partageable'],
  },
  {
    slug: 'resumer-un-canal-slack',
    title: 'Résumer un canal Slack avant une réunion',
    category: 'slack',
    level: 'Intermédiaire',
    minutes: 4,
    summary: 'Demandez les décisions, les blocages et les actions des derniers jours plutôt que de relire cent messages.',
    intro: 'Un bon résumé de canal répond à trois questions : qu’est-ce qui a été décidé, qu’est-ce qui bloque, qui doit faire quoi.',
    steps: [
      { title: 'Délimitez la période', text: 'Les cinq derniers jours ouvrés, ou depuis la dernière réunion.' },
      { title: 'Posez les trois questions', text: 'Décisions, blocages, actions. Demandez de citer le message d’origine pour pouvoir vérifier.' },
      { title: 'Gardez la trace', text: 'Collez le résumé dans la page de la réunion.' },
    ],
    prompt: 'Résume le canal #projet depuis lundi : décisions prises, blocages, actions avec responsable. Cite le message d’origine pour chaque point.',
    pitfall: 'Demandez toujours les sources : un résumé sans renvoi au message d’origine ne se vérifie pas.',
    related: ['notes-de-reunion-vers-notion', 'valider-avant-denvoyer'],
  },
  {
    slug: 'memoire-preferences',
    title: 'Régler ses préférences avec la mémoire de Grok Bot',
    category: 'memoire',
    level: 'Débutant',
    minutes: 3,
    summary: 'Dites une fois votre langue, votre ton et vos formats préférés : ils s’appliqueront aux échanges suivants.',
    intro: 'La mémoire évite de répéter les mêmes consignes. Elle sert aux préférences durables, pas aux informations qui changent chaque jour.',
    steps: [
      { title: 'Formulez une préférence claire', text: 'Une phrase, un fait : langue, ton, format, outils habituels.' },
      { title: 'Vérifiez ce qui est retenu', text: 'Demandez à Grok Bot de lister ce qu’il a retenu et corrigez si besoin.' },
      { title: 'Faites le ménage', text: 'Retirez les informations dépassées pour garder une mémoire courte et utile.' },
    ],
    prompt: 'Retiens ces préférences : réponses en français, ton professionnel et direct, listes courtes plutôt que longs paragraphes.',
    pitfall: 'Ne stockez pas d’informations sensibles (mots de passe, codes) dans la mémoire.',
    related: ['ecrire-de-meilleures-consignes', 'brief-du-matin-avec-une-routine'],
  },
  {
    slug: 'page-de-synthese-partageable',
    title: 'Publier une page de synthèse à partager',
    category: 'pages',
    level: 'Intermédiaire',
    minutes: 5,
    summary: 'Transformez une analyse en page claire, avec un titre, trois messages clés et les détails dessous.',
    intro: 'Une page se partage par un simple lien. Elle est utile quand le même contenu doit être lu par plusieurs personnes.',
    steps: [
      { title: 'Écrivez le message principal', text: 'Une phrase qui dit ce que le lecteur doit retenir.' },
      { title: 'Structurez', text: 'Trois messages clés, puis les détails. Évitez les pavés.' },
      { title: 'Relisez avant de partager', text: 'Vérifiez chaque chiffre et chaque nom propre.' },
    ],
    prompt: 'Crée une page de synthèse du projet : un titre, un message principal, trois points clés, puis un tableau des prochaines étapes avec responsables.',
    pitfall: 'Une page partagée par lien peut être transférée : n’y mettez rien de confidentiel sans l’avoir décidé.',
    related: ['notes-de-reunion-vers-notion', 'retrouver-un-document-dans-drive'],
  },
  {
    slug: 'ecrire-de-meilleures-consignes',
    title: 'Mieux écrire ses consignes : contexte, tâche, format',
    category: 'pratiques',
    level: 'Débutant',
    minutes: 4,
    summary: 'Un cadre en trois lignes pour obtenir des réponses utiles dès le premier essai.',
    intro: 'La qualité de la réponse dépend surtout de la précision de la demande. Un cadre simple suffit.',
    steps: [
      { title: 'Contexte', text: 'Qui vous êtes, pour qui est le résultat, ce qui existe déjà.' },
      { title: 'Tâche', text: 'Un verbe d’action et un livrable précis : « rédige », « compare », « liste ».' },
      { title: 'Format', text: 'Longueur, langue, structure, ce qu’il faut éviter.' },
    ],
    prompt: 'Contexte : je présente le projet à mon équipe lundi. Tâche : rédige un message d’annonce. Format : 5 lignes, ton direct, en français, sans emoji.',
    pitfall: 'Si le résultat est à côté, précisez la consigne au lieu de recommencer : une correction ciblée est plus efficace.',
    featured: true,
    related: ['memoire-preferences', 'valider-avant-denvoyer'],
  },
  {
    slug: 'valider-avant-denvoyer',
    title: 'Garder la main : valider avant tout envoi',
    category: 'pratiques',
    level: 'Débutant',
    minutes: 3,
    summary: 'Une règle simple : tout ce qui sort sous votre nom est relu et validé par vous.',
    intro: 'Grok Bot peut préparer beaucoup de choses. Les actions visibles de l’extérieur (message, publication, modification partagée) méritent un feu vert explicite.',
    steps: [
      { title: 'Demandez un brouillon', text: 'Formulez « prépare » plutôt que « envoie ».' },
      { title: 'Relisez', text: 'Destinataire, ton, pièces jointes, chiffres.' },
      { title: 'Donnez le feu vert', text: 'Une confirmation claire, action par action.' },
    ],
    prompt: 'Prépare un brouillon de réponse à ce message. Montre-le-moi, ne l’envoie pas, et attends mon accord explicite.',
    pitfall: 'Évitez les consignes du type « envoie à tout le monde » : précisez toujours les destinataires.',
    related: ['trier-sa-boite-mail', 'ecrire-de-meilleures-consignes'],
  },
]

export const getAstuce = (slug: string) => ASTUCES.find((a) => a.slug === slug)
export const categoryLabel = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)?.label ?? id
