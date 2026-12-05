<?php
declare(strict_types=1);
// Usage : php bin/migrate.php        (applique les migrations SQL en attente, dans l'ordre)
require __DIR__ . '/../src/bootstrap.php';

use App\Db;

$pdo = Db::pdo();
$pdo->exec('CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(120) NOT NULL PRIMARY KEY, applied_at DATETIME NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
$done = array_column(Db::all('SELECT name FROM schema_migrations'), 'name');
$files = glob(BASE_PATH . '/migrations/*.sql') ?: [];
sort($files);
$applied = 0;
foreach ($files as $f) {
    $name = basename($f);
    if (in_array($name, $done, true)) {
        continue;
    }
    echo "→ $name\n";
    $sql = (string) file_get_contents($f);
    $sql = preg_replace('/^\s*--.*$/m', '', $sql) ?? $sql;
    foreach (array_filter(array_map('trim', explode(";\n", $sql))) as $stmt) {
        $pdo->exec($stmt);
    }
    Db::insert('schema_migrations', ['name' => $name, 'applied_at' => Db::now()]);
    $applied++;
}
echo $applied ? "$applied migration(s) appliquée(s).\n" : "Base à jour.\n";
