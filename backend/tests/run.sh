#!/usr/bin/env bash
# Lance l'API sur une base de test jetable et exécute les tests d'intégration.
# Usage : DB_USER=… DB_PASS=… DB_NAME=mrgrokbot_test bash tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
export APP_ENV=local COOKIE_SAMESITE=Lax MAIL_DRIVER=log RATE_GLOBAL_PER_MIN=100000
export CORS_ALLOWED_ORIGINS=http://localhost:5173 FRONTEND_URL=http://localhost:5173 APP_URL=http://127.0.0.1:8001
export DB_NAME="${DB_NAME:-mrgrokbot_test}"
export ADMIN_EMAIL=admin-test@example.com ADMIN_PASSWORD='Adm1n-Test-Passw0rd!'
php -r 'require "src/bootstrap.php"; $p=App\Db::pdo(); $p->exec("SET FOREIGN_KEY_CHECKS=0"); foreach($p->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN) as $t){$p->exec("DROP TABLE `$t`");} $p->exec("SET FOREIGN_KEY_CHECKS=1");'
php bin/migrate.php >/dev/null && php bin/seed.php >/dev/null && php bin/create-admin.php "$ADMIN_EMAIL" "Admin Test" >/dev/null
PHP_CLI_SERVER_WORKERS=8 php -S 127.0.0.1:8001 -t public bin/dev-router.php >/tmp/php-test-server.log 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null || true' EXIT
sleep 1
php tests/api-test.php http://127.0.0.1:8001
