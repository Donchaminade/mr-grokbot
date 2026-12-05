<?php
declare(strict_types=1);
// Tâche cron (Hostinger → Avancé → Tâches Cron), toutes les 5 minutes :  php /chemin/backend/bin/send-queue.php
require __DIR__ . '/../src/bootstrap.php';

echo App\Mailer::flush(200) . " message(s) traité(s).\n";
