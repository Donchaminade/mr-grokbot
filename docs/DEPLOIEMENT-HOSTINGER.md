# Déploiement du backend sur Hostinger (mutualisé) et raccordement du front Vercel

Prérequis : un plan d’hébergement Hostinger avec PHP 8.2+ et MySQL, et le dépôt `mr-grokbot`.
Exemple : l’API sera servie sur `https://api.votre-domaine.tld` et le site sur Vercel.

## 1. Sous-domaine et racine web

1. hPanel → **Domaines → Sous-domaines** → créer `api` (ex. `api.votre-domaine.tld`).
2. Dans les paramètres du sous-domaine, définir le **dossier racine** sur `…/backend/public` (c’est le seul dossier exposé au web).
   Si hPanel impose un dossier fixe, copiez `backend/` à côté et ajoutez-y un `.htaccess` racine : le fichier `backend/.htaccess` fourni refuse déjà tout accès hors `public/`.
3. hPanel → **Sécurité → SSL** : activer le certificat (HTTPS obligatoire), puis « Forcer HTTPS ».
4. hPanel → **Avancé → Configuration PHP** : version **8.2 ou supérieure** ; extensions `pdo_mysql`, `mbstring`, `openssl`, `sodium`, `gd`, `fileinfo` cochées.

## 2. Base de données

1. hPanel → **Bases de données → MySQL** : créer une base, un utilisateur et un mot de passe fort. Noter l’hôte (souvent `localhost`).
2. Ne mettez jamais ces valeurs dans le dépôt : elles iront dans `.env` à l’étape 4.

## 3. Envoyer les fichiers

Via le **Gestionnaire de fichiers**, FTP ou Git (hPanel → Git) : envoyer le dossier `backend/` (sans `.env`, sans `tests/`). Vérifier :

- `backend/public/uploads/` accessible en écriture (permissions 755, propriétaire = compte Hostinger) ;
- `backend/storage/` accessible en écriture, jamais servi par le web.

## 4. Configuration (`.env`)

Sur le serveur : copier `backend/.env.example` en `backend/.env` (permissions **600**) et renseigner :

```
APP_ENV=production
APP_URL=https://api.votre-domaine.tld
FRONTEND_URL=https://mr-grokbot.vercel.app        # ou votre domaine de production
APP_KEY=                                          # voir ci-dessous
DB_HOST=… DB_PORT=3306 DB_NAME=… DB_USER=… DB_PASS=…
CORS_ALLOWED_ORIGINS=https://mr-grokbot.vercel.app
COOKIE_SAMESITE=None
MAIL_DRIVER=smtp
MAIL_HOST=smtp.hostinger.com MAIL_PORT=465 MAIL_ENCRYPTION=ssl
MAIL_USERNAME=no-reply@votre-domaine.tld MAIL_PASSWORD=… MAIL_FROM_ADDRESS=no-reply@votre-domaine.tld MAIL_FROM_NAME="Mr Grokbot"
```

Créez d’abord la boîte e-mail `no-reply@` dans hPanel (E-mails). Sans SMTP, laissez `MAIL_DRIVER=log` : rien ne bloque, mais aucun e-mail ne part.

## 5. Initialisation (terminal SSH, ou Tâche Cron « une fois »)

```bash
cd backend
php bin/generate-key.php        # copier la clé affichée dans APP_KEY (.env)
php bin/migrate.php             # crée les tables
php bin/seed.php                # contenu initial (facultatif, retirez-le si vous voulez partir vide)
php bin/create-admin.php vous@exemple.com "Votre Nom"   # affiche UNE fois un mot de passe fort
```

Si vous n’avez pas SSH : hPanel → **Avancé → Tâches Cron** → créer une tâche exécutée « une fois » avec chaque commande (sortie envoyée par e-mail), puis la supprimer.
Connectez-vous ensuite sur le site, ouvrez « Mon compte », changez le mot de passe et **activez la double authentification**.

## 6. Tâche cron des e-mails

hPanel → **Avancé → Tâches Cron** : toutes les 5 minutes
`php /home/UTILISATEUR/…/backend/bin/send-queue.php`
(envoi différé et nouvelle tentative des e-mails en échec).

## 7. Vérifications

- `https://api.votre-domaine.tld/health` renvoie `{"status":"ok",…}`.
- `https://api.votre-domaine.tld/.env`, `/storage/`, `/migrations/001_init.sql` renvoient **403/404**.
- `https://api.votre-domaine.tld/astuces` renvoie la liste JSON.

## 8. Raccorder le front Vercel

1. Vercel → projet → **Settings → Environment Variables** → `VITE_API_URL = https://api.votre-domaine.tld` (Production), `VITE_AUTH_MODE = token`.
2. Dans le dépôt : `node scripts/set-api-origin.mjs https://api.votre-domaine.tld` (ajoute l’API aux directives `connect-src` et `img-src` de la CSP dans `vercel.json`), puis commit et push.
3. Redéployer en production. Le site bascule du contenu de démonstration vers l’API (la mention « contenu d’exemple » disparaît).

## 9. Exploitation

- **Sauvegardes** : hPanel → Sauvegardes (base + fichiers) ; exportez aussi `backend/public/uploads/`.
- **Mises à jour de schéma** : ajouter un fichier `migrations/00X_….sql`, puis `php bin/migrate.php`.
- **Journal d’audit** : Admin → Journal d’audit (export CSV).
- **Rotation de l’`APP_KEY`** : invalide les secrets 2FA existants (les admins doivent les reconfigurer : `php bin/reset-2fa.php email`).
- **Perte du mot de passe admin** : `ADMIN_PASSWORD='…' php bin/create-admin.php email "Nom"` réinitialise et promeut ce compte.

## Dépannage

| Symptôme | Cause probable |
|---|---|
| Le site affiche « contenu d’exemple » | `VITE_API_URL` absent au build, ou API injoignable (CORS : l’origine n’est pas dans `CORS_ALLOWED_ORIGINS`) |
| Erreur CORS dans la console | `CORS_ALLOWED_ORIGINS` doit contenir l’URL exacte du site (schéma + hôte, sans slash final) |
| Requêtes bloquées par la CSP | relancer `scripts/set-api-origin.mjs` et redéployer le front |
| 500 à l’initialisation | version PHP < 8.2 ou extension manquante (`sodium`, `pdo_mysql`) ; consulter `backend/storage/logs/` |
| Pas d’e-mails | `MAIL_DRIVER=log`, identifiants SMTP erronés, ou cron absent (voir Admin → Boîte d’envoi) |
