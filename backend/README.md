# Mr Grokbot — API (PHP pur)

Backend **sans framework** (ni Laravel ni Symfony) pour la plateforme Mr Grokbot : comptes, astuces, formations, inscriptions, newsletter, administration.
Cible : hébergement mutualisé Hostinger (Apache/LiteSpeed), sur un sous-domaine, avec MySQL.

- PHP **8.2+** (testé en 8.4), extensions : `pdo_mysql`, `mbstring`, `openssl`, `sodium`, `gd` (téléversement d’images), `fileinfo`, `curl` non requis.
- MySQL 5.7+ / MariaDB 10.4+ (utf8mb4, InnoDB).
- Aucune dépendance Composer : autoloader PSR-4 maison, routeur maison, client SMTP natif.

Guide de mise en ligne pas à pas : [`../docs/DEPLOIEMENT-HOSTINGER.md`](../docs/DEPLOIEMENT-HOSTINGER.md).

## Structure

```
backend/
├── public/            ← racine web (docroot du sous-domaine) : index.php, .htaccess, uploads/
├── src/               ← cœur (Env, Db, Router, Kernel, Auth, Crypto, Totp, RateLimiter, Audit, Mailer…)
│   └── Controllers/   ← Auth, Public, Registration, Newsletter, Admin/*
├── migrations/        ← SQL versionné (001_init.sql)
├── database/seed/     ← contenu initial (astuces, formations)
├── bin/               ← migrate, seed, create-admin, generate-key, send-queue, reset-2fa
├── storage/logs/      ← journaux applicatifs (interdits d’accès web)
├── tests/             ← tests d’intégration HTTP (116 assertions) + run.sh
└── .env.example       ← modèle de configuration (le vrai .env n’est jamais versionné)
```

## Démarrer en local

```bash
cd backend
cp .env.example .env                 # puis renseigner la base ; APP_ENV=local
php bin/generate-key.php             # affiche une APP_KEY à coller dans .env
php bin/migrate.php                  # crée les tables
php bin/seed.php                     # astuces et formations d’exemple
ADMIN_PASSWORD='…' php bin/create-admin.php vous@exemple.com "Votre Nom"
php -S 127.0.0.1:8000 -t public bin/dev-router.php
```

Tests d’intégration (base jetable, vide à chaque exécution) :

```bash
DB_USER=… DB_PASS=… DB_NAME=mrgrokbot_test bash tests/run.sh
```

## Créer le premier administrateur

Il n’existe **aucune** inscription publique d’administrateur. Le seul moyen est la ligne de commande sur le serveur (SSH ou Cron « exécuter une fois ») :

```bash
php bin/create-admin.php vous@exemple.com "Votre Nom"
```

Sans variable `ADMIN_PASSWORD`, un mot de passe fort aléatoire est généré et affiché **une seule fois** : changez-le ensuite dans « Mon compte » et activez la double authentification. D’autres admins se créent ensuite depuis l’interface (Utilisateurs → Promouvoir). Perte du second facteur : `php bin/reset-2fa.php email`.

## Configuration (`.env`)

Tous les secrets vivent **uniquement** dans `backend/.env` (hors de la racine web, droits 600), jamais dans le dépôt, le README ou le bundle du front. Voir `.env.example`.

| Variable | Rôle |
|---|---|
| `APP_ENV` | `production` en ligne (erreurs masquées, cookies `Secure`, HSTS) |
| `APP_URL` / `FRONTEND_URL` | URL publique de l’API / du site (liens des e-mails, uploads) |
| `APP_KEY` | clé de chiffrement des secrets TOTP (générée par `bin/generate-key.php`) |
| `DB_*` | connexion MySQL |
| `CORS_ALLOWED_ORIGINS` | origines autorisées (exactes, séparées par des virgules, sans joker) |
| `COOKIE_SAMESITE` | `Lax` (même site) ou `None` (cross-site, HTTPS) pour le mode cookie |
| `MAIL_*` | SMTP ; `MAIL_DRIVER=log` journalise sans envoyer (aucun blocage) |
| `TRUSTED_PROXY_HEADER` | en-tête d’IP réelle si un proxy de confiance (ex. Cloudflare) |

