# Mr Grokbot

Plateforme d’**astuces** et de **formations** pour tirer le meilleur de Grok Bot, avec inscriptions fonctionnelles.
Ceci est une **maquette fonctionnelle** : le contenu (astuces, formations, dates, lieux, places) est un **contenu d’exemple**, sans statistiques, témoignages, nombres de participants ni tarifs inventés.

> ⭐ **Ce projet vous est utile ? Mettez une étoile (Star) et faites un Fork !** C’est le meilleur moyen de soutenir le travail et de réutiliser la base pour vos propres projets.

![Accueil, hero avec pluie de code](docs/screenshots/desktop-01-accueil-hero-code-rain.png)

## Aperçu

| | |
|---|---|
| ![Capacités Grok Bot](docs/screenshots/desktop-02-capacites-icones.png) | ![Astuces à la une](docs/screenshots/desktop-03-astuces-a-la-une.png) |
| ![Liste des astuces](docs/screenshots/desktop-04-astuces-liste.png) | ![Détail d’une formation](docs/screenshots/desktop-06-formation-detail.png) |
| ![Formulaire d’inscription](docs/screenshots/desktop-07-inscription-formulaire.png) | ![Inscription confirmée](docs/screenshots/desktop-08-inscription-succes.png) |

Mobile (390 × 844) :

<img src="docs/screenshots/mobile-01-accueil-hero.png" alt="Accueil mobile" width="260"> <img src="docs/screenshots/mobile-02-capacites.png" alt="Capacités mobile" width="260"> <img src="docs/screenshots/mobile-03-inscription-formulaire.png" alt="Formulaire mobile" width="260">

## Fonctionnalités

- **Accueil** : hero, ce que fait Grok Bot (8 capacités illustrées par les icônes Grok Bot), astuces à la une, formations à venir, FAQ, appel à l’action.
- **Astuces** : liste avec filtres par thème et recherche (paramètres d’URL `?cat=` et `?q=`), page de détail avec méthode pas à pas, consigne à copier et piège à éviter.
- **Formations** : liste (date, format en ligne ou présentiel, niveau, places restantes), détail (objectifs, programme, prérequis, formateur Mr Grokbot) et **formulaire d’inscription** (nom, email, téléphone facultatif, niveau, motivation, consentement) avec validation côté client, état de succès, compteur de places décrémenté, refus des doublons et formation « Complet ».
- **Mes inscriptions** : liste et annulation (la place est libérée).
- **Administration** (`/admin`) : accès par passcode, liste des inscriptions, filtre par formation, **export CSV** (protection contre l’injection de formules tableur).
- À propos et contact, FAQ, pied de page, page 404.

## Persistance des inscriptions

Les inscriptions sont enregistrées dans le **localStorage du navigateur** (clé `mr-grokbot:registrations:v1`). Aucune donnée n’est envoyée à un serveur. Le fichier `src/lib/storage.ts` expose une petite interface (`register`, `cancelRegistration`, `useRegistrations`…) à remplacer par une base distante (Supabase, Vercel KV…) pour une mise en production réelle.

L’espace `/admin` est protégé par une route serverless Vercel (`api/admin-auth.ts`) qui compare le passcode saisi à la variable d’environnement **`ADMIN_PASSCODE`** (comparaison en temps constant) et renvoie un jeton signé (HMAC, 2 h). Le passcode n’est jamais écrit dans le dépôt. Comme les inscriptions sont locales, la vue admin affiche celles de l’appareil courant.

## Animations (inspirées de hackhive.ca, implémentation originale)

Rien n’est copié du site de référence (ni texte, ni marque, ni visuels) : seul le **langage de mouvement** est repris.

| Effet | Technique |
|---|---|
| Lignes de code vertes qui défilent | `CodeRain` : canvas 2D, colonnes qui « écrivent » des lignes de code Grok Bot caractère par caractère ; réagit au pointeur et à la vitesse de scroll ; DPR plafonné à 1,5 ; pause hors écran ; qualité adaptative (saute des colonnes si une image dépasse ~22 ms) |
| Champ ASCII en arrière-plan | `AsciiField` : canvas fixe, bruit de valeur, atlas de glyphes pré-colorés, 20 images/s, parallaxe au scroll |
| Intro en hexagones | `HexIntro` : canvas, grille d’hexagones qui se dissout depuis le centre, une fois par session |
| Glitch RGB au scroll | filtre SVG (`feColorMatrix` + `feOffset`) piloté par `useScroll`, actif uniquement pendant la sortie du hero, plus lignes de balayage |
| Texte « décrypté » | `Scramble` : le texte final reste dans le DOM (pas de décalage de mise en page) ; couche brouillée superposée |
| Bannière ASCII | `AsciiBanner` : le texte est rastérisé hors écran puis converti en caractères, révélation brouillée |
| Compteurs à chiffres mécaniques | `Counter` |
| Bandeau de code défilant | CSS pur, `transform` uniquement |
| Terminal qui s’écrit et défile | `Terminal` (illustration, pas un vrai outil) |
| Révélations au scroll, parallaxe, ressorts | `motion` (`whileInView`, `useScroll`, `useSpring`) |
| Défilement fluide | `lenis` |
| Cartes polaroid, cadres à coins, boutons magnétiques, transition de page par balayage | `motion` + CSS |

