<?php
declare(strict_types=1);
/**
 * Crée (ou promeut) le premier administrateur — seule voie de création d'un admin hors interface.
 *   php bin/create-admin.php email@exemple.com "Nom Prénom"
 * Le mot de passe est lu dans la variable d'environnement ADMIN_PASSWORD si définie ; sinon un mot de passe fort aléatoire
 * est généré et affiché UNE seule fois (changez-le ensuite depuis « Mon compte »).
 */
require __DIR__ . '/../src/bootstrap.php';

use App\{Auth, Db};

[$self, $email, $name] = array_pad($argv, 3, null);
$email = strtolower(trim((string) $email));
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fwrite(STDERR, "Usage : php bin/create-admin.php email \"Nom\"\n");
    exit(1);
}
$name = trim((string) ($name ?: 'Administrateur'));
$password = getenv('ADMIN_PASSWORD') ?: '';
$generated = false;
if ($password === '') {
    $password = rtrim(strtr(base64_encode(random_bytes(18)), '+/', 'Aa'), '=');
    $generated = true;
}
if ($issue = Auth::passwordIssue($password, $email, $name)) {
    fwrite(STDERR, "Mot de passe refusé : $issue\n");
    exit(1);
}
$now = Db::now();
$u = Db::one('SELECT id FROM users WHERE email = ?', [$email]);
if ($u) {
    Db::update('users', ['role' => 'admin', 'status' => 'active', 'password_hash' => Auth::hash($password), 'email_verified_at' => $now, 'updated_at' => $now], ['id' => $u['id']]);
    echo "Compte existant promu administrateur : $email\n";
} else {
    Db::insert('users', ['name' => $name, 'email' => $email, 'password_hash' => Auth::hash($password), 'role' => 'admin', 'status' => 'active', 'email_verified_at' => $now, 'created_at' => $now, 'updated_at' => $now]);
    echo "Administrateur créé : $email\n";
}
Db::insert('audit_logs', ['actor_email' => 'cli', 'action' => 'admin.bootstrap', 'outcome' => 'allowed', 'target_type' => 'user', 'target_id' => $email, 'ip' => 'cli', 'created_at' => $now]);
if ($generated) {
    echo "Mot de passe généré (affiché une seule fois) : $password\n";
}
