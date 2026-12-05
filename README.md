# Mr Grokbot

Plateforme d’**astuces** et de **formations** pour tirer le meilleur de Grok Bot, avec inscriptions fonctionnelles.
Le contenu fourni (astuces, formations, dates, lieux, places) est un **contenu d’exemple** de démonstration, sans statistiques, témoignages, nombres de participants ni tarifs inventés.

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

Comptes et administration :

| | |
|---|---|
| ![Connexion](docs/screenshots/desktop-13-connexion.png) | ![Création de compte](docs/screenshots/desktop-14-creer-un-compte.png) |
| ![Tableau de bord admin](docs/screenshots/desktop-15-admin-tableau-de-bord.png) | ![Utilisateurs](docs/screenshots/desktop-16-admin-utilisateurs.png) |
| ![Journal d’audit](docs/screenshots/desktop-17-admin-audit.png) | ![Formations](docs/screenshots/desktop-18-admin-formations.png) |
| ![Paramètres](docs/screenshots/desktop-19-admin-parametres.png) | <img src="docs/screenshots/mobile-05-admin.png" alt="Admin mobile" width="220"> |

## Fonctionnalités

- **Accueil** : hero, ce que fait Grok Bot (8 capacités illustrées par les icônes Grok Bot), astuces à la une, formations à venir, FAQ, appel à l’action.
- **Astuces** : liste avec filtres par thème et recherche (paramètres d’URL `?cat=` et `?q=`), page de détail avec méthode pas à pas, consigne à copier et piège à éviter.
- **Formations** : liste (date, format en ligne ou présentiel, niveau, places restantes), détail (objectifs, programme, prérequis, formateur Mr Grokbot) et **formulaire d’inscription** (nom, email, téléphone facultatif, niveau, motivation, consentement) avec validation côté client, état de succès, compteur de places décrémenté, refus des doublons et formation « Complet ».
- **Comptes** : création de compte, connexion, déconnexion, vérification de l’e-mail, mot de passe oublié, profil, changement de mot de passe, double authentification TOTP, suppression du compte.
- **Mes inscriptions** : liste et annulation côté serveur (la place est libérée).
- **Nouveautés** : abonnement par e-mail (double opt-in dès que le SMTP est configuré), désabonnement en un clic.
- **Administration** (`/admin`, rôle `admin`) : tableau de bord (utilisateurs, inscriptions, abonnés, sécurité, courbes sur 30 jours), utilisateurs (rôle, suspension, sessions), astuces et formations (création, brouillon/publié, image de couverture, avertir les abonnés), inscriptions (filtres, annulation, export CSV), abonnés (liste, export CSV), **journal d’audit** (actions autorisées et refusées, acteur, horodatage, IP, export CSV), paramètres, boîte d’envoi des e-mails.
- À propos et contact, FAQ, pied de page, page 404.

## Architecture

| Couche | Technologie | Hébergement |
|---|---|---|
| Front | React 19, Vite, TypeScript, Tailwind v4, Motion | Vercel |
| API | **PHP pur** 8.2+ (sans framework), PDO MySQL, routeur et autoloader maison | Hostinger (mutualisé), sous-domaine, dossier `backend/` |
| Données | MySQL / MariaDB, migrations SQL versionnées | Hostinger |

L’URL de l’API se règle par la variable de build `VITE_API_URL`. **Sans API (variable absente ou API injoignable), le site reste utilisable en mode démonstration** : contenu embarqué, inscriptions conservées dans le navigateur, mention « contenu d’exemple » affichée.

Documentation du backend (sécurité, surface d’attaque, configuration) : [`backend/README.md`](backend/README.md). Mise en ligne : [`docs/DEPLOIEMENT-HOSTINGER.md`](docs/DEPLOIEMENT-HOSTINGER.md).

## Sécurité

Mots de passe argon2id, sessions opaques hachées (jeton Bearer ou cookie `__Host-` + CSRF), CORS en liste blanche, limitation de débit, verrouillage de compte, validation stricte, requêtes préparées, RBAC, journal d’audit, 2FA TOTP, uploads ré-encodés, en-têtes de sécurité (CSP stricte, HSTS) sur le front et l’API. Aucun secret dans le dépôt ni dans le bundle : tout est en variables d’environnement.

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

React 19, Vite, TypeScript, Tailwind CSS v4, Motion, React Router, Lenis. Polices auto-hébergées (Space Grotesk, Inter, JetBrains Mono via Fontsource). Backend : PHP 8.2+ pur, MySQL.

## Démarrer en local

```bash
# Front
npm install
cp .env.example .env.local   # facultatif : VITE_API_URL=http://127.0.0.1:8000
npm run dev                  # http://127.0.0.1:5173
npm run build                # build + pages statiques par route + sitemap.xml + robots.txt

# API (voir backend/README.md)
cd backend && cp .env.example .env && php bin/generate-key.php && php bin/migrate.php && php bin/seed.php
php -S 127.0.0.1:8000 -t public bin/dev-router.php
```

Variables du front : voir `.env.example` (`VITE_API_URL`, `VITE_AUTH_MODE`, `VITE_SITE_URL`). Ce sont des variables **publiques** lues au build : jamais de secret.

## Tests et outils

Tests d’intégration de l’API (116 assertions : injections SQL, CORS, CSRF, verrouillage, IDOR, concurrence sur les places, RBAC, uploads, 2FA) :

```bash
cd backend && DB_USER=… DB_PASS=… DB_NAME=mrgrokbot_test bash tests/run.sh
```

Tests de bout en bout du navigateur (Chrome headless, `puppeteer-core`, variable `CHROME` pour changer le chemin) contre une API locale :

```bash
VITE_API_URL=http://127.0.0.1:8000 npm run build
node scripts/serve-static.mjs 4173 http://127.0.0.1:8000       # sert dist/ avec les en-têtes et la CSP de vercel.json
ADMIN_EMAIL=… ADMIN_PASSWORD=… node scripts/e2e.mjs http://localhost:4173
node scripts/screenshots.mjs http://127.0.0.1:4173 docs/screenshots # captures desktop 1440×900 et mobile 390×844
node scripts/seo-crawl.mjs https://votre-url                        # crawl SEO : liens, meta, titres H1, alt, JSON-LD
node scripts/set-api-origin.mjs https://api.votre-domaine.tld       # autorise l’API dans la CSP de vercel.json
```

## SEO

`lang="fr"`, un seul `h1` par page, title, description, canonical, Open Graph et Twitter par page (mis à jour à la navigation et pré-rendus dans le HTML statique), données structurées (Organization, Course pour chaque formation, FAQPage, Article, BreadcrumbList), `sitemap.xml`, `robots.txt` et réécritures SPA dans `vercel.json`.

## Déploiement

Front sur Vercel (`vercel.json` : rewrites SPA, en-têtes de sécurité, CSP). API sur Hostinger : suivre [`docs/DEPLOIEMENT-HOSTINGER.md`](docs/DEPLOIEMENT-HOSTINGER.md), puis définir `VITE_API_URL` sur Vercel et lancer `node scripts/set-api-origin.mjs`.

## Auteur

[Donchaminade](https://github.com/Donchaminade)

⭐ Si ce dépôt vous plaît : **Star & Fork** !
