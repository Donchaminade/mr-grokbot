<?php
declare(strict_types=1);
// Secours : désactive la double authentification d'un compte (accès serveur requis).   php bin/reset-2fa.php email
require __DIR__ . '/../src/bootstrap.php';

$email = strtolower(trim((string) ($argv[1] ?? '')));
$n = App\Db::exec('UPDATE users SET totp_enabled = 0, totp_secret = NULL, totp_last_step = NULL WHERE email = ?', [$email]);
App\Db::exec('DELETE FROM sessions WHERE user_id IN (SELECT id FROM (SELECT id FROM users WHERE email = ?) t)', [$email]);
echo $n ? "2FA désactivée pour $email\n" : "Compte introuvable\n";