## Authentification : deux modes

- **Jeton Bearer** (par défaut, `VITE_AUTH_MODE=token` côté front) : adapté à un front et une API sur des domaines différents, et compatible Safari/iOS (qui bloque les cookies tiers). Le jeton est opaque, stocké haché (SHA-256) en base, révocable et à durée limitée.
- **Cookie** `__Host-mg_session` (HttpOnly, Secure, SameSite) + jeton CSRF synchronisé : pour un front et une API sur le même site.

Dans les deux cas : mots de passe **argon2id** (repli bcrypt avec pré-hachage SHA-256), verrouillage progressif après échecs, rotation à la connexion, sessions fermées au changement de mot de passe.

## Contrôles de sécurité

- Requêtes **PDO préparées uniquement** (émulation désactivée), validation stricte des entrées (types, bornes, listes blanches), échappement HTML des e-mails.
- **CORS** à liste blanche exacte ; contrôle d’`Origin` sur toute requête modifiante ; **CSRF** (jeton synchronisé) pour les sessions cookie.
- **Limitation de débit** en base (par IP et par compte) sur connexion, inscription, mot de passe oublié, vérification, newsletter, upload, plus limite globale par minute.
- **En-têtes** : `Content-Security-Policy: default-src 'none'`, HSTS, `nosniff`, `Referrer-Policy`, `Cache-Control: no-store` sur les réponses authentifiées, `X-Powered-By` retiré.
- **RBAC** : rôle `admin` vérifié côté serveur pour chaque route `/admin/*` ; un admin ne peut ni se rétrograder, ni se suspendre, ni se supprimer.
- **Journal d’audit** en base (acteur, action, résultat autorisé/refusé/échec, cible, IP, navigateur, horodatage) ; consultable et exportable en CSV dans l’admin.
- **Inscriptions** : validation serveur, **places contrôlées en transaction** (`SELECT … FOR UPDATE`), doublons impossibles (contrainte unique), annulation libère la place.
- **Énumération de comptes** évitée (réponses identiques pour « mot de passe oublié », « renvoyer la vérification », newsletter) ; jetons à usage unique, hachés, expirants.
- **Uploads** d’image : type vérifié par contenu (finfo + `getimagesize`), ré-encodage GD en WebP (supprime tout contenu actif/polyglotte), nom aléatoire, dossier sans exécution PHP.
- **Exports CSV** : neutralisation de l’injection de formules (`= + - @`).
- **2FA TOTP** (RFC 6238) facultative ; secret chiffré avec libsodium (`APP_KEY`).
- Secrets uniquement en variables d’environnement ; `.env`, `storage/` et `migrations/` inaccessibles depuis le web.

## Surface d’attaque (pour un test d’intrusion)

Routes publiques sans compte : `GET /health`, `/settings`, `/astuces[/{slug}]`, `/formations[/{slug}]`, `/sitemap.xml` ; `POST /newsletter/{subscribe,confirm,unsubscribe}` ; `POST /auth/{register,login,verify-email,forgot-password,reset-password}`.
Routes authentifiées : `/auth/{me,logout,resend-verification,change-password,profile,account,2fa/*}`, `/me/registrations`, `POST /formations/{slug}/register`, `DELETE /registrations/{id}`.
Routes admin (rôle `admin`) : tout `/admin/*` (stats, users, audit, settings, subscribers, outbox, astuces, formations, registrations, uploads).
Autres : fichiers statiques de `public/uploads/` ; le cron `bin/send-queue.php` (CLI uniquement).

## Limites connues

- Le limiteur de débit est en base (adapté au mutualisé) : il n’égale pas un pare-feu applicatif ; activez aussi la protection du CDN/DNS si disponible.
- Sans SMTP configuré, les e-mails sont **journalisés** dans la table `mail_outbox` (visibles par un admin, y compris les liens de réinitialisation) : configurez SMTP avant l’ouverture au public.
- Le paiement n’est volontairement **pas** implémenté (point d’extension prévu : nouvelle table et contrôleur dédiés, sans toucher aux inscriptions).