`prefers-reduced-motion` est respecté : pas de pluie animée (une image statique), pas d’intro, pas de défilement fluide, révélations réduites à un fondu.

## Icônes Grok Bot

Les icônes viennent du master SVG du backdrop du meetup (`01_backdrop_GrokBot-IFTogo_2000x1500mm_master_fonds-perdus-20mm.svg`). Elles ont été **extraites sans être redessinées** (chemins d’origine, seul le cadrage change) avec `scripts/extract-icons.py`, puis optimisées avec `svgo` :

| Fichier | Groupe source | Usage sur le site |
|---|---|---|
| `cube_magenta.svg` | `grille-r1-cube_magenta-01` | Mail, Pages |
| `drop_violette.svg` | `grille-r1-drop_violette-03` | Slack |
| `drop_bleue.svg` | `grille-r1-drop_bleue-05` | Drive |
| `teal.svg` | `grille-r2-teal-07` | Notion |
| `orange.svg` | `grille-r2-orange-08` | Agenda, formateur |
| `pink.svg` | `grille-r6-pink-24` | Routines |
| `mark.svg` | 1er tracé de `grille-r1-grokbot-02` | Mémoire, logo du site |
| `wordmark.svg`, `logo-centre.svg` | `grille-r1-grokbot-02`, `centre-logo-grokbot-for-your-workspace` | disponibles, non utilisés |

Les logos de services tiers (Gmail, Notion, Slack…) ne figurent pas dans ce backdrop et **ne sont donc pas utilisés** : chaque outil est représenté par une icône Grok Bot et un libellé. Sur fond sombre, la pastille noire est affichée en blanc (inversion monochrome).

## Stack

React 19, Vite, TypeScript, Tailwind CSS v4, Motion, React Router, Lenis. Polices auto-hébergées (Space Grotesk, Inter, JetBrains Mono via Fontsource).

## Démarrer en local

```bash
npm install
cp .env.example .env.local   # puis renseigner ADMIN_PASSCODE
npm run dev                  # http://127.0.0.1:5173 (l’API /api/admin-auth est servie par Vite)
npm run build                # build + pages statiques par route + sitemap.xml + robots.txt
```

Variables d’environnement : voir `.env.example`. **`ADMIN_PASSCODE`** (secret, à définir dans les réglages Vercel du projet) et `VITE_SITE_URL` (URL publique, pour canonical, sitemap et Open Graph).

## Tests et outils (Chrome headless)

Ces scripts utilisent `puppeteer-core` avec le Chrome du système (variable `CHROME` pour changer le chemin).

```bash
ADMIN_PASSCODE=... node scripts/e2e.mjs http://127.0.0.1:5173     # validation, inscription, places, doublon, annulation, complet, admin + CSV, 404
node scripts/screenshots.mjs http://127.0.0.1:4173 docs/screenshots # captures desktop 1440×900 et mobile 390×844
node scripts/seo-crawl.mjs https://votre-url                        # crawl SEO : liens, meta, titres H1, alt, JSON-LD
node scripts/og.mjs                                                 # régénère public/og.png
```

## SEO

`lang="fr"`, un seul `h1` par page, title, description, canonical, Open Graph et Twitter par page (mis à jour à la navigation et pré-rendus dans le HTML statique), données structurées (Organization, Course pour chaque formation, FAQPage, Article, BreadcrumbList), `sitemap.xml`, `robots.txt` et réécritures SPA dans `vercel.json`.

## Déploiement

Déploiement Vercel de **prévisualisation** uniquement tant que la mise en production n’est pas validée. Ne pas assigner de domaine de production sans accord.

## Auteur

[Donchaminade](https://github.com/Donchaminade)

⭐ Si ce dépôt vous plaît : **Star & Fork** !
